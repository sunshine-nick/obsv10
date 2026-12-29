// Operations owns its chart selection; the shared tree owns presentation.
(function(){
 const AL=OBS_LIVE_RTDB.AL,selected=new Set();
 globalThis.OBS_CHART_SELECTION=selected;
 function keys(mid){return AL[mid]?.view_chart_keys instanceof Set?AL[mid].view_chart_keys:new Set();}
 const tree=OBS_RTDB_TREE.create({host:devcon.querySelector(".dc-rtdb"),context:OBS_LIVE_RTDB,selectionLabel:"Plot",
  selected:(mid,key)=>keys(mid).has(key),
  onSelect(mid,key,checked){
   const doc=AL[mid];if(!doc)return;
   const next=new Set(keys(mid));if(checked)next.add(key);else next.delete(key);
   doc.view_chart_keys=next;if(next.size)selected.add(mid);else selected.delete(mid);
   IRIS_EE.emit("obs.chart.selection");
  },
  onValue:(mid,key)=>OBS_NUMBER_PANELS.toggle(mid,key),valueSelected:(mid,key)=>OBS_NUMBER_PANELS.has(mid,key)
 });
 IRIS_EE.on("obs.live.metric",metric=>{
  const mid=metric.mid,valid=OBS_RTDB_TREE.numericKeys(AL,mid);
  // A change from scalar/record to a profile must not retain an invalid selection.
  const current=keys(mid);
  if(current.size&&(valid.includes("series")&&!current.has("series")||current.has("series")&&!valid.includes("series"))){
   current.clear();selected.delete(mid);IRIS_EE.emit("obs.chart.selection");
  }
  tree.metric(metric);
 });
 IRIS_EE.on("obs.live.groups",()=>tree.redraw());
 IRIS_EE.on("obs.live.reset",()=>{selected.clear();tree.reset();IRIS_EE.emit("obs.chart.selection");});
 IRIS_EE.on("obs.panel.selection",({mid})=>tree.refreshSelection(mid));
})();
