// OBS V10: common connection and About first; DB only after core is ready.
(async()=>{try{
 await require("./core/ee_v9.browser.js");
 await require("./core/live_list.js");
 await require("./core/wire.js");
 await require("./core/ws.browser.js");
 await require("./core/connection.browser.js");
 const EE=globalThis.IRIS_EE;
 EE.configure({tick_ms:5},{now_ms:()=>performance.now()});
 OBS_WS.configure(EE);CORE_CONNECTION.configure(EE);
 function sync(){const n=new Date();EE.sync(n.getHours()*3600+n.getMinutes()*60+n.getSeconds()+n.getMilliseconds()/1000,n.getTime()/1000);}
 sync();EE.schedule();
 const tick=setInterval(()=>EE.schedule(),EE.tick_ms()),clock=setInterval(sync,30000);
 window.addEventListener("pagehide",()=>{clearInterval(tick);clearInterval(clock);},{once:true});
 // Hosted OBS uses the serving Hermes; standalone OBS retains its local choice.
 if(location.protocol==="http:"||location.protocol==="https:"){
  try{
   const response=await fetch("./obs-bootstrap.json",{cache:"no-store"});
   if(response.ok){
    const config=await response.json();
    if(Number.isInteger(config.wsPort)&&config.wsPort>0&&config.wsPort<=65535){
     const endpoint=new URL(location.href);
     endpoint.protocol=location.protocol==="https:"?"wss:":"ws:";
     endpoint.port=String(config.wsPort);
     endpoint.pathname="/";endpoint.search="";endpoint.hash="";
     globalThis.OBS_HOSTED_PRIMARY=endpoint.href;
    }
   }
  }catch(_){}
 }
 await require("./core/ffdb-transport.browser.js");
 await require("./core/ffdb-client.browser.js");
 CORE_FFDB.configure(OBS_WS,url=>CORE_CONNECTION.servers().find(s=>new URL(s.url).href===url)?.cid||"");
 globalThis.CORE_RTDB=await import("./core/rtdb.js");
 await require("./core/live-rtdb.browser.js");
 await require("./tabs/about.tab.js");
 await require("./tabs/operations.tab.js");
 await require("./tabs/devcon/eventlog.panel.js");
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
 await require("./tabs/configuration.tab.js");
 await require("./vendor/loadJosh.js");
 await require("./tabs/sf-ffdb.tab.js");
 await require("./tabs/sf-rtdb.tab.js");
 await require("./tabs/devcon/chart.panel.js");
 await require("./tabs/console.tab.js");
 await require("./tabs/chartgen3/chartgen3.tab.js");
 await require("./tabs/frb/frb.v10.js");
 await require("./tabs/calibration/calibration.math.js");
 await require("./tabs/calibration/calibration.tab.js");
}catch(e){document.getElementById("tabcontent").textContent=String(e);console.error(e);}})();





