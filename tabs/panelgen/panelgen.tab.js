// Standalone PG: V9 NDD descriptor and design controls, V10 BV and FFDB bindings.
(function(){
"use strict";
const root=inittab("panelgen","Panel Generator"),PG=NX.NDD,db=NX.chartV10.db,GDD="/display/gdd/";
root.innerHTML=`<style>
.pg{height:100%;min-height:0;display:grid;grid-template-columns:minmax(320px,380px) minmax(0,1fr);gap:12px;padding:12px;box-sizing:border-box}
.pg-editor,.pg-preview{min-height:0;overflow:auto;background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:12px}
.pg-toolbar{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:8px}
.pg label{display:grid;grid-template-columns:1fr minmax(0,1fr);align-items:center;gap:8px;margin:5px 0}
.pg input,.pg select,.pg button{font:inherit;color:var(--text);background:var(--bg);border:1px solid var(--border);border-radius:5px;padding:5px;min-width:0}
.pg button{cursor:pointer;background:var(--acc)}
.pg details{margin:8px 0;border-top:1px solid var(--border);padding-top:6px}.pg summary{cursor:pointer;color:#ffae72}
.pg .pg-binding{display:block;width:100%;margin:5px 0}.pg .pg-binding-status{display:block;font-size:.85em;margin:4px 0;color:var(--text2,var(--text))}
.pg fieldset{border:1px solid var(--border);border-radius:5px;margin:6px 0;min-width:0}
.pg [data-preview]{max-width:100%;box-sizing:border-box}
.pg [data-status]{display:block;margin:8px 0}
@media(max-width:850px){.pg{display:flex;flex-direction:column;overflow:auto}.pg-editor,.pg-preview{flex:none}}
</style><div class="pg"><section class="pg-editor"><div class="pg-toolbar"><button data-new>New</button><select data-list aria-label="Named panels"></select><button data-open>Open</button><button data-save>Save panel</button></div><div data-form></div><small data-status role="status"></small></section><section class="pg-preview"><h3>Preview</h3><div data-preview></div></section></div>`;
const q=s=>root.querySelector(s),form=q("[data-form]"),host=q("[data-preview]"),status=s=>q("[data-status]").textContent=s;
let doc=PG.fresh(),ref="",turn=0,instance=PG.create({element:host,descriptor:doc});
const scope=()=>{const t=CORE_CONNECTION.primary();return t?JSON.stringify([t.cid,t.url]):"";};
let server=scope(),syncBindings=()=>{};
const copy=v=>JSON.parse(JSON.stringify(v));
const slug=s=>String(s||"").trim().replace(/[^a-zA-Z0-9_.-]/g,"_");
function preview(){host.style.width=doc.design.width+"px";host.style.height=doc.design.height+"px";instance.update(doc);instance.resize();}
function field(parent,name,value,change,type="text",opts={}){
 const row=document.createElement("label"),label=document.createElement("span"),input=document.createElement(type==="select"?"select":"input");
 label.textContent=name;row.append(label,input);parent.append(row);
 if(type==="select"){for(const [v,t] of opts.options||[])input.add(new Option(t,v));}
 else{input.type=type;if(opts.min!=null)input.min=opts.min;if(opts.max!=null)input.max=opts.max;if(opts.step!=null)input.step=opts.step;}
 if(type==="checkbox")input.checked=Boolean(value);else input.value=value??"";
 input.onchange=()=>{change(type==="checkbox"?input.checked:type==="number"?Number(input.value):input.value);preview();};
 return input;
}
function section(name,open=false){const e=document.createElement("details"),s=document.createElement("summary");s.textContent=name;e.append(s);e.open=open;form.append(e);return e;}
function button(parent,label,fn){const b=document.createElement("button");b.type="button";b.textContent=label;b.onclick=fn;parent.append(b);return b;}
function render(){
 form.replaceChildren();const d=doc.design={...PG.fresh().design,...doc.design};
 const basics=section("Panel",true);field(basics,"Name",doc.name,v=>doc.name=v);field(basics,"Title",doc.title,v=>doc.title=v);
 const fields=section("Readings",true),addSelect=document.createElement("select"),hint=document.createElement("small"),rows=document.createElement("div");
 addSelect.className="pg-binding";addSelect.setAttribute("aria-label","Add RTDB BV.property");
 hint.className="pg-binding-status";fields.append(addSelect,hint,rows);
 const pair=f=>f.mid&&f.key?JSON.stringify([f.mid,f.key]):"";
 let signature="";
 function fillSelect(select,current,available,placeholder){
  const wanted=available.filter(b=>!doc.items.some(f=>pair(f)===b.id&&b.id!==current));
  const options=[new Option(placeholder,""),...wanted.map(b=>new Option(b.label,b.id))];
  if(current&&!wanted.some(b=>b.id===current)){
   const [mid,key]=JSON.parse(current);options.push(new Option(PG.label(mid,key)+" (not live)",current));
  }
  select.replaceChildren(...options);select.value=current;
  select.disabled=!current&&!wanted.length;
 }
 function sync(force=false){
  const available=PG.bindings(),next=JSON.stringify(available.map(b=>b.id));
  if(!force&&next===signature)return;
  signature=next;
  fillSelect(addSelect,"",available,"+ Add RTDB BV.property…");
  hint.textContent=!available.length?"Waiting for numeric or Boolean properties in the OBS live RTDB.":addSelect.disabled?"All available properties are assigned.":available.length+" live RTDB properties";
  for(const select of rows.querySelectorAll("select[data-binding-index]")){
   fillSelect(select,pair(doc.items[Number(select.dataset.bindingIndex)]),available,"Choose BV.property");
  }
 }
 syncBindings=()=>sync();
 function renderFields(){
  rows.replaceChildren();
  doc.items.forEach((f,i)=>{
   const box=document.createElement("fieldset");rows.append(box);
   const reading=field(box,"BV.property",pair(f),v=>{if(v){[f.mid,f.key]=JSON.parse(v);}else{f.mid="";f.key="";}sync(true);},"select");
   reading.dataset.bindingIndex=String(i);
   field(box,"Role",f.role,v=>{f.role=v;arrange();},"select",{options:[["primary","Primary"],["secondary","Secondary"]]});
   field(box,"Type",f.type||"display",v=>f.type=v,"select",{options:[["display","Display"],["editable","Editable"]]});
   const precision=field(box,"Decimals",f.precision===null?"auto":String(f.precision??2),
     v=>f.precision=v==="auto"?null:Number(v),"select",
     {options:[["auto","Auto"],...Array.from({length:11},(_,n)=>[String(n),String(n)])]});
   // Boolean state text is independent of decimal precision. Keep the saved
   // setting so rebinding the reading to a numeric property does not lose it.
   precision.disabled=typeof PG.reading(f.mid,f.key)==="boolean";
   reading.addEventListener("change",()=>{precision.disabled=typeof PG.reading(f.mid,f.key)==="boolean";});
   const actions=document.createElement("div");actions.className="pg-toolbar";box.append(actions);
   for(const [caption,delta] of [["Move up",-1],["Move down",1]])button(actions,caption,()=>{[doc.items[i],doc.items[i+delta]]=[doc.items[i+delta],doc.items[i]];renderFields();preview();}).disabled=i+delta<0||i+delta>=doc.items.length;
   button(actions,"Remove",()=>{doc.items.splice(i,1);renderFields();arrange();preview();});
  });
  sync(true);
 }
 addSelect.onchange=()=>{
  if(!addSelect.value)return;
  const [mid,key]=JSON.parse(addSelect.value),first=!doc.items.length;
  doc.items.push({mid,key,role:first?"primary":"secondary",precision:2,type:"display"});
  if(first&&d.primaryLayout==="single")d.height=78;else if(d.height<160)d.height=240;
  height.value=d.height;renderFields();arrange();preview();
 };
 const layout=section("Layout"),num=(p,n,k,min,max,step=1)=>field(p,n,d[k],v=>d[k]=v,"number",{min,max,step});
 const width=num(layout,"Width","width",140,10000),height=num(layout,"Height","height",65,10000);
 field(layout,"Show units",d.showUnits,v=>d.showUnits=v,"checkbox");
 field(layout,"Primary layout",d.primaryLayout,v=>{d.primaryLayout=v;if(v==="single"&&doc.items.length===1&&doc.items[0].role==="primary")d.height=78;else if(d.height<160)d.height=240;height.value=d.height;},"select",{options:[["single","Single compact"],["multi","Multiple primary"]]});
 const fonts=section("Number sizes");
 field(fonts,"Primary size (%)",Math.round(d.primaryScale*100),v=>d.primaryScale=v/100,"number",{min:80,max:300,step:10});
 field(fonts,"Secondary size (%)",Math.round(d.secondaryScale*100),v=>d.secondaryScale=v/100,"number",{min:70,max:250,step:10});
 const arrangement=section("Secondary arrangement"),count=()=>doc.items.filter(f=>f.role!=="primary").length;
 function fit(){if(count()){d.width=Math.max(140,Math.round(26+Math.ceil(count()/d.secondaryRows)*d.cellWidth+(Math.ceil(count()/d.secondaryRows)-1)*6*d.spacing));width.value=d.width;}}
 const cell=field(arrangement,"Cell width",d.cellWidth,v=>{d.cellWidth=v;fit();},"number",{min:70,max:300});
 field(arrangement,"Spacing (%)",Math.round(d.spacing*100),v=>{d.spacing=v/100;fit();},"number",{min:0,max:300,step:10});
 const rowCount=field(arrangement,"Rows",d.secondaryRows,v=>{d.secondaryRows=Math.round(v);arrange();fit();},"number",{min:1});
 const auto=field(arrangement,"Auto secondary height",d.secondaryShare==null,v=>{d.secondaryShare=v?null:Number(share.value);arrange();},"checkbox");
 const share=field(arrangement,"Secondary height (%)",d.secondaryShare??33,v=>d.secondaryShare=v,"number",{min:15,max:80});
 function arrange(){d.secondaryRows=Math.max(1,Math.min(d.secondaryRows||1,Math.max(1,count())));rowCount.value=d.secondaryRows;rowCount.max=Math.max(1,count());cell.disabled=rowCount.disabled=!count();auto.disabled=!count()||count()===doc.items.length;share.disabled=auto.disabled||d.secondaryShare==null;if(d.secondaryShare==null)share.value=Math.round(100*d.secondaryRows/(d.secondaryRows+2));}
 const reusable=section("Reusable settings"),saved=field(reusable,"Saved settings","",()=>{},"select",{options:[["","Choose settings"]]}),name=field(reusable,"Settings name","",()=>{});
 saved.onfocus=()=>void settingsList(saved);
 button(reusable,"Load settings",()=>void run(async()=>{if(!saved.value)throw Error("Choose settings");const s=scope(),n=turn,g=await db.get(saved.value);if(s!==scope()||n!==turn)return;if(!g?.settings?.numeric)throw Error("Invalid numeric settings");doc.design={...d,...g.settings.numeric};render();status("Settings loaded");}));
 button(reusable,"Save settings",()=>void run(async()=>{PG.validate(doc,false);const id=GDD+slug(name.value);if(id===GDD)throw Error("Enter settings name");const s=scope(),n=turn;const previous=await optional(id);if(s!==scope()||n!==turn)return;if(previous&&previous.kind!=="gdd")throw Error("Name already in use");await db.put(id,{...previous,_id:id,v:1,kind:"gdd",name:slug(name.value),settings:{...previous?.settings,numeric:copy(d)},ts:Date.now()});if(s===scope()&&n===turn){await settingsList(saved);status("Settings saved");}}));
 renderFields();arrange();preview();
}
async function optional(id){try{return await db.get(id);}catch(e){if(String(e.message).startsWith("Document not found:"))return null;throw e;}}
async function settingsList(select){const s=scope();try{const ids=await db.list(GDD);if(s!==scope()||!select.isConnected)return;const old=select.value;select.replaceChildren(new Option("Choose settings",""),...ids.map(id=>new Option(id.slice(GDD.length),id)));select.value=old;}catch(e){status(e.message);}}
async function lists(){const s=scope(),sel=q("[data-list]"),old=sel.value;const ids=s?await db.list(PG.prefix):[];if(s!==scope())return;sel.replaceChildren(new Option("Named panel…",""),...ids.map(id=>new Option(id.slice(PG.prefix.length),id)));sel.value=old;}
let busy=false;
async function run(fn){if(busy)return;busy=true;try{if(!scope())throw Error("Connect to a primary server first");await fn();}catch(e){status(e.message||String(e));}finally{busy=false;}}
q("[data-new]").onclick=()=>{turn++;doc=PG.fresh();ref="";render();status("");};
q("[data-open]").onclick=()=>void run(async()=>{const id=q("[data-list]").value;if(!id)throw Error("Choose a panel");const s=scope(),n=++turn,p=await db.get(id);if(s!==scope()||n!==turn)return;PG.validate(p);doc=copy(p);ref=id;render();status("Opened "+doc.name);});
q("[data-save]").onclick=()=>void run(async()=>{PG.validate(doc);const id=PG.prefix+slug(doc.name);if(id===PG.prefix)throw Error("Enter a panel name");const s=scope(),n=turn,p={...copy(doc),_id:id,name:slug(doc.name),ts:Date.now()};if(id!==ref&&await optional(id))throw Error("That name already exists; open it to edit.");if(s!==scope()||n!==turn)return;await db.put(id,p);if(s!==scope()||n!==turn)return;doc=p;ref=id;render();await lists();q("[data-list]").value=id;status("Saved "+p.name);IRIS_EE.emit("obs.panel.saved",{id});});
CORE_CONNECTION.subscribe(()=>{const s=scope();if(s===server)return;server=s;turn++;ref="";q("[data-list]").replaceChildren(new Option("Named panel…",""));if(root.classList.contains("active"))void lists().catch(e=>status(e.message));});
// Do not rebuild controls on every sample: refresh options only when the
// inventory changes, including when metrics arrive after the tab is constructed.
IRIS_EE.on("obs.live.metric",()=>syncBindings());
IRIS_EE.on("obs.live.reset",()=>syncBindings());
root.onactivate=()=>{syncBindings();void lists().catch(e=>status(e.message));};
render();
})();
