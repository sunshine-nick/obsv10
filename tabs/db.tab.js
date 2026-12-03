(function(){
"use strict";
const panel=inittab("db","Database");
panel.innerHTML=`<style>
.dbv10{height:100%;display:flex;flex-direction:column;gap:8px;padding:12px;font-size:var(--fs_panel)}
.dbv10 button,.dbv10 input,.dbv10 select,.dbv10 textarea{background:var(--muted);color:var(--text);border:1px solid var(--border);padding:6px;font:inherit}
.dbv10 .bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.dbv10 button[data-op="connect"],.dbv10 button[data-op="left-connect"]{background:#e58a22;color:#161616;border-color:#e58a22;font-weight:600;cursor:pointer}
.dbv10 button[data-op="connect"]:hover,.dbv10 button[data-op="left-connect"]:hover{background:#f5a33e}
.dbv10 .work{display:grid;grid-template-columns:minmax(180px,30%) 1fr;gap:10px;flex:1;min-height:0}
.dbv10 .tree{overflow:auto;border:1px solid var(--border);padding:8px}
.dbv10 .tree button{display:block;width:100%;text-align:left;border:0;background:transparent;cursor:pointer}
.dbv10 .tree details{padding-left:12px}.dbv10 .tree summary{cursor:pointer}
.dbv10 .tree .selected{background:var(--acc)}
.dbv10 .tree .loaded{color:#7edc91}
.dbv10 .edit{display:flex;flex-direction:column;gap:6px;min-height:0}
.dbv10 textarea{flex:1;resize:none;font-family:monospace;font-size:var(--fs_mono)}
.core-tree-menu{position:fixed;z-index:20;background:#222;padding:5px}.core-tree-menu button{display:block}
.dbv10 .work{grid-template-columns:minmax(180px,30%) minmax(0,1fr)}
.dbv10 .work.transfer-open{grid-template-columns:minmax(170px,22%) minmax(0,1fr) minmax(170px,22%)}
.dbv10 .pane{display:flex;flex-direction:column;gap:6px;min-width:0;min-height:0}
.dbv10 .pane[hidden]{display:none}
.dbv10 .pane .tree{flex:1;min-height:0}
.dbv10 .pane select{width:100%;min-width:0}
.dbv10 .path{overflow-wrap:anywhere;font-size:0.85em}
.dbv10 .tree .core-tree-root{font-weight:bold}
</style><div class="dbv10"><div class="bar"><button data-op="toggle">Show target panel</button><button data-op="copy-right" hidden>Copy →</button><span class="status">Not connected</span></div><div class="work"><div class="pane primary"><strong>Source</strong><select class="server" aria-label="FFDB server"></select><div class="bar"><button data-op="connect">Load index</button><button data-op="refresh">Refresh</button><span class="count"></span></div><div class="path">/</div><div class="tree"></div></div><div class="edit"><div class="bar"><button data-op="new">New</button><button data-op="upload">Upload JSON</button><input class="db-file" type="file" accept=".json,application/json" hidden><button data-op="save">Save</button><button data-op="delete">Delete</button><button data-op="reload">Reload document</button></div><input class="id" placeholder="/path/document"><textarea spellcheck="false" placeholder="Select a document in Source"></textarea></div><div class="pane transfer" hidden><strong>Target</strong><select class="server" aria-label="FFDB server"></select><div class="bar"><button data-op="left-connect">Load index</button><button data-op="left-refresh">Refresh</button><span class="count"></span></div><div class="path">/</div><div class="tree"></div></div></div></div>`;
const q=s=>panel.querySelector(s),editor=q("textarea"),idBox=q(".id");
let selected=null,baseline="",busy=false,pendingChange=null;
const status=s=>q(".status").textContent=s;
const dirty=()=>editor.value!==baseline;
function guard(){return !dirty()||confirm("Discard unsaved changes?");}
function clear(){pendingChange=null;selected=null;idBox.value="";editor.value=baseline="";}
const item=id=>({id,title:id.split("/").pop(),type:"document"});
function draw(p){
 const ids=p.client?p.client.ids():[];
 if(p.pick!=="/"&&!ids.some(id=>id===p.pick||id.startsWith(p.pick+"/")))p.pick="/";
 p.tree.render(ids.map(item),p.pick);
 p.host.querySelector(".count").textContent=ids.length+" documents";
 p.host.querySelector(".path").textContent=p.pick;
}
function makePane(selector,primary){
 const host=q(selector),p={host,primary,server:host.querySelector(".server"),client:null,target:null,unsubscribe:null,pick:"/"};
 p.tree=IRIS_TREE.create({host:host.querySelector(".tree"),root:"/",rootLabel:"FFDB",rootCommand:"root",onCommand:()=>run(()=>pick(p,{id:"/",type:"root"})),onSelect:i=>run(()=>pick(p,i))});
 return p;
}
const left=makePane(".transfer",false),middle=makePane(".primary",true);
async function pick(p,i){
 if(!p.client)throw Error("Connect first");
 if(p.primary&&!guard())return;
 p.pick=i.id;p.tree.patch({selected:p.pick});p.host.querySelector(".path").textContent=p.pick;
 if(!p.primary)return;
 if(i.inferred||i.type==="root"){clear();return;}
 await view(p,i.id);
}
async function view(p,id,automatic=false){
 const c=need(p),start=performance.now(),doc=await c.get(id);
 if(p.client!==c)throw Error("Server disconnected");
 if(automatic&&(selected!==id||dirty())){status("Remote document changed; unsaved edits retained");return;}
 selected=id;idBox.value=id;editor.value=baseline=JSON.stringify(doc,null,2);status("Loaded "+id+" in "+Math.round(performance.now()-start)+" ms");
}
async function run(fn){
 if(busy)return;busy=true;
 try{await fn();}catch(e){status(String(e.message||e));}finally{busy=false;drainChange();}
}
function drainChange(){
 if(busy||!pendingChange)return;
 const change=pendingChange;pendingChange=null;
 if(middle.client!==change.client||selected!==change.id)return;
 if(dirty()){status("Remote document changed; unsaved edits retained");return;}
 if(change.type==="del"){clear();status("Displayed document deleted remotely");return;}
 run(()=>view(middle,change.id,true));
}
function detach(p){p.unsubscribe?.();p.unsubscribe=null;p.client=null;p.target=null;p.pick="/";draw(p);}
function primaryTarget(){
 const s=OBS_WS.state();if(s.state!=='connected')return null;
 return CORE_CONNECTION.servers().find(t=>new URL(t.url).href===new URL(s.url).href)||null;
}
function refreshServers(){
 const targets=CORE_CONNECTION.servers();
 const root=primaryTarget();
 for(const p of [left,middle]){
  const previous=p.server.value;
  const signature=JSON.stringify(targets.map(t=>[t.cid,t.url,t.name,t.mode]));
  if(p.serverSignature!==signature){
   p.serverSignature=signature;
   p.server.replaceChildren();
   const empty=document.createElement("option");empty.value="";empty.textContent=targets.length?"Select server":"Connect in About";p.server.appendChild(empty);
   for(const t of targets){
    const option=document.createElement("option");option.value=t.cid;
    option.textContent=(t.name||t.cid)+" · "+t.url;
    p.server.appendChild(option);
   }
   p.server.value=targets.some(t=>t.cid===previous)?previous:(!previous&&!p.target&&root?root.cid:"");
  }
  if(p.target&&!targets.some(t=>t.cid===p.target.cid&&t.url===p.target.url)){
   detach(p);status("Server endpoint changed; reload index");
  }
 }
}
function need(p){if(!p.client)throw Error("Connect "+(p.primary?"Source":"Target")+" first");return p.client;}
async function connect(p){
 if(p.primary&&!guard())return;
 const target=CORE_CONNECTION.servers().find(t=>t.cid===p.server.value);
 if(!target)throw Error("Select an available "+(p.primary?"Source":"Target")+" server");
 detach(p);if(p.primary)clear();
 p.target=target;const c=p.client=CORE_FFDB.open(target.url,target.mode,OBS_WS);
 p.unsubscribe=c.subscribe(e=>{
  if(p.client!==c)return;
  if(e.type==="index"||(!e.remote&&(e.type==="put"||e.type==="del"))||e.indexChanged)draw(p);
  if(e.remote&&p.primary&&e.id===selected){pendingChange={client:c,id:e.id,type:e.type};drainChange();}
 });
 const start=performance.now();
 try{await c.index(true);}catch(e){if(p.client===c)detach(p);throw e;}
 if(p.client!==c)throw Error("Server disconnected");
 draw(p);status("Index loaded in "+Math.round(performance.now()-start)+" ms; no documents fetched");
}
function subtree(ids,path){return ids.filter(id=>path==="/"||id===path||id.startsWith(path+"/"));}
function validPath(path){return typeof path==="string"&&path.startsWith("/")&&(path==="/"||path.split("/").slice(1).every(x=>x&&x!=="."&&x!==".."));}
async function transfer(from,to){
 const source=need(from),dest=need(to);
 if(!guard())return;
 const prefix=from.pick,base=to.pick;
 if(!validPath(prefix)||!validPath(base))throw Error("Invalid transfer path");
 const srcIds=subtree(source.ids(),prefix);
 if(!srcIds.length)throw Error("No documents selected");
 // A selected destination folder receives the selected source node, with its descendants.
 // Selecting a document at destination is not a valid paste location.
 if(base!=="/"&&dest.ids().includes(base)&&!dest.ids().some(id=>id.startsWith(base+"/")))throw Error("Select a destination folder or FFDB root");
 const root=base==="/"?"":base;
 const leaf=prefix==="/"?"":prefix.slice(prefix.lastIndexOf("/")+1);
 const mapping=srcIds.map(id=>({id,out:prefix==="/"?root+id:root+"/"+leaf+id.slice(prefix.length)}));
 if(mapping.some(m=>!validPath(m.out)))throw Error("Invalid destination path");
 if(source===dest&&mapping.some(m=>srcIds.includes(m.out)))throw Error("Source and destination overlap");
 const existing=new Set(dest.ids()),collisions=mapping.filter(m=>existing.has(m.out)).length;
 const label=from.target.name||from.target.cid,target=to.target.name||to.target.cid;
 if(!confirm("Copy "+mapping.length+" document(s) from "+label+" "+prefix+" to "+target+" "+base+"?"+(collisions?"\nOverwrite "+collisions+" existing document(s).":"")))return;
 if(dirty())clear();
 let done=0;
 try{
  for(const m of mapping){
   if(from.client!==source||to.client!==dest)throw Error("Server disconnected");
   status("Copying "+(done+1)+"/"+mapping.length+" "+m.id);
   const doc=await source.get(m.id);
   if(from.client!==source||to.client!==dest)throw Error("Server disconnected");
   if(!doc||typeof doc!=="object"||Array.isArray(doc)||doc._id!==m.id)throw Error("Invalid source document "+m.id);
   await dest.put(m.out,{...doc,_id:m.out});done++;
  }
 }catch(e){throw Error("Copied "+done+"/"+mapping.length+"; stopped: "+(e.message||e));}
 if(to.primary&&selected&&mapping.some(m=>m.out===selected))await view(middle,selected);
 status("Copied "+done+" document(s) to "+target);
}
async function upload(file){
 const doc=JSON.parse(await file.text());
 if(!doc||typeof doc!=="object"||Array.isArray(doc)||!validPath(doc._id)||doc._id==="/"||/[\\\x00:]/.test(doc._id))throw Error("Select one JSON document with a valid _id");
 if(!guard())return;
 clear();
 idBox.value=doc._id;
 editor.value=JSON.stringify(doc,null,2);
 status("Loaded "+file.name+" into editor — not saved");
}
q(".db-file").addEventListener("change",event=>{
 const file=event.target.files[0];event.target.value="";
 if(file)run(()=>upload(file));
});
for(const p of [left,middle])p.server.addEventListener("change",()=>{
 if(busy || (p.primary&&!guard())){p.server.value=p.target?.cid||"";return;}
 detach(p);if(p.primary)clear();
 status("Server selected; Load index to connect");
});
CORE_CONNECTION.subscribe(refreshServers);refreshServers();draw(left);draw(middle);
panel.querySelectorAll("[data-op]").forEach(b=>b.onclick=()=>run(async()=>{
 const op=b.dataset.op;
 if(op==="toggle"){const open=left.host.hidden;left.host.hidden=!open;q(".work").classList.toggle("transfer-open",open);q('[data-op="copy-right"]').hidden=!open;b.textContent=open?"Hide target panel":"Show target panel";return;}
 if(op==="left-connect")return connect(left);
 if(op==="connect")return connect(middle);
 if(op==="upload"){q(".db-file").click();return;}
 if(op==="copy-right")return transfer(middle,left);
 if(op==="left-refresh"){await need(left).index(true);return;}
 const c=need(middle);
 if(op==="refresh"){if(!guard())return;await c.index(true);draw(middle);if(selected&&c.ids().includes(selected))await view(middle,selected);else{clear();status("Index refreshed");}}
 if(op==="new"&&guard()){clear();idBox.value="/new";editor.value=JSON.stringify({_id:"/new"},null,2);status("Edit ID and JSON, then Save");}
 if(op==="save"){const doc=JSON.parse(editor.value),id=idBox.value.trim();if(!validPath(id)||id==="/"||doc._id!==id)throw Error("Document _id must match a valid ID field");await c.put(id,doc);selected=id;middle.pick=id;baseline=editor.value;draw(middle);status("Saved "+id);}
 if(op==="delete"){if(!selected||!confirm("Delete "+selected+"?"))return;await c.del(selected);clear();middle.pick="/";draw(middle);status("Deleted");}
 if(op==="reload"&&selected&&guard())await view(middle,selected);
}));
})();
