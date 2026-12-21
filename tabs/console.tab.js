// OBS Console: independent diagnostic session, not an Operations subpanel.
(function(){
"use strict";
// Small line-oriented terminal renderer: enough for ordinary Bash/readline
// commands. Not a full-screen curses/ANSI emulator.
function createTerminalBuffer(){
 let lines=[[]],row=0,col=0,escape="",kind="";
 function ensure(){while(lines.length<=row)lines.push([]);}
 function trim(){if(lines.length>2000){const n=lines.length-2000;lines.splice(0,n);row=Math.max(0,row-n);}}
 function clear(){lines=[[]];row=col=0;escape=kind="";}
 function put(ch){ensure();const line=lines[row];while(line.length<col)line.push(" ");line[col]=ch;col=Math.min(4096,col+1);}
 function csi(final,params){
  if(params.startsWith("?")||params.startsWith(">"))return;
  const p=params.split(";").map(v=>Number(v)||0),n=p[0]||1;
  ensure();
  if(final==="A")row=Math.max(0,row-n);
  else if(final==="B")row=Math.min(lines.length+50,row+n);
  else if(final==="C")col=Math.min(4096,col+n);
  else if(final==="D")col=Math.max(0,col-n);
  else if(final==="G")col=Math.min(4096,n-1);
  else if(final==="K"){
   const line=lines[row];
   if(p[0]===2)lines[row]=[];
   else if(p[0]===1){for(let i=0;i<=Math.min(col,line.length-1);i++)line[i]=" ";}
   else line.length=Math.min(col,line.length);
  }else if(final==="P")lines[row].splice(col,n);
  else if(final==="@")lines[row].splice(col,0,...Array(Math.min(n,256)).fill(" "));
  else if(final==="J"){
   if(p[0]===2||p[0]===3)clear();
   else if(p[0]===0){lines[row].length=Math.min(col,lines[row].length);lines.length=row+1;}
  }
  else if(final==="H"||final==="f"){row=Math.max(0,lines.length-24)+(Math.min(24,n)-1);col=Math.max(0,Math.min(4096,(p[1]||1)-1));}
  ensure();trim();
 }
 function feed(text){
  for(const ch of text){
   const code=ch.charCodeAt(0);
   if(kind==="osc"){if(ch==="\x07"){kind="";}else if(ch==="\x1b")kind="oscEnd";continue;}
   if(kind==="oscEnd"){kind=ch==="\\"?"":"osc";continue;}
   if(kind==="charset"){kind="";continue;}
   if(kind==="esc"){
    kind=ch==="["?"csi":ch==="]"?"osc":ch==="("||ch===")"?"charset":"";
    escape="";continue;
   }
   if(kind==="csi"){
    if(code>=0x40&&code<=0x7e){csi(ch,escape);escape=kind="";}
    else if(escape.length<64)escape+=ch;else escape=kind="";
    continue;
   }
   if(ch==="\x1b"){kind="esc";continue;}
   if(ch==="\r"){col=0;continue;}
   if(ch==="\n"){row++;ensure();trim();continue;}
   if(ch==="\b"){col=Math.max(0,col-1);continue;}
   if(ch==="\t"){col=Math.min(4096,col+8-col%8);continue;}
   if(code>=32&&code!==127)put(ch);
  }
 }
 function parts(){
  ensure();
  const line=lines[row],padding=" ".repeat(Math.max(0,col-line.length));
  const before=lines.slice(0,row).map(r=>r.join("")).join("\n")+(row?"\n":"")+line.slice(0,col).join("")+padding;
  const after=line.slice(col+1).join("")+(row<lines.length-1?"\n"+lines.slice(row+1).map(r=>r.join("")).join("\n"):"");
  return {before,cursor:line[col]||" ",after};
 }
 return {feed,clear,parts};
}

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
.cc-terminal main{position:relative}
.cc-terminal pre.shell-output{white-space:pre;overflow-wrap:normal;cursor:text}
.cc-terminal pre.shell-output:focus{outline:none;border-color:var(--acc)}
.cc-terminal .cc-cursor{background:var(--text);color:var(--bg)}
.cc-terminal textarea.cc-keyboard{position:absolute;left:8px;bottom:8px;width:1px;height:1px;opacity:0;resize:none;padding:0;border:0;overflow:hidden}
.cc-terminal form[hidden]{display:none}
.cc-terminal form{display:flex;gap:8px;align-items:center}.cc-terminal form input{flex:1;font-family:monospace}
@media(max-width:700px){.cc-terminal{grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr)}.cc-terminal aside{border-right:0;padding-right:0}}
</style>
<div class="cc-terminal">
 <aside><strong>Node</strong><select class="cc-target" aria-label="Console target"></select>
 <input class="cc-url" aria-label="Direct WebSocket URL" placeholder="ws://host:port/ws" hidden>
 <select class="cc-mode" aria-label="Console mode"><option value="diagnostic">IRIS</option><option value="shell">Linux shell (dev)</option></select>
 <span class="cc-status" aria-live="polite">Disconnected</span></aside>
 <main><div class="cc-bar"><strong class="cc-title">IRIS console</strong><button class="cc-connect">Connect</button><button class="cc-close" disabled>Disconnect</button><button class="cc-clear">Clear</button><button class="cc-break" hidden>Ctrl-C</button><button class="cc-eof" hidden>Ctrl-D</button></div>
 <pre class="cc-output" tabindex="0" role="log" aria-live="off"></pre>
 <textarea class="cc-keyboard" aria-label="Shell terminal keyboard input" tabindex="-1" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>
 <form><span>›</span><input class="cc-command" aria-label="Console command" placeholder="h for help" maxlength="192" autocomplete="off" disabled><button class="cc-send" disabled>Send</button></form></main>
</div>`;
const q=s=>panel.querySelector(s),target=q(".cc-target"),url=q(".cc-url"),out=q(".cc-output"),input=q(".cc-command");
const mode=q(".cc-mode"),keyboard=q(".cc-keyboard"),terminal=createTerminalBuffer(),form=q("form");
let socket=null, primary=false, active=false, ready=false, generation=0, timer=null, state="Disconnected",sessionMode="diagnostic";
function renderShell(){
 const p=terminal.parts(),cursor=document.createElement("span");
 cursor.className=ready?"cc-cursor":"";cursor.textContent=p.cursor;
 out.replaceChildren(document.createTextNode(p.before),cursor,document.createTextNode(p.after));
 out.scrollTop=out.scrollHeight;
}
function append(text){if(sessionMode==="shell"){terminal.feed(text);renderShell();}else{out.textContent=(out.textContent+text).slice(-65536);out.scrollTop=out.scrollHeight;}}
function clearOutput(){terminal.clear();out.textContent="";if(sessionMode==="shell")renderShell();}
function focusInput(){if(sessionMode==="shell")keyboard.focus({preventScroll:true});else input.focus();}
function sendKeys(text){
 if(!active||!ready||sessionMode!=="shell")return;
 // Bound paste chunks to the existing transport message limit.
 for(let i=0;i<text.length;i+=512){
  if(!EE.emit("obs.console.action",{kind:"input",text:text.slice(i,i+512),raw:true})){ui("Input queue busy");break;}
 }
}
function terminalKey(e){
 if(!active||!ready||sessionMode!=="shell"||e.isComposing||e.metaKey)return;
 const key=e.key;
 // Keep normal browser paste and selection-copy shortcuts.
 if(e.ctrlKey&&(key.toLowerCase()==="v"||(key.toLowerCase()==="c"&&window.getSelection?.()?.toString())))return;
 if(e.ctrlKey&&e.shiftKey)return;
 const controls={Enter:"\r",Backspace:"\x7f",Tab:e.shiftKey?"\x1b[Z":"\t",Escape:"\x1b",ArrowUp:"\x1b[A",ArrowDown:"\x1b[B",ArrowRight:"\x1b[C",ArrowLeft:"\x1b[D",Home:"\x1b[H",End:"\x1b[F",Delete:"\x1b[3~"};
 let bytes;
 if(e.ctrlKey&&/^[a-z]$/i.test(key))bytes=String.fromCharCode(key.toUpperCase().charCodeAt(0)-64);
 else if(e.ctrlKey&&key==="[")bytes="\x1b";
 else if(!e.ctrlKey&&Object.prototype.hasOwnProperty.call(controls,key))bytes=controls[key];
 else if(!e.ctrlKey&&Array.from(key).length===1)bytes=(e.altKey?"\x1b":"")+key;
 if(bytes!==undefined){e.preventDefault();sendKeys(bytes);}
}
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
 q(".cc-break").hidden=q(".cc-eof").hidden=!shell;form.hidden=shell;keyboard.disabled=!shell||!ready;out.classList.toggle("shell-output",shell);
 q(".cc-break").disabled=q(".cc-eof").disabled=!ready;
 input.maxLength=192;input.placeholder="h for help";
}
function send(m){const text=JSON.stringify(m);if(primary)return OBS_WS.send(text);if(!socket||socket.readyState!==1)return false;socket.send(text);return true;}
function close(note="Disconnected",notify=true){
 if(active&&notify)send({event:"console.close"});
 ++generation;clearTimeout(timer);timer=null;
 if(socket){const old=socket;socket=null;old.close();}
 active=ready=primary=false;input.value="";keyboard.value="";ui(note);if(sessionMode==="shell")renderShell();
}
function deadline(ms=8000){clearTimeout(timer);const token=generation;timer=setTimeout(()=>EE.emit("obs.console.native",{kind:"timeout",token}),ms);}
function open(){const m={event:"console.open",mode:sessionMode};
 if(!send(m)){close("Cannot open console",false);return;}deadline();}
function receive(m){
 if(!active||!m||typeof m.event!=="string")return;
 if(m.event==="console.opened"){ui(sessionMode==="shell"?"Connected — local shell":"Connected — IRIS");return;}
 if(m.event==="console.output"&&typeof m.text==="string"){append(m.text);return;}
 if(m.event==="console.ready"){clearTimeout(timer);ready=true;ui(sessionMode==="shell"?"Connected — local shell":"Connected — IRIS");if(sessionMode==="shell")renderShell();focusInput();}
 if(m.event==="console.closed"){append("\r\n[session closed]\r\n");close("Disconnected",false);}
 if(m.event==="console.error"){append("\r\n"+String(m.error)+"\r\n");close("Console unavailable");}
}
function connect(){
 const selected=target.value;
 if(selected==="primary"&&OBS_WS.state().state!=="connected"){ui("Primary not connected");return;}
 sessionMode=mode.value;
 ++generation;active=true;ready=false;primary=selected==="primary"&&sessionMode!=="shell";clearOutput();ui("Connecting…");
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
q(".cc-clear").onclick=()=>{clearOutput();if(ready)focusInput();};
mode.onchange=()=>ui(state);
out.addEventListener("click",()=>{if(ready&&sessionMode==="shell"&&!window.getSelection?.()?.toString())focusInput();});
out.addEventListener("keydown",terminalKey);
keyboard.addEventListener("keydown",terminalKey);
keyboard.addEventListener("input",()=>{const text=keyboard.value;keyboard.value="";if(text)sendKeys(text);});
function paste(e){if(!ready||sessionMode!=="shell")return;const text=e.clipboardData?.getData("text/plain");if(typeof text==="string"){e.preventDefault();sendKeys(text.replace(/\r?\n/g,"\r"));}}
keyboard.addEventListener("paste",paste);out.addEventListener("paste",paste);
q(".cc-break").onclick=()=>EE.emit("obs.console.action",{kind:"input",text:"\x03",raw:true});
q(".cc-eof").onclick=()=>EE.emit("obs.console.action",{kind:"input",text:"\x04",raw:true});
form.onsubmit=e=>{e.preventDefault();if(sessionMode==="diagnostic"&&ready&&EE.emit("obs.console.action",{kind:"input",text:input.value}))input.value="";};
window.addEventListener("pagehide",()=>close("Disconnected"),{once:true});
})();
