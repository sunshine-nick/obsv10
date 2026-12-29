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
.cfgv10 .editor .startup-save{background:#913e19;border-color:#913e19;color:#fff}
.cfgv10 .editor .startup-save:not(:disabled):hover,.cfgv10 .editor .startup-save:active{border-color:var(--acc3)}
.cfgv10 .editor .startup-save:disabled{opacity:.55;cursor:default}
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
.cfgv10 .device-group{background:var(--path3);padding:8px 10px;margin:8px 0;border-radius:6px;min-width:0}
.cfgv10 .device-group h4{margin:0 0 6px;color:var(--acc3)}
.cfgv10 .device{padding:5px 0;border-bottom:1px solid var(--border)}
.cfgv10 .device:last-child{border:0}
.cfgv10 .device-line{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-size:.95em}
.cfgv10 .device-line .device-bv{padding:0;margin-left:8px;flex:1 1 125px}
.cfgv10 .device-bv:empty{display:none}
.cfgv10 .device-line input{max-width:5.5em;margin-left:auto;box-sizing:border-box;font:inherit;color:var(--text);background:var(--bg2);border:1px solid var(--border);border-radius:4px;padding:3px}
.cfgv10 .device-status{color:var(--text2);font-size:.85em}.cfgv10 .device-status.detected{color:#69bd79}
.cfgv10 .device-bv{font-size:.85em;color:var(--text2);padding:3px 0 0 16px}
.cfgv10 .device-rom{display:grid;grid-template-columns:minmax(65px,1fr) minmax(0,2.2fr) minmax(95px,1fr);gap:8px;align-items:center;font-size:.85em;padding:3px 0 0 16px}
.cfgv10 .device-rom>:last-child{text-align:right}
.cfgv10 .device-rom code{overflow-wrap:anywhere}.cfgv10 .device-rom .note{color:var(--text2)}
.cfgv10 .device-group .field{padding:4px 0}
.cfgv10 .editor:has(.device-group){width:min(740px,calc(100% - 12px));max-width:min(740px,calc(100% - 12px))}
.cfgv10 .device-acquisition{display:flex;align-items:center;gap:8px 20px;flex-wrap:wrap}
.cfgv10 .device-acquisition h4{flex:0 0 auto;margin:0 6px 0 0}
.cfgv10 .device-acquisition .field{display:flex;align-items:center;gap:10px;border:0;padding:0;flex:0 1 auto}
.cfgv10 .device-acquisition .field input:not([type=checkbox]){width:7em}
.cfgv10 .editor .device-hourly .field{display:grid;grid-template-columns:minmax(80px,1fr) minmax(0,2fr) auto;gap:8px}
.cfgv10 .device-hourly .field>:nth-child(2){grid-column:3;grid-row:1;justify-self:end}
.cfgv10 .device-hourly .field .device-bv{grid-column:2;grid-row:1;padding:0}
@container(max-width:440px){
 .cfgv10 .device-acquisition h4{flex:1 0 100%}
 .cfgv10 .device-line .device-bv{order:10;flex-basis:100%;margin-left:16px}
 .cfgv10 .device-rom{grid-template-columns:65px minmax(0,1fr);gap:3px 6px}
 .cfgv10 .device-rom>:last-child{grid-column:2;text-align:left}
}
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
 .cfgv10 .editor:has(.chart-defaults){width:min(740px,calc(100% - 12px));max-width:min(740px,calc(100% - 12px))}
 .cfgv10 .chart-defaults table{width:100%;border-collapse:collapse;font-size:.92em;margin:8px 0}
 .cfgv10 .chart-defaults td,.cfgv10 .chart-defaults th{padding:3px;text-align:left;white-space:nowrap}
 .cfgv10 .chart-defaults input:not([type=checkbox]){width:100%;min-width:55px;box-sizing:border-box}
 .cfgv10 .chart-defaults .axis-num{width:68px}
 .cfgv10 .chart-defaults h4{margin:12px 0 4px;color:var(--acc3)}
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
let egressGeneration=0;
let draft=null,expectedDraft=null,expectedError="",chosen="",activeNode=null,selectedItem=null;
const drafts=new Map();
let selected="",signature="",inventoryRoot="",generation=0,failedSelection="";
const inventorySnapshot=SF_TREE.createInventory();
const canConfigure=r=>r.online&&!!r.url;
const sfTree=SF_TREE.create({host:nav,actions:[{id:"config",label:"Edit CORE configuration",when:canConfigure,handler:r=>{if(selected!==r.key||failedSelection===r.key)load(r.key);}}]});
const canonical=u=>{try{return new URL(u).href;}catch{return u||"";}};
function model(){
 const {rootURL,rows}=inventorySnapshot();
 if(rootURL!==inventoryRoot){inventoryRoot=rootURL;signature="";drafts.clear();selected="";chosen="";selectedItem=null;activeNode=null;generation++;featurePane.replaceChildren();out.replaceChildren();bridge.hidden=true;}
 return rows.filter(r=>r.primary||["HIRS","HERMES","S3","JANUS","JANUS32","APP","DRYAD"].includes(r.type)&&!(r.source==="live"&&r.relationship==="direct"&&r.transport==="colink")).map(r=>{
  const platform=["HIRS","HERMES","APP"].includes(r.type)?"hermes":r.type==="DRYAD"?"dryad":"janus32";
  const node={key:r.key,name:r.name,online:r.online,platform,primary:r.primary,parentKey:r.parentKey,
   remote:platform==="hermes"&&!r.primary,url:r.target?.url,mode:r.target?.mode};
  if(!canConfigure(node))node.hint=node.online?"CORE configuration endpoint not exposed":"Offline";
  return node;
 });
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
const ID="/CORE/LL/expected",ENERGY_COST_CONFIG="/CORE/Config/energycost";
function el(tag,text,cls){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function field(host,obj,key,label=key,readonly=false,changed=null){
 const wrap=el("label",undefined,"field"),name=el("span",label),value=obj[key];
 if(value!==null&&typeof value==="object"){wrap.append(name,el("pre",JSON.stringify(value,null,2)));host.append(wrap);return wrap;}
 const input=el("input");
 if(typeof value==="boolean"){input.type="checkbox";input.checked=value;input.onchange=()=>{obj[key]=input.checked;changed?.();};}
 else{input.type=typeof value==="number"?"number":"text";input.value=value??"";if(typeof value==="number")input.step="any";if(value===null)input.placeholder="auto";input.onchange=()=>{if(typeof value==="number"){if(input.value!==""&&Number.isFinite(input.valueAsNumber))obj[key]=input.valueAsNumber;else input.value=obj[key];}else obj[key]=input.value===""&&value===null?null:input.value;};}
 input.disabled=readonly;wrap.append(name,input);host.append(wrap);return wrap;
}
const featureLabel=key=>key==="identity"?"ID":key==="sensors"&&activeNode?.platform==="dryad"?"Devices":key==="chart_defaults"?"Chart Defaults":key==="energycost"?"Energy Cost":key==="pid"?"PID":key==="relay"?"Relay":key==="rtdb_observer"?"RTDB Observer":key==="live_list"?"Expected List":key==="metric_egress"?"Metric Egress":key;
function featureList(){
 featurePane.replaceChildren();
 if(!draft)return;
 const keys=Object.keys(draft.features);if(draft.startup)for(const k of Object.keys(draft.config))if(!keys.includes(k))keys.push(k);
 const items=[["identity","ID"],...keys.map(k=>[k,featureLabel(k)]),...(activeNode.platform==="dryad"?[]:[["metric_egress","Metric Egress"]]),...(activeNode.platform==="hermes"&&!activeNode.remote?[["chart_defaults","Chart Defaults"]]:[])];
 for(const [key,label] of items){
  const b=el("button",label,"feature"+(key===chosen?" selected":"")+(key!=="identity"&&key!=="metric_egress"&&draft.features[key]===false?" offline":""));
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
 if(kind==="servers"||kind==="devices"){
  row.ingress??={enabled:true,filter:[]};
  const dirty=()=>{saveStatus="Unsaved metric switch — Save and apply.";const status=out.querySelector(".expected-save-status");if(status)status.textContent=saveStatus;};
  field(host,row.ingress,"enabled","Ingress metrics",false,dirty);
  // Dryad egress (intent) is not yet a supported device exchange feature.
  if(kind==="servers"){
   row.egress??={enabled:true,filter:[]};
   field(host,row.egress,"enabled","Egress metrics",false,dirty);
  }
  host.append(el("p","Use Save and apply in Expected List to commit this change.","note"));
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
function metricEgressEditor(host){
 const request=++egressGeneration,url=activeNode.url,key=selected;
 const status=el("p","Reading metric egress…","note");host.append(status);
 const valid=()=>request===egressGeneration&&key===selected&&chosen==="metric_egress";
 CORE_METRIC_EGRESS.get(url).then(result=>{
  if(!valid())return;
  let rows=result.rows.map(r=>({...r}));
  const defaults={...result.defaults},defaultChanges={},edits=new Map();
  const table=el("table");table.style.cssText="width:100%;border-collapse:collapse;font:var(--fs_panel) sans-serif";
  const head=el("tr");for(const label of ["MID","WS1","WS2"]){const th=el("th",label);th.style.textAlign=label==="MID"?"left":"center";head.append(th);}table.append(head);
  const all=el("tr");all.append(el("td","All / None"));const masters={},checks={parent:[],sparse:[]};

  for(const col of ["parent","sparse"]){
   const cell=el("td"),c=el("input");cell.style.textAlign="center";c.type="checkbox";c.setAttribute("aria-label","All "+col+" metrics");
   masters[col]=c;c.checked=defaults[col];c.onchange=()=>{defaultChanges[col]=c.checked;for(const r of rows)r[col]=c.checked;for(const x of checks[col])x.checked=c.checked;for(const [mid,edit] of edits){delete edit[col];if(!Object.hasOwn(edit,"parent")&&!Object.hasOwn(edit,"sparse"))edits.delete(mid);}};cell.append(c);all.append(cell);
  }table.append(all);
  const byMid=new Map(rows.map(r=>[r.mid,r])),shown=new Set();
  function line(row,indent){
   if(shown.has(row.mid))return;shown.add(row.mid);const tr=el("tr"),name=el("td",row.mid);name.style.cssText="padding:4px 2px;color:var(--acc3);overflow-wrap:anywhere;"+(indent?"padding-left:16px;border-left:1px solid var(--border);":"");tr.append(name);
   for(const col of ["parent","sparse"]){
    const cell=el("td"),c=el("input");cell.style.textAlign="center";c.type="checkbox";c.checked=row[col];c.setAttribute("aria-label",row.mid+" "+col);c.onchange=()=>{row[col]=c.checked;const edit=edits.get(row.mid)||{mid:row.mid};edit[col]=c.checked;edits.set(row.mid,edit);};checks[col].push(c);cell.append(c);tr.append(cell);
   }table.append(tr);
  }
  for(const group of rows.filter(r=>Array.isArray(r.members))){line(group,false);for(const member of group.members)if(byMid.has(member))line(byMid.get(member),true);}
  for(const row of rows)line(row,false);
  host.append(table);status.textContent=result.persistent?"Persistent egress configuration":"Runtime-only egress configuration";
  const save=el("button","Save and apply");host.append(save);
  save.onclick=async()=>{save.disabled=true;const values=[...edits.values()];status.textContent="Saving…";
   try{const response=await CORE_METRIC_EGRESS.set(url,values,defaultChanges);if(valid())status.textContent=response.persistent?"Saved and applied":"Applied until restart";}
   catch(e){if(valid())status.textContent=e.message||String(e);}
   finally{if(valid())save.disabled=false;}
  };
 }).catch(e=>{if(valid())status.textContent=e.message||String(e);});
}
function editor(){
 egressGeneration++;out.replaceChildren();out.classList.remove("nested","has-detail");bridge.hidden=true;if(!draft||!chosen)return;
 const nested=activeNode.platform==="hermes"&&draft.features[chosen]&&["live_list","orchestration"].includes(chosen);
 const host=nested?el("div",undefined,"master"):out;
 if(nested){out.classList.add("nested");out.append(host);}
 const header=el("div",undefined,"featurehead");header.append(el("h3",featureLabel(chosen)));host.append(header);
 if(chosen==="metric_egress"){metricEgressEditor(host);return;}
 if(chosen==="chart_defaults"){chartDefaultsEditor(host,header);positionEditor();return;}
 if(chosen==="identity"){
  for(const k of Object.keys(draft.identity||{}))field(host,draft.identity,k,k,true);
  host.append(el("p","Identity reference; changes are not applied.","note"));return;
 }
 if(chosen==="energycost"&&activeNode.platform==="hermes"){energyCostEditor(host,header);positionEditor();return;}
 if(draft.startup){startupEditor(host,header);positionEditor();return;}
 const enable=el("label"),input=el("input");input.type="checkbox";input.checked=draft.features[chosen];input.disabled=chosen==="live_list"||chosen==="ingress"||mandatory.has(chosen)||activeNode.platform!=="hermes";
 enable.append(el("span",mandatory.has(chosen)?"Mandatory":"Enabled"),input);input.onchange=()=>{draft.features[chosen]=input.checked;selectedItem=null;featureList();editor();};header.append(enable);
 if(chosen==="ingress"&&activeNode.platform==="hermes"){
  host.append(el("p","Ingress is a CORE feature. Control metric ingress per device or server in the Expected List.","note"));
  const go=el("button","Expected List");go.onclick=()=>{chosen="live_list";selectedItem=null;featureList();editor();positionEditor();};host.append(go);
  return;
 }
 if(!draft.features[chosen])return;
 const cfg=draft.config?.[chosen];
 if(activeNode.platform!=="hermes"){
  if(cfg)host.append(el("pre",JSON.stringify(cfg,null,2)));else host.append(el("p","No parameters in the current Janus32 reference."));
  host.append(el("p","Janus32 reference only; runtime refactoring follows Hermes.","note"));return;
 }
 if(cfg)for(const k of Object.keys(cfg)){if(chosen==="orchestration"&&k==="policies")continue;field(host,cfg,k,k,chosen==="live_list"&&k==="expected_document"||chosen==="ffdb"&&k==="directory");}
 if(chosen==="live_list"){
  if(expectedDraft){listEditor(host,expectedDraft.servers,"servers");listEditor(host,expectedDraft.devices,"devices");const save=el("button","Save and apply");save.disabled=!!pendingSave;save.onclick=saveExpected;host.append(save);host.append(el("p",saveStatus||"Metric switches and inbound acceptance changes apply immediately. Outbound server topology changes require a Hermes restart.","note expected-save-status"));}
  else host.append(el("p",expectedError||"Expected List unavailable."));
 }
 else if(chosen==="orchestration"&&Array.isArray(cfg?.policies))listEditor(host,cfg.policies,"policies");
 else if(!cfg)host.append(el("p","No additional parameters."));
 if(chosen!=="live_list")host.append(el("p","Draft only — not saved or applied.","note"));
 if(nested&&selectedItem){const detail=el("div",undefined,"itemdetail");itemEditor(detail);if(detail.childElementCount){out.classList.add("has-detail");out.append(detail);alignDetail();}}
 positionEditor();
}
// Two small installation-wide tables, stored on the primary Hermes FFDB.
async function chartDefaultsEditor(host,header){
 const api=window.NX.axisPolicy,body=el("div",undefined,"chart-defaults"),status=el("p","Loading…","note");
 host.append(body,status);
 const node=activeNode,loadingGeneration=generation;
 const current=()=>activeNode===node&&generation===loadingGeneration&&chosen==="chart_defaults"&&host.contains(body);
 try{await api.load(true);}catch(e){if(current())status.textContent=e.message||String(e);return;}
 if(!current())return;
 let model=api.get();
 const save=el("button","Save","startup-save");save.type="button";header.append(save);
 const restore=el("button","Restore defaults");restore.type="button";header.append(restore);
 function input(row,key,type){
  const n=el("input");n.type=type;
  if(type==="checkbox"){n.checked=row[key];n.onchange=()=>{row[key]=n.checked;draw();};}
  else{
   n.value=row[key]??"";if(type==="number"){n.step="any";n.className="axis-num";}
   n.oninput=()=>{row[key]=type==="number"?(n.value===""?null:n.valueAsNumber):n.value;};
  }
  return n;
 }
 function table(rows,fields,title,newRow){
  const head=el("div",undefined,"section");head.append(el("h4",title));const add=el("button","+ Add");add.type="button";add.onclick=()=>{rows.push({...newRow});draw();};head.append(add);body.append(head);
  const t=el("table"),tr=el("tr");
  for(const [,label] of fields)tr.append(el("th",label));tr.append(el("th",""));t.append(tr);
  for(const row of rows){
   const line=el("tr");
   for(const [key,label,type] of fields){
    const td=el("td"),n=input(row,key,type);
    n.setAttribute("aria-label",label+" "+(row.property||row.group||""));
    if(type==="number"&&row.autoRange===true)n.disabled=true;
    td.append(n);line.append(td);
   }
   const td=el("td"),remove=el("button","×");remove.type="button";remove.title="Remove row";remove.onclick=()=>{rows.splice(rows.indexOf(row),1);draw();};td.append(remove);line.append(td);t.append(line);
  }
  body.append(t);
 }
 function draw(){
  body.replaceChildren();
  table(model.units,[["group","Unit / group","text"],["autoRange","Auto","checkbox"],["min","Min","number"],["max","Max","number"],["dtick","Step","number"]],"Unit defaults",{group:"",autoRange:true,min:0,max:100,dtick:null});
  table(model.exceptions,[["property","BV.property","text"],["group","Axis group","text"]],"Property exceptions",{property:"",group:""});
 }
 restore.onclick=()=>{model=api.defaults();draw();status.textContent="Defaults restored in draft — save to apply.";};
 save.onclick=async()=>{
  save.disabled=true;status.textContent="Saving…";
  try{await api.save(model);if(current())status.textContent="Saved and applied to default charts.";}
  catch(e){if(current())status.textContent=e.message||String(e);}
  finally{save.disabled=false;}
 };
 draw();status.textContent="Exceptions select the axis group first. Unlisted units use automatic scaling.";
}
// Hermes energy-cost startup setting, separate from the reference-only drafts.
function energyCostEditor(host,header){
 const cfg=draft.config.energycost;
 if(!cfg){host.append(el("p","Energy Cost configuration unavailable on this server.","note"));return;}
 const enable=el("label"),check=el("input");check.type="checkbox";check.checked=draft.features.energycost;
 check.onchange=()=>{draft.features.energycost=check.checked;featureList();editor();};
 enable.append(el("span","Enabled"),check);header.append(enable);
 const save=el("button","Save","startup-save");save.type="button";header.append(save);
 const status=el("p","Permanent settings take effect after restart.","note");host.append(status);
 if(check.checked){
   for(const [key,label] of [["period_ms","Scan (ms)"],["usage_mid","Energy BV"],["price_mid","Price BV"],["power_mid","Power BV"]])field(host,cfg,key,label);
 }
 const node=activeNode,model=draft;
 save.onclick=async()=>{
   save.disabled=true;status.textContent="Saving…";
   const url=node.remote?node.url:OBS_WS.state().url,t=CORE_CONNECTION.servers().find(t=>canonical(t.url)===canonical(url));
   if(!t){status.textContent="Server connection unavailable.";save.disabled=false;return;}
   const doc={_id:ENERGY_COST_CONFIG,enabled:model.features.energycost,period_ms:cfg.period_ms,usage_mid:cfg.usage_mid,price_mid:cfg.price_mid,power_mid:cfg.power_mid};
   if(!Number.isInteger(doc.period_ms)||doc.period_ms<1000||doc.period_ms>60000||[doc.usage_mid,doc.price_mid,doc.power_mid].some(v=>typeof v!=="string"||!v.trim()||v.includes("/")||v==="energycost0"||v in Object.prototype)){status.textContent="Invalid scan period or BV name.";save.disabled=false;return;}
   const client=CORE_FFDB.open(t.url,t.mode,OBS_WS);
   try{
     await client.put(ENERGY_COST_CONFIG,doc);
     const stored=await client.get(ENERGY_COST_CONFIG);
     if(!stored||Object.keys(doc).some(k=>stored[k]!==doc[k]))throw Error("Save not confirmed by "+node.name);
     status.textContent="Saved — restart "+node.name+" to apply.";
   }catch(e){status.textContent=e.message||String(e);}
   finally{save.disabled=false;}
 };
}
// Generic permanent startup document editor; nested keys use flat path labels.
// Arrays and hardware-only pins are read-only.
function startupFields(host,obj,readonly=false,prefix=""){
 for(const [key,value] of Object.entries(obj)){
  const label=prefix?prefix+" : "+key:key;
  if(value&&typeof value==="object"&&!Array.isArray(value))startupFields(host,value,readonly,label);
  else field(host,obj,key,label,readonly);
 }
}
// Independently enabled device features retain their own storage sections.
const deviceFeatures=["relay","pid"];
// The descriptor is supplied by the device driver. No chip-specific rendering.
function devicesEditor(host,cfg,drivers){
 if(!drivers.length)host.append(el("p","No active driver descriptors available.","note"));
 const groups=new Map(),hourly=new Map(),claimed=new Set(),owners=new Set();
 for(const d of drivers){
  const key=d.bv||"Other devices";owners.add(d.feature||"sensors");
  if(!groups.has(key))groups.set(key,[]);groups.get(key).push(d);
  if(d.hourly?.key){if(!hourly.has(d.hourly.key))hourly.set(d.hourly.key,{name:key,fields:[]});const h=hourly.get(d.hourly.key);for(const f of d.hourly.fields||[])h.fields.push(f);}
 }
 for(const [name,list] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
  const group=el("section",undefined,"device-group");group.append(el("h4",name));host.append(group);
  for(const d of list){
   const row=el("div",undefined,"device"),line=el("div",undefined,"device-line");
   const owner=d.feature||"sensors",cfg=draft.config[owner]||{};
   const ready=d.status==="detected"||d.status==="ready";
   const status=el("span",ready?"●":"○","device-status "+(ready?"detected":""));status.title=d.status||"unknown";
   line.append(status,el("strong",d.chip),el("span",d.description||""));row.append(line);group.append(row);
   if(!ready)row.append(el("div",d.status||"Unknown status","device-bv"));
   const settings=Array.isArray(d.settings)?d.settings:[];
   const address=settings.find(s=>s.format==="hex"),roms=settings.find(s=>s.format==="roms");
   if(owner==="sensors")for(const s of settings)claimed.add(s.key);
   if(!roms&&d.properties?.length)line.append(el("span","BV: "+d.properties.join(", "),"device-bv"));
   if(address){
    const value=()=>cfg[address.key]??address.default;
    const hex=v=>typeof v==="number"?"0x"+v.toString(16).padStart(2,"0"):String(v??"");
    const input=el("input");input.type="text";input.value=hex(value());input.title=address.label||"Address";input.disabled=!(address.key in cfg);input.setAttribute?.("aria-label",d.chip+" "+(address.label||"Address"));
    const active=el("div",d.address!==undefined&&d.address!==value()?"In use: "+hex(d.address)+" · restart to apply":"","device-bv");
    input.onchange=()=>{const v=input.value.trim();if(/^(0x[0-9a-f]+|[0-9]+)$/i.test(v)){const n=Number(v);if(Number.isSafeInteger(n)&&n>=(address.min??0)&&n<=(address.max??255))cfg[address.key]=n;}
     input.value=hex(value());active.textContent=d.address!==undefined&&d.address!==value()?"In use: "+hex(d.address)+" · restart to apply":"";};
    line.append(input);row.append(active);
   }else if(d.bus)line.append(el("span",d.bus,"device-status"));
   if(roms){
    const saved=Array.isArray(cfg[roms.key])?cfg[roms.key]:[],detected=new Set(d.detected||[]),seen=new Set();
    const add=(property,rom)=>{if(seen.has(rom))return;seen.add(rom);const r=el("div",undefined,"device-rom"),found=detected.has(rom);r.append(el("span",property||"Unassigned"),el("code",rom),el("span",(!found?"Not detected":!saved.includes(rom)?"Uncommissioned":"●"),"device-status "+(found&&saved.includes(rom)?"detected":"")));row.append(r);};
    for(const i of d.instances||[])add(i.property,i.address);
    for(const rom of detected)add("Unassigned",rom);
    for(const rom of saved)add("Configured",rom);
    if(!seen.size)row.append(el("div","No probes","device-bv"));
   }
   const other=settings.filter(s=>s!==address&&s!==roms&&Object.prototype.hasOwnProperty.call(cfg,s.key));
   if(owner!=="sensors"&&drivers.filter(x=>(x.feature||"sensors")===owner).length===1)for(const key of Object.keys(cfg))if(!settings.some(s=>s.key===key))other.push({key,label:key});
   if(other.length){const detail=el("details"),label=el("summary","Settings");detail.append(label);for(const s of other)field(detail,cfg,s.key,s.label||s.key);row.append(detail);}
  }
 }
 // Newly enabled features may not have exported a descriptor until restart.
 for(const owner of deviceFeatures){
  if(draft.features[owner]!==true||owners.has(owner)||!draft.config[owner])continue;
  const group=el("section",undefined,"device-group");group.append(el("h4",featureLabel(owner)),el("p","Driver descriptor unavailable until startup.","note"));host.append(group);
  startupFields(group,draft.config[owner]);
 }
 const acquisition=el("section",undefined,"device-group device-acquisition");acquisition.append(el("h4","Acquisition"));
 for(const [key,label] of [["period_ms","Period (ms)"],["fast","FAST"]])if(key in cfg){field(acquisition,cfg,key,label);claimed.add(key);}
 if(acquisition.childElementCount>1)host.append(acquisition);
 if(cfg.hourly){const section=el("section",undefined,"device-group device-hourly");section.append(el("h4","Hourly averaging"));
  for(const [key,h] of [...hourly].sort((a,b)=>a[1].name.localeCompare(b[1].name))){if(!(key in cfg.hourly))continue;const item=field(section,cfg.hourly,key,h.name);if(h.fields.length)item.append(el("span",h.fields.map(f=>f[0]).join(", "),"device-bv"));}
  // Preserve settings for a driver which is currently unavailable.
  for(const key of Object.keys(cfg.hourly))if(!hourly.has(key))field(section,cfg.hourly,key,key);
  host.append(section);claimed.add("hourly");
 }
 // Future settings not described by a driver remain accessible, not silently lost.
 for(const key of Object.keys(cfg))if(!claimed.has(key))field(host,cfg,key);
}
function startupEditor(host,header){
 const cfg=draft.config[chosen],enabled=draft.features[chosen];
 if(enabled!==undefined){const label=el("label"),check=el("input");check.type="checkbox";check.checked=enabled;check.disabled=activeNode.platform!=="dryad"||!(deviceFeatures.includes(chosen)||chosen==="rtdb_observer");check.onchange=()=>{draft.features[chosen]=check.checked;featureList();};label.append(el("span","Enabled"),check);header.append(label);}
 if((cfg&&chosen!=="i2c")||(activeNode.platform==="dryad"&&chosen==="rtdb_observer")){
  // Keep the permanent save action above the scrollable parameter list.
  const save=el("button","Save","startup-save");save.type="button";header.append(save);
  const status=el("p","Permanent settings take effect after restart.","note");host.append(status);
  const node=activeNode,doc=draft.startup;
  save.onclick=async()=>{
   save.disabled=true;status.textContent="Saving…";
   const client=CORE_FFDB.open(node.url,node.mode,OBS_WS);
   const submitted=JSON.parse(JSON.stringify(doc));
   try{
    if(await client.put("/CORE/Config/startup",submitted)!==true)throw Error("Save not confirmed by "+node.name);
    const stored=await client.get("/CORE/Config/startup");
    if(JSON.stringify(stored)!==JSON.stringify(submitted))throw Error("Saved configuration differs from requested settings");
    status.textContent="Saved — restart "+node.name+" to apply.";
   }
   catch(e){status.textContent=e.message||String(e);}
   finally{client.close();save.disabled=false;}
  };
 }
 if(activeNode.platform==="dryad"&&(deviceFeatures.includes(chosen)||chosen==="rtdb_observer")){
  return; // Activation only; all device parameters live in Devices.
 }
 const drivers=(draft.drivers||[]).filter(d=>draft.features[d.feature||"sensors"]!==false);
 if(cfg&&activeNode.platform==="dryad"&&chosen==="sensors")devicesEditor(host,cfg,drivers);
 else if(cfg&&typeof cfg==="object")startupFields(host,cfg,chosen==="i2c");
 else if(!cfg)host.append(el("p","No additional parameters."));
}
async function load(key){
 const r=model().find(r=>r.key===key);if(!r||!canConfigure(r))return;
 failedSelection="";selected=key;signature="";refresh();const request=++generation;featurePane.replaceChildren();out.replaceChildren();chosen="";selectedItem=null;activeNode=r;draft=null;expectedDraft=null;expectedError="";
 try{
  if(r.platform==="dryad"){
   const client=CORE_FFDB.open(r.url,r.mode,OBS_WS);
   try{
    const identity=await client.get("/CORE/ID"),startup=await client.get("/CORE/Config/startup");
    if(request!==generation)return;
    if(!startup?.features||!startup?.config)throw Error("Invalid CORE startup document");
    const drivers=[];
    if(typeof client.list==="function"){
     const ids=await client.list("/CORE/Devices/");
     for(const id of ids){if(request!==generation)return;if(typeof id==="string"&&id.startsWith("/CORE/Devices/"))drivers.push(await client.get(id));}
    }
    if(request!==generation)return;
    draft={identity,features:startup.features,config:startup.config,startup,drivers};featureList();
   }finally{client.close();}
   return;
  }
  const definitions=await reference();if(request!==generation)return;
  if(drafts.has(key)){const d=drafts.get(key);draft=d.draft;expectedDraft=d.expectedDraft;expectedError=d.expectedError;}
  else{
   const raw=definitions.get(r.platform);
   if(r.platform==="hermes"){
    draft=r.remote?null:raw;
    const t=CORE_CONNECTION.servers().find(t=>canonical(t.url)===canonical(r.remote?r.url:OBS_WS.state().url));
    if(t)try{
     const c=CORE_FFDB.open(t.url,t.mode,OBS_WS);if(r.remote){const [identity,startup]=await Promise.all([c.get("/CORE/ID"),c.get("/CORE/Config/startup")]);if(request!==generation)return;if(!startup?.features||!startup?.config)throw Error("Invalid CORE startup document");draft={identity,features:startup.features,config:startup.config};}if(r.platform==="hermes"){
       try{const setting=await c.get(ENERGY_COST_CONFIG);if(request!==generation)return;if(setting&&typeof setting.enabled==="boolean"){draft.features.energycost=setting.enabled;draft.config.energycost={...raw.config.energycost,...setting};}else{delete draft.features.energycost;delete draft.config.energycost;}}
       catch(e){if(request!==generation)return;delete draft.features.energycost;delete draft.config.energycost;}
     }const data=await c.get(ID);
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
  if(!draft){draft={identity:{name:r.name},features:{},config:{}};out.textContent=expectedError||"CORE startup configuration unavailable.";}
  featureList();
 }catch(e){if(request===generation){drafts.delete(key);failedSelection=key;out.textContent="CORE configuration unavailable: "+(e.message||e);const retry=el("button","Retry");retry.type="button";retry.onclick=()=>load(key);out.append(retry);}}
}
let pendingSave=null,saveStatus="";
function remoteExpectedSave(url,request,data){
 const endpoint=canonical(url),shared=globalThis.OBS_SF_RTDB_CONNECTIONS?.get(endpoint);
 const message=JSON.stringify({event:"inventory.save",request,data});
 return new Promise((resolve,reject)=>{
  let socket=null,unsubscribe=null,finished=false;
  const timer=setTimeout(()=>finish(Error("Expected List save not confirmed")),6000);
  function finish(error,result){
   if(finished)return;finished=true;clearTimeout(timer);unsubscribe?.();
   if(socket){socket.onopen=socket.onmessage=socket.onerror=socket.onclose=null;socket.close();}
   if(error)reject(error);else resolve(result);
  }
  function receive(m){
   if(m?.request!==request)return;
   if(m.event==="inventory.error")finish(Error(m.error||"Save failed"));
   else if(m.event==="inventory.saved"){
    if(!Array.isArray(m.data?.devices)||!Array.isArray(m.data?.servers))finish(Error("Invalid Expected List acknowledgement"));
    else finish(null,m.data);
   }
  }
  function parse(raw){if(typeof raw==="string")try{receive(JSON.parse(raw));}catch(_){}}
  if(shared?.state().state==="connected"){
   unsubscribe=shared.subscribe(e=>{if(e.kind==="state"&&e.state!=="connected")finish(Error("Server disconnected"));else if(e.kind==="message"){if(e.message)receive(e.message);else parse(e.data??e.raw);}});
   if(!shared.send(message))finish(Error("Server disconnected"));
  }else{
   try{socket=new WebSocket(endpoint,"nexus-protocol");socket.onopen=()=>socket.send(message);socket.onmessage=e=>parse(e.data);socket.onerror=socket.onclose=()=>finish(Error("Server unavailable"));}
   catch(e){finish(e);}
  }
 });
}
async function saveExpected(){
 if(!expectedDraft||pendingSave)return;
 const request=String(Date.now())+"-"+Math.random().toString(36).slice(2);
 const data=JSON.parse(JSON.stringify(expectedDraft));
 if(activeNode?.remote){
  const key=selected,target=activeNode,current=expectedDraft;
  pendingSave={request,key,draft:current,remote:true};saveStatus="Saving…";editor();
  try{
   const saved=await remoteExpectedSave(target.url,request,data);
   Object.assign(current,saved);saveStatus="Saved and applied on "+target.name;
   if(selected===key)selectedItem=null;
  }catch(e){saveStatus=e.message||String(e);}
  finally{pendingSave=null;if(selected===key&&chosen==="live_list")editor();}
  return;
 }
 if(!OBS_WS.send(JSON.stringify({event:"inventory.save",request,data}))){saveStatus="Not connected";editor();return;}
 pendingSave={request,key:selected,draft:expectedDraft};
 saveStatus="Saving…";editor();
}
OBS_WS.subscribe(e=>{
 if(!pendingSave||pendingSave.remote)return;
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
