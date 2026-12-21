// OBS Console: independent diagnostic session, not an Operations subpanel.
(function(){
"use strict";
const panel=inittab("console","Console"), EE=globalThis.IRIS_EE;
panel.innerHTML=`
<style>
.cc-terminal{height:100%;min-height:0;display:grid;grid-template-columns: minmax(160px,220px) minmax(0,1fr);gap:10px;padding:12px;box-sizing:border-box}
.cc-terminal aside,.cc-terminal main{display:flex;flex-direction:column;min-height:0;min-width:0;gap:8px}
.cc-terminal aside{border-right:1px solid var(--border);padding-right:10px;overflow:auto}
.cc-terminal select,.cc-terminal input,.cc-terminal button{background:var(--bg);color:var(--text);border:1px solid var(--border);padding:7px;border-radius:6px;font:inherit;min-width:0}
.cc-terminal button{cursor:pointer}.cc-terminal button:disabled{opacity:.5;cursor:default}
.cc-terminal select{width:100%}.cc-terminal .cc-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cc-terminal .cc-status{color:var(--text);font-size:.9em}
.cc-terminal pre{flex:1;min-height:0;overflow:auto;margin:0;padding:12px;background:var(--bg);border:1px solid var(--border);border-radius:6px;color:var(--text);font: var(--fs_mono,14px)/1.4 monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.cc-terminal form{display:flex;gap:8px;align-items:center}.cc-terminal form input{flex:1;font-family:monospace}
@media(max-width:700px){.cc-terminal{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}.cc-terminal aside{border-right:0;padding-right:0}}
</style>
<div class="cc-terminal">
 <aside><strong>Node</strong><select class="cc-target" aria-label="Console target"></select>
 <input class="cc-url" aria-label="Direct WebSocket URL" placeholder="ws://host:port/ws" hidden>
 <select class="cc-mode" aria-label="Console mode"><option value="diagnostic">IRIS</option><option value="shell">Linux shell (dev)</option></select>
 <span class="cc-status" aria-live="polite">Disconnected</span></aside>
 <main><div class="cc-bar"><strong class="cc-title">IRIS console</strong><button class="cc-connect">Connect</button><button class="cc-close" disabled>Disconnect</button><button class="cc-clear">Clear</button><button class="cc-break" hidden>Ctrl-C</button><button class="cc-eof" hidden>Ctrl-D</button><label class="cc-private" hidden><input type="checkbox" class="cc-hide"> Hide input</label></div>
 <pre class="cc-output" role="log" aria-live="off"></pre>
 <form><span>›</span><input class="cc-command" aria-label="Console command" placeholder="h for help" maxlength="192" autocomplete="off" disabled><button class="cc-send" disabled>Send</button></form></main>
</div>`;
const q=s=>panel.querySelector(s),target=q(".cc-target"),url=q(".cc-url"),out=q(".cc-output"),input=q(".cc-command");
const mode=q(".cc-mode"),hide=q(".cc-hide");
let socket=null, primary=false, active=false, ready=false, generation=0, timer=null, state="Disconnected",sessionMode="diagnostic";
function append(text){out.textContent=(out.textContent+text).slice(-65536);out.scrollTop=out.scrollHeight;}
function refreshNodes(){
 const selected=target.value;target.replaceChildren();
 function option(value,label){const el=document.createElement("option");el.value=value;el.textContent=label;target.appendChild(el);}
 option("primary","Primary server");
 for(const node of CORE_CONNECTION.servers()){if(node.url!==OBS_WS.state().url)option(node.url,node.name||node.cid||node.url);}
 option("manual","Direct WebSocket");
 if([...target.options].some(o=>o.value===selected))target.value=selected;
 url.hidden=target.value!=="manual";
 modeAvailability();
}
function modeAvailability(){
 if(active)return;
 const node=target.value==="primary"?CORE_CONNECTION.primary():CORE_CONNECTION.servers().find(n=>n.url===target.value);
 const type=String(node?.type||"").toUpperCase();
 const allowed=!type||type==="HERMES"||type==="HIRS";
 mode.querySelector('option[value="shell"]').disabled=!allowed;
 if(!allowed&&mode.value==="shell"){mode.value="diagnostic";ui(state);}
}
function ui(next){state=next;q(".cc-status").textContent=next;input.disabled=q(".cc-send").disabled=!ready;q(".cc-close").disabled=!active;q(".cc-connect").disabled=active;target.disabled=url.disabled=mode.disabled=active;
 const shell=(active?sessionMode:mode.value)==="shell";
 q(".cc-title").textContent=shell?"Linux shell (development)":"IRIS console";
 q(".cc-break").hidden=q(".cc-eof").hidden=q(".cc-private").hidden=!shell;
 q(".cc-break").disabled=q(".cc-eof").disabled=!ready;
 input.type=shell&&hide.checked?"password":"text";input.maxLength=shell?4096:192;input.placeholder=shell?"Enter shell input":"h for help";
}
function send(m){const text=JSON.stringify(m);if(primary)return OBS_WS.send(text);if(!socket||socket.readyState!==1)return false;socket.send(text);return true;}
function close(note="Disconnected",notify=true){
 if(active&&notify)send({event:"console.close"});
 ++generation;clearTimeout(timer);timer=null;
 if(socket){const old=socket;socket=null;old.close();}
 active=ready=primary=false;input.value="";hide.checked=false;ui(note);
}
function deadline(ms=8000){clearTimeout(timer);const token=generation;timer=setTimeout(()=>EE.emit("obs.console.native",{kind:"timeout",token}),ms);}
function open(){const m={event:"console.open",mode:sessionMode};
 if(!send(m)){close("Cannot open console",false);return;}deadline();}
function receive(m){
 if(!active||!m||typeof m.event!=="string")return;
 if(m.event==="console.pending"&&sessionMode==="shell"){ui("Awaiting local approval");append("Request "+String(m.id)+"\nOn Hermes, from hermesv10 run:\n  node shell-approve.mjs\nConfirm the matching request.\n\n");deadline(125000);return;}
 if(m.event==="console.opened"){ui(sessionMode==="shell"?"Connected — local shell":"Connected — IRIS");return;}
 if(m.event==="console.output"&&typeof m.text==="string"){append(m.text);return;}
 if(m.event==="console.ready"){clearTimeout(timer);ready=true;ui(sessionMode==="shell"?"Connected — local shell":"Connected — IRIS");input.focus();}
 if(m.event==="console.closed"){append("\n[session closed]\n");close("Disconnected",false);}
 if(m.event==="console.error"){append("\n"+String(m.error)+"\n");close("Console unavailable");}
}
function connect(){
 const selected=target.value;
 if(selected==="primary"&&OBS_WS.state().state!=="connected"){ui("Primary not connected");return;}
 sessionMode=mode.value;
 ++generation;active=true;ready=false;primary=selected==="primary"&&sessionMode!=="shell";out.textContent="";ui("Connecting…");
 if(primary){open();return;}
 try{
  const endpoint=new URL(selected==="primary"?OBS_WS.state().url:selected==="manual"?url.value.trim():selected);
  if(sessionMode==="shell"){endpoint.pathname="/console/shell";endpoint.search="";endpoint.hash="";}
  if(!["ws:","wss:"].includes(endpoint.protocol)||endpoint.username||endpoint.password)throw Error("WebSocket URL required");
  const token=generation,s=new WebSocket(endpoint.href,"nexus-protocol");socket=s;
  s.onopen=()=>EE.emit("obs.console.native",{kind:"open",token});
  s.onmessage=e=>EE.emit("obs.console.native",{kind:"message",token,data:e.data});
  s.onclose=()=>EE.emit("obs.console.native",{kind:"close",token});
  s.onerror=()=>EE.emit("obs.console.native",{kind:"error",token});
  deadline();
 }catch(e){close(String(e.message||e),false);}
}
EE.on("obs.console.native",e=>{
 if(e.token!==generation||!active)return;
 if(e.kind==="open")open();
 else if(e.kind==="message"){if(typeof e.data==="string"){try{receive(JSON.parse(e.data));}catch(_){}}}
 else if(e.kind==="timeout")close("Console response timeout");
 else close("Connection closed",false);
});
EE.on("obs.console.action",e=>{
 if(e.kind==="connect"&&!active)connect();
 if(e.kind==="close")close();
 if(e.kind==="input"&&active&&ready){
  if(sessionMode==="shell"){
   // PTY echo determines output, including no-echo sudo input. Never echo locally.
   const text=e.raw?e.text:e.text+"\r";
   if(!send({event:"console.input",text}))close("Send failed");
  }else{
   const text=e.text.trim();if(!text)return;
   append("> "+text+"\n");ready=false;ui(state);
   if(!send({event:"console.input",text}))close("Send failed");else deadline();
  }
 }
});
OBS_WS.subscribe(e=>{
 if(!active||!primary)return;
 if(e.kind==="message")receive(e.message);
 else if(e.kind==="close"||(e.kind==="state"&&e.state!=="connected"))close("Primary disconnected",false);
});
CORE_CONNECTION.subscribe(refreshNodes);refreshNodes();ui(state);
target.addEventListener("change",()=>{url.hidden=target.value!=="manual";modeAvailability();});
q(".cc-connect").onclick=()=>EE.emit("obs.console.action",{kind:"connect"});
q(".cc-close").onclick=()=>EE.emit("obs.console.action",{kind:"close"});
q(".cc-clear").onclick=()=>{out.textContent="";};
mode.onchange=()=>ui(state);hide.onchange=()=>{ui(state);input.focus();};
q(".cc-break").onclick=()=>EE.emit("obs.console.action",{kind:"input",text:"\x03",raw:true});
q(".cc-eof").onclick=()=>EE.emit("obs.console.action",{kind:"input",text:"\x04",raw:true});
q("form").onsubmit=e=>{e.preventDefault();if(ready&&EE.emit("obs.console.action",{kind:"input",text:input.value}))input.value="";};
window.addEventListener("pagehide",()=>close("Disconnected"),{once:true});
})();
