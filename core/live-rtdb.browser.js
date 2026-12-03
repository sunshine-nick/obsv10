// MID and BV coexist during V10 migration. Latest values only.
(function(){
'use strict';
const AL=Object.create(null), EE=IRIS_EE;
const BV=new Proxy(Object.create(null),{get(_,name){const d=AL[name];return d?.kind==='bv'?d.value:undefined;}});
function clear(){for(const key of Object.keys(AL))delete AL[key];EE.emit('obs.live.reset');}
function receive(e){
 if(e.kind==='state'){if(['connecting','disconnected','retrying'].includes(e.state))clear();return;}
 const msg=e.message,m=msg?.metrics;
 if(e.kind!=='message'||msg?.event!=='metric'||!m||typeof m.mid!=='string'||!m.mid||!msg.cid||!Number.isFinite(m.ts))return;
 const cid=String(msg.cid);
 // Legacy experimental BV envelopes are not the unified metric format.
 if(msg.type==='bv')return;
 const key=m.mid;
 let d=AL[key];
 if(d&&(d.kind!=='mid'||d.cid!==cid)){console.warn('RTDB MID collision',key);return;}
 if(!d)d=AL[key]={kind:'mid',mid:m.mid,cid,name:msg.name||m.mid,keys:[],mcount:0};
 for(const [k,v] of Object.entries(m)){
  if(['mid','type','ts','ctype','did','__proto__','constructor','prototype','kind','keys','cid','name','mcount','last_ts','view_live_only','view_units'].includes(k))continue;
  if(!d.keys.includes(k))d.keys.push(k);d[k]=v;
  if(k===key){console.warn('RTDB BV/MID collision',k);continue;}
  let b=AL[k];
  if(b&&(b.kind!=='bv'||b.cid!==cid||b.source_mid!==m.mid)){console.warn('RTDB BV collision',k);continue;}
  if(!b)b=AL[k]={kind:'bv',name:k,mid:k,cid,source_mid:m.mid,keys:['value'],mcount:0};
  b.value=v;b.ts=m.ts;b.last_ts=m.ts;b.mcount++;
  EE.emit('obs.live.metric',{mid:k,kind:'bv'});
 }
 d.ts=m.ts;d.last_ts=m.ts;d.mtype=m.type;d.mcount++;
 EE.emit('obs.live.metric',{mid:key,kind:'mid'});
}
globalThis.OBS_LIVE_RTDB={AL,BV};globalThis.BV=BV;
OBS_WS.subscribe(receive);
})();