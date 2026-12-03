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
 await require("./tabs/about.tab.js");
 await require("./core/live-rtdb.browser.js");
 await require("./tabs/operations.tab.js");
 await require("./tabs/devcon/target.panel.js");
 await require("./tabs/devcon/eventlog.panel.js");
 await require("./tabs/devcon/active-list.panel.js");
 await require("./tabs/devcon/rtdb.tree.panel.js");
 await require("./tabs/devcon/console.panel.js");
 await require("./core/ffdb-transport.browser.js");
 await require("./core/ffdb-client.browser.js");
 await require("./ui/tree.browser.js");
 await require("./tabs/db.tab.js");
}catch(e){document.getElementById("tabcontent").textContent=String(e);console.error(e);}})();
