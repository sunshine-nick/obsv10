// BV-only chart bindings; on-demand persisted history through the primary FFDB session.
(function(){
'use strict';
const host=devcon.querySelector('.dc-chart-content'), selection=OBS_CHART_SELECTION;
host.style.cssText='flex:1;min-height:0;display:flex;flex-direction:column;gap:6px;overflow:auto';
host.innerHTML='<div style="display:flex;gap:6px;flex-wrap:wrap"><select aria-label="Chart type"><option>Time series</option></select><button data-hours="1">1h</button><button data-hours="6">6h</button><button data-hours="24">24h</button><button data-hours="168">7d</button></div><small class="chart-status"></small><div class="chart-legend"></div><canvas style="flex:1;width:100%;min-height:100px"></canvas>';
const canvas=host.querySelector('canvas'),status=host.querySelector('.chart-status'),legend=host.querySelector('.chart-legend'), ctx=canvas.getContext('2d');
const palette=['#ffae72','#70b8ff','#7edc91','#d4a3ff','#e9d26a'];
let hours=1, generation=0, series=new Map(), errors=[];
function millis(t){return t<1e11?t*1000:t;}
function render(){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 canvas.width=w;canvas.height=h;ctx.clearRect(0,0,w,h);ctx.font=getComputedStyle(document.documentElement).getPropertyValue('--fs_mono').trim()+' monospace';
 const end=Date.now(),start=end-hours*3600000,groups=new Map();
 for(const name of selection){
  const d=OBS_LIVE_RTDB.AL[name],points=(series.get(name)||[]).filter(p=>p.t>=start&&p.t<=end);
  if(d&&Number.isFinite(d.ts)&&Number.isFinite(d.value)&&millis(d.ts)>=start&&millis(d.ts)<=end)points.push({t:millis(d.ts),v:d.value});
  points.sort((a,b)=>a.t-b.t);groups.set(name,points);
 }
 const values=[...groups.values()].flat().map(p=>p.v);
 legend.textContent=[...selection].join(' · ');
 if(!values.length){ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--text').trim();ctx.fillText('Select BV metrics in the RTDB panel',12,22);return;}
 let lo=Math.min(...values),hi=Math.max(...values);if(lo===hi){lo-=1;hi+=1;}
 const x=t=>48+(t-start)/(end-start)*Math.max(1,w-62),y=v=>12+(hi-v)/(hi-lo)*Math.max(1,h-42);
 ctx.fillStyle=getComputedStyle(document.documentElement).getPropertyValue('--text').trim();ctx.strokeStyle='#555';
 for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,yy=y(v);ctx.fillText(v.toFixed(2),0,yy);ctx.beginPath();ctx.moveTo(48,yy);ctx.lineTo(w-14,yy);ctx.stroke();}
 ctx.fillText(new Date(start).toLocaleTimeString(),48,h-8);ctx.fillText(new Date(end).toLocaleTimeString(),Math.max(48,w-80),h-8);
 let i=0;legend.replaceChildren();
 for(const [name,points] of groups){const color=palette[i++%palette.length];const label=document.createElement('span');label.style.color=color;label.textContent=name+'  ';legend.append(label);ctx.strokeStyle=color;ctx.fillStyle=color;ctx.beginPath();points.forEach((p,j)=>j?ctx.lineTo(x(p.t),y(p.v)):ctx.moveTo(x(p.t),y(p.v)));ctx.stroke();for(const p of points){ctx.beginPath();ctx.arc(x(p.t),y(p.v),2,0,Math.PI*2);ctx.fill();}}
}
async function load(){
 const token=++generation;series.clear();errors=[];render();
 if(!selection.size){status.textContent='Select metrics in BV tree';return;}
 const s=OBS_WS.state(),target=CORE_CONNECTION.servers().find(t=>t.url===s.url||new URL(t.url).href===new URL(s.url).href);
 if(s.state!=='connected'||!target){status.textContent='Connect in About';return;}
 status.textContent='Loading selected BV histories…';
 const c=CORE_FFDB.open(target.url,target.mode,OBS_WS);
 for(const name of selection){
  try{const doc=await c.get('/RTDB/'+name,true);if(token!==generation)return;
   const rows=Array.isArray(doc.metrics)?doc.metrics:[];series.set(name,rows.filter(r=>r&&Number.isFinite(r.ts)&&Number.isFinite(r.value)).map(r=>({t:millis(r.ts),v:r.value})));
  }catch(e){if(token!==generation)return;errors.push(name);}
 }
 if(token!==generation)return;status.textContent=errors.length?'History unavailable: '+errors.join(', ')+' — live values shown':'Selected BV history loaded';render();
}
host.querySelectorAll('[data-hours]').forEach(b=>b.onclick=()=>{hours=Number(b.dataset.hours);load();});
IRIS_EE.on('obs.chart.selection',()=>{void load();});
IRIS_EE.on('obs.live.metric',m=>{if(m.kind==='bv'&&selection.has(m.mid))render();});
window.addEventListener('obs-ui-change',render);new ResizeObserver(render).observe(canvas);status.textContent='Select metrics in BV tree';
})();