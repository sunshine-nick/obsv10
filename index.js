// OBS V10: common connection and About first; DB only after core is ready.
(async()=>{try{
 await require("./core/browser-startup.js");
 await CAPIO_BROWSER_STARTUP();
 await require("./tabs/about.tab.js");
 await require("./tabs/operations.tab.js");
 await require("./tabs/devcon/eventlog.panel.js");
 await require("./core/io.browser.js");
 await require("./tabs/panelgen/ndd.engine.js");
 await require("./tabs/devcon/number.panel.js");
 await require("./ui/rtdb.tree.js");
 await require("./tabs/devcon/rtdb.tree.panel.js");
 const updateStatus=document.getElementById("doc-updates");
 let documentUpdates=0;
 CORE_FFDB.subscribeChanges(change=>{
  const cid=change.cid||CORE_CONNECTION.servers().find(s=>new URL(s.url).href===change.url)?.cid||"?";
  const latest=new Date().toLocaleTimeString()+" · "+cid+" · "+change.op+" "+change.id;
  updateStatus.textContent="DOC "+(++documentUpdates)+" | "+latest;
  updateStatus.title="Document updates received this OBS session | "+latest;
 });
 await require("./ui/tree.browser.js");
 await require("./ui/sf-tree.browser.js");
 await require("./core/metric-egress.browser.js");
 await require("./tabs/chartgen3/chartgen3.v10.js");
 await require("./tabs/configuration.tab.js");
 await require("./vendor/loadJosh.js");
 await require("./tabs/sf-ffdb.tab.js");
 await require("./tabs/sf-rtdb.tab.js");
 await require("./tabs/devcon/chart.panel.js");
 await require("./tabs/console.tab.js");
 await require("./tabs/chartgen3/chartgen3.tab.js");
 await require("./tabs/panelgen/panelgen.tab.js");
 await require("./tabs/frb/frb.v10.js");
 await require("./tabs/calibration/calibration.math.js");
 await require("./tabs/calibration/calibration.tab.js");
}catch(e){document.getElementById("tabcontent").textContent=String(e);console.error(e);}})();

