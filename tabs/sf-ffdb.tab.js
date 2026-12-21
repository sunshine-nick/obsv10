(function(){
"use strict";
const panel=inittab("sf-ffdb","SF: Browse FFDB");
panel.innerHTML=`<style>
.sffdb{--path1:color-mix(in srgb,var(--bg2) 88%,#d98a42 12%);--path2:color-mix(in srgb,var(--bg2) 76%,#d98a42 24%);height:100%;min-height:0;display:grid;grid-template-columns:minmax(120px,16%) minmax(150px,var(--sf-mid-width,25%)) minmax(0,1fr);font-size:var(--fs_panel)}
.sffdb nav{padding:12px 0 12px 12px;overflow:auto;min-width:0;min-height:0}
.sffdb .mid{padding:12px 0 12px 8px;overflow:auto;min-width:0;min-height:0}
.sffdb.active .mid,.sffdb.active .work{background:var(--path1)}
.sffdb.active .mid{border-radius:8px 0 0 8px}
.sffdb.active .work{border-radius:0 10px 10px 0}
.sffdb .docs details{margin-left:10px;border-left:1px solid var(--border);padding-left:6px}
.sffdb .docs summary,.sffdb .docs button{cursor:pointer;padding:6px 8px;color:var(--text);font:inherit;text-align:left;overflow-wrap:anywhere}
.sffdb .docs button{display:block;width:100%;border:0;background:transparent}
.sffdb .docs .selected{background:var(--path2);color:var(--acc3);font-weight:600;border-radius:8px 0 0 8px}
.sffdb .docs button:hover,.sffdb .docs summary:hover{color:var(--acc3)}
.sffdb .status:empty{display:none}
.sffdb .status{padding:6px 8px;color:var(--text2);font-size:.9em;overflow-wrap:anywhere}
.sffdb .work{min-width:0;min-height:0;padding:8px 12px 8px 0;overflow:auto}
.sffdb .viewer{box-sizing:border-box;width:max-content;max-width:min(760px,100%);min-width:min(270px,100%);background:var(--path2);border-radius:10px;padding:12px 16px}
.sffdb .viewer[hidden]{display:none}
.sffdb .head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.sffdb h3{margin:0;font-size:1.05em;min-width:0;overflow-wrap:anywhere}
.sffdb .close{background:transparent;color:var(--text);border:1px solid var(--border);border-radius:5px;font:inherit;cursor:pointer;padding:0 7px}
.sffdb .tools,.sffdb .actions{display:flex;flex-wrap:wrap;gap:6px;padding:8px 0}
.sffdb .tools button,.sffdb .actions button,.sffdb .copy-panel button,.sffdb select{background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:6px;font:inherit;padding:5px 8px;cursor:pointer}
.sffdb button:disabled{opacity:.45;cursor:default}
.sffdb .tools[hidden],.sffdb .copy-panel[hidden]{display:none}
.sffdb .viewer{width:min(760px,100%);height:max-content}
.sffdb .json{display:block;width:100%;height:min(56vh,520px);min-height:120px;resize:vertical;box-sizing:border-box;font:var(--fs_mono)/1.4 monospace;color:var(--text);background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:10px}
.sffdb .feedback{font-size:.9em;overflow-wrap:anywhere;white-space:pre-wrap;margin:8px 0 0}
.sffdb .feedback:empty{display:none}
.sffdb .copy-panel{background:var(--path2);border-radius:10px;padding:12px 16px;max-width:420px}
.sffdb .copy-panel label{display:flex;flex-direction:column;gap:4px;margin-top:12px}
.sffdb .copy-panel select{width:100%;min-width:0}
@media(max-width:850px){.sffdb{grid-template-columns:minmax(90px,18%) minmax(110px,29%) minmax(0,1fr)}}
</style><div class="sffdb"><nav aria-label="Semantic Fabric"></nav><div class="mid" aria-label="FFDB documents"><div class="status"></div><div class="tools" hidden><button class="new" type="button">New</button><button class="upload" type="button">Upload</button><button class="copy" type="button">Copy</button><button class="refresh" type="button">Refresh</button><input class="file" type="file" accept=".json,application/json" hidden></div><div class="docs"></div></div><div class="work">
<section class="viewer" hidden aria-label="FFDB document editor"><div class="head"><h3></h3><button class="close" type="button" aria-label="Close document">×</button></div><div class="actions"><button class="save" type="button">Save</button><button class="reload" type="button">Reload</button><button class="delete" type="button">Delete</button></div><textarea class="json" aria-label="JSON document" spellcheck="false"></textarea><div class="feedback" aria-live="polite"></div></section>
<section class="copy-panel" hidden aria-label="Copy FFDB documents"><div class="head"><h3>Copy documents</h3><button class="copy-close close" type="button" aria-label="Close copy">×</button></div><p class="copy-source"></p><label>Target server<select class="copy-target"></select></label><label>Target folder<select class="copy-folder"></select></label><div class="actions"><button class="copy-go" type="button" disabled>Copy</button></div><div class="copy-status" aria-live="polite"></div></section></div></div>`;
const q=s=>panel.querySelector(s),layout=q(".sffdb"),status=q(".status"),viewer=q(".viewer"),heading=q(".viewer h3"),body=q(".json"),feedback=q(".feedback");
const snapshot=SF_TREE.createInventory(),supported=r=>r.primary||["HIRS","HERMES","APP","S3","JANUS","JANUS32"].includes(r.type);
const canBrowse=r=>r.online&&!!r.target?.url&&["hermes","janus"].includes(r.target.mode);
const sf=SF_TREE.create({host:q("nav"),actions:[{id:"ffdb",label:"Browse FFDB",when:canBrowse,handler:openNode}]});
const docs=IRIS_TREE.create({host:q(".docs"),showRoot:true,rootLabel:"FFDB",emptyText:"No documents",rootCommand:"root",onCommand:()=>pick({id:"/",type:"root"}),onSelect:pick});
let selected="",target=null,client=null,unsubscribe=null,docId="",pickId="/",scope="",signature="",generation=0,readGeneration=0,ready=false;
let baseline="",loaded=false,newDoc=false,busy=false,conflict=false,pendingChange=null;
let copyEpoch=0,copyTarget=null,copyClient=null,copyRows=[];
function rows(){
 const snap=snapshot();
 return {rootURL:snap.rootURL,rows:snap.rows.filter(supported).map(r=>({...r,
  hint:canBrowse(r)?r.name:r.online?"FFDB endpoint not exposed":"Offline"}))};
}
function targetKey(t){return t?JSON.stringify([t.cid,t.url,t.mode]):"";}
const targetAvailable=t=>!!t&&rows().rows.some(r=>canBrowse(r)&&targetKey(r.target)===targetKey(t));
const dirty=()=>!viewer.hidden&&body.value!==baseline;
const guard=()=>!dirty()||confirm("Discard unsaved document changes?");
function validPath(id){return typeof id==="string"&&id.startsWith("/")&&(id==="/"||id.split("/").slice(1).every(x=>x&&x!=="."&&x!==".."))&&!/[\\\x00-\x1f:]/.test(id);}
const subtree=(ids,prefix)=>ids.filter(id=>prefix==="/"||id===prefix||id.startsWith(prefix+"/"));
function sync(){
 q(".tools").hidden=!ready;
 for(const name of ["new","upload","copy","refresh"])q("."+name).disabled=!ready||busy;
 q(".save").disabled=!ready||busy||!loaded||!dirty();
 q(".reload").disabled=!ready||busy||!docId||newDoc;
 q(".delete").disabled=!ready||busy||!loaded||newDoc;
 q(".close").disabled=busy;
 body.readOnly=!ready||busy||!loaded;
 q(".copy-go").disabled=busy||!ready||!copyClient;
 q(".copy-target").disabled=busy;
 q(".copy-folder").disabled=busy||!copyClient;
 q(".copy-close").disabled=busy;
}
function closeCopy(){
 copyEpoch++;copyTarget=null;copyClient=null;q(".copy-panel").hidden=true;q(".copy-status").textContent="";sync();
}
function clearDocument(){
 readGeneration++;docId="";loaded=false;newDoc=false;conflict=false;pendingChange=null;viewer.hidden=true;heading.textContent="";body.value=baseline="";feedback.textContent="";
}
function closeDocument(){
 if(busy||!guard())return;
 clearDocument();pickId="/";if(ready)docs.patch({selected:pickId});sync();
}
function detach(preserve=false){
 generation++;ready=false;unsubscribe?.();unsubscribe=null;client=null;target=null;selected="";pickId="/";
 readGeneration++;closeCopy();
 if(preserve&&dirty()){feedback.textContent="Server unavailable — unsaved draft retained. Select a server to continue or copy the text.";loaded=false;}
 else clearDocument();
 docs.render([],null);q(".docs").hidden=true;layout.classList.remove("active");status.textContent="";sync();
}
function refresh(){
 const s=rows();
 if(scope!==s.rootURL){scope=s.rootURL;signature="";detach(true);}
 const active=s.rows.find(r=>r.key===selected&&canBrowse(r));
 if(selected&&(!active||targetKey(active.target)!==targetKey(target))){detach(true);status.textContent="Server no longer available";}
 if(copyTarget&&!targetAvailable(copyTarget)){copyEpoch++;copyTarget=null;copyClient=null;q(".copy-status").textContent="Target no longer available";sync();}
 const next=JSON.stringify(s.rows.map(r=>[r.key,r.name,r.parentKey,r.online,r.hint,targetKey(r.target),r.key===selected]));
 if(next!==signature){signature=next;sf.render(s.rows,selected);}
}
function draw(){
 if(!client||!ready)return;
 const ids=client.ids().filter(id=>validPath(id)&&id!=="/");
 if(pickId!=="/"&&!subtree(ids,pickId).length)pickId="/";
 docs.render(ids.map(id=>({id,title:id.split("/").pop(),type:"document"})),pickId);
 q(".docs").hidden=false;
}
function activeClient(c,g){return c===client&&g===generation&&ready&&targetAvailable(target);}
async function run(fn){
 if(busy||!ready||!client)return;
 const c=client,g=generation;busy=true;sync();
 try{await fn(c,g);}catch(e){if(g===generation){const msg=e.message||String(e);status.textContent=msg;if(!viewer.hidden)feedback.textContent=msg;if(!q(".copy-panel").hidden)q(".copy-status").textContent=msg;}}
 finally{busy=false;sync();drainChange();}
}
function drainChange(){
 if(busy||!pendingChange)return;
 const e=pendingChange;pendingChange=null;
 if(e.g!==generation||e.id!==docId||newDoc)return;
 if(dirty()){conflict=true;feedback.textContent="Remote document changed — unsaved edits retained.";return;}
 if(e.type==="del"){clearDocument();draw();status.textContent="Document deleted remotely";sync();}
 else if(e.type==="put")showDocument(e.id);
}
async function openNode(row){
 if(busy)return;
 const current=rows().rows.find(r=>r.key===row.key&&canBrowse(r)&&targetKey(r.target)===targetKey(row.target));
 if(!current||selected===current.key&&ready||!guard())return;
 detach();selected=current.key;target=current.target;signature="";refresh();
 layout.classList.add("active");status.textContent="Loading FFDB…";
 const request=generation;
 try{
  const c=client=CORE_FFDB.open(target.url,target.mode,OBS_WS);
  unsubscribe=c.subscribe(e=>{
   if(request!==generation||!ready)return;
   if(e.type==="index"||e.indexChanged||!e.remote&&["put","del"].includes(e.type))draw();
   if(e.remote&&docId&&e.id===docId){pendingChange={...e,g:request};drainChange();}
  });
  await c.index(true);
  if(request!==generation)return;
  ready=true;status.textContent="";draw();sync();
 }catch(e){if(request===generation){ready=false;unsubscribe?.();unsubscribe=null;client=null;status.textContent="FFDB unavailable: "+(e.message||e);sync();}}
}
function pick(item){
 if(busy||!ready||!client||!guard())return;
 closeCopy();pickId=item.id;
 if(item.inferred||item.type==="root"){clearDocument();docs.patch({selected:pickId});sync();return;}
 showDocument(item.id);
}
async function showDocument(id){
 const c=client,request=++readGeneration,server=generation;
 if(!c||!ready)return;
 docId=pickId=id;newDoc=false;loaded=false;conflict=false;pendingChange=null;docs.patch({selected:id});heading.textContent=id;body.value=baseline="";feedback.textContent="Loading…";viewer.hidden=false;sync();
 try{
  const doc=await c.get(id);
  if(request!==readGeneration||server!==generation)return;
  body.value=baseline=JSON.stringify(doc,null,2);loaded=true;feedback.textContent="";sync();
 }catch(e){if(request===readGeneration&&server===generation){feedback.textContent="Document unavailable: "+(e.message||e);sync();}}
}
function openDraft(doc){
 closeCopy();clearDocument();newDoc=true;loaded=true;heading.textContent="New document";viewer.hidden=false;body.value=JSON.stringify(doc,null,2);baseline="";feedback.textContent="Not saved";sync();
}
function parentFolder(){
 if(pickId==="/"||client.ids().some(id=>id.startsWith(pickId+"/")))return pickId;
 return pickId.slice(0,pickId.lastIndexOf("/"))||"/";
}
q(".new").onclick=()=>{if(!ready||busy||!guard())return;const folder=parentFolder();openDraft({_id:(folder==="/"?"":folder)+"/new"});};
q(".upload").onclick=()=>{if(ready&&!busy)q(".file").click();};
q(".file").onchange=e=>{
 const file=e.target.files[0];e.target.value="";
 if(!file)return;
 run(async(c,g)=>{
  const doc=JSON.parse(await file.text());
  if(!activeClient(c,g))return;
  if(!doc||typeof doc!=="object"||Array.isArray(doc)||!validPath(doc._id)||doc._id==="/")throw Error("JSON document requires a valid _id");
  if(guard())openDraft(doc);
 });
};
q(".save").onclick=()=>run(async(c,g)=>{
 if(!loaded||!dirty())return;
 const doc=JSON.parse(body.value),id=doc?._id;
 if(!doc||typeof doc!=="object"||Array.isArray(doc)||!validPath(id)||id==="/")throw Error("JSON document requires a valid _id");
 if(!newDoc&&id!==docId)throw Error("Existing document _id cannot change; create a new document instead");
 if(!activeClient(c,g))return;
 if((conflict||newDoc&&c.ids().includes(id))&&!confirm("Overwrite "+id+" on "+target.name+"?"))return;
 const text=body.value;await c.put(id,doc);
 if(!activeClient(c,g))return;
 docId=pickId=id;newDoc=false;loaded=true;conflict=false;baseline=text;heading.textContent=id;feedback.textContent="Saved";draw();
});
q(".delete").onclick=()=>run(async(c,g)=>{
 const id=docId;if(!id||newDoc||!loaded||!confirm("Delete "+id+" on "+target.name+"?"))return;
 if(!activeClient(c,g))return;
 await c.del(id);if(!activeClient(c,g))return;
 clearDocument();pickId="/";draw();status.textContent="Deleted "+id;
});
q(".reload").onclick=()=>{if(!busy&&ready&&docId&&guard())showDocument(docId);};
q(".refresh").onclick=()=>run(async(c,g)=>{
 await c.index(true);if(!activeClient(c,g))return;draw();status.textContent="Index refreshed";
});
q(".close").onclick=closeDocument;
body.oninput=sync;
function option(select,value,label){const node=document.createElement("option");node.value=value;node.textContent=label;select.append(node);}
q(".copy").onclick=()=>{
 if(!ready||busy||!guard())return;
 clearDocument();closeCopy();q(".copy-panel").hidden=false;
 q(".copy-source").textContent=(target.name||target.cid)+" · "+pickId;
 copyRows=rows().rows.filter(canBrowse);const select=q(".copy-target");select.replaceChildren();option(select,"","Select server");
 for(const row of copyRows)option(select,row.key,row.name);
 select.value="";q(".copy-folder").replaceChildren();sync();
};
q(".copy-close").onclick=()=>{if(!busy)closeCopy();};
q(".copy-target").onchange=async()=>{
 if(busy||!ready)return;
 const epoch=++copyEpoch,g=generation,key=q(".copy-target").value;
 copyTarget=null;copyClient=null;q(".copy-folder").replaceChildren();q(".copy-status").textContent="";
 const offered=copyRows.find(r=>r.key===key),current=rows().rows.find(r=>r.key===key&&canBrowse(r)&&targetKey(r.target)===targetKey(offered?.target));
 if(!current){sync();return;}
 copyTarget=current.target;q(".copy-status").textContent="Loading target…";sync();
 try{
  const c=CORE_FFDB.open(copyTarget.url,copyTarget.mode,OBS_WS),ids=await c.index(true);
  if(epoch!==copyEpoch||g!==generation||!targetAvailable(copyTarget))return;
  const folders=new Set(["/"]);
  for(const id of ids)if(validPath(id)){let parent=id.slice(0,id.lastIndexOf("/"));while(parent){folders.add(parent);parent=parent.slice(0,parent.lastIndexOf("/"));}}
  for(const folder of [...folders].sort())option(q(".copy-folder"),folder,folder);
  q(".copy-folder").value="/";copyClient=c;q(".copy-status").textContent="";sync();
 }catch(e){if(epoch===copyEpoch&&g===generation){q(".copy-status").textContent=e.message||String(e);sync();}}
};
q(".copy-go").onclick=()=>run(async(source,g)=>{
 const dest=copyClient,destination=copyTarget,epoch=copyEpoch,base=q(".copy-folder").value,prefix=pickId;
 const connected=()=>activeClient(source,g)&&epoch===copyEpoch&&dest===copyClient&&targetAvailable(destination);
 if(!dest||!connected()||!validPath(prefix)||!validPath(base))throw Error("Select an available target folder");
 const srcIds=subtree(source.ids(),prefix);if(!srcIds.length)throw Error("No documents selected");
 const root=base==="/"?"":base,leaf=prefix==="/"?"":prefix.split("/").pop();
 const mapping=srcIds.map(id=>({id,out:prefix==="/"?root+id:root+"/"+leaf+id.slice(prefix.length)}));
 if(mapping.some(m=>!validPath(m.out))||source===dest&&mapping.some(m=>srcIds.includes(m.out)))throw Error("Invalid or overlapping destination");
 const existing=new Set(dest.ids()),collisions=mapping.filter(m=>existing.has(m.out)).length;
 if(!confirm("Copy "+mapping.length+" document(s) to "+destination.name+" "+base+"?"+(collisions?"\nOverwrite "+collisions+" existing document(s).":"")))return;
 let done=0;
 try{
  for(const m of mapping){
   if(!connected())throw Error("Server disconnected");
   const doc=await source.get(m.id);if(!connected())throw Error("Server disconnected");
   if(!doc||typeof doc!=="object"||Array.isArray(doc)||doc._id!==m.id)throw Error("Invalid source document "+m.id);
   await dest.put(m.out,{...doc,_id:m.out});done++;
  }
 }catch(e){throw Error("Copied "+done+"/"+mapping.length+"; stopped: "+(e.message||e));}
 if(connected()){q(".copy-status").textContent="Copied "+done+" document(s)";draw();}
});
CORE_CONNECTION.subscribe(refresh);refresh();sync();
})();
