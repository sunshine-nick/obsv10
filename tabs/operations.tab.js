// OBS V10 Operations: observe the primary connection; no extra WS or history requests.
(function(){
"use strict";
const panel=inittab("operations","Operations");
panel.innerHTML=`<style>
.opsv10{height:100%;overflow:auto;padding:16px;font-size:var(--fs_panel)}
.opsv10 .bar{display:flex;gap:18px;flex-wrap:wrap;align-items:center;margin:10px 0}
.opsv10 .endpoint{color:var(--acc3)}
.opsv10 table{border-collapse:collapse;width:100%;font-size:.85em}
.opsv10 th,.opsv10 td{text-align:left;padding:6px 10px;border-bottom:1px solid var(--border);vertical-align:top}
.opsv10 th{position:sticky;top:0;background:var(--bg2)}
.opsv10 .values{font-family:monospace;white-space:pre-wrap;overflow-wrap:anywhere}
.opsv10 .fresh{color:#7edc91}.opsv10 .old{color:#eab56b}
.opsv10 button{background:var(--muted);color:var(--text);border:1px solid var(--border);padding:6px;font:inherit}
</style><div class="opsv10"><h2>Operations</h2><div class="endpoint"></div>
<div class="bar"><span class="groups"></span><span class="count"></span><span class="last"></span><button class="clear">Clear observation</button></div>
<p class="notice"></p><table><thead><tr><th>MID / BV ID</th><th>CID</th><th>Type</th><th>Current values</th><th>Source time</th><th>RX age</th><th>RX count</th></tr></thead><tbody></tbody></table></div>`;
const q=s=>panel.querySelector(s),body=q("tbody"),rows=new Map();
let count=0,last=0,dirty=true;
const state=()=>OBS_WS.state();
const fmt=v=>typeof v==="number"&&Number.isFinite(v)?String(Number(v.toFixed(4))):typeof v==="object"?JSON.stringify(v):String(v);
const time=ts=>Number.isFinite(ts)?new Date(ts<1e11?ts*1000:ts).toLocaleString():"—";
function clear(){rows.clear();count=0;last=0;dirty=true;}
function put(mid,m,msg,at,type){
 const cid=String(msg.cid||"");
 const key=JSON.stringify([cid,mid,type]);
 let r=rows.get(key);
 if(!r){r={mid,cid,type,count:0,values:{}};rows.set(key,r);}
 r.ts=msg.metrics.ts;r.at=at;r.count++;r.values=m;dirty=true;
}
function receive(e){
 if(e.kind==="state"){if(e.state==="connecting"||e.state==="disconnected"||e.state==="retrying")clear();dirty=true;return;}
 const msg=e.message,m=msg?.metrics;
 if(e.kind!=="message"||msg?.event!=="metric"||!m||typeof m.mid!=="string")return;
 const at=e.time||Date.now();count++;last=at;
 if(msg.type==="bv"&&msg.dv&&typeof msg.dv==="object"){
   for(const [mid,value] of Object.entries(msg.dv))put(mid,{value},msg,at,"bv");
 }else{
   const values={};for(const [k,v] of Object.entries(m))if(!["mid","type","ts","ctype","did"].includes(k))values[k]=v;
   put(m.mid,values,msg,at,String(m.type||"metric"));
 }
}
function render(){
 const s=state(),now=Date.now();
 q(".endpoint").textContent=s.state+(s.url?" · "+s.url:"");
 q(".groups").textContent="Metric groups: "+rows.size;
 q(".count").textContent="RX packets: "+count;
 q(".last").textContent="Last RX: "+(last?Math.max(0,Math.floor((now-last)/1000))+" s ago":"—");
 q(".notice").textContent=s.state!=="connected"?"Connect in About to observe live metrics.":!rows.size?"Waiting for metric events from the primary server…":"Live observation only — no FFDB or history requests.";
 if(dirty){
  body.replaceChildren();
  for(const r of [...rows.values()].sort((a,b)=>a.mid.localeCompare(b.mid)||a.cid.localeCompare(b.cid))){
   const tr=body.insertRow();
   for(const v of [r.mid,r.cid||"—",r.type,Object.entries(r.values).map(([k,v])=>k+" = "+fmt(v)).join("  "),time(r.ts),"",r.count])tr.insertCell().textContent=v;
   tr.cells[3].className="values";r.age=tr.cells[5];
  }
  dirty=false;
 }
 for(const r of rows.values()){if(!r.age)continue;const age=Math.max(0,Math.floor((now-r.at)/1000));r.age.textContent=age+" s";r.age.className=age>30?"old":"fresh";}
}
OBS_WS.subscribe(receive);
IRIS_EE.every("obs.operations.refresh",1000,render,null);
q(".clear").onclick=()=>IRIS_EE.emit("obs.operations.clear");
IRIS_EE.on("obs.operations.clear",()=>{clear();render();});
render();
})();
