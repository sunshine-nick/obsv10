(function(){
 const NX=window.NX=window.NX||{};
 function client(){
  const target=CORE_CONNECTION.primary();
  if(!target)throw Error("Connect to a primary server in About");
  const mode=['JANUS','S3'].includes(String(target.type).toUpperCase())?'janus':'hermes';
  return CORE_FFDB.open(target.url,mode,OBS_WS);
 }
 NX.createChartV10=function({AL,EE,history,db,label}){
 function keys(mid){
  const d=AL[mid];if(!d||d.kind!=='bv')return [];
  if(['series','mission'].includes(d.form)||['series','mission'].includes(d.value?.form))return ['series'];
  if(d.value!==null&&typeof d.value==='object')return Object.keys(d.value).filter(k=>typeof d.value[k]==='number');
  return typeof d.value==='number'?['value']:[];
 }
 function seriesData(mid){
  const v=AL[mid]?.value;
  if(!['series','mission'].includes(v?.form)||!Array.isArray(v.values)||v.values.length!==v.count)return null;
  const timed=v.form==='mission'||Number.isFinite(v.start_ts);
  if(timed&&(!Number.isFinite(v.start_ts)||!Number.isFinite(v.interval)||v.interval<=0))return null;
  return {kind:timed?'mission':'series',x:v.values.map((_,i)=>timed?v.start_ts+i*v.interval*1000:i),y:v.values.slice(),interval:timed?v.interval*1000:1};
 }
 function value(mid,key){const v=AL[mid]?.value;return v!==null&&typeof v==='object'?v[key]:key==='value'?v:undefined;}
 function historyRows(doc,keys){
  const rows=Array.isArray(doc?.metrics)?doc.metrics:[];
  return keys.map(name=>{
   const points=rows.map(r=>({t:r?.ts,v:r?.value!==null&&typeof r?.value==='object'?r.value[name]:name==='value'?r?.value:undefined})).filter(p=>Number.isFinite(p.t)&&Number.isFinite(p.v)).map(p=>({t:p.t<1e11?p.t*1000:p.t,v:p.v})).sort((a,b)=>a.t-b.t);
   return {name,x:points.map(p=>p.t),y:points.map(p=>p.v)};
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
 function axisDefaults(mid){
  return AL[mid]?.unit==='EUR/kWh'?{autoRange:false,min:-0.25,max:1.5,dtick:0.25}:{autoRange:true,min:0,max:100,dtick:null};
 }
 return {AL,EE,keys,value,seriesData,timebase,bvType,chartMode,axisDefaults,historyRows,label,history:async(mid,keys)=>historyRows(await history(mid),keys),db};
 };
 NX.chartV10=NX.createChartV10({AL:OBS_LIVE_RTDB.AL,EE:IRIS_EE,history:mid=>client().get('/RTDB/'+mid),db:{list:prefix=>client().list(prefix),get:id=>client().get(id),put:async(id,doc)=>{await client().put(id,doc);return doc;}}});
})();