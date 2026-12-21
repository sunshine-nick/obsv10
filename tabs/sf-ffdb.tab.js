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
.sffdb .actions{display:flex;flex-wrap:wrap;gap:6px;padding:8px 0}
.sffdb .actions button{background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:6px;font:inherit;padding:5px 8px;cursor:pointer}
.sffdb button:disabled{opacity:.45;cursor:default}
.sffdb .viewer{width:min(760px,100%);height:max-content}
.sffdb .json{width:100%;height:min(58vh,540px);min-height:180px;box-sizing:border-box;background:#fff;border:1px solid var(--border);border-radius:6px;overflow:hidden}
.sffdb .json[hidden],.sffdb .plain[hidden]{display:none}
.sffdb .plain{display:block;width:100%;height:min(58vh,540px);min-height:180px;resize:vertical;box-sizing:border-box;font:var(--fs_mono)/1.4 monospace;color:var(--text);background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:10px}
.sffdb .actions .josh-toggle.selected{background:var(--acc);color:white}
.sffdb .jsoneditor{border-color:var(--border)}
.sffdb .jsoneditor>.jsoneditor-menu{background:var(--acc);border-bottom-color:var(--acc)}
/* The dropdown uses the same class as the toolbar, but needs its own contrast. */
.sffdb .jsoneditor-contextmenu .jsoneditor-menu{background:#fff;border-color:#d3d3d3}
.sffdb .jsoneditor-contextmenu .jsoneditor-menu button{color:#222}
.sffdb .jsoneditor-contextmenu .jsoneditor-menu button:hover,.sffdb .jsoneditor-contextmenu .jsoneditor-menu button:focus{color:#111;background:#eee}
.sffdb .jsoneditor-contextmenu .jsoneditor-menu li button.jsoneditor-selected,.sffdb .jsoneditor-contextmenu .jsoneditor-menu li button.jsoneditor-selected:hover,.sffdb .jsoneditor-contextmenu .jsoneditor-menu li button.jsoneditor-selected:focus{color:#fff;background:var(--acc)}
.sffdb .feedback{font-size:.9em;overflow-wrap:anywhere;white-space:pre-wrap;margin:8px 0 0}
.sffdb .feedback:empty{display:none}
@media(max-width:850px){.sffdb{grid-template-columns:minmax(90px,18%) minmax(110px,29%) minmax(0,1fr)}}
</style><div class="sffdb"><nav aria-label="Semantic Fabric"></nav><div class="mid" aria-label="FFDB documents"><div class="status"></div><div class="docs"></div></div><div class="work">
<section class="viewer" hidden aria-label="FFDB document editor"><div class="head"><h3></h3><button class="close" type="button" aria-label="Close document">×</button></div><div class="actions"><button class="new" type="button">New</button><button class="copy" type="button">Copy</button><button class="recall" type="button">Recall</button><button class="save" type="button">Save</button><button class="download" type="button">Download</button><button class="reload" type="button">Reload</button><button class="delete" type="button">Delete</button><button class="josh-toggle" type="button" aria-pressed="false">JOSH</button></div><textarea class="plain" aria-label="Simple JSON editor" spellcheck="false" hidden></textarea><div class="json" aria-label="JOSH JSON editor" hidden></div><div class="feedback" aria-live="polite"></div></section></div></div>`;
const q=s=>panel.querySelector(s),layout=q(".sffdb"),status=q(".status"),viewer=q(".viewer"),heading=q(".viewer h3"),host=q(".json"),plain=q(".plain"),feedback=q(".feedback");
const snapshot=SF_TREE.createInventory(),supported=r=>r.primary||["HIRS","HERMES","APP","S3","JANUS","JANUS32"].includes(r.type);
const canBrowse=r=>r.online&&!!r.target?.url&&["hermes","janus"].includes(r.target.mode);
const sf=SF_TREE.create({host:q("nav"),actions:[{id:"ffdb",label:"Browse FFDB",when:canBrowse,handler:openNode}]});
const docs=IRIS_TREE.create({host:q(".docs"),showRoot:true,rootLabel:"FFDB",emptyText:"No documents",rootCommand:"root",onCommand:()=>pick({id:"/",type:"root"}),onSelect:pick});
let selected="",target=null,client=null,unsubscribe=null,docId="",pickId="/",scope="",signature="",generation=0,readGeneration=0,ready=false;
let baseline="",loaded=false,newDoc=false,busy=false,conflict=false,pendingChange=null;
let clipboard=null,draftFolder="/",draftTitle="New document",josh=null,hasText=false,switching=false;
function rows(){
 const snap=snapshot();
 return {rootURL:snap.rootURL,rows:snap.rows.filter(supported).map(r=>({...r,
  hint:canBrowse(r)?r.name:r.online?"FFDB endpoint not exposed":"Offline"}))};
}
function targetKey(t){return t?JSON.stringify([t.cid,t.url,t.mode]):"";}
const targetAvailable=t=>!!t&&rows().rows.some(r=>canBrowse(r)&&targetKey(r.target)===targetKey(t));
function text(){return hasText?(josh?josh.getText():plain.value):"";}
function releaseJosh(){
 if(!josh)return;
 const old=josh;josh=null;
 try{old.destroy();}catch(_){}
 host.replaceChildren();host.hidden=true;
}
function setText(value){
 hasText=!!value;
 if(!hasText){releaseJosh();plain.value="";host.hidden=plain.hidden=true;return;}
 if(josh)josh.setText(value);else plain.value=value;
 host.hidden=!josh;plain.hidden=!!josh;
}
async function toggleJosh(){
 if(switching||busy||!ready||!loaded||!hasText)return;
 if(josh){
  try{
   let value=josh.getText();
   try{value=JSON.stringify(JSON.parse(value),null,2);}catch(_){}
   releaseJosh();plain.value=value;sync();
  }
  catch(e){feedback.textContent=e.message||String(e);}
  return;
 }
 const g=generation,r=readGeneration;switching=true;sync();
 try{
  await ensureJosh();
  if(g!==generation||r!==readGeneration||!ready||!loaded||!hasText||busy)return;
  // Read the latest text after lazy-loading, including unsaved edits.
  const value=plain.value;let mode="preview";
  try{JSON.parse(value);}catch(_){mode="code";}
  host.hidden=false;
  try{
   josh=new JSONEditor(host,{mode,modes:["tree","form","view","code","text","preview"],mainMenuBar:true,navigationBar:true,statusBar:true,history:true,indentation:2,onChange:sync});
   josh.setText(value);
  }catch(e){releaseJosh();throw e;}
 }catch(e){if(g===generation&&r===readGeneration)feedback.textContent=e.message||String(e);}
 finally{switching=false;sync();}
}
function canonical(value){try{return JSON.stringify(JSON.parse(value));}catch(_){return value;}}
const dirty=()=>{try{return hasText&&canonical(text())!==canonical(baseline);}catch(_){return hasText;}};
const guard=()=>!dirty()||confirm("Discard unsaved document changes?");
function validPath(id){return typeof id==="string"&&id.startsWith("/")&&(id==="/"||id.split("/").slice(1).every(x=>x&&x!=="."&&x!==".."))&&!/[\\\x00-\x1f:]/.test(id);}
const subtree=(ids,prefix)=>ids.filter(id=>prefix==="/"||id===prefix||id.startsWith(prefix+"/"));
function sync(){
 q(".new").disabled=!ready||busy;
 q(".copy").disabled=!ready||busy||!loaded||newDoc;
 q(".recall").disabled=!ready||busy||!clipboard;
 q(".save").disabled=!ready||busy||!loaded||!dirty();
 q(".download").disabled=busy||!hasText;
 q(".reload").disabled=!ready||busy||!docId||newDoc;
 q(".delete").disabled=!ready||busy||!loaded||newDoc;
 q(".close").disabled=busy;
 host.inert=!ready||busy||!loaded;
 plain.readOnly=!ready||busy||!loaded;
 host.hidden=!hasText||!josh;plain.hidden=!hasText||!!josh;
 const button=q(".josh-toggle");button.disabled=switching||busy||!ready||!loaded||!hasText;
 button.classList.toggle("selected",!!josh);button.setAttribute("aria-pressed",String(!!josh));
 button.title=josh?"Return to simple JSON editor":"Open JOSH JSON editor";
}
function clearDocument(){
 readGeneration++;docId="";loaded=false;newDoc=false;conflict=false;pendingChange=null;setText("");baseline="";feedback.textContent="";
 viewer.hidden=!ready;heading.textContent=ready?pickId:"";
}
function closeDocument(){
 if(busy||!guard())return;
 pickId="/";clearDocument();if(ready)docs.patch({selected:pickId});sync();
}
function detach(preserve=false){
 generation++;ready=false;unsubscribe?.();unsubscribe=null;client=null;target=null;selected="";pickId="/";
 readGeneration++;
 if(preserve&&dirty()){feedback.textContent="Server unavailable — unsaved draft retained.";if(!newDoc)loaded=false;}
 else clearDocument();
 docs.render([],null);q(".docs").hidden=true;layout.classList.remove("active");status.textContent="";sync();
}
function refresh(){
 const s=rows();
 if(scope!==s.rootURL){scope=s.rootURL;signature="";detach(true);}
 const active=s.rows.find(r=>r.key===selected&&canBrowse(r));
 if(selected&&(!active||targetKey(active.target)!==targetKey(target))){detach(true);status.textContent="Server no longer available";}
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
 try{await fn(c,g);}catch(e){if(g===generation){const msg=e.message||String(e);status.textContent=msg;feedback.textContent=msg;}}
 finally{busy=false;sync();drainChange();}
}
function drainChange(){
 if(busy||!pendingChange)return;
 const e=pendingChange;pendingChange=null;
 if(e.g!==generation||e.id!==docId||newDoc)return;
 if(dirty()){conflict=true;feedback.textContent="Remote document changed — unsaved edits retained.";return;}
 if(e.type==="del"){pickId="/";clearDocument();draw();status.textContent="Document deleted remotely";sync();}
 else if(e.type==="put")showDocument(e.id);
}
async function openNode(row){
 if(busy)return;
 const current=rows().rows.find(r=>r.key===row.key&&canBrowse(r)&&targetKey(r.target)===targetKey(row.target));
 const preserveDraft=newDoc&&loaded&&hasText;
 if(!current||selected===current.key&&ready||!preserveDraft&&!guard())return;
 detach(preserveDraft);selected=current.key;target=current.target;signature="";refresh();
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
  ready=true;status.textContent="";draw();
  if(preserveDraft&&newDoc)moveDraft("/");else clearDocument();
  sync();
 }catch(e){if(request===generation){ready=false;unsubscribe?.();unsubscribe=null;client=null;status.textContent="FFDB unavailable: "+(e.message||e);sync();}}
}
function parentFolder(){
 if(pickId==="/"||client.ids().some(id=>id.startsWith(pickId+"/")))return pickId;
 return pickId.slice(0,pickId.lastIndexOf("/"))||"/";
}
function draftId(id){
 if(!validPath(id)||id==="/")throw Error("JSON document requires a valid _id");
 return (draftFolder==="/"?"":draftFolder)+"/"+id.split("/").pop();
}
function moveDraft(folder){
 draftFolder=folder;heading.textContent=draftTitle+" · "+draftFolder;viewer.hidden=false;
 try{
  const doc=JSON.parse(text()),id=draftId(doc._id);
  if(id!==doc._id)setText(JSON.stringify({...doc,_id:id},null,2));
 }catch(_){/* Invalid JSON remains untouched; Save validates it. */}
 feedback.textContent="Destination: "+draftFolder+" — not saved";sync();
}
function pick(item){
 if(busy||!ready||!client)return;
 if(newDoc){pickId=item.id;docs.patch({selected:pickId});moveDraft(parentFolder());return;}
 if(!guard())return;
 pickId=item.id;
 if(item.inferred||item.type==="root"){clearDocument();docs.patch({selected:pickId});sync();return;}
 showDocument(item.id);
}
async function showDocument(id){
 const c=client,request=++readGeneration,server=generation;
 if(!c||!ready)return;
 docId=pickId=id;newDoc=false;loaded=false;conflict=false;pendingChange=null;docs.patch({selected:id});heading.textContent=id;setText("");baseline="";feedback.textContent="Loading…";viewer.hidden=false;sync();
 try{
  const doc=await c.get(id);
  if(request!==readGeneration||server!==generation)return;
  setText(JSON.stringify(doc,null,2));baseline=text();loaded=true;feedback.textContent="";sync();
 }catch(e){if(request===readGeneration&&server===generation){feedback.textContent="Document unavailable: "+(e.message||e);sync();}}
}
function openDraft(doc,title){
 const folder=parentFolder();clearDocument();newDoc=true;loaded=true;draftTitle=title;draftFolder=folder;viewer.hidden=false;baseline="";
 setText(JSON.stringify({...doc,_id:draftId(doc._id)},null,2));moveDraft(folder);
}
q(".new").onclick=()=>{if(ready&&!busy&&guard())openDraft({_id:"/new"},"New document");};
q(".copy").onclick=()=>{
 if(!ready||busy||!loaded||newDoc)return;
 try{const doc=JSON.parse(text());if(!doc||typeof doc!=="object"||Array.isArray(doc)||doc._id!==docId)throw Error("Invalid document _id");clipboard=doc;feedback.textContent="Copied "+docId+" — select a destination and Recall";sync();}
 catch(e){feedback.textContent=e.message||String(e);}
};
q(".recall").onclick=()=>{if(ready&&!busy&&clipboard&&guard())openDraft(clipboard,"Recalled document");};
function parsedDocument(){
 const doc=JSON.parse(text()),id=doc?._id;
 if(!doc||typeof doc!=="object"||Array.isArray(doc)||!validPath(id)||id==="/")throw Error("JSON document requires a valid _id");
 if(newDoc)doc._id=draftId(id);
 else if(id!==docId)throw Error("Existing document _id cannot change; create a new document instead");
 return doc;
}
q(".save").onclick=()=>run(async(c,g)=>{
 if(!loaded||!dirty())return;
 const doc=parsedDocument(),id=doc._id;
 if(!activeClient(c,g))return;
 if((conflict||newDoc&&c.ids().includes(id))&&!confirm("Overwrite "+id+" on "+(target.name||target.cid)+"?"))return;
 await c.put(id,doc);
 if(!activeClient(c,g))return;
 docId=pickId=id;newDoc=false;loaded=true;conflict=false;setText(JSON.stringify(doc,null,2));baseline=text();heading.textContent=id;feedback.textContent="Saved";draw();
});
q(".delete").onclick=()=>run(async(c,g)=>{
 const id=docId;if(!id||newDoc||!loaded||!confirm("Delete "+id+" on "+(target.name||target.cid)+"?"))return;
 if(!activeClient(c,g))return;
 await c.del(id);if(!activeClient(c,g))return;
 pickId="/";clearDocument();draw();status.textContent="Deleted "+id;
});
q(".reload").onclick=()=>{if(!busy&&ready&&docId&&guard())showDocument(docId);};
q(".download").onclick=()=>{
 if(!hasText||busy)return;
 try{
  const doc=parsedDocument(),name=doc._id.split("/").pop(),blob=new Blob([JSON.stringify(doc,null,2)+"\n"],{type:"application/json"});
  const link=document.createElement("a"),uri=URL.createObjectURL(blob);link.href=uri;link.download=name.endsWith(".json")?name:name+".json";document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(uri),1000);
  feedback.textContent="Downloaded "+link.download;
 }catch(e){feedback.textContent=e.message||String(e);}
};
q(".close").onclick=closeDocument;
plain.oninput=sync;
q(".josh-toggle").onclick=toggleJosh;
CORE_CONNECTION.subscribe(refresh);refresh();sync();
})();

