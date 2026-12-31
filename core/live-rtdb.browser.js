// Platform binding: all metric interpretation and history ownership belong to CORE.
(function(){
'use strict';
function createContext(notify=()=>{},getHistory=()=>Promise.resolve(null),prefix='',getLayout=null){
 const AL=Object.create(null),registered=new Map();
 let layoutJob=null;
 const name=n=>prefix+n;
 const events={
  on(n,fn){IRIS_EE.on(name(n),fn);if(!registered.has(n))registered.set(n,new Set());registered.get(n).add(fn);},
  off(n,fn){IRIS_EE.off(name(n),fn);registered.get(n)?.delete(fn);},
  emit(n,v){return IRIS_EE.emit(name(n),v);}
 };
 const core=CORE_RTDB.createRTDB({events,state:{AL},remoteHistory:true,config:{rtdb:{history_size:10080,flush_samples:20},ffdb:{enabled:false}}});
 const BV=new Proxy(Object.create(null),{get(_,mid){return AL[mid]?.dv_local?AL[mid].value:undefined;}});
 // The effective server layout is shared by every MID on this connection.
 // Read it once, via the same FFDB transport as the saved history document.
 function readLayout(){
  if(!getLayout)return Promise.resolve(null);
  if(!layoutJob){
   const job=Promise.resolve().then(getLayout).catch(error=>{
    if(error.message==='Document not found: '+CORE_RTDB.HISTORY_LAYOUT_ID)return null;
    if(layoutJob===job)layoutJob=null;
    throw error;
   });
   layoutJob=job;
  }
  return layoutJob;
 }
 events.on('rtdb.remote.load',request=>{
  Promise.all([readLayout(),Promise.resolve().then(()=>getHistory?getHistory(request.mid):null)]).then(
   ([layout,document])=>events.emit('rtdb.remote.loaded',{...request,document,layout}),
   error=>events.emit('rtdb.remote.loaded',{...request,error:String(error)})
  );
 });
 const ready=({mid,document})=>{
  notify('obs.live.metric',{mid,kind:'bv'});
  if(!document.native_bv&&AL[document.source_mid])notify('obs.live.metric',{mid:document.source_mid,kind:'mid'});
 };
 events.on('rtdb.d1rdy',ready);events.on('rtdb.drdy',ready);
 events.on('rtdb.group.changed',()=>notify('obs.live.groups'));
 events.on('rtdb.remote.load.failed',data=>console.error('RTDB history unavailable',data));
 function clear(){layoutJob=null;core.clear();notify('obs.live.reset');}
 function close(){clear();for(const [n,handlers] of registered)for(const fn of handlers)IRIS_EE.off(name(n),fn);registered.clear();}
 function receive(e){
  if(e.kind==='state'){if(['connecting','disconnected','retrying'].includes(e.state))clear();return;}
  if(e.kind==='message'&&e.message?.event==='metric')core.handleMetric(e.message);
 }
 return {AL,BV,groups:core.groups,clear,close,receive};
}
globalThis.OBS_RTDB_CONTEXT=Object.freeze({create:createContext,unitFor:(_name,explicit)=>typeof explicit==='string'?explicit:''});
async function primaryDocument(id){
 const url=OBS_WS.state().url;
 const target=CORE_CONNECTION.primary();
 const mode=['JANUS','S3'].includes(String(target?.type).toUpperCase())?'janus':'hermes';
 try{return await CORE_FFDB.open(url,mode,OBS_WS).get(id);}
 catch(error){if(error.message==='Document not found: '+id)return null;throw error;}
}
const primary=createContext((event,payload)=>IRIS_EE.emit(event,payload),mid=>primaryDocument('/RTDB/'+mid),'',()=>primaryDocument(CORE_RTDB.HISTORY_LAYOUT_ID));
globalThis.OBS_LIVE_RTDB={AL:primary.AL,BV:primary.BV,groups:primary.groups};globalThis.BV=primary.BV;
OBS_WS.subscribe(e=>{
 primary.receive(e);
 if(e.kind==='state'&&e.state==='connected')OBS_WS.send(JSON.stringify({event:'rtdb.reload'}));
});
})();

