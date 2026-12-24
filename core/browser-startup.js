// Common browser runtime shared by OBS and AppHost. No tabs or UI.
globalThis.CAPIO_BROWSER_STARTUP=async function(){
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
 globalThis.CORE_RTDB=await import("./rtdb.js");
 await require("./core/live-rtdb.browser.js");
};
