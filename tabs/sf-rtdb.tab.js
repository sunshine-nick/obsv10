(function(){
"use strict";
const panel=inittab("sf-rtdb","SF: Browse RTDB");
panel.innerHTML=`<style>
.sfrtdb{height:100%;min-height:0;display:grid;grid-template-columns:minmax(120px,16%) minmax(0,1fr);font-size:var(--fs_panel);--path1:color-mix(in srgb,var(--bg2) 88%,#d98a42 12%);--path2:color-mix(in srgb,var(--bg2) 76%,#d98a42 24%)}
.sfrtdb.filter-open{grid-template-columns:minmax(120px,16%) minmax(190px,240px) minmax(0,1fr)}
.sfrtdb nav,.sfrtdb .work{padding:10px;min-width:0;min-height:0;overflow:auto}
.sfrtdb .filter{margin:10px 0;padding:8px 10px;display:flex;flex-direction:column;min-width:0;min-height:0;background:var(--path2);border-radius:8px}
.sfrtdb .filter[hidden]{display:none}
.sfrtdb .filter h3{margin:0;flex:1;font-size:1.05em;overflow-wrap:anywhere}
.sfrtdb .filter .filter-name{color:var(--acc3);margin:5px 0}
.sfrtdb .filter-list{overflow:auto;min-height:0;background:var(--bg2);border-radius:6px;padding:5px}
.sfrtdb .filter-row{display:flex;align-items:center;gap:8px;padding:4px 5px;color:var(--acc3);font:inherit;overflow-wrap:anywhere}
.sfrtdb .filter-row input{margin-left:auto;flex:none;accent-color:var(--acc3)}
.sfrtdb .filter-row.child{padding-left:17px;border-left:1px solid var(--border)}
.sfrtdb .filter-master{color:var(--text);border-bottom:1px solid var(--border);margin-bottom:4px}
.sfrtdb .work{display:flex;flex-direction:column;gap:8px}
.sfrtdb .panels{display:flex;gap:8px;align-items:stretch;min-height:0;overflow:auto;flex:0 1 43%}
.sfrtdb .viewer{box-sizing:border-box;flex:1 0 250px;max-width:390px;min-width:0;background:var(--path2);padding:8px 10px;border-radius:8px;display:flex;flex-direction:column;min-height:0}
.sfrtdb .head{display:flex;align-items:center;gap:5px}
.sfrtdb .head h3{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin:0;font-size:1.05em}
.sfrtdb select,.sfrtdb button{background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:5px;font:inherit;padding:4px 6px;cursor:pointer}
.sfrtdb .head select{max-width:94px}
.sfrtdb .status,.sfrtdb .notice{color:var(--text2);font-size:.8em;margin:5px 0}
.sfrtdb .notice:empty{display:none}
.sfrtdb .values{background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:5px;flex:1;min-height:0;overflow:auto;font:var(--fs_mono)/1.5 monospace}
.sfrtdb details{margin-left:6px;border-left:1px solid var(--border);padding-left:4px}
.sfrtdb summary{cursor:pointer;color:var(--text)}
.sfrtdb .leaf{display:flex;gap:5px;align-items:baseline;padding-left:9px;min-width:0;overflow-wrap:anywhere}
.sfrtdb .leaf input,.sfrtdb summary input{width:13px;height:13px;margin:0 4px 0 0;accent-color:var(--acc3);vertical-align:middle}
.sfrtdb .key{color:var(--acc3)}.sfrtdb .value{color:var(--text);text-align:right;margin-left:auto}
.sfrtdb .chart{min-height:160px;flex:1;display:flex;flex-direction:column;border:1px solid var(--border);border-radius:8px;padding:8px;overflow:hidden}
.sfrtdb .chart[hidden]{display:none}
.sfrtdb .chart h3{margin:0 0 4px;font-size:1.05em}
.sfrtdb .plot{flex:1;min-height:0;position:relative}.sfrtdb .chartbar{display:flex;gap:4px}
</style><div class="sfrtdb"><nav aria-label="Semantic Fabric"></nav><section class="filter" hidden aria-label="Sparse Egress"><div class="head"><h3>Sparse Egress</h3><button class="filter-close" type="button" aria-label="Close sparse filter">×</button></div><div class="filter-name"></div><p class="filter-status status"></p><div class="filter-list"></div></section><div class="work"><p class="notice"></p><div class="panels"></div><section class="chart" hidden><h3>Chart</h3><div class="plot"></div><div class="chartbar"></div><p class="chartstatus status"></p></section></div></div>`;
const q=s=>panel.querySelector(s),layout=q(".sfrtdb"),filterPane=q(".filter"),filterList=q(".filter-list"),filterStatus=q(".filter-status"),panels=q(".panels"),notice=q(".notice"),chart=q(".chart"),plot=q(".plot"),bar=q(".chartbar"),chartStatus=q(".chartstatus");
const inventory=SF_TREE.createInventory(),canBrowse=r=>r.online&&!!r.target?.url&&["hermes","janus","dryad"].includes(r.target.mode),canSparse=r=>canBrowse(r)&&r.target.mode!=="dryad";
const canonical=url=>new URL(url).href;
const EE=IRIS_EE,active=new Map(),AL=Object.create(null),sources=new Map(),selection=new Map();
let currentKey="",scope="",signature="",nextId=0,chartDirty=false,inst=null,chartAdapter=null,engine=null,generation=0,minutes=60;
let filter=null;
const pending=[];let wake=false;
const tree=SF_TREE.create({host:q("nav"),actions:[{id:"rtdb",label:"Open RTDB",when:canBrowse,handler:choose},{id:"sparse-egress",label:"Sparse Egress",when:canSparse,handler:openFilter}]});
function closeFilter(){filter=null;filterPane.hidden=true;layout.classList.remove("filter-open");filterList.replaceChildren();}
q(".filter-close").onclick=closeFilter;
function openFilter(row){
 const p=choose(row);if(!p)return;
 if(filter?.panel===p)return;
 filter={panel:p,rows:[],busy:false,loaded:false};
 filterPane.hidden=false;layout.classList.add("filter-open");q(".filter-name").textContent=p.name;
 filterList.replaceChildren();filterStatus.textContent="Connecting…";
 if(p.state==="connected"){if(!p.sparse.checked)setScope(p,true);loadFilter(filter);}
 else if(p.state==="disconnected")filterStatus.textContent="Connection unavailable";
 else p.sparse.checked=true;
}
function renderFilter(f){
 if(filter!==f)return;
 const scroll=filterList.scrollTop;filterList.replaceChildren();
 function row(label,checked,change,child=false){
  const el=document.createElement("label");el.className="filter-row"+(child?" child":"");
  const name=document.createElement("span");name.textContent=label;
  const box=document.createElement("input");box.type="checkbox";box.checked=checked;box.disabled=f.busy||f.panel.state!=="connected";box.onchange=()=>change(box.checked);el.append(name,box);filterList.append(el);return {el,box};
 }
 const master=row("All / None",f.defaults.sparse,value=>applyFilter(f,[],{sparse:value}));
 master.el.classList.add("filter-master");
 const byMid=new Map(f.rows.map(r=>[r.mid,r])),shown=new Set();
 function mid(r,child=false){if(shown.has(r.mid))return;shown.add(r.mid);row(r.mid,r.sparse,value=>applyFilter(f,[{mid:r.mid,sparse:value}]),child);}
 for(const r of f.rows.filter(r=>Array.isArray(r.members))){mid(r);for(const member of r.members)if(byMid.has(member))mid(byMid.get(member),true);}
 for(const r of f.rows)mid(r);
 filterList.scrollTop=scroll;
}
async function loadFilter(f){
 if(filter!==f||f.busy)return;f.busy=true;filterStatus.textContent="Reading filter…";
 try{const result=await CORE_METRIC_EGRESS.get(f.panel.url);if(filter!==f)return;f.rows=result.rows;f.defaults=result.defaults;f.loaded=true;filterStatus.textContent="Changes apply immediately";}
 catch(e){if(filter===f)filterStatus.textContent=e.message||String(e);}
 finally{f.busy=false;if(filter===f&&f.loaded)renderFilter(f);}
}
async function applyFilter(f,rows,defaults){
 if(filter!==f||f.busy)return;f.busy=true;renderFilter(f);filterStatus.textContent="Applying…";
 try{const result=await CORE_METRIC_EGRESS.set(f.panel.url,rows,defaults);if(filter!==f)return;f.rows=result.rows;f.defaults=result.defaults;filterStatus.textContent="Applied";}
 catch(e){if(filter===f)filterStatus.textContent=e.message||String(e);}
 finally{f.busy=false;if(filter===f)renderFilter(f);}
}
function setScope(p,sparse){
 if(p.state!=="connected"){p.sparse.checked=false;return;}
 if(!sparse&&filter?.panel===p)closeFilter();
 p.sparse.checked=sparse;clearSource(p);p.context.clear();p.complete=false;p.receiving=false;
 p.status.textContent="Waiting for snapshot";
 p.shared.send(JSON.stringify({event:"rtdb.reload",scope:sparse?"sparse":"current"}));
}
function postPacket(packet){
 if(packet.p.packetOverflow)return;
 if(pending.length>=4096){
  // Never silently lose snapshot delimiters when the CORE event queue is full.
  packet.p.packetOverflow=true;
  for(let i=pending.length-1;i>=0;i--)if(pending[i].p===packet.p)pending.splice(i,1);
  pending.push({...packet,kind:"error",reason:"RTDB receive queue overflow — reopen connection"});
 }else pending.push(packet);
 schedulePackets();
}
function schedulePackets(){if(wake||!pending.length)return;wake=true;if(EE.emit("obs.sf.rtdb.packet",null)===false)wake=false;}
// Deliver one packet per scheduler reaction so CORE history-load events can run between packets.
function drainPackets(){wake=false;if(pending.length)receivePacket(pending.shift());schedulePackets();}

const idFor=(p,mid)=>JSON.stringify([p.id,mid]),bindingFor=(id,key)=>JSON.stringify([id,key]);
function selected(p,mid,key){return selection.has(bindingFor(idFor(p,mid),key));}
function state(p,state){p.state=state;for(const listener of p.listeners)listener({kind:"state",state,url:p.url});}
function clearSource(p,keepSelection=false){
 for(const [id,source] of sources)if(source.panel===p){delete AL[id];sources.delete(id);}
 if(!keepSelection)for(const [key,b] of selection)if(b.panel===p)selection.delete(key);
 chartDirty=true;
}
function close(p){
 if(!active.has(p.url)||active.get(p.url)!==p)return;
 if(filter?.panel===p)closeFilter();
 active.delete(p.url);state(p,"disconnected");const old=p.socket;p.socket=null;
 if(old){old.onopen=old.onmessage=old.onerror=old.onclose=null;old.close();}
 clearSource(p);p.listeners.clear();p.context.close();p.element.remove();
 if(currentKey===p.key)currentKey=[...active.values()].at(-1)?.key||"";
 chart.hidden=!active.size;notice.textContent="";refresh();
}
function choose(row){
 const url=canonical(row.target.url),existing=active.get(url);
 if(existing){currentKey=existing.key;existing.element.scrollIntoView({block:"nearest",inline:"nearest"});refresh();return existing;}
 if(active.size>=3){notice.textContent="Three RTDBs open. Close one before opening another.";return;}
 const element=document.createElement("section");element.className="viewer";
 element.innerHTML='<div class="head"><h3></h3><select aria-label="RTDB view"><option value="bv">BV tree</option><option value="mid">MID tree</option></select><button class="close" type="button" aria-label="Close RTDB">×</button></div><div class="status"><label><input class="sparse" type="checkbox"> Sparse only</label> <span class="state"></span></div><div class="values" aria-label="Current RTDB values"></div>';
 const p={id:++nextId,key:row.key,url,target:row.target,name:row.name,element,view:element.querySelector("select"),list:element.querySelector(".values"),status:element.querySelector(".state"),sparse:element.querySelector(".sparse"),listeners:new Set(),socket:null,state:"connecting",dirty:true,complete:false,receiving:false};
 p.context=OBS_RTDB_CONTEXT.create((event,data)=>{
  p.dirty=true;if(event==="obs.live.metric"&&data.kind==="bv"){
   const id=idFor(p,data.mid);if(!sources.has(id)&&[...selection.values()].some(b=>b.mid===id))chartDirty=true;AL[id]=p.context.AL[data.mid];sources.set(id,{panel:p,mid:data.mid});
  }
 },row.target.mode==="dryad"?null:mid=>p.history.get("/RTDB/"+mid),"obs.sf.rtdb."+p.id+".");
 p.element.querySelector("h3").textContent=p.name;p.element.querySelector("h3").title=p.name;
 p.element.querySelector(".close").onclick=()=>close(p);p.view.onchange=()=>{p.dirty=true;render(p);};
 active.set(url,p);currentKey=p.key;panels.append(element);chart.hidden=false;chartDirty=true;notice.textContent="";
 // History uses this same temporary socket, never the primary FFDB cache or a third device socket.
 const shared={state:()=>({state:p.state,url}),send:data=>{if(p.socket?.readyState!==WebSocket.OPEN)return false;p.socket.send(data);return true;},subscribe:fn=>{p.listeners.add(fn);return()=>p.listeners.delete(fn);}};
 p.shared=shared;
 if(row.target.mode==="dryad")p.sparse.parentElement.hidden=true;
 else p.history=CORE_FFDB_TRANSPORT.create(url,{shared,streamPut:false});
 p.sparse.onchange=()=>setScope(p,p.sparse.checked);
 p.status.textContent="Connecting…";
 try{
  const socket=p.socket=new WebSocket(url,"nexus-protocol");socket.binaryType="arraybuffer";
  const post=(kind,fields={})=>postPacket({kind,p,socket,...fields});
  socket.onopen=()=>post("open");socket.onmessage=e=>post("message",{data:e.data});
  socket.onclose=()=>post("close");socket.onerror=()=>post("error");
 }catch(e){p.status.textContent=String(e);state(p,"disconnected");}
 refresh();return p;
}
function receivePacket(e){
 const p=e.p;if(active.get(p.url)!==p||e.socket!==p.socket)return;
 if(e.kind==="open"){state(p,"connected");p.socket.send(JSON.stringify({event:"rtdb.reload",scope:p.sparse.checked?"sparse":"current"}));p.status.textContent="Waiting for snapshot";if(filter?.panel===p)loadFilter(filter);}
 else if(e.kind==="message"){
  for(const listener of p.listeners)listener({kind:"message",url:p.url,data:e.data});
  if(typeof e.data!=="string")return;
  let m;try{m=JSON.parse(e.data);}catch(_){return;}
  if(m.event==="rtdb.snapshot.begin"){clearSource(p,true);p.context.clear();p.complete=false;p.receiving=true;p.status.textContent="Receiving current values…";}
  else if(m.event==="rtdb.snapshot.end"){p.complete=true;p.receiving=false;chartDirty=true;p.status.textContent=p.sparse.checked?"Live · sparse values":"Live · current values";p.dirty=true;}
  else if(m.event==="rtdb.error")p.status.textContent=m.error||"RTDB unavailable";
  else if(m.event==="metric"){if(p.sparse.checked&&!p.receiving&&!p.complete){p.status.textContent="Sparse filter unconfirmed";return;}p.context.receive({kind:"message",message:m});if(!p.complete)p.status.textContent="Live · snapshot unconfirmed";}
 }else if(e.kind==="close"||e.kind==="error"){
  state(p,"disconnected");const old=p.socket;p.socket=null;old.onopen=old.onmessage=old.onerror=old.onclose=null;old.close();
  clearSource(p);p.context.clear();p.status.textContent=e.reason||"Connection unavailable";if(filter?.panel===p){filterStatus.textContent="Connection unavailable";filter.busy=true;renderFilter(filter);}
 }
}
EE.on("obs.sf.rtdb.packet",drainPackets,null);
function toggle(p,mid,key,checked){
 const id=idFor(p,mid),b=bindingFor(id,key);
 if(checked)selection.set(b,{mid:id,key,panel:p});else selection.delete(b);
 chartDirty=true;p.dirty=true;
}
function checkbox(p,mid,key){
 const check=document.createElement("input");check.type="checkbox";check.checked=selected(p,mid,key);
 check.setAttribute("aria-label","Plot "+mid+(key==="value"?"":"."+key));
 check.onclick=e=>e.stopPropagation();check.onchange=()=>toggle(p,mid,key,check.checked);
 return check;
}
function leaf(parent,name,v,unit,p,mid,key){
 const row=document.createElement("div");row.className="leaf";
 if((Number.isFinite(v)||typeof v==="boolean")&&mid!==undefined)row.append(checkbox(p,mid,key));
 const k=document.createElement("span");k.className="key";k.textContent=name;
 const text=document.createElement("span");text.className="value";text.textContent=(v===undefined?"—":JSON.stringify(v))+(unit?" "+unit:"");
 row.append(k,text);parent.append(row);
}
function render(p){
 if(!p.dirty)return;p.dirty=false;
 const list=p.list,opened=new Set([...list.querySelectorAll("details[open]")].map(d=>d.dataset.key)),seen=new Set([...list.querySelectorAll("details")].map(d=>d.dataset.key));
 const fragment=document.createDocumentFragment(),db=p.context.AL;
 function folder(key,label,parent,defaultOpen=false){const d=document.createElement("details");d.dataset.key=key;d.open=seen.has(key)?opened.has(key):defaultOpen;const s=document.createElement("summary");s.textContent=label;d.append(s);parent.append(d);return d;}
 function value(parent,name,v,unit,path,mid,key){
  if(v!==null&&typeof v==="object"&&!Array.isArray(v)){
   const d=folder(path,name,parent);
   if(mid!==undefined&&["series","mission"].includes(v.form)&&Array.isArray(v.values)){
    d.querySelector("summary").prepend(checkbox(p,mid,"series"));
    leaf(d,"Samples",v.values.length,unit,p);return;
   }
   for(const [k,x] of Object.entries(v))value(d,k,x,db[mid]?.units?.[k]||unit,path+"/"+k,mid,key==="value"?k:undefined);
  }else if(Array.isArray(v)){const d=folder(path,name+" ["+v.length+"]",parent);v.forEach((x,i)=>value(d,String(i),x,undefined,path+"/"+i));}
  else leaf(parent,name,v,unit,p,key===undefined?undefined:mid,key);
 }
 const shown=new Set();
 if(p.view.value==="bv")for(const g of Object.values(p.context.groups).sort((a,b)=>a.mid.localeCompare(b.mid))){
  const d=folder("group/"+g.mid,g.mid+" ("+g.members.length+")",fragment,true);
  for(const mid of g.members){const b=db[mid];if(b?.dv_local){value(d,mid,b.value,b.unit,"bv/"+mid,mid,"value");shown.add(mid);}}
 }
 for(const d of Object.values(db).sort((a,b)=>a.mid.localeCompare(b.mid))){
  if(p.view.value==="bv"&&d.dv_local&&!shown.has(d.mid))value(fragment,d.mid,d.value,d.unit,"bv/"+d.mid,d.mid,"value");
  if(p.view.value==="mid"&&!d.dv_local){const f=folder("mid/"+d.mid,d.mid+" ("+d.keys.length+")",fragment,true);for(const k of d.keys)value(f,k,db[k]?.value,d.units?.[k],"mid/"+d.mid+"/"+k,k,"value");}
  if(p.view.value==="mid"&&d.dv_local&&d.native_bv)value(fragment,d.mid,d.value,d.unit,"bv/"+d.mid,d.mid,"value");
 }
 list.replaceChildren(fragment);
}
function rebuildChart(){
 if(!chartDirty)return;
 if(!window.NX?.createChartV10||!window.NX?.createChartEngine||!window.NX?.defaultChart||!window.Plotly)return;
 chartDirty=false;const token=++generation;
 if(inst){minutes=inst.viewMins/60000;inst.destroy();inst=null;}plot.replaceChildren();bar.replaceChildren();
 if(!selection.size){chartStatus.textContent="Select metrics from any open RTDB";return;}
 if(!chartAdapter){
  const scoped=name=>{
   if(name==="obs.live.reset")return "obs.sf.chart.reset";
   const split=name.lastIndexOf("."),[panelId,mid]=JSON.parse(name.slice(0,split));
   return "obs.sf.rtdb."+panelId+"."+mid+name.slice(split);
  };
  const events={on:(name,fn)=>EE.on(scoped(name),fn),off:(name,fn)=>EE.off(scoped(name),fn),emit:(name,v)=>EE.emit(scoped(name),v)};
  chartAdapter=NX.createChartV10({AL,EE:events,label:id=>{const s=sources.get(id);return s?s.panel.name+"/"+s.mid:id;}});
  engine=NX.createChartEngine(chartAdapter);
 }
 const bindings=[...selection.values()].filter(b=>sources.has(b.mid)).map(({mid,key})=>({mid,key}));
 if(!bindings.length){chartStatus.textContent="Select metrics from any open RTDB";return;}
 try{
  const desc=NX.defaultChart(bindings,chartAdapter,engine);if(!desc)throw Error("No plottable series selected");
  const div=document.createElement("div");div.style.cssText="width:100%;height:100%";plot.append(div);chartStatus.textContent="";
  inst=engine.create({div,barDiv:bar,desc,hideExtraButtons:true,onlog:m=>{if(token===generation)chartStatus.textContent=String(m);}});
  inst.viewMins=minutes*60000;
 }catch(e){chartStatus.textContent=e.message||String(e);}
}
new ResizeObserver(()=>{if(inst?.alive&&inst.div.isConnected&&plot.clientWidth&&plot.clientHeight)try{Plotly.Plots.resize(inst.div);}catch{}}).observe(plot);
EE.every("obs.sf.rtdb.render",250,()=>{if(pending.length&&!wake)drainPackets();for(const p of active.values())render(p);rebuildChart();},null);
function refresh(){
 const s=inventory();
 if(scope!==s.rootURL){scope=s.rootURL;for(const p of [...active.values()])close(p);}
 for(const p of [...active.values()])if(!s.rows.some(r=>r.key===p.key&&canBrowse(r)&&canonical(r.target.url)===p.url))close(p);
 const next=JSON.stringify(s.rows.map(r=>[r.key,r.name,r.parentKey,r.online,r.target?.url,currentKey]));
 if(next!==signature){signature=next;tree.render(s.rows,currentKey);}
}
globalThis.OBS_SF_RTDB_CONNECTIONS=Object.freeze({get:url=>active.get(canonical(url))?.shared||null});
CORE_CONNECTION.subscribe(refresh);refresh();
window.addEventListener("pagehide",()=>{for(const p of [...active.values()])close(p);inst?.destroy();},{once:true});
})();
