(function(){
 const NX=window.NX=window.NX||{};
 function client(){
  const target=CORE_CONNECTION.primary();
  if(!target)throw Error("Connect to a primary server in About");
  const mode=['JANUS','S3'].includes(String(target.type).toUpperCase())?'janus':'hermes';
  return CORE_FFDB.open(target.url,mode,OBS_WS);
 }
 // Installation-wide default chart policy. Units remain measurement metadata;
 // exceptions change only the display scale, never the metric or its value.
 const POLICY_ID="/OBS/Config/chart-defaults";
 const generic={autoRange:true,min:0,max:100,dtick:null};
 const units=[
  {group:"EUR/kWh",autoRange:false,min:-0.25,max:1.5,dtick:0.25},
  {group:"EUR",autoRange:false,min:0,max:10,dtick:1}
 ];
 const exceptions=[
  {property:"energycost0.price",group:"EUR"},
  {property:"energycost0.rate",group:"EUR"}
 ];
 const copy=v=>JSON.parse(JSON.stringify(v));
 const builtin=()=>copy({_id:POLICY_ID,units,exceptions});
 const canonicalUnit=value=>/^(deg\s*C|°C)$/i.test(String(value||"").trim())?"°C":String(value||"").trim();
 function validatePolicy(doc){
  if(!doc||!Array.isArray(doc.units)||!Array.isArray(doc.exceptions))throw Error("Invalid chart defaults tables");
  const groups=new Set(),props=new Set();
  const units=doc.units.map(row=>{
   const group=canonicalUnit(row.group);
   if(!group||groups.has(group)||typeof row.autoRange!=="boolean")throw Error("Missing or duplicate axis group: "+group);
   if(!row.autoRange&&(!Number.isFinite(row.min)||!Number.isFinite(row.max)||row.min>=row.max))throw Error("Invalid fixed range: "+group);
   if(row.dtick!==null&&row.dtick!==undefined&&(!Number.isFinite(row.dtick)||row.dtick<=0))throw Error("Invalid tick interval: "+group);
   groups.add(group);
   return {group,autoRange:row.autoRange,min:Number.isFinite(row.min)?row.min:0,max:Number.isFinite(row.max)?row.max:100,dtick:row.dtick??null};
  });
  const exceptions=doc.exceptions.map(row=>{
   const property=String(row.property||"").trim(),group=canonicalUnit(row.group);
   if(!property.includes(".")||property.startsWith(".")||property.endsWith(".")||props.has(property)||!group)throw Error("Invalid or duplicate BV.property: "+property);
   props.add(property);return {property,group};
  });
  return {_id:POLICY_ID,units,exceptions};
 }
 let policy=builtin(),scope="",readJob=null,revision=0;
 function install(doc){
  const next=validatePolicy(doc);
  if(JSON.stringify(next)===JSON.stringify(policy))return;
  policy=next;IRIS_EE.emit("obs.chart.policy");
 }
 function targetKey(t){return t?.url?String(t.cid||"")+"|"+t.url:"";}
 function refreshPolicy(force=false){
  const target=CORE_CONNECTION.primary(),key=targetKey(target);
  if(key!==scope){scope=key;readJob=null;revision++;install(builtin());}
  if(!key)return Promise.resolve();
  if(readJob&&!force)return readJob;
  const token=++revision;
  const job=client().get(POLICY_ID).then(doc=>{
   if(token===revision&&scope===key)install(doc);
  }).catch(err=>{
   if(token!==revision||scope!==key)return;
   if(String(err.message||err).startsWith("Document not found:"))install(builtin());
   else throw err;
  });
  readJob=job;
  return job;
 }
 NX.axisPolicy=Object.freeze({
  id:POLICY_ID,defaults:builtin,get:()=>copy(policy),validate:validatePolicy,load:refreshPolicy,
  async save(doc){
   const key=targetKey(CORE_CONNECTION.primary()),db=client(),normalized=validatePolicy(doc);
   await db.put(POLICY_ID,normalized);
   const saved=validatePolicy(await db.get(POLICY_ID));
   if(JSON.stringify(saved)!==JSON.stringify(normalized))throw Error("Chart defaults save was not confirmed");
   if(key===scope&&key===targetKey(CORE_CONNECTION.primary())){revision++;install(saved);readJob=Promise.resolve();}
   return saved;
  }
 });
 if(typeof CORE_CONNECTION!=="undefined"&&typeof CORE_FFDB!=="undefined"){
  const refresh=()=>{if(targetKey(CORE_CONNECTION.primary())!==scope||!readJob&&scope)void refreshPolicy().catch(e=>console.warn("Chart defaults:",e.message||e));};
  CORE_CONNECTION.subscribe(refresh);
  CORE_FFDB.subscribeChanges(change=>{
   if(change.id===POLICY_ID&&change.cid===CORE_CONNECTION.primary()?.cid)
    void refreshPolicy(true).catch(e=>console.warn("Chart defaults:",e.message||e));
  });
  refresh();
 }
 NX.createChartV10=function({AL,EE,db,label}){
 const plottable=v=>Number.isFinite(v)||typeof v==="boolean";
 const plotValue=v=>typeof v==="boolean"?(v?1:0):v;
 function keys(mid){
  const d=AL[mid];if(!d||!d.dv_local)return [];
  if(['series','mission'].includes(d.value?.form))return ['series'];
  if(d.value!==null&&typeof d.value==='object')return Object.keys(d.value).filter(k=>plottable(d.value[k]));
  return plottable(d.value)?['value']:[];
 }
 function seriesData(mid){
  const v=AL[mid]?.value;
  if(!['series','mission'].includes(v?.form)||!Array.isArray(v.values)||v.values.length!==v.count)return null;
  const timed=v.form==='mission'||Number.isFinite(v.start_ts);
  if(timed&&(!Number.isFinite(v.start_ts)||!Number.isFinite(v.interval)||v.interval<=0))return null;
  return {kind:timed?'mission':'series',x:v.values.map((_,i)=>timed?v.start_ts+i*v.interval*1000:i),y:v.values.slice(),interval:timed?v.interval*1000:1};
 }
 function rawValue(mid,key){const v=AL[mid]?.value;return v!==null&&typeof v==='object'?v[key]:key==='value'?v:undefined;}
 function value(mid,key){return plotValue(rawValue(mid,key));}
 function isBoolean(mid,key){return typeof rawValue(mid,key)==='boolean';}
 // The CORE pull is chronological: B strictly before A, then A.
 // The existing ring header identifies the split without inventing timestamps.
 const timeMs=t=>Number.isFinite(t)?(t<1e11?t*1000:t):NaN;
 function cadence(deltas){
  const valid=deltas.filter(d=>Number.isFinite(d)&&d>0).sort((a,b)=>a-b);
  if(valid.length<3)return 0;
  const median=valid[Math.floor(valid.length/2)];
  // A linear MID can be irregular (e.g. COS). Only infer a missing
  // interval when a clear regular cadence is present.
  return valid.filter(d=>Math.abs(d-median)<=median*.2).length>=Math.ceil(valid.length*.6)?median:0;
 }
 function timeline(traces,mid){
  const trace=traces?.find(t=>t.name==='value'),doc=AL[mid];
  const points=[];let last=-Infinity;
  for(let i=0;i<(trace?.x?.length||0);i++){
   const t=timeMs(trace.x[i]);if(!Number.isFinite(t)||t<=last)continue;
   points.push({t,v:trace.y?.[i]});last=t;
  }
  const coarse=doc?.history_nl?.interval_ms||0;
  const split=coarse?Math.max(0,points.length-(doc.blast||0)):0;
  const recent=points.slice(split),deltas=recent.slice(1).map((p,i)=>p.t-recent[i].t);
  return {points,split,coarse,period:cadence(deltas)};
 }
 function historyCadence(traces,mid){return timeline(traces,mid).period;}
 function historyRows(traces,keys,mid){
  const {points,split,coarse,period}=timeline(traces,mid);
  return keys.map(name=>{
   const x=[],y=[];
   for(let i=0;i<points.length;i++){
    const {t,v}=points[i],raw=v!==null&&typeof v==='object'?v[name]:name==='value'?v:undefined;
    const value=plotValue(raw);
    if(i){
     const dt=t-points[i-1].t;
     // A coarse-to-fine transition is NOT itself a gap. Use the
     // coarse bucket interval on the boundary and within B.
     const expected=i<=split&&split>0?coarse:period;
     if(expected>0&&dt>expected*1.75&&y.at(-1)!==null&&Number.isFinite(value)){
      x.push(points[i-1].t+dt/2);y.push(null);
     }
    }
    // A real null or an omitted historical property breaks a line.
    x.push(t);y.push(Number.isFinite(value)?value:null);
   }
   return {name,x,y};
  });
 }
 function bvType(mid){
  const d=AL[mid],v=d?.value;
  if(!d)return null;
  if(['series','mission'].includes(v?.form))return v.form==='mission'||Number.isFinite(v.start_ts)?'MissionBV':'SeriesBV';
  return v!==null&&typeof v==='object'?'RecordBV':'ScalarBV';
 }
 function timebase(mid,fallback){
  const type=bvType(mid);
  return type==='MissionBV'?'mission':type==='SeriesBV'?'series':type?'history':fallback==='lr'?'mission':fallback||'history';
 }
 function chartMode(modes){
  const set=new Set(modes);
  if(set.has('series')&&set.size>1)return null;
  return set.has('series')?'series':set.has('mission')?'mission':'history';
 }
 function axisDefaults(mid,key="value"){
  const d=AL[mid];
  const unit=canonicalUnit(d?.units?.[key]||d?.unit||globalThis.OBS_RTDB_CONTEXT?.unitFor(d?.mid||mid)||"");
  // Check property exception FIRST; its group determines the scale defaults.
  const exception=policy.exceptions.find(r=>r.property===mid+"."+key);
  const group=exception?.group||unit;
  const settings=policy.units.find(r=>r.group===group);
  return {...generic,...settings,group,unit};
 }
 return {AL,EE,keys,value,isBoolean,seriesData,timebase,bvType,chartMode,axisDefaults,historyRows,historyCadence,cadence,timeMs,label,db};
 };
 NX.chartV10=NX.createChartV10({AL:OBS_LIVE_RTDB.AL,EE:IRIS_EE,db:{list:prefix=>client().list(prefix),get:id=>client().get(id),put:async(id,doc)=>{await client().put(id,doc);return doc;}}});
})();
