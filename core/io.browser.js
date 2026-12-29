// Operator intent is not a write to the RTDB. Only the matching driver ACK
// event, emitted by the local RTDB after ingestion, completes the request.
(function(){
"use strict";
const pending=new Map(),EE=IRIS_EE;
let serial=0;
function request(spec){
 const doc=OBS_LIVE_RTDB.AL[spec.mid],cid=doc?.cid;
 const id=globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+"-"+(++serial).toString(36)+"-"+Math.random().toString(36).slice(2);
 const m={event:"io.request",request:id,cid,mid:spec.mid,key:spec.key,action:spec.action};
 if(spec.action==="override")m.active=spec.active;
 if(spec.action==="set"||spec.active===true)m.value=spec.value;
 if(spec.action==="set_bounds"){m.min=spec.min;m.max=spec.max;}
 if(!globalThis.CORE_UNITS.controlIntent(doc,m))return Promise.reject(Error("Property is not available for this operation"));
 if(OBS_WS.state().state!=="connected")return Promise.reject(Error("Not connected"));
 const key=JSON.stringify([cid,spec.mid,spec.key]);
 if(pending.has(key))return Promise.reject(Error("A request for this property is already pending"));
 return new Promise((resolve,reject)=>{
  const event="ACK."+spec.mid;
  let timer;
  function finish(error,result=true){
   if(!pending.has(key))return;
   pending.delete(key);clearTimeout(timer);EE.off(event,ack);
   if(error)reject(Error(error));else resolve(result);
  }
  function ack(a){
   if(a?.ACK!==id||a.cid!==cid)return;
   const d=OBS_LIVE_RTDB.AL[spec.mid],v=d?.value;
   const value=v!==null&&typeof v==="object"?v[spec.key]:v;
   const t=d?.types?.[spec.key]||"d";
   if(spec.action==="get_bounds"||spec.action==="set_bounds"){
    const b=a.bounds,valid=d?.cid===cid&&(t==="b"||t==="x")&&b?.key===spec.key&&CORE_UNITS.validBounds(b);
    const matches=spec.action==="get_bounds"||(b?.min===spec.min&&b?.max===spec.max);
    finish(!valid?"ACK missing valid bounds":!matches?"Acknowledged; bounds differ":null,valid?{min:b.min,max:b.max}:null);return;
   }
   const confirmed=d?.cid===cid&&(spec.action==="set"?t==="s"&&value===spec.value:
     spec.active?t==="a"&&value===spec.value:t==="o");
   finish(confirmed?null:"Acknowledged; current state differs");
  }
  pending.set(key,finish);
  EE.on(event,ack);
  timer=setTimeout(()=>finish("No driver acknowledgement"),70000);
  try{if(!OBS_WS.send(JSON.stringify(m)))finish("Send failed");}catch(e){finish(String(e.message||e));}
 });
}
EE.on("obs.live.reset",()=>{for(const finish of [...pending.values()])finish("Connection changed");});
globalThis.OBS_IO=Object.freeze({request});
})();
