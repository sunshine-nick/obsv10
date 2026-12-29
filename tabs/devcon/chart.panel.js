// Volatile Operations chart, using the existing ChartGen3 engine and primary FFDB session.
(function(){
"use strict";
const host=devcon.querySelector(".dc-chart-content"), selection=OBS_CHART_SELECTION;
host.style.cssText="flex:1;min-height:0;display:flex;flex-direction:column;gap:8px;overflow:hidden";
host.innerHTML='<div class="quick-plot" style="flex:1;min-height:0;width:100%;position:relative"></div><div class="quick-bar"></div><small class="quick-status" role="status">Select BV metrics in the RTDB panel</small>';
const plot=host.querySelector(".quick-plot"),bar=host.querySelector(".quick-bar"),status=host.querySelector(".quick-status");
const colors=["#ff7f0e","#17becf","#2ebd59","#e377c2","#bcbd22"];
let inst=null, generation=0, minutes=60;
function clear(){
  if(inst){if(inst.alive)minutes=inst.viewMins/60000;inst.destroy();inst=null;}
  plot.replaceChildren();bar.replaceChildren();
}
function render(){
  const engine=window.NX?.ChartGen3,V10=window.NX?.chartV10;
  if(!engine||!V10||!window.Plotly){status.textContent="Chart engine not available";return;}
  const token=++generation;
  clear();
  if(!selection.size){status.textContent="Select BV metrics in the RTDB panel";return;}
  const keysFor=mid=>{
    const v=V10.AL[mid]?.value;
    if(!['series','mission'].includes(v?.form)&&v&&typeof v==='object'&&Number.isFinite(v.start_ts)&&Number.isFinite(v.interval)&&Number.isInteger(v.count)&&v.count>0&&Object.hasOwn(v,'P00'))return [];
    return V10.keys(mid).filter(key=>V10.AL[mid]?.view_chart_keys?.has(key));
  };
  const mids=[...selection].filter(mid=>keysFor(mid).length);
  if(!mids.length){status.textContent="No plottable series selected";return;}
  let desc;try{desc=window.NX.defaultChart(mids.flatMap(mid=>keysFor(mid).map(key=>({mid,key}))));}catch(e){status.textContent=e.message;return;}
  const div=document.createElement("div");div.style.cssText="width:100%;height:100%";plot.append(div);
  status.textContent="";
  inst=engine.create({div,barDiv:bar,desc,hideExtraButtons:true,onlog:(msg)=>{if(token===generation)status.textContent=String(msg);}});
  if(inst.alive&&minutes!==60){inst.viewMins=minutes*60000;}
}
let ready=false;
IRIS_EE.on("obs.chart.selection",()=>{if(ready)render();});
IRIS_EE.on("obs.chart.policy",()=>{if(ready)render();});
IRIS_EE.on("obs.live.reset",()=>{generation++;clear();minutes=60;status.textContent="Select BV metrics in the RTDB panel";});
new ResizeObserver(()=>{if(inst?.alive&&inst.div.isConnected&&plot.clientWidth&&plot.clientHeight)try{window.Plotly.Plots.resize(inst.div);}catch{}}).observe(plot);
(async()=>{
  try{
    await require("./tabs/chartgen3/chartgen3.v10.js");
    await require("./vendor/plotly.min.js");
    await require("./tabs/chartgen3/chartgen3.engine.js");
    await require("./tabs/chartgen3/default-chart.js");
    ready=true;render();
  }catch(e){status.textContent="Chart engine load failed: "+e.message;}
})();
})();
