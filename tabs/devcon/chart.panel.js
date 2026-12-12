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
  if(!mids.length){status.textContent="No numeric series selected";return;}
  const mode=V10.timebase(mids[0]),isLR=mid=>V10.timebase(mid)!=='history';
  if(!mids.every(mid=>V10.timebase(mid)===mode)){status.textContent="Select one timeline type at a time";return;}
  if(mids.length>4){status.textContent="Select up to four BV metric groups";return;}
  const axes={},series=[];
  mids.forEach((mid,i)=>{
    const y=i===0?"y":"y"+(i+1), side=i%2?"right":"left", color=colors[series.length%colors.length];
    const axis={side,anchor:"free",position:side==="right"?1:0,shift:i<2?0:side==="right"?50:-50,
      autorange:true,visible:true,showgrid:i===0,gridcolor:"#263448",showline:true,linewidth:1,
      linecolor:color,tickcolor:color,tickfont:{color},title:{text:mid+(V10.AL[mid]?.unit?" ("+V10.AL[mid].unit+")":""),font:{color}}};
    // Temporary unit-based quick-look defaults until named Y-axis assignments.
    const defaults=V10.axisDefaults(mid);
    if(!defaults.autoRange){axis.autorange=false;axis.range=[defaults.min,defaults.max];if(defaults.dtick>0)axis.dtick=defaults.dtick;}
    if(i)axis.overlaying="y";
    axes[i===0?"yaxis":"yaxis"+(i+1)]=axis;
    keysFor(mid).forEach(key=>{
      series.push({mid,key,y,timebase:V10.timebase(mid),plotly:{type:"scatter",mode:"lines",name:key==="value"||isLR(mid)?mid:mid+"."+key,line:{color:colors[series.length%colors.length],width:2.5,dash:"solid"},fill:"none",opacity:1}});
    });
  });
  const css=getComputedStyle(document.documentElement);
  const layout={paper_bgcolor:"#101623",plot_bgcolor:"#0c1220",font:{color:"#ffffff",size:parseInt(css.getPropertyValue("--fs_panel"))||14},autosize:true,
    margin:{l:mids.length>2?100:55,r:mids.length>3?100:55,t:45,b:45},
    xaxis:{type:"date",showgrid:true,gridcolor:"#263448",ticks:"outside"},
    showlegend:true,legend:{orientation:"h",x:0,y:1.12,xanchor:"left",yanchor:"top"},...axes};
  const desc=engine.composeDescriptor({kind:mode==="history"?"timeseries":mode,name:"RTDB quick look",title:"RTDB quick look",layout,toolbar:{position:"bottom"},series});
  const div=document.createElement("div");div.style.cssText="width:100%;height:100%";plot.append(div);
  status.textContent="";
  inst=engine.create({div,barDiv:bar,desc,hideExtraButtons:true,onlog:(msg)=>{if(token===generation)status.textContent=String(msg);}});
  if(inst.alive&&minutes!==60){inst.viewMins=minutes*60000;}
}
let ready=false;
IRIS_EE.on("obs.chart.selection",()=>{if(ready)render();});
IRIS_EE.on("obs.live.reset",()=>{generation++;clear();minutes=60;status.textContent="Select BV metrics in the RTDB panel";});
new ResizeObserver(()=>{if(inst?.alive&&inst.div.isConnected&&plot.clientWidth&&plot.clientHeight)try{window.Plotly.Plots.resize(inst.div);}catch{}}).observe(plot);
(async()=>{
  try{
    await require("./tabs/chartgen3/chartgen3.v10.js");
    await require("./vendor/plotly.min.js");
    await require("./tabs/chartgen3/chartgen3.engine.js");
    ready=true;render();
  }catch(e){status.textContent="Chart engine load failed: "+e.message;}
})();
})();
