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

const panel=inittab("console","SF: User Console"), EE=globalThis.IRIS_EE;
panel.innerHTML=`
<style>
.cc-terminal{--path1:color-mix(in srgb,var(--bg2) 88%,#d98a42 12%);--path2:color-mix(in srgb,var(--bg2) 76%,#d98a42 24%);height:100%;min-height:0;display:grid;grid-template-columns:minmax(120px,16%) minmax(120px,var(--sf-mid-width,16%)) minmax(0,1fr);font-size:var(--fs_panel)}
.cc-terminal nav,.cc-terminal .cc-mid{padding:12px 0 12px 8px;overflow:auto;min-width:0;min-height:0}
.cc-terminal nav{padding-left:12px}
.cc-terminal .cc-mid[hidden],.cc-terminal main[hidden],.cc-terminal .cc-manual[hidden]{display:none}
.cc-terminal.active .cc-mid,.cc-terminal.active main{background:var(--path1)}
.cc-terminal.active .cc-mid{border-radius:8px 0 0 8px}
.cc-terminal.active main{border-radius:0 10px 10px 0}
.cc-terminal main{display:flex;flex-direction:column;min-height:0;min-width:0;gap:8px;padding:12px;position:relative}
.cc-terminal main button,.cc-terminal input{background:var(--bg);color:var(--text);border:1px solid var(--border);padding:7px;border-radius:6px;font:inherit;min-width:0}
.cc-terminal button{cursor:pointer}.cc-terminal button:disabled{opacity:.5;cursor:default}
.cc-terminal .cc-mode,.cc-terminal .cc-direct{display:block;width:100%;text-align:left;padding:6px 8px;font:inherit;color:var(--text);background:transparent;border:0;overflow-wrap:anywhere}
.cc-terminal .cc-mode[hidden]{display:none}
.cc-terminal .cc-mode.selected,.cc-terminal .cc-direct.selected{background:var(--path2);color:var(--acc3);font-weight:600;border-radius:8px 0 0 8px}
.cc-terminal .cc-direct{margin-top:12px}
.cc-terminal .cc-manual{padding:6px 8px}
.cc-terminal .cc-url{width:100%;box-sizing:border-box}
.cc-terminal .cc-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cc-terminal .cc-status{color:var(--text);font-size:.9em}
.cc-terminal pre{flex:1;min-height:0;overflow:auto;margin:0;padding:12px;background:var(--bg);border:1px solid var(--border);border-radius:6px;color:var(--text);font: var(--fs_mono,14px)/1.4 monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text}
.cc-terminal pre.cc-output{white-space:pre;overflow-wrap:normal;cursor:text}
.cc-terminal pre.cc-output:focus{outline:none;border-color:var(--acc)}
.cc-terminal .cc-cursor{background:var(--text);color:var(--bg)}
.cc-terminal textarea.cc-keyboard{position:absolute;left:8px;bottom:8px;width:1px;height:1px;opacity:0;resize:none;padding:0;border:0;overflow:hidden}
@media(max-width:850px){.cc-terminal{grid-template-columns:minmax(90px,15%) minmax(100px,18%) minmax(0,1fr)}}
</style>
<div class="cc-terminal">
 <nav aria-label="Semantic Fabric"><div class="cc-tree"></div><button class="cc-direct" type="button">Direct WebSocket…</button></nav>
 <div class="cc-mid" aria-label="Console interfaces" hidden>
  <div class="cc-manual" hidden><input class="cc-url" aria-label="Direct WebSocket URL" placeholder="ws://host:port/ws"></div>
  <button class="cc-mode cc-iris" type="button">IRIS</button><button class="cc-mode cc-shell" type="button" hidden>Linux shell</button>
 </div>
 <main hidden><div class="cc-bar"><strong class="cc-title">IRIS console</strong><span class="cc-status" aria-live="polite">Disconnected</span><button class="cc-connect">Reconnect</button><button class="cc-close" disabled>Disconnect</button><button class="cc-clear">Clear</button><button class="cc-break" hidden>Ctrl-C</button><button class="cc-eof" hidden>Ctrl-D</button></div>
 <pre class="cc-output" tabindex="0" role="log" aria-live="off"></pre>
 <textarea class="cc-keyboard" aria-label="Console terminal keyboard input" tabindex="-1" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>
 </main>
</div>`;
const q=s=>panel.querySelector(s),url=q(".cc-url"),out=q(".cc-output");
const keyboard=q(".cc-keyboard"),terminal=createTerminalBuffer();
let socket=null, primary=false, active=false, ready=false, generation=0, timer=null, state="Disconnected",sessionMode="diagnostic";
let selected="",node=null,chosenMode="",scope="",signature="";
let line="",linePos=0,diagnosticPending=false,history=[],historyPos=0;
const inventory=SF_TREE.createInventory();
const canConsole=r=>r.online&&!!r.target?.url;
const shellAvailable=r=>canConsole(r)&&["HERMES","HIRS"].includes(String(r.target.type||"").toUpperCase());
const sf=SF_TREE.create({host:q(".cc-tree"),actions:[{id:"console",label:"User console",when:canConsole,handler:r=>EE.emit("obs.console.action",{kind:"node",row:r})}]});
const targetKey=r=>r?.target?JSON.stringify([r.target.cid,r.target.url,r.target.type]):"";
function rows(){
 const snap=inventory();
 return {rootURL:snap.rootURL,rows:snap.rows.filter(r=>r.primary||["HIRS","HERMES","APP","S3","JANUS","JANUS32","DRYAD"].includes(r.type)).map(r=>({...r,hint:canConsole(r)?r.name:r.online?"Console endpoint not exposed":"Offline"}))};
}
function drawTree(s=rows()){
 const next=JSON.stringify(s.rows.map(r=>[r.key,r.name,r.parentKey,r.online,r.hint,targetKey(r),r.key===selected]));
 if(signature!==next){signature=next;sf.render(s.rows,selected);}
}
function renderSelection(){
 const manual=selected==="manual";
 q(".cc-terminal").classList.toggle("active",!!selected);
 q(".cc-direct").classList.toggle("selected",manual);
 q(".cc-mid").hidden=!selected;
 q(".cc-manual").hidden=!manual;
 q(".cc-shell").hidden=!node||!shellAvailable(node);
 q(".cc-iris").classList.toggle("selected",chosenMode==="diagnostic");
 q(".cc-shell").classList.toggle("selected",chosenMode==="shell");
 q("main").hidden=!chosenMode;
}
function resetSelection(note="Disconnected"){
 if(active)close(note);
 selected="";node=null;chosenMode="";clearOutput();ui(note);renderSelection();
}
function refreshNodes(){
 const snap=rows();
 if(scope!==snap.rootURL){scope=snap.rootURL;signature="";if(selected&&selected!=="manual")resetSelection("Primary changed");}
 if(selected&&selected!=="manual"){
  const next=snap.rows.find(r=>r.key===selected&&canConsole(r));
  if(!next||targetKey(next)!==targetKey(node))resetSelection("Server unavailable");
  else node=next;
 }
 drawTree(snap);renderSelection();
}
function chooseNode(row){
 const next=rows().rows.find(r=>r.key===row.key&&canConsole(r)&&targetKey(r)===targetKey(row));
 if(!next||selected===next.key&&targetKey(next)===targetKey(node))return;
 resetSelection();selected=next.key;node=next;drawTree();renderSelection();
}
function chooseManual(){
 if(selected==="manual")return;
 resetSelection();selected="manual";drawTree();renderSelection();url.focus();
}
function chooseMode(value){
 if(!selected||!["diagnostic","shell"].includes(value)||value==="shell"&&(!node||!shellAvailable(node)))return;
 if(active&&chosenMode===value)return;
 if(active)close();
 chosenMode=value;renderSelection();connect();
}
// Both console protocols share the terminal view. IRIS accepts complete
// commands, so its local line editor is drawn at the terminal cursor.
function renderTerminal(){
 const p=terminal.parts(),cursor=document.createElement("span");
 const editing=ready&&sessionMode==="diagnostic";
 cursor.className=ready?"cc-cursor":"";
 cursor.textContent=editing?(line[linePos]||" "):p.cursor;
 const before=editing?p.before+"> "+line.slice(0,linePos):p.before;
 const after=editing?line.slice(linePos+1):p.after;
 out.replaceChildren(document.createTextNode(before),cursor,document.createTextNode(after));
 out.scrollTop=out.scrollHeight;
}
function append(text){terminal.feed(sessionMode==="diagnostic"?text.replace(/\r?\n/g,"\r\n"):text);renderTerminal();}
function clearOutput(){terminal.clear();renderTerminal();}
function focusInput(){keyboard.focus({preventScroll:true});}
function insertLine(text){
 if(!active||!ready||diagnosticPending)return;
 const value=text.replace(/[\x00-\x1f\x7f]/g,c=>c==="\r"||c==="\n"||c==="\t"?" ":"");
 const part=value.slice(0,Math.max(0,192-line.length));
 line=line.slice(0,linePos)+part+line.slice(linePos);linePos+=part.length;renderTerminal();
}
function resetLine(){line="";linePos=0;diagnosticPending=false;historyPos=history.length;}
function submitLine(){
 const text=line.trim();
 if(!text||diagnosticPending)return;
 diagnosticPending=true;
 if(!EE.emit("obs.console.action",{kind:"input",text})){diagnosticPending=false;ui("Input queue busy");}
}
function diagnosticKey(e){
 if(diagnosticPending)return;
 const key=e.key;
 if(e.ctrlKey){
  if(["c","u"].includes(key.toLowerCase())){e.preventDefault();resetLine();renderTerminal();}
  return;
 }
 if(e.altKey)return;
 if(key==="Enter"){e.preventDefault();submitLine();return;}
 if(key==="Backspace"){if(linePos){line=line.slice(0,linePos-1)+line.slice(linePos);linePos--;}}
 else if(key==="Delete"){line=line.slice(0,linePos)+line.slice(linePos+1);}
 else if(key==="ArrowLeft")linePos=Math.max(0,linePos-1);
 else if(key==="ArrowRight")linePos=Math.min(line.length,linePos+1);
 else if(key==="Home")linePos=0;
 else if(key==="End")linePos=line.length;
 else if(key==="ArrowUp"){historyPos=Math.max(0,historyPos-1);line=history[historyPos]||"";linePos=line.length;}
 else if(key==="ArrowDown"){historyPos=Math.min(history.length,historyPos+1);line=history[historyPos]||"";linePos=line.length;}
 else if(Array.from(key).length===1){e.preventDefault();insertLine(key);return;}
 else return;
 e.preventDefault();renderTerminal();
}
function sendKeys(text){
 if(!active||!ready||sessionMode!=="shell")return;
 // Bound paste chunks to the existing transport message limit.
 for(let i=0;i<text.length;i+=512){
  if(!EE.emit("obs.console.action",{kind:"input",text:text.slice(i,i+512),raw:true})){ui("Input queue busy");break;}
 }
}
function terminalKey(e){
 if(!active||!ready||e.isComposing||e.metaKey)return;
 const key=e.key;
 // Keep normal browser paste and selection-copy shortcuts.
 if(e.ctrlKey&&(key.toLowerCase()==="v"||(key.toLowerCase()==="c"&&window.getSelection?.()?.toString())))return;
 if(e.ctrlKey&&e.shiftKey)return;
 if(sessionMode!=="shell"){diagnosticKey(e);return;}
 const controls={Enter:"\r",Backspace:"\x7f",Tab:e.shiftKey?"\x1b[Z":"\t",Escape:"\x1b",ArrowUp:"\x1b[A",ArrowDown:"\x1b[B",ArrowRight:"\x1b[C",ArrowLeft:"\x1b[D",Home:"\x1b[H",End:"\x1b[F",Delete:"\x1b[3~"};
 let bytes;
 if(e.ctrlKey&&/^[a-z]$/i.test(key))bytes=String.fromCharCode(key.toUpperCase().charCodeAt(0)-64);
 else if(e.ctrlKey&&key==="[")bytes="\x1b";
 else if(!e.ctrlKey&&Object.prototype.hasOwnProperty.call(controls,key))bytes=controls[key];
 else if(!e.ctrlKey&&Array.from(key).length===1)bytes=(e.altKey?"\x1b":"")+key;
 if(bytes!==undefined){e.preventDefault();sendKeys(bytes);}
}
function ui(next){state=next;q(".cc-status").textContent=next;q(".cc-close").disabled=!active;q(".cc-connect").hidden=active||!chosenMode;url.disabled=active;
 const shell=(active?sessionMode:chosenMode)==="shell";
 q(".cc-title").textContent=shell?"Linux shell (development)":"IRIS console";
 q(".cc-break").hidden=q(".cc-eof").hidden=!shell;keyboard.disabled=!ready;
 q(".cc-break").disabled=q(".cc-eof").disabled=!ready;
}
function send(m){const text=JSON.stringify(m);if(primary)return OBS_WS.send(text);if(!socket||socket.readyState!==1)return false;socket.send(text);return true;}
function close(note="Disconnected",notify=true){
 if(active&&notify)send({event:"console.close"});
 ++generation;clearTimeout(timer);timer=null;
 if(socket){const old=socket;socket=null;old.close();}
 active=ready=primary=false;resetLine();keyboard.value="";ui(note);renderTerminal();
}
function deadline(ms=8000){clearTimeout(timer);const token=generation;timer=setTimeout(()=>EE.emit("obs.console.native",{kind:"timeout",token}),ms);}
function open(){const m={event:"console.open",mode:sessionMode};
 if(!send(m)){close("Cannot open console",false);return;}deadline();}
function receive(m){
 if(!active||!m||typeof m.event!=="string")return;
 if(m.event==="console.opened"){ui(sessionMode==="shell"?"Connected — local shell":"Connected — IRIS");return;}
 if(m.event==="console.output"&&typeof m.text==="string"){append(m.text);return;}
 if(m.event==="console.ready"){clearTimeout(timer);ready=true;ui(sessionMode==="shell"?"Connected — local shell":"Connected — IRIS");renderTerminal();focusInput();}
 if(m.event==="console.closed"){append("\r\n[session closed]\r\n");close("Disconnected",false);}
 if(m.event==="console.error"){append("\r\n"+String(m.error)+"\r\n");close("Console unavailable");}
}
function connect(){
 if(!selected||!chosenMode)return;
 const manual=selected==="manual";
 if(!manual){
  const current=rows().rows.find(r=>r.key===selected&&canConsole(r)&&targetKey(r)===targetKey(node));
  if(!current){resetSelection("Server unavailable");drawTree();return;}
  if(chosenMode==="shell"&&!shellAvailable(current)){ui("Linux shell unavailable");return;}
  node=current;
 }
 if(manual&&chosenMode==="shell")return;
 sessionMode=chosenMode;
 ++generation;active=true;ready=false;history=[];resetLine();primary=!manual&&node.primary&&sessionMode!=="shell";clearOutput();ui("Connecting…");
 if(primary){if(OBS_WS.state().state!=="connected"){close("Primary not connected",false);return;}open();return;}
 try{
  const endpoint=new URL(manual?url.value.trim():node.target.url);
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
 if(e.kind==="node")chooseNode(e.row);
 if(e.kind==="manual")chooseManual();
 if(e.kind==="mode")chooseMode(e.mode);
 if(e.kind==="connect"&&!active)connect();
 if(e.kind==="close")close();
 if(e.kind==="input"&&active&&ready){
  if(sessionMode==="shell"){
   // PTY echo determines output, including no-echo sudo input. Never echo locally.
   const text=e.raw?e.text:e.text+"\r";
   if(!send({event:"console.input",text}))close("Send failed");
  }else{
   const text=e.text.trim();if(!text)return;
   if(history.at(-1)!==text){history.push(text);if(history.length>50)history.shift();}
   resetLine();ready=false;append("> "+text+"\r\n");ui(state);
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
q(".cc-direct").onclick=()=>EE.emit("obs.console.action",{kind:"manual"});
q(".cc-iris").onclick=()=>EE.emit("obs.console.action",{kind:"mode",mode:"diagnostic"});
q(".cc-shell").onclick=()=>EE.emit("obs.console.action",{kind:"mode",mode:"shell"});
q(".cc-connect").onclick=()=>EE.emit("obs.console.action",{kind:"connect"});
q(".cc-close").onclick=()=>EE.emit("obs.console.action",{kind:"close"});
q(".cc-clear").onclick=()=>{clearOutput();if(ready)focusInput();};
out.addEventListener("click",()=>{if(ready&&!window.getSelection?.()?.toString())focusInput();});
out.addEventListener("keydown",terminalKey);
keyboard.addEventListener("keydown",terminalKey);
keyboard.addEventListener("input",()=>{const text=keyboard.value;keyboard.value="";if(text){if(sessionMode==="shell")sendKeys(text);else insertLine(text);}});
function paste(e){if(!ready)return;const text=e.clipboardData?.getData("text/plain");if(typeof text==="string"){e.preventDefault();if(sessionMode==="shell")sendKeys(text.replace(/\r?\n/g,"\r"));else insertLine(text);}}
keyboard.addEventListener("paste",paste);out.addEventListener("paste",paste);
q(".cc-break").onclick=()=>EE.emit("obs.console.action",{kind:"input",text:"\x03",raw:true});
q(".cc-eof").onclick=()=>EE.emit("obs.console.action",{kind:"input",text:"\x04",raw:true});
window.addEventListener("pagehide",()=>close("Disconnected"),{once:true});
})();


