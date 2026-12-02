(function(){
"use strict";
const panel=inittab("db","Database");
panel.innerHTML=`<style>
.dbv10{height:100%;display:flex;flex-direction:column;gap:8px;padding:12px;font-size:var(--fs_panel)}
.dbv10 button,.dbv10 input,.dbv10 select,.dbv10 textarea{background:var(--muted);color:var(--text);border:1px solid var(--border);padding:6px;font:inherit}
.dbv10 .bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center}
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
</style><div class="dbv10"><div class="bar"><button data-op="toggle">Show target panel</button><button data-op="copy-right" hidden>Copy →</button><span class="status">Not connected</span></div><div class="work"><div class="pane primary"><strong>Source</strong><select class="server"></select><div class="bar"><button data-op="connect">Connect</button><button data-op="refresh">Refresh</button><span class="count"></span></div><div class="path">/</div><div class="tree"></div></div><div class="edit"><div class="bar"><button data-op="new">New</button><button data-op="upload">Upload JSON</button><input class="db-file" type="file" accept=".json,application/json" hidden><button data-op="save">Save</button><button data-op="delete">Delete</button><button data-op="reload">Reload document</button><button data-op="unload">Unload</button></div><input class="id" placeholder="/path/document"><textarea spellcheck="false" placeholder="Select a document in Source"></textarea></div><div class="pane transfer" hidden><strong>Target</strong><select class="server"></select><div class="bar"><button data-op="left-connect">Connect</button><button data-op="left-refresh">Refresh</button><span class="count"></span></div><div class="path">/</div><div class="tree"></div></div></div></div>`;
const q=s=>panel.querySelector(s),editor=q("textarea"),idBox=q(".id");
let selected=null,baseline="",busy=false;
const status=s=>q(".status").textContent=s;
const dirty=()=>editor.value!==baseline;
function guard(){return !dirty()||confirm("Discard unsaved changes?");}
function clear(){selected=null;idBox.value="";editor.value=baseline="";}
const item=id=>({id,title:id.split("/").pop(),type:"document"});
function draw(p){
 const ids=p.client?p.client.ids():[];
 if(p.pick!=="/"&&!ids.some(id=>id===p.pick||id.startsWith(p.pick+"/")))p.pick="/";
 p.tree.render(ids.map(item),p.pick);
 for(const id of ids)p.tree.markLoaded(id,p.client.loaded(id));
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
async function view(p,id,refresh=false){
 const c=need(p),start=performance.now(),doc=await c.get(id,refresh);
 if(p.client!==c)throw Error("Server disconnected");
 selected=id;idBox.value=id;editor.value=baseline=JSON.stringify(doc,null,2);status("Loaded "+id+" in "+Math.round(performance.now()-start)+" ms");
}
async function run(fn){
 if(busy)return;busy=true;
 try{await fn();}catch(e){status(String(e.message||e));}finally{busy=false;}
}
function detach(p){p.unsubscribe?.();p.unsubscribe=null;p.client=null;p.target=null;p.pick="/";draw(p);}
function refreshServers(){
 const targets=CORE_CONNECTION.servers();
 for(const p of [left,middle]){
  const previous=p.server.value;
  p.server.replaceChildren();
  const empty=document.createElement("option");empty.value="";empty.textContent="Select a known server";p.server.append(empty);
  for(const t of targets){const option=document.createElement("option");option.value=t.cid;option.textContent=(t.name||t.id||t.cid)+" · "+t.url;p.server.append(option);}
  p.server.value=targets.some(t=>t.cid===previous)?previous:"";
  if(p.target&&!targets.some(t=>t.cid===p.target.cid&&t.url===p.target.url)){detach(p);status("Server no longer available from Live List; reconnect to continue");}
 }
}
function need(p){if(!p.client)throw Error("Connect "+(p.primary?"Source":"Target")+" first");return p.client;}
async function connect(p){
 if(p.primary&&!guard())return;
 const target=CORE_CONNECTION.servers().find(t=>t.cid===p.server.value);
 if(!target)throw Error("Select a known server from About Live List");
 detach(p);if(p.primary)clear();
 p.target=target;const c=p.client=CORE_FFDB.open(target.url,target.mode);
 p.unsubscribe=c.subscribe(e=>{
  if(p.client!==c)return;
  if(e.type==="index"||e.type==="put"||e.type==="del")draw(p);else p.tree.markLoaded(e.id,c.loaded(e.id));
 });
 const start=performance.now();
 try{await c.index();}catch(e){if(p.client===c)detach(p);throw e;}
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
   const doc=await source.get(m.id,true);
   if(from.client!==source||to.client!==dest)throw Error("Server disconnected");
   if(!doc||typeof doc!=="object"||Array.isArray(doc)||doc._id!==m.id)throw Error("Invalid source document "+m.id);
   await dest.put(m.out,{...doc,_id:m.out});done++;
  }
 }catch(e){throw Error("Copied "+done+"/"+mapping.length+"; stopped: "+(e.message||e));}
 if(to.primary&&selected&&mapping.some(m=>m.out===selected))await view(middle,selected);
 status("Copied "+done+" document(s) to "+target);
}
function uploadDocs(data){
 let docs;
 if(Array.isArray(data))docs=data;
 else if(Array.isArray(data?.docs))docs=data.docs;
 else if(Array.isArray(data?.sections))docs=data.sections.flatMap(section=>section.docs||[]);
 else if(data&&typeof data._id==="string")docs=[data];
 else throw Error("Expected an FFDB document, document array or backup");
 const seen=new Set();
 for(const doc of docs){
  if(!doc||typeof doc!=="object"||Array.isArray(doc)||!validPath(doc._id)||doc._id==="/"||/[\\\\\x00:]/.test(doc._id))throw Error("Invalid FFDB document ID");
  if(seen.has(doc._id))throw Error("Duplicate ID: "+doc._id);
  seen.add(doc._id);
 }
 if(!docs.length)throw Error("No documents in file");
 return docs;
}
async function upload(file){
 const c=need(middle),target=middle.target;
 const docs=uploadDocs(JSON.parse(await file.text()));
 if(middle.client!==c)throw Error("Server disconnected");
 if(!guard())return;
 const ids=new Set(c.ids()),overwrites=docs.filter(doc=>ids.has(doc._id)).length;
 if(!confirm("Upload "+docs.length+" document(s) to "+(target.name||target.cid)+" ("+target.url+") using their _id paths?"+(overwrites?"\nOverwrite "+overwrites+" existing document(s).":"")))return;
 if(dirty())clear();
 let done=0;
 try{
  for(const doc of docs){
   if(middle.client!==c)throw Error("Server disconnected");
   status("Uploading "+(done+1)+"/"+docs.length+" "+doc._id);
   await c.put(doc._id,doc);done++;
  }
 }catch(e){throw Error("Uploaded "+done+"/"+docs.length+"; stopped: "+(e.message||e));}
 if(selected&&docs.some(doc=>doc._id===selected))await view(middle,selected);
 status("Uploaded "+done+" document(s) from "+file.name);
}
q(".db-file").addEventListener("change",event=>{
 const file=event.target.files[0];event.target.value="";
 if(file)run(()=>upload(file));
});
CORE_CONNECTION.subscribe(refreshServers);refreshServers();draw(left);draw(middle);
panel.querySelectorAll("[data-op]").forEach(b=>b.onclick=()=>run(async()=>{
 const op=b.dataset.op;
 if(op==="toggle"){const open=left.host.hidden;left.host.hidden=!open;q(".work").classList.toggle("transfer-open",open);q('[data-op="copy-right"]').hidden=!open;b.textContent=open?"Hide target panel":"Show target panel";return;}
 if(op==="left-connect")return connect(left);
 if(op==="connect")return connect(middle);
 if(op==="upload"){need(middle);q(".db-file").click();return;}
 if(op==="copy-right")return transfer(middle,left);
 if(op==="left-refresh"){await need(left).index(true);return;}
 const c=need(middle);
 if(op==="refresh"){await c.index(true);draw(middle);status("Index refreshed");}
 if(op==="new"&&guard()){clear();idBox.value="/new";editor.value=JSON.stringify({_id:"/new"},null,2);status("Edit ID and JSON, then Save");}
 if(op==="save"){const doc=JSON.parse(editor.value),id=idBox.value.trim();if(!validPath(id)||id==="/"||doc._id!==id)throw Error("Document _id must match a valid ID field");await c.put(id,doc);selected=id;middle.pick=id;baseline=editor.value;draw(middle);status("Saved "+id);}
 if(op==="delete"){if(!selected||!confirm("Delete "+selected+"?"))return;await c.del(selected);clear();middle.pick="/";draw(middle);status("Deleted");}
 if(op==="reload"&&selected&&guard())await view(middle,selected,true);
 if(op==="unload"&&selected&&guard()){c.unload(selected);clear();draw(middle);status("Unloaded from cache");}
}));
})();
