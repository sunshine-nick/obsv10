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
.sffdb pre{font:var(--fs_mono) monospace;line-height:1.4;white-space:pre-wrap;overflow-wrap:anywhere;margin:12px 0 0}
@media(max-width:850px){.sffdb{grid-template-columns:minmax(90px,18%) minmax(110px,29%) minmax(0,1fr)}}
</style><div class="sffdb"><nav aria-label="Semantic Fabric"></nav><div class="mid" aria-label="FFDB documents"><div class="status"></div><div class="docs"></div></div><div class="work"><section class="viewer" hidden aria-label="Read-only document"><div class="head"><h3></h3><button class="close" type="button" aria-label="Close document">×</button></div><pre></pre></section></div></div>`;
const q=s=>panel.querySelector(s),layout=q(".sffdb"),status=q(".status"),viewer=q(".viewer"),heading=q("h3"),body=q("pre");
const snapshot=SF_TREE.createInventory(),supported=r=>r.primary||["HIRS","HERMES","APP","S3","JANUS","JANUS32"].includes(r.type);
const canBrowse=r=>r.online&&!!r.target?.url&&["hermes","janus"].includes(r.target.mode);
const sf=SF_TREE.create({host:q("nav"),actions:[{id:"ffdb",label:"Browse FFDB",when:canBrowse,handler:openNode}]});
const docs=IRIS_TREE.create({host:q(".docs"),showRoot:false,emptyText:"No documents",onSelect:pick});
let selected="",target=null,client=null,unsubscribe=null,docId="",scope="",signature="",generation=0,readGeneration=0,ready=false;
function rows(){
 const snap=snapshot();
 return {rootURL:snap.rootURL,rows:snap.rows.filter(supported).map(r=>({...r,
  hint:canBrowse(r)?r.name:r.online?"FFDB endpoint not exposed":"Offline"}))};
}
function targetKey(t){return t?JSON.stringify([t.cid,t.url,t.mode]):"";}
function closeDocument(){
 readGeneration++;docId="";viewer.hidden=true;heading.textContent="";body.textContent="";
 if(ready)docs.patch({selected:null});
}
function detach(){
 generation++;ready=false;unsubscribe?.();unsubscribe=null;client=null;target=null;selected="";
 closeDocument();docs.render([],null);q(".docs").hidden=true;layout.classList.remove("active");status.textContent="";
}
function refresh(){
 const s=rows();
 if(scope!==s.rootURL){scope=s.rootURL;signature="";detach();}
 const active=s.rows.find(r=>r.key===selected&&canBrowse(r));
 if(selected&&(!active||targetKey(active.target)!==targetKey(target))){detach();status.textContent="Server no longer available";}
 const next=JSON.stringify(s.rows.map(r=>[r.key,r.name,r.parentKey,r.online,r.hint,targetKey(r.target),r.key===selected]));
 if(next!==signature){signature=next;sf.render(s.rows,selected);}
}
function draw(){
 if(!client||!ready)return;
 const ids=client.ids().filter(id=>typeof id==="string"&&id.startsWith("/")&&id!=="/");
 if(docId&&!ids.includes(docId))closeDocument();
 docs.render(ids.map(id=>({id,title:id.split("/").pop(),type:"document"})),docId||null);
 status.textContent=ids.length?"": "No documents";
 q(".docs").hidden=!ids.length;
}
async function openNode(row){
 // A stale menu must not connect to a different or disconnected server.
 const current=rows().rows.find(r=>r.key===row.key&&canBrowse(r)&&targetKey(r.target)===targetKey(row.target));
 if(!current)return;
 if(selected===current.key&&ready)return;
 detach();selected=current.key;target=current.target;signature="";refresh();
 layout.classList.add("active");status.textContent="Loading FFDB…";
 const request=generation;
 try{
  const c=client=CORE_FFDB.open(target.url,target.mode,OBS_WS);
  unsubscribe=c.subscribe(e=>{
   if(request!==generation||!ready)return;
   if(e.type==="index"||e.indexChanged||!e.remote&&["put","del"].includes(e.type))draw();
   if(docId&&e.id===docId){if(e.type==="del")closeDocument();else if(e.type==="put")showDocument(docId);}
  });
  await c.index(true);
  if(request!==generation)return;
  ready=true;draw();
 }catch(e){if(request===generation){ready=false;unsubscribe?.();unsubscribe=null;client=null;status.textContent="FFDB unavailable: "+(e.message||e);}}
}
function pick(item){
 if(!ready||!client)return;
 if(item.inferred||item.type==="root"){closeDocument();docs.patch({selected:item.id});return;}
 if(item.id===docId){closeDocument();return;}
 showDocument(item.id);
}
async function showDocument(id){
 const c=client,request=++readGeneration,server=generation;
 if(!c||!ready)return;
 docId=id;docs.patch({selected:id});heading.textContent=id;body.textContent="Loading…";viewer.hidden=false;
 try{
  const doc=await c.get(id);
  if(request!==readGeneration||server!==generation)return;
  body.textContent=JSON.stringify(doc,null,2);
 }catch(e){if(request===readGeneration&&server===generation)body.textContent="Document unavailable: "+(e.message||e);}
}
q(".close").onclick=closeDocument;
CORE_CONNECTION.subscribe(refresh);refresh();
})();
