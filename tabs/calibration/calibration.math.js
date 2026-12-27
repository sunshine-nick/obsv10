// Calibration math; no transport, RTDB or UI dependencies.
(function(root){
'use strict';
function twoPoint(rawLow,rawHigh,low,high){
 if(![rawLow,rawHigh,low,high].every(Number.isFinite)||rawHigh<=rawLow||high<=low)throw Error('Two increasing reference points are required');
 const slope=(high-low)/(rawHigh-rawLow);return {slope,offset:low-slope*rawLow};
}
function correct(v,c){return c.slope*v+c.offset;}
function stats(pairs,c){
 if(!pairs.length)return null;
 const corrected=pairs.map(p=>correct(p.raw,c)),errors=corrected.map((v,i)=>v-pairs[i].ref),n=errors.length;
 const bias=errors.reduce((s,v)=>s+v,0)/n;
 const mean=pairs.reduce((s,p)=>s+p.ref,0)/n,meanCorrected=corrected.reduce((s,v)=>s+v,0)/n;
 const sst=pairs.reduce((s,p)=>s+(p.ref-mean)**2,0),sse=errors.reduce((s,v)=>s+v*v,0);
 const xx=corrected.reduce((s,v)=>s+(v-meanCorrected)**2,0);
 const xy=corrected.reduce((s,v,i)=>s+(v-meanCorrected)*(pairs[i].ref-mean),0);
 const r=xx>0&&sst>0?Math.max(-1,Math.min(1,xy/Math.sqrt(xx*sst))):null;
 return {n,bias,rms:Math.sqrt(sse/n),max:errors.reduce((m,v)=>Math.max(m,Math.abs(v)),0),r2:sst>0?1-sse/sst:null,r};
}
function fit(pairs){
 if(pairs.length<3)throw Error('At least three paired points are required');
 const n=pairs.length,mx=pairs.reduce((s,p)=>s+p.raw,0)/n,my=pairs.reduce((s,p)=>s+p.ref,0)/n;
 let xx=0,xy=0,yy=0;for(const p of pairs){const x=p.raw-mx,y=p.ref-my;xx+=x*x;xy+=x*y;yy+=y*y;}
 if(xx<=0||yy<=0)throw Error('Both sensors need a varying temperature');
 const slope=xy/xx;if(slope<=0)throw Error('Positive temperature correlation required');
 const c={slope,offset:my-slope*mx};return {...c,...stats(pairs,c)};
}
// Pair target observations to the reference by timestamp, interpolating only
// inside a short bracket. Never extrapolate or bridge a long data outage.
function pair(target,reference,refCal,start,end,maxGap){
 const out=[];let j=0;
 for(const a of target){if(a.t<start||a.t>end)continue;
  while(j+1<reference.length&&reference[j+1].t<=a.t)j++;
  const lo=reference[j],hi=reference[j+1];if(!lo||lo.t<start||lo.t>a.t)continue;
  let raw;
  if(lo.t===a.t)raw=lo.v;
  else if(hi&&hi.t<=end&&hi.t-lo.t<=maxGap)raw=lo.v+(hi.v-lo.v)*(a.t-lo.t)/(hi.t-lo.t);
  else continue;
  out.push({t:a.t,raw:a.v,ref:correct(raw,refCal)});
 }return out;
}
function points(trace,doc){
 const map=new Map();const ms=t=>t<1e11?t*1000:t;
 if(trace)for(let i=0;i<trace.x.length;i++)if(Number.isFinite(trace.x[i])&&Number.isFinite(trace.y[i]))map.set(ms(trace.x[i]),trace.y[i]);
 if(Number.isFinite(doc?.last_ts)&&Number.isFinite(doc?.value))map.set(ms(doc.last_ts),doc.value);
 return [...map].sort((a,b)=>a[0]-b[0]).map(([t,v])=>({t,v}));
}
// Read historical raw data by the parent carrier's compact channel name.
function parentMID(carrier,mid){
 if(mid==='climate'+carrier.slice(1)||mid==='flow'+carrier.slice(1))return mid;
 const c=/^d([0-9])$/.exec(carrier),m=/^([a-z]+)([0-9])$/.exec(mid);
 return c&&m?m[1]+(Number(c[1])*10+Number(m[2])):mid;
}
function importHistory(doc,carrier,mid,cid){
 const parent=parentMID(carrier,mid);
 if(!doc||!doc.dv_local||doc.mid!==parent||doc.cid!==cid||
    (doc.native_bv?doc.source_mid!==mid:doc.source_mid!==carrier)||!Array.isArray(doc.metrics)||!Number.isInteger(doc.bsize)||doc.bsize<1)return null;
 // CORE owns and modifies the returned document. Never hand it the main RTDB object.
 const copy=JSON.parse(JSON.stringify(doc));
 copy.mid=mid;copy._id='/RTDB/'+mid;return copy;
}
// Plotly date axes return timezone-free UTC strings or epoch milliseconds.
function plotTime(v){
 if(typeof v==='number')return v;
 if(typeof v!=='string')return NaN;
 const text=v.replace(' ','T');
 return Date.parse(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(text)?text+'Z':text);
}
function windowFor(end,minutes,custom){
 return custom?{start:custom.start,end:custom.end}:{start:end-minutes*60000,end};
}
function inWindow(points,window,min=-Infinity){
 return points.filter(p=>p.t>=Math.max(window.start,min)&&p.t<=window.end);
}
// One result per channel; recalculation retains its local Apply switch.
// No measurement records are changed by either operation.
function fitChannel(previous,pairs,window){
 return {...fit(pairs),pairs,window:{...window},applied:previous?.applied===true};
}
function localValue(raw,result){return result?.applied?correct(raw,result):raw;}
const api={twoPoint,correct,stats,fit,pair,points,parentMID,importHistory,plotTime,windowFor,inWindow,fitChannel,localValue};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CALIBRATION_MATH=Object.freeze(api);
})(globalThis);
