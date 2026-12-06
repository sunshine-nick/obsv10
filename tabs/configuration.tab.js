(function(){
"use strict";
const panel=inittab("configuration","Configuration");
panel.innerHTML=`<style>
.cfgv10{--path1:color-mix(in srgb,var(--bg2) 88%,#d98a42 12%);--path2:color-mix(in srgb,var(--bg2) 76%,#d98a42 24%);height:100%;display:grid;grid-template-columns:minmax(145px,19%) minmax(145px,19%) minmax(0,1fr);font-size:var(--fs_panel);min-height:0}
.cfgv10 nav{padding:12px 0 12px 12px;overflow:auto;min-height:0}
.cfgv10 .node{margin-bottom:8px}.cfgv10 .name{padding:4px 0}
.cfgv10 .page{display:block;width:100%;text-align:left;padding:5px 0 5px 20px;font:inherit;color:inherit;background:transparent;border:0;cursor:pointer}
.cfgv10 .offline{opacity:.42}.cfgv10 .page:disabled{cursor:default}
.cfgv10 .page.selected{background:var(--path1);border-radius:5px 0 0 5px;color:var(--text)}
.cfgv10 .features{padding:12px 0 12px 8px;overflow:auto;min-width:0;min-height:0}
.cfgv10.active .features,.cfgv10.active .workspace{background:var(--path1)}
.cfgv10 .workspace{position:relative;min-width:0;min-height:0;overflow:hidden}
.cfgv10 .editor{position:absolute;left:0;top:0;width:max-content;max-width:calc(100% - 12px);max-height:calc(100% - 16px);min-width:min(270px,calc(100% - 12px));box-sizing:border-box;padding:12px 16px;overflow:auto;background:var(--path2);border-radius:0 6px 6px 0}
.cfgv10 .editor:empty{display:none}
.cfgv10 .bridge{position:absolute;left:0;width:10px;background:var(--path2);pointer-events:none}
.cfgv10 .bridge[hidden]{display:none}
.cfgv10 .feature{display:block;width:100%;text-align:left;padding:6px 8px;font:inherit;color:inherit;background:transparent;border:0;cursor:pointer}
.cfgv10 .feature.offline{opacity:.42}.cfgv10 .feature.selected{background:var(--path2);color:var(--text);border-radius:5px 0 0 5px;opacity:1}.cfgv10 .feature.selected.offline{color:var(--text2)}
.cfgv10 .editor h3{margin:0 0 12px}.cfgv10 .editor p{color:var(--text2);font-size:.9em}
.cfgv10 .field{display:grid;grid-template-columns:minmax(120px,1fr) minmax(100px,1fr);align-items:center;gap:12px;padding:7px 0;border-bottom:1px solid var(--border)}
.cfgv10 .field input:not([type=checkbox]),.cfgv10 .field select{min-width:0;width:100%;font:inherit;color:var(--text);background:var(--bg2);border:1px solid var(--border);padding:5px}
.cfgv10 .editor button{font:inherit;color:var(--text);background:transparent;border:1px solid var(--border);padding:5px 9px;cursor:pointer}
.cfgv10 .editor input[type=checkbox]{accent-color:var(--acc3)}
.cfgv10 .editor details{padding:7px 0;border-bottom:1px solid var(--border)}.cfgv10 .editor summary{cursor:pointer}
.cfgv10 .editor pre{white-space:pre-wrap;overflow-wrap:anywhere}
.cfgv10 .editor .section{display:flex;justify-content:space-between;align-items:center;margin-top:16px}
.cfgv10 .editor .section h4{margin:0}
.cfgv10 .editor .note{font-size:.85em;color:var(--text2)}
.cfgv10 .page.selected,.cfgv10 .feature.selected{color:var(--acc3);font-weight:600;border-radius:8px 0 0 8px}
.cfgv10.active .features{border-radius:8px 0 0 8px}
.cfgv10.active .workspace{border-radius:0 10px 10px 0}
.cfgv10 .editor{border-radius:10px}
.cfgv10 .bridge{border-radius:0 5px 5px 0}
.cfgv10 .editor .field input:not([type=checkbox]),.cfgv10 .editor .field select,.cfgv10 .editor button{border-radius:6px}
</style><div class="cfgv10"><nav aria-label="Devices"></nav><div class="features" aria-label="Features"></div><div class="workspace"><div class="bridge" hidden></div><div class="editor" aria-label="Feature editor"></div></div></div>`;
const nav=panel.querySelector("nav"),featurePane=panel.querySelector(".features"),out=panel.querySelector(".editor");
const layout=panel.querySelector(".cfgv10"),workspace=panel.querySelector(".workspace"),bridge=panel.querySelector(".bridge");
function positionEditor(){
 const selectedFeature=featurePane.querySelector(".feature.selected");
 bridge.hidden=true;
 if(!selectedFeature||!out.childElementCount||!workspace.clientHeight){out.style.top="8px";return;}
 const bounds=workspace.getBoundingClientRect(),row=selectedFeature.getBoundingClientRect();
 const center=row.top+row.height/2-bounds.top;
 if(center<0||center>bounds.height){out.style.top=center<0?"8px":Math.max(8,bounds.height-out.offsetHeight-8)+"px";return;}
 const top=Math.max(8,Math.min(center-out.offsetHeight/2,bounds.height-out.offsetHeight-8));
 out.style.top=top+"px";
 bridge.style.top=Math.max(0,Math.min(center,top+out.offsetHeight/2)-row.height/2)+"px";
 bridge.style.height=Math.abs(center-(top+out.offsetHeight/2))+row.height+"px";
 bridge.hidden=false;
}
const resize=new ResizeObserver(positionEditor);resize.observe(workspace);resize.observe(out);
featurePane.addEventListener("scroll",positionEditor,{passive:true});
let draft=null,expectedDraft=null,expectedError="",chosen="",activeNode=null;
const drafts=new Map();
let selected="",signature="",inventory=[],inventoryRoot="",generation=0;
const canonical=u=>{try{return new URL(u).href;}catch{return u||"";}};
const type=r=>String(r.type||"").toUpperCase();
const supported=r=>["HIRS","HERMES","S3","JANUS","JANUS32"].includes(type(r));
const platform=r=>["HIRS","HERMES"].includes(type(r))?"hermes":"janus32";
const match=(e,r)=>!!(e.cid&&r.cid===e.cid||e.id&&(r.id===e.id||r.via===e.id)||e.name&&r.name===e.name||e.url&&r.url&&canonical(e.url)===canonical(r.url));
function model(){
 const state=CORE_CONNECTION.state(),rootURL=canonical(state.url),connected=state.state==="connected";
 const live=CORE_CONNECTION.rows(),accessible=CORE_CONNECTION.servers(),expected=CORE_CONNECTION.expected();
 if(rootURL!==inventoryRoot){inventory=[];inventoryRoot=rootURL;}
 if(connected&&(expected.length||live.length))inventory=expected;
 const root=accessible.find(r=>canonical(r.url)===rootURL);
 const result=[];
 if(rootURL)result.push({key:"primary",name:root?.name||root?.id||"Primary server",online:connected,platform:root?platform(root):"hermes",primary:true});
 for(const e of inventory){
  if(!supported(e))continue;
  if(root&&(e.cid&&e.cid===root.cid||e.url&&canonical(e.url)===rootURL))continue;
  const online=connected&&e.enabled!==false&&live.some(r=>match(e,r)&&r.health==="present");
  result.push({key:"expected:"+(e.cid||e.id||e.name||e.url),name:e.name||e.id||e.cid,online,platform:platform(e),primary:false});
 }
 // Include live Janus nodes even when inherited inventory lacks their entry.
 for(const r of live){
  if(!supported(r)||r.health!=="present"||r.relationship==="direct"&&r.transport==="colink"||root&&r.cid===root.cid||inventory.some(e=>match(e,r)))continue;
  const key="live:"+(r.cid||r.id||r.name);
  if(!result.some(e=>e.key===key))result.push({key,name:r.name||r.id||r.cid,online:connected,platform:platform(r),primary:false});
 }
 return result;
}
function refresh(){
 const list=model(),next=JSON.stringify(list);
 if(next===signature)return;signature=next;
 if(selected&&!list.some(r=>r.key===selected&&r.online)){selected="";generation++;featurePane.replaceChildren();out.replaceChildren();}
 layout.classList.toggle("active",!!selected);nav.replaceChildren();
 for(const r of list){
  const node=document.createElement("div");node.className="node"+(r.online?"":" offline");
  const name=document.createElement("div");name.className="name";name.textContent=r.name;
  const page=document.createElement("button");page.type="button";page.className="page"+(r.key===selected?" selected":"");page.textContent="CORE";page.disabled=!r.online||r.platform==="hermes"&&!r.primary;
  page.onclick=()=>load(r.key);node.append(name,page);nav.append(node);
 }
}
let referenceJob;
function reference(){
 if(globalThis.CORE_CONFIG_REFERENCE)return Promise.resolve(globalThis.CORE_CONFIG_REFERENCE);
 if(!referenceJob){
  const path=location.protocol==="file:"?"../corev10/CORE/config-reference.js":"./core/config-reference.js";
  referenceJob=require(path).then(()=>{if(!globalThis.CORE_CONFIG_REFERENCE)throw Error("CORE reference unavailable");return globalThis.CORE_CONFIG_REFERENCE;}).catch(e=>{referenceJob=null;throw e;});
 }
 return referenceJob;
}
const mandatory=new Set(["startup","REG","platform","scheduler"]);
const ID="/CORE/LL/expected";
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function field(host,obj,key,label=key,readonly=false){
 const wrap=el("label",undefined,"field"),name=el("span",label),value=obj[key];
 if(value!==null&&typeof value==="object"){wrap.append(name,el("pre",JSON.stringify(value,null,2)));host.append(wrap);return;}
 const input=el("input");
 if(typeof value==="boolean"){input.type="checkbox";input.checked=value;input.onchange=()=>{obj[key]=input.checked;};}
 else{input.type=typeof value==="number"?"number":"text";input.value=value??"";if(value===null)input.placeholder="auto";input.onchange=()=>{if(typeof value==="number"){if(input.value!==""&&Number.isFinite(input.valueAsNumber))obj[key]=input.valueAsNumber;else input.value=obj[key];}else obj[key]=input.value===""&&value===null?null:input.value;};}
 input.disabled=readonly;wrap.append(name,input);host.append(wrap);
}
function featureList(){
 featurePane.replaceChildren();
 if(!draft)return;
 const items=[["identity","ID"],...Object.keys(draft.features).map(k=>[k,k])];
 for(const [key,label] of items){
  const b=el("button",label,"feature"+(key===chosen?" selected":"")+(key!=="identity"&&!draft.features[key]?" offline":""));
  b.type="button";b.onclick=()=>{chosen=key;featureList();editor();positionEditor();};featurePane.append(b);
 }
}
function listEditor(host,arr,kind){
 const schemas={
  servers:{id:"",name:"",type:"HERMES",transport:"colink",url:"ws://",enabled:false,policy:"direct"},
  devices:{id:"",cid:"",mac:"",type:"JANUS",address:"",enabled:false,accepted:false},
  policies:{id:"",transport:"",enabled:false,policy:"blocked"}
 };
 const head=el("div",undefined,"section");head.append(el("h4",kind==="servers"?"Expected servers":kind==="devices"?"Expected devices":"Policies"));
 const add=el("button","+ Add");add.onclick=()=>{arr.push({...schemas[kind]});editor();out.querySelector("details:last-of-type")?.setAttribute("open","");};head.append(add);host.append(head);
 for(const [i,row] of arr.entries()){
  const details=el("details"),summary=el("summary",row.name||row.id||"New entry");details.append(summary);
  for(const k of Object.keys({...schemas[kind],...row})){if(!(k in row))continue;field(details,row,k);}
  const del=el("button","Delete");del.onclick=()=>{if(confirm("Delete this draft entry?")){arr.splice(i,1);editor();}};details.append(del);host.append(details);
 }
}
function editor(){
 out.replaceChildren();bridge.hidden=true;if(!draft||!chosen)return;
 out.append(el("h3",chosen==="identity"?"ID":chosen));
 if(chosen==="identity"){
  for(const k of Object.keys(draft.identity||{}))field(out,draft.identity,k,k,true);
  out.append(el("p","Identity reference; changes are not applied.","note"));return;
 }
 const enable=el("label",undefined,"field"),input=el("input");input.type="checkbox";input.checked=draft.features[chosen];input.disabled=mandatory.has(chosen)||activeNode.platform!=="hermes";
 enable.append(el("span",mandatory.has(chosen)?"Enabled (mandatory)":"Enabled"),input);input.onchange=()=>{draft.features[chosen]=input.checked;featureList();editor();};out.append(enable);
 if(!draft.features[chosen])return;
 const cfg=draft.config?.[chosen];
 if(activeNode.platform!=="hermes"){
  if(cfg)out.append(el("pre",JSON.stringify(cfg,null,2)));else out.append(el("p","No parameters in the current Janus32 reference."));
  out.append(el("p","Janus32 reference only; runtime refactoring follows Hermes.","note"));return;
 }
 if(cfg)for(const k of Object.keys(cfg)){if(chosen==="orchestration"&&k==="policies")continue;field(out,cfg,k,k,chosen==="live_list"&&k==="expected_document"||chosen==="ffdb"&&k==="directory");}
 if(chosen==="live_list"){
  if(expectedDraft){listEditor(out,expectedDraft.servers,"servers");listEditor(out,expectedDraft.devices,"devices");}
  else out.append(el("p",expectedError||"Expected List unavailable."));
 }
 else if(chosen==="orchestration"&&Array.isArray(cfg?.policies))listEditor(out,cfg.policies,"policies");
 else if(!cfg)out.append(el("p","No additional parameters."));
 out.append(el("p","Draft only — not saved or applied.","note"));
}
async function load(key){
 const r=model().find(r=>r.key===key);if(!r?.online||r.platform==="hermes"&&!r.primary)return;
 selected=key;signature="";refresh();const request=++generation;featurePane.replaceChildren();out.replaceChildren();chosen="";activeNode=r;draft=null;expectedDraft=null;expectedError="";
 try{
  const definitions=await reference();if(request!==generation)return;
  if(drafts.has(key)){const d=drafts.get(key);draft=d.draft;expectedDraft=d.expectedDraft;expectedError=d.expectedError;}
  else{
   const raw=definitions.get(r.platform);
   if(r.platform==="hermes"){
    draft=raw;
    const t=CORE_CONNECTION.servers().find(t=>canonical(t.url)===canonical(OBS_WS.state().url));
    if(t)try{
     const c=CORE_FFDB.open(t.url,t.mode,OBS_WS),data=await c.get(ID);
     if(request!==generation)return;
     if(!Array.isArray(data.devices)||data.servers!==undefined&&!Array.isArray(data.servers))throw Error("Invalid Expected List");
     expectedDraft={...data,servers:data.servers||[]};
    }catch(e){if(request!==generation)return;expectedError=e.message||String(e);}
   }else{
    // Do not standardise Janus32 yet; show its existing sections where a feature owns them.
    const {identity,features,...sections}=raw;
    draft={identity,features:{...features,REG:true},config:sections};
   }
   if(request!==generation)return;
   drafts.set(key,{draft,expectedDraft,expectedError});
  }
  featureList();
 }catch(e){if(request===generation)out.textContent="CORE configuration unavailable: "+(e.message||e);}
}
CORE_CONNECTION.subscribe(refresh);refresh();
})();
