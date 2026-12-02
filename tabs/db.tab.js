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
</style><div class="dbv10"><div class="bar"><select class="server" aria-label="Known FFDB server"></select><button data-op="connect">Connect</button><button data-op="refresh">Refresh index</button><span class="count"></span></div><div class="work"><div class="tree"></div><div class="edit"><div class="bar"><button data-op="new">New</button><button data-op="save">Save</button><button data-op="delete">Delete</button><button data-op="reload">Reload document</button><button data-op="unload">Unload</button></div><input class="id" placeholder="/path/document"><textarea spellcheck="false" placeholder="Select a document"></textarea></div></div><div class="status">Not connected</div></div>`;
const q=s=>panel.querySelector(s),editor=q("textarea"),idBox=q(".id"),server=q(".server");
let client=null,unsubscribe=null,selected=null,baseline="",busy=false;
const status=s=>q(".status").textContent=s;
const dirty=()=>editor.value!==baseline;
function guard(){return !dirty()||confirm("Discard unsaved changes?");}
function clear(){selected=null;idBox.value="";editor.value=baseline="";}
function draw(){const ids=client.ids();tree.render(ids.map(id=>({id,title:id.split("/").pop(),type:"document"})),selected);for(const id of ids)tree.markLoaded(id,client.loaded(id));q(".count").textContent=ids.length+" documents";}
const tree=IRIS_TREE.create({host:q(".tree"),root:"/",rootLabel:"FFDB",onSelect:item=>{if(item.inferred||item.type==="root")return;run(()=>select(item.id));}});
async function select(id,refresh=false){if(!guard())return;const start=performance.now();const doc=await client.get(id,refresh);selected=id;idBox.value=id;editor.value=baseline=JSON.stringify(doc,null,2);tree.patch({selected:id});status("Loaded "+id+" in "+Math.round(performance.now()-start)+" ms");}
async function run(fn){if(busy)return;busy=true;try{await fn();}catch(e){status(String(e.message||e));}finally{busy=false;}}
let activeTarget=null;
function refreshServers(){
 const previous=server.value,targets=CORE_CONNECTION.servers();
 server.replaceChildren();
 const empty=document.createElement("option");empty.value="";empty.textContent="Select a known server";server.append(empty);
 for(const target of targets){const option=document.createElement("option");option.value=target.cid;option.textContent=(target.name||target.id||target.cid)+" · "+(target.ip||target.address);server.append(option);}
 server.value=targets.some(t=>t.cid===previous)?previous:"";
 if(activeTarget&&!targets.some(t=>t.cid===activeTarget.cid&&t.url===activeTarget.url)){unsubscribe?.();client=null;activeTarget=null;status("Server no longer available from Live List; reconnect to continue");}
}
CORE_CONNECTION.subscribe(refreshServers);refreshServers();
panel.querySelectorAll("[data-op]").forEach(b=>b.onclick=()=>run(async()=>{
 const op=b.dataset.op;
 if(op==="connect"){
  if(!guard())return;
  const target=CORE_CONNECTION.servers().find(t=>t.cid===server.value);if(!target)throw Error("Select a known server from About Live List");
  unsubscribe?.();clear();activeTarget=target;client=CORE_FFDB.open(target.url,target.mode);
  unsubscribe=client.subscribe(e=>{if(e.type==="index"||e.type==="put"||e.type==="del")draw();else tree.markLoaded(e.id,client.loaded(e.id));});
  const t=performance.now();await client.index();draw();status("Index loaded in "+Math.round(performance.now()-t)+" ms; no documents fetched");return;
 }
 if(!client)throw Error("Connect first");
 if(op==="refresh"){await client.index(true);draw();status("Index refreshed");}
 if(op==="new"&&guard()){clear();idBox.value="/new";editor.value=JSON.stringify({_id:"/new"},null,2);status("Edit ID and JSON, then Save");}
 if(op==="save"){const doc=JSON.parse(editor.value);const id=idBox.value.trim();if(doc._id!==id)throw Error("Document _id must match ID field");await client.put(id,doc);selected=id;baseline=editor.value;draw();status("Saved "+id);}
 if(op==="delete"){if(!selected||!confirm("Delete "+selected+"?"))return;await client.del(selected);clear();draw();status("Deleted");}
 if(op==="reload"&&selected)await select(selected,true);
 if(op==="unload"&&selected&&guard()){client.unload(selected);clear();draw();status("Unloaded from cache");}
}));
})();
