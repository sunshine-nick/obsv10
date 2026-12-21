(function(){
"use strict";
const panel=inittab("configuration","SF: Edit CONFIG");
panel.innerHTML=`<style>
.cfgv10{--editor-max:420px;--nested-max:760px;--path1:color-mix(in srgb,var(--bg2) 88%,#d98a42 12%);--path2:color-mix(in srgb,var(--bg2) 76%,#d98a42 24%);height:100%;display:grid;grid-template-columns:minmax(120px,16%) minmax(120px,var(--sf-mid-width,16%)) minmax(0,1fr);font-size:var(--fs_panel);min-height:0}
.cfgv10 nav{padding:12px 0 12px 12px;overflow:auto;min-height:0}
.cfgv10 .features{padding:12px 0 12px 8px;overflow:auto;min-width:0;min-height:0}
.cfgv10.active .features,.cfgv10.active .workspace{background:var(--path1)}
.cfgv10 .workspace{position:relative;min-width:0;min-height:0;overflow:hidden}
.cfgv10 .editor{position:absolute;left:0;top:0;width:max-content;max-width:min(var(--editor-max),calc(100% - 12px));max-height:calc(100% - 16px);min-width:min(270px,calc(100% - 12px));box-sizing:border-box;padding:12px 16px;overflow:auto;background:var(--path2);border-radius:0 6px 6px 0}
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
.cfgv10 .feature.selected{color:var(--acc3);font-weight:600;border-radius:8px 0 0 8px}
.cfgv10.active .features{border-radius:8px 0 0 8px}
.cfgv10.active .workspace{border-radius:0 10px 10px 0}
.cfgv10 .editor{border-radius:10px}
.cfgv10 .bridge{border-radius:0 5px 5px 0}
.cfgv10 .editor .field input:not([type=checkbox]),.cfgv10 .editor .field select,.cfgv10 .editor button{border-radius:6px}
.cfgv10{--path3:color-mix(in srgb,var(--bg2) 64%,#d98a42 36%)}
.cfgv10 .editor .featurehead{display:flex;align-items:center;justify-content:space-between;gap:8px 16px;flex-wrap:wrap;min-height:26px}
.cfgv10 .editor .featurehead h3{margin:0}
.cfgv10 .editor .featurehead label{display:flex;align-items:center;gap:8px;font-size:.85em}
.cfgv10 .editor.nested{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);padding:0;background:transparent;overflow:auto;align-items:start;gap:0;min-width:0}
.cfgv10 .editor.nested .master{background:var(--path2);border-radius:10px;padding:12px 0 12px 16px;min-width:0}
.cfgv10 .master .featurehead,.cfgv10 .master .field,.cfgv10 .master .section,.cfgv10 .master .note{margin-right:16px}
.cfgv10 .editor .itemrow{display:flex;align-items:center;gap:12px;padding:4px 12px 4px 4px;border-radius:6px 0 0 6px}
.cfgv10 .editor .itemrow button{flex:1;min-width:0;text-align:left;border:0;padding:5px 4px;overflow-wrap:anywhere}
.cfgv10 .itemrow.selected{background:var(--path3);color:var(--acc3)}
.cfgv10 .itemrow.selected button{color:var(--acc3);font-weight:600}
.cfgv10 .itemrow button:disabled{opacity:.45;cursor:default}
.cfgv10 .itemrow input{flex:none}
.cfgv10 .itemdetail{background:var(--path3);border-radius:10px;padding:12px 16px;min-width:0;box-sizing:border-box;align-self:start}
.cfgv10 .itemdetail:empty{display:none}
.cfgv10 .itemdetail .field{grid-template-columns:minmax(65px,1fr) minmax(70px,1fr);gap:8px}
.cfgv10 .itemdetail h3{overflow-wrap:anywhere}
.cfgv10 .editor.nested:not(.has-detail){grid-template-columns:minmax(0,1fr)}
.cfgv10 .editor.nested.has-detail{width:min(var(--nested-max),calc(100% - 12px));max-width:min(var(--nested-max),calc(100% - 12px))}
.cfgv10 .workspace{container-type:inline-size}
.cfgv10 .editor .field input,.cfgv10 .editor .field select{box-sizing:border-box;max-width:100%}
.cfgv10 .editor .note{overflow-wrap:anywhere;white-space:normal}
.cfgv10 .editor .field span{overflow-wrap:anywhere;min-width:0}
.cfgv10 .itemdetail .field{grid-template-columns:minmax(65px, .7fr) minmax(0,1.3fr)}
@container (max-width:650px){
 .cfgv10 .editor.nested.has-detail{grid-template-columns:minmax(0,1fr);gap:8px}
 .cfgv10 .itemdetail{margin-top:0!important}
 .cfgv10 .editor .field{grid-template-columns:minmax(0,1fr)}
}
@media(max-width:850px){
 .cfgv10{grid-template-columns:minmax(90px,15%) minmax(100px,18%) minmax(0,1fr)}
}
.cfgv10 .editor.nested .master .field{grid-template-columns:1fr}
</style><div class="cfgv10"><nav aria-label="Semantic Fabric"></nav><div class="features" aria-label="Features"></div><div class="workspace"><div class="bridge" hidden></div><div class="editor" aria-label="Feature editor"></div></div></div>`;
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
let draft=null,expectedDraft=null,expectedError="",chosen="",activeNode=null,selectedItem=null;
const drafts=new Map();
let selected="",signature="",inventory=[],inventoryRoot="",generation=0;
const canConfigure=r=>r.online&&!(r.platform==="hermes"&&!r.primary&&!r.remote)&&!(r.remote&&!r.url);
const sfTree=SF_TREE.create({host:nav,actions:[{id:"config",label:"Edit CORE configuration",when:canConfigure,handler:r=>{if(selected!==r.key)load(r.key);}}]});
const canonical=u=>{try{return new URL(u).href;}catch{return u||"";}};
const type=r=>String(r.type||"").toUpperCase();
const supported=r=>["HIRS","HERMES","S3","JANUS","JANUS32","APP"].includes(type(r));
const platform=r=>["HIRS","HERMES","APP"].includes(type(r))?"hermes":"janus32";
const match=(e,r)=>!!(e.cid&&r.cid===e.cid||e.id&&(r.id===e.id||r.via===e.id)||e.name&&r.name===e.name||e.url&&r.url&&canonical(e.url)===canonical(r.url));
function model(){
 const state=CORE_CONNECTION.state(),rootURL=canonical(state.url),connected=state.state==="connected";
 const live=CORE_CONNECTION.rows(),accessible=CORE_CONNECTION.servers(),expected=CORE_CONNECTION.expected();
 if(rootURL!==inventoryRoot){inventory=[];inventoryRoot=rootURL;signature="";drafts.clear();selected="";chosen="";selectedItem=null;activeNode=null;generation++;featurePane.replaceChildren();out.replaceChildren();bridge.hidden=true;}
 if(connected&&(expected.length||live.length))inventory=expected;
 const root=accessible.find(r=>canonical(r.url)===rootURL);
 const result=[];
 if(rootURL)result.push({key:"primary",name:root?.name||root?.id||"Primary server",online:connected,platform:root?platform(root):"hermes",primary:true});
 for(const e of inventory){
  if(!supported(e))continue;
  if(root&&(e.cid&&e.cid===root.cid||e.url&&canonical(e.url)===rootURL))continue;
  const online=connected&&e.enabled!==false&&live.some(r=>match(e,r)&&r.health==="present");
  result.push({key:"expected:"+(e.cid||e.id||e.name||e.url),name:e.name||e.id||e.cid,online,platform:platform(e),primary:false,url:accessible.find(t=>e.cid?t.cid===e.cid:match(e,t))?.url,remote:type(e)==="APP"});
 }
 // Include live Janus nodes even when inherited inventory lacks their entry.
 for(const r of live){
  if(!supported(r)||r.health!=="present"||r.relationship==="direct"&&r.transport==="colink"||root&&r.cid===root.cid||inventory.some(e=>match(e,r)))continue;
  const key="live:"+(r.cid||r.id||r.name);
  if(!result.some(e=>e.key===key))result.push({key,name:r.name||r.id||r.cid,online:connected,platform:platform(r),primary:false});
 }
 // The current inventory is the visible entry-server scope. It does not
 // carry a recursive per-parent EL yet; do not invent deeper ancestry.
 for(const node of result)if(!node.primary)node.parentKey="primary";
 for(const node of result)if(!canConfigure(node))node.hint=node.online?"CORE configuration endpoint not exposed":"Offline";
 return result;
}
function refresh(){
 const list=model(),next=JSON.stringify(list);
 if(next===signature)return;signature=next;
 if(selected&&!list.some(r=>r.key===selected&&canConfigure(r))){selected="";chosen="";selectedItem=null;activeNode=null;generation++;featurePane.replaceChildren();out.replaceChildren();bridge.hidden=true;}
 layout.classList.toggle("active",!!selected);sfTree.render(list,selected);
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
const featureLabel=key=>key==="identity"?"ID":key==="live_list"?"Expected List":key;
function featureList(){
 featurePane.replaceChildren();
 if(!draft)return;
 const items=[["identity","ID"],...Object.keys(draft.features).map(k=>[k,featureLabel(k)])];
 for(const [key,label] of items){
  const b=el("button",label,"feature"+(key===chosen?" selected":"")+(key!=="identity"&&!draft.features[key]?" offline":""));
  b.type="button";b.onclick=()=>{selectedItem=null;chosen=chosen===key?"":key;featureList();editor();positionEditor();};featurePane.append(b);
 }
}
const schemas={
 servers:{id:"",name:"",type:"APP",cid:"",mac:"",direction:"inbound",transport:"colink",url:"",enabled:false,policy:"direct"},
 devices:{name:"",cid:"",mac:"",type:"DRYAD",address:"",transport:"udp",enabled:false},
 policies:{id:"",transport:"",enabled:false,policy:"blocked"}
};
function listEditor(host,arr,kind){
 const head=el("div",undefined,"section");head.append(el("h4",kind==="servers"?"Expected servers":kind==="devices"?"Expected devices":"Policies"));
 const add=el("button","+ Add");add.onclick=()=>{const row={...schemas[kind]};arr.push(row);selectedItem={row,arr,kind};editor();};head.append(add);host.append(head);
 for(const row of arr){
  const line=el("div",undefined,"itemrow"+(selectedItem?.row===row?" selected":""));
  const button=el("button",row.name||row.id||"New entry");button.type="button";
  button.onclick=()=>{selectedItem=selectedItem?.row===row?null:{row,arr,kind};editor();};
  const toggle=el("input");toggle.type="checkbox";toggle.checked=row.enabled===true;toggle.setAttribute("aria-label","Enable "+(row.name||row.id||"entry"));
  toggle.onchange=()=>{row.enabled=toggle.checked;editor();};
  line.append(button,toggle);host.append(line);
 }
}
function itemEditor(host){
 if(!selectedItem)return;
 const {row,arr,kind}=selectedItem;
 if(!arr.includes(row)){selectedItem=null;return;}
 host.append(el("h3",row.name||row.id||"New entry"));
 if(kind==="servers"){
  for(const [k,v] of Object.entries(schemas.servers))if(!(k in row))row[k]=k==="direction"?"outbound":v;
 }
 for(const k of Object.keys({...schemas[kind],...row})){if(!["enabled","ingress","egress"].includes(k)&&k in row&&!(kind==="devices"&&["id","accepted"].includes(k)))field(host,row,k,k==="name"?"Name":k);}
 if(kind==="servers"){
  row.ingress??={enabled:true,filter:[]};
  row.egress??={enabled:false,filter:[]};
  field(host,row.ingress,"enabled","Ingress metrics");
  field(host,row.egress,"enabled","Egress metrics");
 }
 const del=el("button","Delete");del.onclick=()=>{if(confirm("Delete this draft entry?")){arr.splice(arr.indexOf(row),1);selectedItem=null;editor();}};host.append(del);
}
function alignDetail(){
 const row=out.querySelector(".itemrow.selected"),detail=out.querySelector(".itemdetail");
 if(!row||!detail||!detail.childElementCount)return;
 const master=out.querySelector(".master");
 detail.style.marginTop="0px";
 if(workspace.clientWidth<=650)return;
 const center=row.offsetTop+row.offsetHeight/2;
 detail.style.marginTop=Math.max(0,Math.min(center-detail.offsetHeight/2,Math.max(0,master.offsetHeight-detail.offsetHeight)))+"px";
}
function editor(){
 out.replaceChildren();out.classList.remove("nested","has-detail");bridge.hidden=true;if(!draft||!chosen)return;
 const nested=activeNode.platform==="hermes"&&draft.features[chosen]&&["live_list","orchestration"].includes(chosen);
 const host=nested?el("div",undefined,"master"):out;
 if(nested){out.classList.add("nested");out.append(host);}
 const header=el("div",undefined,"featurehead");header.append(el("h3",featureLabel(chosen)));host.append(header);
 if(chosen==="identity"){
  for(const k of Object.keys(draft.identity||{}))field(host,draft.identity,k,k,true);
  host.append(el("p","Identity reference; changes are not applied.","note"));return;
 }
 const enable=el("label"),input=el("input");input.type="checkbox";input.checked=draft.features[chosen];input.disabled=chosen==="live_list"||mandatory.has(chosen)||activeNode.platform!=="hermes";
 enable.append(el("span",mandatory.has(chosen)?"Mandatory":"Enabled"),input);input.onchange=()=>{draft.features[chosen]=input.checked;selectedItem=null;featureList();editor();};header.append(enable);
 if(!draft.features[chosen])return;
 const cfg=draft.config?.[chosen];
 if(activeNode.platform!=="hermes"){
  if(cfg)host.append(el("pre",JSON.stringify(cfg,null,2)));else host.append(el("p","No parameters in the current Janus32 reference."));
  host.append(el("p","Janus32 reference only; runtime refactoring follows Hermes.","note"));return;
 }
 if(cfg)for(const k of Object.keys(cfg)){if(chosen==="orchestration"&&k==="policies")continue;field(host,cfg,k,k,chosen==="live_list"&&k==="expected_document"||chosen==="ffdb"&&k==="directory");}
 if(chosen==="live_list"){
  if(expectedDraft){listEditor(host,expectedDraft.servers,"servers");listEditor(host,expectedDraft.devices,"devices");const save=el("button","Save and apply");save.disabled=!!pendingSave;save.onclick=saveExpected;host.append(save);host.append(el("p",saveStatus||"Metric switches and inbound acceptance changes apply immediately. Outbound server topology changes require a Hermes restart.","note"));}
  else host.append(el("p",expectedError||"Expected List unavailable."));
 }
 else if(chosen==="orchestration"&&Array.isArray(cfg?.policies))listEditor(host,cfg.policies,"policies");
 else if(!cfg)host.append(el("p","No additional parameters."));
 if(chosen!=="live_list")host.append(el("p","Draft only — not saved or applied.","note"));
 if(nested&&selectedItem){const detail=el("div",undefined,"itemdetail");itemEditor(detail);if(detail.childElementCount){out.classList.add("has-detail");out.append(detail);alignDetail();}}
 positionEditor();
}
async function load(key){
 const r=model().find(r=>r.key===key);if(!r||!canConfigure(r))return;
 selected=key;signature="";refresh();const request=++generation;featurePane.replaceChildren();out.replaceChildren();chosen="";selectedItem=null;activeNode=r;draft=null;expectedDraft=null;expectedError="";
 try{
  const definitions=await reference();if(request!==generation)return;
  if(drafts.has(key)){const d=drafts.get(key);draft=d.draft;expectedDraft=d.expectedDraft;expectedError=d.expectedError;}
  else{
   const raw=definitions.get(r.platform);
   if(r.platform==="hermes"){
    draft=r.remote?null:raw;
    const t=CORE_CONNECTION.servers().find(t=>canonical(t.url)===canonical(r.remote?r.url:OBS_WS.state().url));
    if(t)try{
     const c=CORE_FFDB.open(t.url,t.mode,OBS_WS);if(r.remote){const [identity,startup]=await Promise.all([c.get("/CORE/ID"),c.get("/CORE/Config/startup")]);if(request!==generation)return;if(!startup?.features||!startup?.config)throw Error("Invalid CORE startup document");draft={identity,features:startup.features,config:startup.config};}const data=await c.get(ID);
     if(request!==generation)return;
     if(!Array.isArray(data.devices)||data.servers!==undefined&&!Array.isArray(data.servers))throw Error("Invalid Expected List");
     expectedDraft={...data,servers:(data.servers||[]).map(e=>({...e,direction:e.direction||"outbound"})),devices:data.devices.map(d=>({...d,name:d.name||d.id||d.cid}))};
    }catch(e){if(request!==generation)return;expectedError=e.message||String(e);}
   }else{
    // Do not standardise Janus32 yet; show its existing sections where a feature owns them.
    const {identity,features,...sections}=raw;
    draft={identity,features:{...features,REG:true},config:sections};
   }
   if(request!==generation)return;
   drafts.set(key,{draft,expectedDraft,expectedError});
  }
  if(!draft)throw Error(expectedError||"No accessible CORE endpoint for "+r.name);
  featureList();
 }catch(e){if(request===generation){drafts.delete(key);out.textContent="CORE configuration unavailable: "+(e.message||e);}}
}
let pendingSave=null,saveStatus="";
async function saveExpected(){
 if(!expectedDraft||pendingSave)return;
 const request=String(Date.now())+"-"+Math.random().toString(36).slice(2);
 const data=JSON.parse(JSON.stringify(expectedDraft));
 if(activeNode?.remote){const key=selected, target=activeNode, current=expectedDraft;pendingSave={request,key,draft:current};saveStatus="Saving…";editor();try{const c=CORE_FFDB.open(target.url,"hermes",OBS_WS);await c.put(ID,data);Object.assign(current,await c.get(ID));saveStatus="Saved and applied on "+target.name;selectedItem=null;}catch(e){saveStatus=e.message||String(e);}finally{pendingSave=null;if(selected===key&&chosen==="live_list")editor();}return;}
 if(!OBS_WS.send(JSON.stringify({event:"inventory.save",request,data}))){saveStatus="Not connected";editor();return;}
 pendingSave={request,key:selected,draft:expectedDraft};
 saveStatus="Saving…";editor();
}
OBS_WS.subscribe(e=>{
 if(!pendingSave)return;
 if(e.kind==="state"&&e.state!=="connected"){pendingSave=null;saveStatus="Connection lost; save not confirmed.";if(chosen==="live_list")editor();return;}
 const m=e.message;
 if(e.kind!=="message"||m?.request!==pendingSave.request)return;
 if(m.event!=="inventory.saved"&&m.event!=="inventory.error")return;
 const p=pendingSave;pendingSave=null;
 if(m.event==="inventory.saved"){
   Object.assign(p.draft,m.data);
   saveStatus="Saved and applied on Hermes.";
   if(selected===p.key)selectedItem=null;
 }else saveStatus=m.error||"Save failed";
 if(selected===p.key&&chosen==="live_list")editor();
});
CORE_CONNECTION.subscribe(refresh);refresh();
})();

