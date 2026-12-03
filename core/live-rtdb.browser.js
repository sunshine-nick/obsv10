// Latest-value OBS observation only; no history allocation or remote writes.
(function(){
'use strict';
const AL=Object.create(null);
const EE=IRIS_EE;
function clear(){for(const key of Object.keys(AL))delete AL[key];EE.emit('obs.live.reset');}
function receive(e){
 if(e.kind==='state'){if(['connecting','disconnected','retrying'].includes(e.state))clear();return;}
 const msg=e.message,m=msg?.metrics;
 if(e.kind!=='message'||msg?.event!=='metric'||!m||typeof m.mid!=='string'||!m.mid||msg.type==='bv')return;
 const mid=m.mid;
 let doc=AL[mid];
 if(doc&&doc.cid&&msg.cid&&doc.cid!==msg.cid){console.warn('OBS MID collision',mid);return;}
 if(!doc)doc=AL[mid]={mid,cid:msg.cid,name:msg.name||mid,keys:[],mcount:0};
 for(const [key,value] of Object.entries(m)){
  if(['mid','type','ts','ctype','did','__proto__','constructor','prototype'].includes(key))continue;
  if(!doc.keys.includes(key))doc.keys.push(key);
  // Current metric values must not overwrite observer metadata.
  if(!['keys','cid','name','mcount','last_ts','view_live_only','view_units'].includes(key))doc[key]=value;
 }
 doc.ts=m.ts;doc.last_ts=m.ts;doc.mtype=m.type;doc.mcount++;
 EE.emit('obs.live.metric',{mid});
}
globalThis.OBS_LIVE_RTDB={AL};
OBS_WS.subscribe(receive);
})();
