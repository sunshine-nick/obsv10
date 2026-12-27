// Independent calibration application: live Dryad WS2, optional read-only
// primary history at first MID, and local CORE RTDB. No operational writes.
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
.calapp .grid{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,45fr) minmax(0,55fr);grid-template-rows:repeat(2,minmax(230px,1fr));gap:8px}
.calapp .cell{min-width:0;min-height:0;border:1px solid var(--border);border-radius:8px;background:var(--bg2);padding:10px;display:flex;flex-direction:column;overflow:auto}
.calapp h3{margin:0 0 8px;font-size:1.05em}.calapp .plot{flex:1;min-height:160px;width:100%}
.calapp .cell[hidden]{display:none}.calapp .wide{grid-column:1/-1}.calapp .tall{grid-row:1/-1}
.calapp table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;font-size:.9em}
.calapp th,.calapp td{text-align:right;padding:5px;border-bottom:1px solid var(--border);white-space:nowrap}.calapp th:first-child,.calapp td:first-child{text-align:left;color:var(--acc3)}
.calapp .hint{font-size:.9em;margin:8px 0}.calapp .fields{display:grid;gap:10px;align-content:start}
.calapp .fields label{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.calapp .fields label span{min-width:125px}.calapp .connurl{width:min(360px,100%)}
.calapp .note{color:var(--acc3);min-height:1.3em}
.calapp .cal-table{font-size:.85em}
.calapp .cal-table th,.calapp .cal-table td{padding:3px 2px}
.calapp .cal-table input[type=checkbox]{accent-color:var(--acc3);cursor:pointer;width:16px;height:16px;margin:0;vertical-align:middle}
.calapp .cal-table input:disabled{cursor:default}
.calapp .cal-table td:nth-child(2),.calapp .cal-table td:nth-child(8),.calapp .cal-table td:last-child,.calapp .cal-table th:nth-child(2),.calapp .cal-table th:nth-child(8),.calapp .cal-table th:last-child{text-align:center}
.calapp .rangebar{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.calapp .rangebar button[aria-pressed=true]{background:var(--acc3)}
.calapp .range-text{font-size:.85em;margin-left:4px}
@media(max-width:900px){.calapp .grid{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;overflow:auto}.calapp .wide,.calapp .tall{grid-column:auto;grid-row:auto}.calapp .plot{min-height:250px}}
</style><div class="calapp">
<div class="head"><h2>Sensor calibration</h2><label>Mode <select class="mode"><option value="connection">Connection</option><option value="regression">Regression</option><option value="verification">Verification</option></select></label><span class="status">Disconnected</span></div>
<div class="rangebar"><span>Range</span><button data-min="60">1h</button><button data-min="360">6h</button><button data-min="720">12h</button><button data-min="1440">24h</button><button data-min="4320">3d</button><button data-min="10080">7d</button><span class="range-text"></span></div>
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
let selected='flow0.temp0',referenceSelect=null;
const reference={slope:1,offset:0};
let minutes=60,customRange=null,rangeRevision=0,fits=blank();
let calibrationTable=null,recordSeq=0;
function resetCalibration(){fits=blank();customRange=null;rangeRevision++;}
function selectedWindow(){return M.windowFor(latestTime()||Date.now(),minutes,customRange);}
function describeWindow(w){return new Date(w.start).toLocaleString()+' – '+new Date(w.end).toLocaleString();}
function setRange(n){minutes=n;customRange=null;rangeRevision++;dirty=true;update();}
for(const b of host.querySelectorAll('.rangebar button'))b.onclick=()=>setRange(Number(b.dataset.min));
function say(s){note.textContent=s;}
function groupMID(address){return address.split('.')[0];}
function property(address){return address.split('.')[1];}
function temperatures(){
 return Object.entries(session?.context.AL||{}).flatMap(([mid,d])=>{
  if(!d.dv_local)return [];
  if(d.native_bv)return Object.keys(d.units||{}).filter(k=>d.units[k]==='deg C'&&typeof d.value?.[k]==='number').map(k=>mid+'.'+k);
  return d.source_mid===session.carrier&&typeof d.value==='number'&&d.unit==='deg C'?[mid]:[];
 }).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
}
function temperatureDoc(address){
 const d=session?.context.AL[groupMID(address)],key=property(address);
 return key&&d?{last_ts:d.last_ts,cid:d.cid,value:d.value?.[key]}:d;
}
function allPoints(address){
 const t=session?.traces[groupMID(address)],key=property(address);
 return M.points(key&&t?{x:t.x,y:t.y.map(v=>v?.[key])}:t,temperatureDoc(address));
}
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
 disconnect();resetCalibration();say('');
 const s={url:url.href,prefix:'obs.calibration.'+(++seq)+'.',state:'connecting',carrier:carrier.trim(),cid:null,historyHandlers:new Map(),pendingHistory:new Set(),traces:blank(),socket:null};
 session=s;status.textContent='Connecting…';
 // The primary supplies history and calibration records, never live calibration data.
 s.primary=globalThis.CORE_CONNECTION?.primary()||null;
 s.imported=new Set();s.stored=blank();s.asked=new Set();s.recordJobs=new Map();
 s.context=OBS_RTDB_CONTEXT.create((event,data)=>{
  if(session!==s)return;dirty=true;
  if(event==='obs.live.metric'&&data.kind==='bv'){
   const mid=data.mid,doc=s.context.AL[mid];
   if(doc?.unit!=='deg C'&&!Object.values(doc?.units||{}).includes('deg C'))return;
   s.pendingHistory.add(mid);if(s.historyHandlers.has(mid))return;
   const fn=traces=>{if(session===s){s.traces[mid]=traces.find(t=>t.name==='value');dirty=true;}};
   s.historyHandlers.set(mid,fn);EE.on(s.prefix+mid+'.ghrdy',fn,null);
  }
 },async mid=>{
  if(!s.primary)return null;
  const parent=M.parentMID(s.carrier,mid);
  // If OBS already synchronized this MID, copy its history without a DB request.
  const local=M.importHistory(globalThis.OBS_LIVE_RTDB?.AL[parent],s.carrier,mid,s.cid);
  if(local){s.imported.add(mid);dirty=true;return local;}
  const state=globalThis.OBS_WS?.state();
  if(state?.state!=='connected'||new URL(state.url).href!==new URL(s.primary.url).href)return null;
  const id='/RTDB/'+parent;
  try{
   const platform=['JANUS','S3'].includes(String(s.primary.type).toUpperCase())?'janus':'hermes';
   const doc=await CORE_FFDB.open(s.primary.url,platform,OBS_WS).get(id);
   const history=M.importHistory(doc,s.carrier,mid,s.cid);
   if(history)s.imported.add(mid);
   dirty=true;return history;
  }catch(e){dirty=true;return null;}
 },s.prefix,1);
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
  if(s.state==='connected'&&m.event==='metric'&&m.cid===s.cid&&['climate'+s.carrier.slice(1),'flow'+s.carrier.slice(1)].includes(m.metrics?.mid)){
   s.context.receive({kind:'message',message:m});
  }else if(s.state==='connected'&&m.event==='metric'&&m.cid===s.cid&&m.metrics?.mid===s.carrier){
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
// The central record is read/written through the existing primary WS.
// No calibration management messages are sent to the Dryad WS2.
function primaryAvailable(s){
 const state=globalThis.OBS_WS?.state();
 return !!s?.primary&&state?.state==='connected'&&new URL(state.url).href===new URL(s.primary.url).href;
}
function recordRequest(s,kind,mids){
 if(!primaryAvailable(s))return false;
 const request='calibration:'+s.prefix+(++recordSeq),byParent=blank();
 const rows=mids.map(mid=>{
  const key=property(mid),parent=key?groupMID(mid):M.parentMID(s.carrier,mid);byParent[key?parent+'.'+key:parent]=mid;
  const row={mid:parent,cid:s.cid,carrier:s.carrier,...(key?{property:key}:{})};
  if(kind==='set'){const c=fits[mid];row.slope=c.slope;row.offset=c.offset;}
  return row;
 });
 s.recordJobs.set(request,{kind,mids,byParent,started:Date.now()});
 if(!OBS_WS.send(JSON.stringify({event:'rtdb.calibration.'+kind,request,rows}))){s.recordJobs.delete(request);return false;}
 return true;
}
function savedEqual(mid){
 const a=session?.stored[mid],b=fits[mid];return !!a&&!!b&&a.slope===b.slope&&a.offset===b.offset;
}
function saving(mid){return !!session&&[...session.recordJobs.values()].some(j=>j.kind==='set'&&j.mids.includes(mid));}
function saveResult(mid){
 if(!session||!fits[mid]||saving(mid)||savedEqual(mid))return;
 if(recordRequest(session,'set',[mid]))say('Saving '+mid+' to the primary RTDB…');
 else say('Connect to the primary server to save coefficients');
 dirty=true;update();
}
function requestRecords(){
 const s=session;if(!s)return;
 for(const [request,job] of s.recordJobs)if(Date.now()-job.started>15000){
  s.recordJobs.delete(request);if(job.kind==='set')say('No save confirmation from the primary server');
  dirty=true;
 }
 if(!primaryAvailable(s)||!s.cid)return;
 const mids=temperatures().filter(mid=>mid!==selected&&!s.asked.has(mid));
 if(mids.length&&recordRequest(s,'get',mids))for(const mid of mids)s.asked.add(mid);
}
globalThis.OBS_WS?.subscribe(e=>{
 const s=session;if(!s)return;
 if(e.kind==='state'&&e.state==='connected'&&primaryAvailable(s)){s.asked.clear();s.recordJobs.clear();dirty=true;requestRecords();update();return;}
 if(e.kind!=='message'||e.message?.event!=='rtdb.calibration.result')return;
 if(!primaryAvailable(s)||new URL(e.url).href!==new URL(s.primary.url).href)return;
 const m=e.message,job=s.recordJobs.get(m.request);if(!job)return;s.recordJobs.delete(m.request);
 if(m.error){if(job.kind==='set')say(m.error);dirty=true;update();return;}
 for(const row of m.rows||[]){
  const mid=job.byParent[row.property?row.mid+'.'+row.property:row.mid];if(!mid)continue;
  if(row.error){if(job.kind==='set')say(mid+': '+row.error);continue;}
  if(row.calibration)s.stored[mid]=row.calibration;else delete s.stored[mid];
  if(job.kind==='set')say(mid+' saved · not installed in Dryad');
 }
 dirty=true;update();
});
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
function doFit(mid){
 if(!session||!temperatures().includes(selected)){say('Connect and wait for '+selected+' reference data');return;}
 const window=selectedWindow();
 try{
  const pairs=M.pair(allPoints(mid),allPoints(selected),reference,window.start,window.end,180000);
  fits[mid]=M.fitChannel(fits[mid],pairs,window);
  say(mid+' calculated · '+describeWindow(window));
 }catch(e){say(mid+': '+e.message+(fits[mid]?' · previous result retained':''));}
 dirty=true;update();
}
function renderCalibrationTable(mids){
 // Keep the input elements stable while live metric updates redraw the plots.
 const ordered=[...(mids.includes(selected)?[selected]:[]),...mids.filter(mid=>mid!==selected)];
 if(!calibrationTable||calibrationTable.reference!==selected||calibrationTable.ids.join()!==ordered.join()||calibrationTable.table.parentNode!==results){
  const t=document.createElement('table');t.className='cal-table';
  const h=t.createTHead().insertRow();
  for(const name of ['MID','Calc','Slope','Offset °C','R² %','Pearson %','N','Apply','Save']){const th=document.createElement('th');th.textContent=name;h.append(th);}
  const rows=new Map(),body=t.createTBody();
  for(const mid of ordered){
   const tr=body.insertRow(),cells=Array.from({length:9},()=>tr.insertCell());cells[0].textContent=mid;
   if(mid===selected){cells[1].textContent='Ref';cells[2].textContent='1.0000';cells[3].textContent='0.000';cells[4].textContent=cells[5].textContent=cells[6].textContent=cells[7].textContent=cells[8].textContent='—';continue;}
   const calc=document.createElement('input');calc.type='checkbox';calc.setAttribute('aria-label','Calculate '+mid);
   calc.onchange=()=>{if(calc.checked){calc.checked=false;doFit(mid);}};
   const apply=document.createElement('input');apply.type='checkbox';apply.setAttribute('aria-label','Apply '+mid+' locally');
   apply.onchange=()=>{if(fits[mid]){fits[mid].applied=apply.checked;dirty=true;update();}};
   const save=document.createElement('input');save.type='checkbox';save.setAttribute('aria-label','Save '+mid+' to primary RTDB');
   save.onchange=()=>{save.checked=!!session?.stored[mid];saveResult(mid);};
   cells[1].append(calc);cells[7].append(apply);cells[8].append(save);rows.set(mid,{calc,apply,save,cells});
  }
  calibrationTable={table:t,ids:ordered,reference:selected,rows};results.replaceChildren(t);
 }
 for(const [mid,{calc,apply,save,cells}] of calibrationTable.rows){
  const c=fits[mid];calc.disabled=!mids.includes(selected);apply.disabled=!c;apply.checked=c?.applied===true;
  const stored=session?.stored[mid],shown=c||stored;
  save.checked=!!stored;save.disabled=!c||!primaryAvailable(session)||saving(mid)||savedEqual(mid);
  save.title=saving(mid)?'Saving…':stored?'Stored slope '+stored.slope+', offset '+stored.offset+'; '+(stored.installed?'installed':'not installed')+(c&&!savedEqual(mid)?' · click to replace with current result':''):'Save calculated coefficients to primary RTDB';
  cells[2].textContent=fixed(shown?.slope,6);cells[3].textContent=fixed(shown?.offset,4);
  cells[4].textContent=fixed(c?.r2==null?null:100*c.r2,2);cells[5].textContent=fixed(c?.r==null?null:100*c.r,2);cells[6].textContent=c?.n??'—';
  cells[0].title=c?describeWindow(c.window):stored?'Stored coefficients (not applied locally)':'';
 }
}
function exportCoefficients(){
 if(!session||!Object.keys(fits).length){say('Connect and calculate regression before exporting');return;}
 const coefficients={[selected]:reference};
 for(const [mid,c] of Object.entries(fits))coefficients[mid]={slope:c.slope,offset:c.offset};
 const blob=new Blob([JSON.stringify({carrier:session.carrier,cid:temperatureDoc(selected)?.cid,coefficients},null,2)],{type:'application/json'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=session.carrier+'-calibration.json';a.click();URL.revokeObjectURL(url);
}
function updateReferenceOptions(mids){
 if(!referenceSelect)return;
 const options=mids.includes(selected)?mids:[selected,...mids];
 if(Array.from(referenceSelect.options,o=>o.value).join()!==options.join()){
  referenceSelect.replaceChildren(...options.map(mid=>{const option=document.createElement('option');option.value=mid;option.textContent=mid;return option;}));
 }
 for(const option of referenceSelect.options)option.disabled=!mids.includes(option.value);
 referenceSelect.value=selected;referenceSelect.disabled=!mids.length;
}
function showControls(){
 referenceSelect=null;fields.replaceChildren();results.replaceChildren();say('');
 if(mode.value==='connection'){
  const url=input('Dryad WS2',endpoint,v=>endpoint=v,'text');url.className='connurl';
  input('Dryad carrier MID',carrier,v=>carrier=v,'text');
  button('Connect',connect);button('Disconnect',disconnect);
  hint('Connect directly to the discovered Dryad. Select a range to inspect history. Matching history from the connected primary is copied once, then live data comes from WS2.');
 }else if(mode.value==='regression'){
  const label=document.createElement('label'),name=document.createElement('span');name.textContent='Reference sensor';
  const select=referenceSelect=document.createElement('select');select.setAttribute('aria-label','Reference sensor');
  select.onchange=()=>{
   if(select.value===selected||!temperatures().includes(select.value))return;
   selected=select.value;fits=blank();rangeRevision++;
   say('Reference: '+selected+' · calculate new regressions');refresh();
  };
  label.append(name,select);fields.append(label);
  hint('Select the time range. Calc fits to the selected reference; Apply previews locally; Save stores the result in the primary MID.');
 }else{
  hint('Select a historical or live time range to verify the locally applied corrections. No refitting.');
  button('Export coefficients',exportCoefficients);
  hint('Export only; driver write-back is not enabled.');
 }
 dirty=true;refresh();
}
mode.onchange=showControls;
function plot(index,title,traces,xTitle,yTitle,window=null){
 const cell=cells[index],el=plots[index];cell.hidden=false;cell.querySelector('h3').textContent=title;
 if(plotReady){
  el.calTimeAxis=!!window;
  const xaxis={title:xTitle,gridcolor:'#343a45',...(window?{type:'date',range:[window.start,window.end],autorange:false}:{type:'linear',autorange:true})};
  Promise.resolve(Plotly.react(el,traces,{margin:{l:55,r:15,t:8,b:45},paper_bgcolor:'#121214',plot_bgcolor:'#151c28',font:{color:'#fff',size:12},legend:{orientation:'h'},xaxis,yaxis:{title:yTitle,gridcolor:'#343a45'},autosize:true,uirevision:mode.value+':'+rangeRevision},{responsive:true,displaylogo:false})).then(()=>{
   if(el.calRangeBound||!el.on)return;el.calRangeBound=true;
   el.on('plotly_relayout',e=>{
    if(!el.calTimeAxis)return;
    const r=e['xaxis.range']||[e['xaxis.range[0]'],e['xaxis.range[1]']];
    if(e['xaxis.autorange']){setRange(minutes);return;}
    const start=M.plotTime(r[0]),end=M.plotTime(r[1]);
    if(Number.isFinite(start)&&Number.isFinite(end)&&end>start){
     const current=selectedWindow();if(Math.abs(current.start-start)<1&&Math.abs(current.end-end)<1)return;
     customRange={start,end};rangeRevision++;dirty=true;update();
    }
   });
  });
 }
}
function line(mid,points,cal,index){return {name:mid,x:points.map(p=>p.t),y:points.map(p=>M.localValue(p.v,cal)),type:'scatter',mode:'lines+markers',line:{color:palette[index%palette.length]},marker:{size:3},connectgaps:false};}
function update(){
 if(!host.classList.contains('active')||!dirty)return;dirty=false;
 const mids=temperatures(),window=selectedWindow();
 for(const b of host.querySelectorAll('.rangebar button'))b.setAttribute('aria-pressed',String(!customRange&&Number(b.dataset.min)===minutes));
 q('.range-text').textContent=describeWindow(window)+(customRange?' · selected':' · live');
 const interaction=q('.interaction');interaction.classList.remove('wide','tall');
 for(const cell of cells){cell.hidden=true;cell.classList.remove('wide','tall');}
 const raw=mids.map((mid,i)=>line(mid,M.inWindow(allPoints(mid),window),null,i));
 // Show only the reference and successfully fitted, applied channels.
 // Until Apply is selected the corrected chart is empty.
 const hasApplied=mids.some(mid=>fits[mid]?.applied);
 const corrected=hasApplied?mids.flatMap((mid,i)=>mid===selected||fits[mid]?.applied?[line(mid,M.inWindow(allPoints(mid),window),fits[mid],i)]:[]):[];
 if(mode.value==='connection'){
  interaction.querySelector('h3').textContent='Connection and live metrics';interaction.classList.add('tall');
  cells[0].classList.add('tall');plot(0,'UNCORRECTED main RTDB',raw,'Time','°C',window);
  table(['MID','Temperature °C','History'],mids.map(mid=>[mid,fixed(temperatureDoc(mid).value,3),session.imported.has(groupMID(mid))?'Primary':'WS2']));
 }else if(mode.value==='regression'){
  interaction.querySelector('h3').textContent='Regression coefficients';
  updateReferenceOptions(mids);
  plot(0,'UNCORRECTED main RTDB',raw,'Time','°C',window);
  const traces=[];
  for(const [mid,c] of Object.entries(fits)){const color=palette[mids.indexOf(mid)%palette.length]||palette[0],p=c.pairs,x=p.map(a=>a.raw);traces.push({name:mid,x,y:p.map(a=>a.ref),type:'scatter',mode:'markers',marker:{color,size:4}});const limits=[Math.min(...x),Math.max(...x)];traces.push({name:mid+' fit',x:limits,y:limits.map(v=>M.correct(v,c)),type:'scatter',mode:'lines',line:{color},showlegend:false});}
  plot(1,'Sensor regression',traces,'Raw sensor °C',selected+' °C');
  plot(2,'CORRECTED temporary RTDB',corrected,'Time','°C',window);
  renderCalibrationTable(mids);
 }else{
  const active=Object.entries(fits).filter(([mid,c])=>c.applied);
  const overlap=active.some(([mid,c])=>window.start<=c.window.end&&window.end>=c.window.start);
  interaction.querySelector('h3').textContent=!active.length?'Verification · no applied corrections':overlap?'Verification · includes fit interval':'Independent verification';
  const traces=[],rows=[];
  if(mids.includes(selected)){
   const points=M.inWindow(allPoints(selected),window);
   if(points.length)traces.push({name:selected,x:points.map(p=>p.t),y:points.map(()=>0),type:'scatter',mode:'lines+markers',line:{color:palette[mids.indexOf(selected)%palette.length]},marker:{size:3}});
  }
  for(const [mid,c] of active){
   const pairs=M.pair(allPoints(mid),allPoints(selected),reference,window.start,window.end,180000),s=M.stats(pairs,c);
   traces.push({name:mid,x:pairs.map(p=>p.t),y:pairs.map(p=>M.correct(p.raw,c)-p.ref),type:'scatter',mode:'lines+markers',line:{color:palette[mids.indexOf(mid)%palette.length]||palette[0]}});
   if(s)rows.push([mid,fixed(s.r2===null?null:s.r2*100,2),fixed(s.r===null?null:s.r*100,2),fixed(s.bias,3),fixed(s.rms,3),fixed(s.max,3),s.n]);
  }
  plot(0,'UNCORRECTED main RTDB',raw,'Time','°C',window);plot(1,'Residual error',traces,'Time','°C',window);plot(2,'CORRECTED temporary RTDB',corrected,'Time','°C',window);
  table(['MID','R² %','Pearson %','Bias °C','RMS °C','Max °C','N'],rows);
 }
}
function refresh(){dirty=true;if(host.classList.contains('active')){requestHistory();requestRecords();update();}}
EE.every('obs.calibration.refresh',2000,()=>{if(host.classList.contains('active')){requestHistory();requestRecords();update();}},null);
window.addEventListener('pagehide',disconnect,{once:true});
showControls();
require('./vendor/plotly.min.js').then(()=>{plotReady=true;refresh();}).catch(e=>say('Plotly unavailable: '+e.message));
return {refresh};
}
})();

