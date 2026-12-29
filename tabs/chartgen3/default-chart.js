// Shared Operations/FRB automatic composition. Runtime only; no descriptor persistence.
(function(){
 const NX=window.NX=window.NX||{};
 const colors=["#ff7f0e","#17becf","#2ebd59","#e377c2","#bcbd22"];
 NX.defaultChart=function(bindings,V10=NX.chartV10,engine=NX.ChartGen3){
  const label=mid=>V10.label?.(mid)||mid;
  const groups=new Map();
  for(const {mid,key} of bindings){
   if(!V10.keys(mid).includes(key))continue;
   if(!groups.has(mid))groups.set(mid,[]);
   if(!groups.get(mid).includes(key))groups.get(mid).push(key);
  }
  const mids=[...groups.keys()],keysFor=mid=>groups.get(mid);
  if(!mids.length)return null;
  const mode=V10.chartMode(mids.map(mid=>V10.timebase(mid))),isLR=mid=>V10.timebase(mid)!=='history';
  if(!mode)throw Error("Indexed and absolute-time series cannot share an X-axis");
  // Use the display group selected by the exception-first policy.
  // Never alter the underlying engineering unit or value of a metric.
  const axes={},series=[],groupsByUnit=new Map(),axisUnits=new Map();
  mids.forEach(mid=>keysFor(mid).forEach(key=>{
    const digital=V10.isBoolean?.(mid,key)===true;
    const defaults=V10.axisDefaults(mid,key);
    const unit=digital?"State":defaults.unit,group=digital?"boolean":defaults.group?"unit:"+defaults.group:"mid:"+mid+"."+key;
    const existing=groupsByUnit.has(group),i=existing?groupsByUnit.get(group):groupsByUnit.size;
    if(i>=4)throw Error("Select metrics with up to four distinct Y-axis scales");
    groupsByUnit.set(group,i);
    const y=i===0?"y":"y"+(i+1), side=(i===1||i===2)?"right":"left", color=colors[series.length%colors.length];
    const axis={side,anchor:"free",position:side==="right"?1:0,shift:i<2?0:side==="right"?50:-50,
      autorange:true,visible:true,showgrid:i===0,gridcolor:"#263448",showline:true,linewidth:1,
      linecolor:color,tickcolor:color,tickfont:{color},title:{text:unit||label(mid),font:{color}}};

    if(digital){axis.autorange=false;axis.fixedrange=true;axis.showgrid=false;axis.range=[0,24];axis.tickmode="array";axis.tickvals=[0,1];axis.ticktext=["false","true"];}
    else if(!defaults.autoRange){axis.autorange=false;axis.range=[defaults.min,defaults.max];if(defaults.dtick>0)axis.dtick=defaults.dtick;}
    if(i)axis.overlaying="y";
    const axisKey=i===0?"yaxis":"yaxis"+(i+1);
    if(!existing){axes[axisKey]=axis;axisUnits.set(axisKey,new Set([unit||label(mid)]));}
    else {
      // Multiple trace colours use one neutral axis.
      const shared=axes[axisKey],neutral="#c8d0dc";
      shared.linecolor=neutral;shared.tickcolor=neutral;shared.tickfont={color:neutral};shared.title.font={color:neutral};
      axisUnits.get(axisKey).add(unit||label(mid));shared.title.text=[...axisUnits.get(axisKey)].join(" · ");
    }
      const name=key==="value"||isLR(mid)?label(mid):label(mid)+"."+key;
      // A fixed-width blip marks each observed true sample; it does not interpolate duration across missing data.
      const plotly=digital?{type:"bar",name,meta:{booleanBlip:true},marker:{color},width:10000,opacity:0.95,hovertemplate:"%{x}<br>State: %{y:.0f}<extra>%{fullData.name}</extra>"}:
        {type:"scatter",mode:"lines",name,line:{color,width:2.5,dash:"solid"},fill:"none",opacity:1,...(unit?{hovertemplate:"%{x}<br>%{y} "+unit+"<extra>%{fullData.name}</extra>"}:{})};
      series.push({mid,key,y,timebase:V10.timebase(mid),plotly});
  }));
  const css=getComputedStyle(document.documentElement);
  const layout={paper_bgcolor:"#101623",plot_bgcolor:"#0c1220",font:{color:"#ffffff",size:parseInt(css.getPropertyValue("--fs_panel"))||14},autosize:true,
    margin:{l:groupsByUnit.size>3?100:55,r:groupsByUnit.size>2?100:55,t:45,b:45},
    xaxis:{type:"date",showgrid:true,gridcolor:"#263448",ticks:"outside"},
    showlegend:true,legend:{orientation:"h",x:0,y:1.12,xanchor:"left",yanchor:"top"},...axes};
  return engine.composeDescriptor({kind:mode==="history"?"timeseries":mode,name:"RTDB quick look",title:"RTDB quick look",layout,toolbar:{position:"bottom"},series});

 };
})();
