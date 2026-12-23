// Independent calibration application. The selected server's WS2 and CORE RTDB
// are the only data sources; nothing reads the Operations RTDB.
(function(){
'use strict';
const panel=inittab('calibration','Calibration');
let app=null;
panel.onactivate=()=>{
 if(!app)app=initialise(panel);
 app.refresh();
};
function initialise(host){
const M=CALIBRATION_MATH,EE=IRIS_EE;
host.innerHTML=`<style>
.calapp{height:100%;display:flex;flex-direction:column;gap:8px;padding:10px;overflow:auto;min-height:0}
.calapp .head,.calapp .controls{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.calapp .head h2{margin:0 auto 0 0}.calapp .status{color:var(--text);font-size:.9em}
.calapp button,.calapp select,.calapp input{font:inherit;background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:6px;padding:6px}
.calapp button{cursor:pointer;background:var(--acc)}.calapp button:disabled{opacity:.5;cursor:default}
.calapp input[type=number]{width:85px}.calapp input[type=text]{min-width:100px}
.calapp .grid{flex:1;min-height:0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-template-rows:repeat(2,minmax(230px,1fr));gap:8px}
.calapp .cell{min-width:0;min-height:0;border:1px solid var(--border);border-radius:8px;background:var(--bg2);padding:10px;display:flex;flex-direction:column;overflow:auto}
.calapp h3{margin:0 0 8px;font-size:1.05em}.calapp .plot{flex:1;min-height:160px;width:100%}
.calapp .cell[hidden]{display:none}.calapp .wide{grid-column:1/-1}.calapp .tall{grid-row:1/-1}
.calapp table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:.9em}
.calapp th,.calapp td{text-align:right;padding:5px;border-bottom:1px solid var(--border);white-space:nowrap}.calapp th:first-child,.calapp td:first-child{text-align:left;color:var(--acc3)}
.calapp .hint{font-size:.9em;margin:8px 0}.calapp .fields{display:grid;gap:10px;align-content:start}
.calapp .fields label{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.calapp .fields label span{min-width:125px}.calapp .connurl{width:min(360px,100%)}
.calapp .note{color:var(--acc3);min-height:1.3em}
@media(max-width:900px){.calapp .grid{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;overflow:auto}.calapp .wide,.calapp .tall{grid-column:auto;grid-row:auto}.calapp .plot{min-height:250px}}
</style><div class="calapp">
<div class="head"><h2>Sensor calibration</h2><label>Mode <select class="mode"><option value="connection">Connection</option><option value="reference">Reference calibration</option><option value="regression">Regression</option><option value="verification">Verification</option></select></label><span class="status">Disconnected</span></div>
<div class="grid">
<section class="cell first"><h3></h3><div class="plot"></div></section>
<section class="cell second"><h3></h3><div class="plot"></div></section>
<section class="cell third"><h3></h3><div class="plot"></div></section>
<section class="cell interaction"><h3></h3><div class="fields"></div><p class="note" role="status"></p><div class="results"></div></section>
</div></div>`;
const q=s=>host.querySelector(s), mode=q('.mode'), status=q('.status'), fields=q('.fields'), results=q('.results'), note=q('.note');
const cells=['first','second','third'].map(s=>q('.'+s)), plots=cells.map(c=>c.querySelector('.plot'));
const palette=['#ff8b38','#39b9d1','#4dbb78','#d48abd','#b6b846'];
const blank=()=>Object.create(null);
let session=null,seq=0,dirty=true,plotReady=false,endpoint='ws://192.168.16.199:8081/ws',carrier='d0';
let selected='',low=null,high=null,reference=null,compareStart=0,minutes=30,fitEnd=0,fits=blank(),fitPairs=blank(),validationStart=0;
function resetCalibration(){low=high=reference=null;compareStart=fitEnd=validationStart=0;fits=blank();fitPairs=blank();}
function say(s){note.textContent=s;}
function temperatures(){return Object.entries(session?.context.AL||{}).filter(([mid,d])=>d.dv_local&&d.source_mid===session.carrier&&typeof d.value==='number'&&/^(deg C|°C|degC)$/i.test(d.unit||'')).map(([mid])=>mid).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));}
function allPoints(mid){return M.points(session?.traces[mid],session?.context.AL[mid]);}
function latestTime(){return Math.max(0,...temperatures().map(mid=>allPoints(mid).at(-1)?.t||0));}
function fixed(v,n=4){return Number.isFinite(v)?v.toFixed(n):'—';}
function disconnect(){
 const s=session;if(!s)return;session=null;
 for(const [mid,fn] of s.historyHandlers)EE.off(s.prefix+mid+'.ghrdy',fn);
 s.context.close();s.socket?.close();status.textContent='Disconnected';dirty=true;
}
function connect(){
 let url;try{url=new URL(endpoint);if(!['ws:','wss:'].includes(url.protocol))throw Error('Use a WebSocket URL');}catch(e){say(e.message);return;}
 if(!carrier.trim()){say('Enter a Dryad MID');return;}
 disconnect();resetCalibration();selected='';say('');
 const s={url:url.href,prefix:'obs.calibration.'+(++seq)+'.',state:'connecting',carrier:carrier.trim(),cid:null,historyHandlers:new Map(),pendingHistory:new Set(),traces:blank(),socket:null};
 session=s;status.textContent='Connecting…';
 s.context=OBS_RTDB_CONTEXT.create((event,data)=>{
  if(session!==s)return;dirty=true;
  if(event==='obs.live.metric'&&data.kind==='bv'){
   const mid=data.mid,doc=s.context.AL[mid];
   if(!/^(deg C|°C|degC)$/i.test(doc?.unit||''))return;
   s.pendingHistory.add(mid);if(s.historyHandlers.has(mid))return;
   const fn=traces=>{if(session===s){s.traces[mid]=traces.find(t=>t.name==='value');dirty=true;}};
   s.historyHandlers.set(mid,fn);EE.on(s.prefix+mid+'.ghrdy',fn,null);
  }
 },()=>Promise.resolve(null),s.prefix,1);
 try{
  const ws=s.socket=new WebSocket(s.url,'nexus-protocol');ws.binaryType='arraybuffer';
  for(const kind of ['open','message','close','error'])ws['on'+kind]=e=>EE.emit('obs.calibration.socket',{s,kind,data:e.data});
 }catch(e){disconnect();say(e.message);}
 dirty=true;
}
EE.on('obs.calibration.socket',({s,kind,data})=>{
 if(s!==session)return;
 if(kind==='open'){
  s.state='subscribing';status.textContent='WS2 · requesting metrics';
  s.socket.send(JSON.stringify({event:'rtdb.reload',scope:'current'}));
 }else if(kind==='message'){
  if(typeof data!=='string')return;let m;try{m=JSON.parse(data);}catch{return;}
  if(m.event==='rtdb.error'){disconnect();say(m.error||'RTDB unavailable');return;}
  if(m.event==='rtdb.subscribed'&&m.scope==='current'){
   if(m.name!==s.carrier||!m.cid){disconnect();say('Connected device does not match the selected Dryad MID');return;}
   s.cid=m.cid;s.state='connected';status.textContent='WS2 · '+s.carrier+' connected';return;
  }
  if(s.state==='connected'&&m.event==='metric'&&m.cid===s.cid&&m.metrics?.mid===s.carrier){
   // Keep only the temperature attributes, using the existing CORE unit map.
   const source=m.metrics,keys=Object.keys(source).filter(k=>!['mid','type','ts','u'].includes(k));
   const units=CORE_UNITS.decode(keys,source.u);if(!units)return;
   const temps=keys.filter(k=>units[k]==='deg C');if(!temps.length)return;
   const metrics={mid:source.mid,type:source.type,ts:source.ts};
   for(const key of temps)metrics[key]=source[key];metrics.u=CORE_UNITS.encode(temps,units);
   s.context.receive({kind:'message',message:{...m,metrics}});
  }
 }else{disconnect();say('WS2 connection closed. Reconnect in Connection mode.');}
 dirty=true;
},null);
function requestHistory(){if(session)for(const mid of session.pendingHistory)if(EE.emit(session.prefix+mid+'.ghist',null)!==false)session.pendingHistory.delete(mid);}
function button(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=fn;fields.append(b);return b;}
function input(label,value,onchange,type='number'){
 const l=document.createElement('label'),span=document.createElement('span'),i=document.createElement('input');span.textContent=label;i.type=type;i.value=value;i.onchange=()=>onchange(i.value);l.append(span,i);fields.append(l);return i;
}
function hint(text){const p=document.createElement('p');p.className='hint';p.textContent=text;fields.append(p);}
function table(head,rows){
 const t=document.createElement('table'),h=t.createTHead().insertRow();for(const name of head){const th=document.createElement('th');th.textContent=name;h.append(th);}
 const body=t.createTBody();for(const row of rows){const tr=body.insertRow();for(const value of row)tr.insertCell().textContent=value;}
 results.replaceChildren(t);
}
let iceValue=0,steamValue=100,plateauMinutes=2;
function capture(which){
 const p=allPoints(selected),end=p.at(-1)?.t;
 if(!end||Date.now()-end>120000){say('No recent reference measurements');return;}
 const values=p.filter(a=>a.t>=end-plateauMinutes*60000);
 if(values.length<2){say('Wait for at least two measurements in the plateau window');return;}
 const raw=values.reduce((s,a)=>s+a.v,0)/values.length;
 const point={raw,known:which==='ice'?iceValue:steamValue,n:values.length,t:end};
 if(which==='ice')low=point;else high=point;
 reference=null;fits=blank();fitPairs=blank();compareStart=validationStart=fitEnd=0;
 if(low&&high){try{reference=M.twoPoint(low.raw,high.raw,low.known,high.known);}catch(e){say(e.message);dirty=true;return;}}
 say(which==='ice'?'Ice point captured':'High point captured');dirty=true;
}
function startComparison(){if(!reference){say('Calibrate the reference first');return;}compareStart=Math.max(Date.now(),latestTime()+1);fits=blank();fitPairs=blank();fitEnd=validationStart=0;say('Comparison started. Vary the common temperature and allow sensors to equilibrate.');dirty=true;}
function doFit(){
 if(!reference||!compareStart){say('Start a comparison after reference calibration');return;}
 const end=latestTime(),start=Math.max(compareStart,end-minutes*60000),out=blank(),pairs=blank(),errors=[];
 for(const mid of temperatures().filter(m=>m!==selected)){
  try{const p=M.pair(allPoints(mid),allPoints(selected),reference,start,end,180000);out[mid]=M.fit(p);pairs[mid]=p;}catch(e){errors.push(mid+': '+e.message);}
 }
 fits=out;fitPairs=pairs;fitEnd=end;validationStart=0;
 say(errors.length?errors.join('; '):'Regression complete. Switch to Verification for fresh data.');dirty=true;
}
function exportCoefficients(){
 if(!session||!reference||!Object.keys(fits).length){say('Connect and calculate regression before exporting');return;}
 const coefficients={[selected]:reference};
 for(const [mid,c] of Object.entries(fits))coefficients[mid]={slope:c.slope,offset:c.offset};
 const blob=new Blob([JSON.stringify({carrier:session.carrier,cid:session.context.AL[selected]?.cid,coefficients},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=session.carrier+'-calibration.json';a.click();URL.revokeObjectURL(url);
}
function showControls(){
 fields.replaceChildren();results.replaceChildren();say('');
 if(mode.value==='connection'){
  const url=input('Dryad WS2',endpoint,v=>endpoint=v,'text');url.className='connurl';
  input('Dryad carrier MID',carrier,v=>carrier=v,'text');
  button('Connect',connect);button('Disconnect',disconnect);
  hint('Connect directly to the discovered Dryad. Close its other WS2 sessions first. History starts when this connection opens.');
 }else if(mode.value==='reference'){
  const label=document.createElement('label');label.textContent='Reference sensor ';
  const sel=document.createElement('select');sel.className='ref-select';sel.onchange=()=>{selected=sel.value;resetCalibration();dirty=true;};label.append(sel);fields.append(label);
  input('Ice reference °C',iceValue,v=>iceValue=Number(v));
  input('High reference °C',steamValue,v=>steamValue=Number(v));
  input('Plateau minutes',plateauMinutes,v=>plateauMinutes=Math.max(1,Number(v)||1));
  hint('Capture each point only once the reference is stable. Enter the actual high-point temperature.');
  button('Capture ice point',()=>capture('ice'));button('Capture high point',()=>capture('high'));
 }else if(mode.value==='regression'){
  hint('Place all temperature sensors in the same thermal environment. Begin a fresh comparison after the reference calibration.');
  input('History minutes',minutes,v=>minutes=Math.max(1,Number(v)||30));
  button('Start comparison',startComparison);button('Calculate regression',doFit);
 }else{
  hint('Use fresh measurements after regression; do not refit during verification.');
  button('Start verification',()=>{if(!Object.keys(fits).length){say('Calculate regression first');return;}validationStart=Math.max(Date.now(),fitEnd+1);say('Collecting independent verification data');dirty=true;});
  button('Export coefficients',exportCoefficients);
  hint('Export only; driver write-back is not enabled.');
 }
 dirty=true;refresh();
}
mode.onchange=showControls;
function plot(index,title,traces,xTitle,yTitle){
 const cell=cells[index],el=plots[index];cell.hidden=false;cell.querySelector('h3').textContent=title;
 if(plotReady)Plotly.react(el,traces,{margin:{l:55,r:15,t:8,b:45},paper_bgcolor:'#121214',plot_bgcolor:'#151c28',font:{color:'#fff',size:12},legend:{orientation:'h'},xaxis:{title:xTitle,gridcolor:'#343a45'},yaxis:{title:yTitle,gridcolor:'#343a45'},autosize:true,uirevision:mode.value},{responsive:true,displaylogo:false});
}
function line(mid,points,cal,index){return {name:mid,x:points.map(p=>new Date(p.t)),y:points.map(p=>cal?M.correct(p.v,cal):p.v),type:'scatter',mode:'lines+markers',line:{color:palette[index%palette.length]},marker:{size:3},connectgaps:false};}
function update(){
 if(!host.classList.contains('active')||!dirty)return;dirty=false;
 const mids=temperatures(), refOptions=q('.ref-select');
 if(mids.length&&!mids.includes(selected)){selected=mids.includes('temp3')?'temp3':mids[0];resetCalibration();}
 if(refOptions){
  const options=Array.from(refOptions.options).map(o=>o.value);
  if(options.join()!==mids.join()){
   refOptions.replaceChildren(...mids.map(mid=>new Option(mid,mid)));
   refOptions.value=selected;
  }
 }
 const interaction=q('.interaction');interaction.classList.remove('wide','tall');
 for(const cell of cells){cell.hidden=true;cell.classList.remove('wide','tall');}
 const end=latestTime(),windowStart=end-minutes*60000;
 const raw=mids.map((mid,i)=>line(mid,allPoints(mid).filter(p=>p.t>=windowStart),null,i));
 const corrected=mids.filter(mid=>mid===selected?reference:fits[mid]).map((mid,i)=>line(mid,allPoints(mid).filter(p=>p.t>=Math.max(compareStart,windowStart)),mid===selected?reference:fits[mid],i));
 if(mode.value==='connection'){
  interaction.querySelector('h3').textContent='Connection and live metrics';interaction.classList.add('tall');
  cells[0].classList.add('tall');plot(0,'Temperature history',raw,'Time','°C');
  table(['MID','Temperature °C'],mids.map(mid=>[mid,fixed(session.context.AL[mid].value,3)]));
 }else if(mode.value==='reference'){
  interaction.querySelector('h3').textContent='Reference calibration';interaction.classList.add('tall');
  cells[0].classList.add('tall');const p=allPoints(selected).filter(a=>a.t>=windowStart);
  const traces=[line(selected||'Reference',p,null,0)];
  for(const [name,point] of [['Ice',low],['High',high]])if(point)traces.push({name,x:[new Date(point.t)],y:[point.raw],type:'scatter',mode:'markers',marker:{size:10}});
  plot(0,'Reference temperature',traces,'Time','°C');
  table(['Point','Raw °C','Actual °C','N'],[['Ice',fixed(low?.raw),fixed(low?.known),low?.n||'—'],['High',fixed(high?.raw),fixed(high?.known),high?.n||'—'],['Slope',fixed(reference?.slope,7),'Offset',fixed(reference?.offset,6)]]);
 }else if(mode.value==='regression'){
  interaction.querySelector('h3').textContent='Regression coefficients';
  plot(0,'Uncorrected temperatures',raw,'Time','°C');
  const traces=[];let i=0;
  for(const [mid,p] of Object.entries(fitPairs)){const color=palette[i++%palette.length],c=fits[mid],x=p.map(a=>a.raw);traces.push({name:mid,x,y:p.map(a=>a.ref),type:'scatter',mode:'markers',marker:{color,size:4}});const limits=[Math.min(...x),Math.max(...x)];traces.push({name:mid+' fit',x:limits,y:limits.map(v=>M.correct(v,c)),type:'scatter',mode:'lines',line:{color},showlegend:false});}
  plot(1,'Sensor regression',traces,'Raw sensor °C','Reference °C');
  plot(2,'Corrected temperatures',corrected,'Time','°C');
  table(['MID','Slope','Offset °C','R² %','N'],[[selected||'Reference',fixed(reference?.slope,6),fixed(reference?.offset),'—','—'],...Object.entries(fits).map(([mid,c])=>[mid,fixed(c.slope,6),fixed(c.offset),fixed(c.r2===null?null:100*c.r2,2),c.n])]);
 }else{
  interaction.querySelector('h3').textContent='Independent verification';
  const traces=[],rows=[];let i=0;
  if(validationStart)for(const [mid,c] of Object.entries(fits)){
   const pairs=M.pair(allPoints(mid),allPoints(selected),reference,validationStart,end,180000),s=M.stats(pairs,c);
   traces.push({name:mid,x:pairs.map(p=>new Date(p.t)),y:pairs.map(p=>M.correct(p.raw,c)-p.ref),type:'scatter',mode:'lines+markers',line:{color:palette[i++%palette.length]}});
   if(s)rows.push([mid,fixed(s.r2===null?null:s.r2*100,2),fixed(s.bias,3),fixed(s.rms,3),fixed(s.max,3),s.n]);
  }
  plot(0,'Residual error',traces,'Time','°C');plot(1,'Corrected temperatures',corrected,'Time','°C');plot(2,'Uncorrected temperatures',raw,'Time','°C');
  table(['MID','R² %','Bias °C','RMS °C','Max °C','N'],rows);
 }
}
function refresh(){dirty=true;if(host.classList.contains('active')){requestHistory();update();}}
EE.every('obs.calibration.refresh',2000,()=>{if(host.classList.contains('active')){requestHistory();update();}},null);
window.addEventListener('pagehide',disconnect,{once:true});
showControls();
require('./vendor/plotly.min.js').then(()=>{plotReady=true;refresh();}).catch(e=>say('Plotly unavailable: '+e.message));
return {refresh};
}
})();
