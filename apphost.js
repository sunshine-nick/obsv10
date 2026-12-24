// Standalone browser host. Application modules are the original OBS tabs.
(async()=>{
"use strict";
const content=document.getElementById("tabcontent");
const status=document.getElementById("primary-status");
document.getElementById("reload-btn").onclick=()=>location.reload();
const apps={
 calibration:{title:"Calibration",scripts:["./tabs/calibration/calibration.math.js","./tabs/calibration/calibration.tab.js"]}
};
try{
 const id=new URLSearchParams(location.search).get("app")||"calibration";
 if(!Object.hasOwn(apps,id))throw Error("Unknown application: "+id);
 const app=apps[id];
 document.title="capioCOR | "+app.title;
 document.getElementById("host-title").textContent="capioCOR | "+app.title;
 let panel=null;
 // Same panel and activation contract as OBS. Activate only after the tab
 // has loaded and has assigned its onactivate handler.
 globalThis.inittab=(tabId,title)=>{
  if(tabId!==id)throw Error("Unexpected application tab: "+tabId);
  if(!panel){
   panel=document.createElement("div");
   panel.className="tab-panel";panel.dataset.tab=tabId;
   content.replaceChildren(panel);
  }
  return panel;
 };
 globalThis.activateTab=tabId=>{
  if(tabId===id&&panel&&!panel.classList.contains("active")){
   panel.classList.add("active");panel.onactivate?.();
  }
 };
 await require("./core/browser-startup.js");
 await CAPIO_BROWSER_STARTUP();
 // AppHost owns the primary connection instead of loading the About tab.
 function renderPrimary(){
  const primary=CORE_CONNECTION.primary(),state=CORE_CONNECTION.state();
  status.textContent=primary?"Primary: "+(primary.name||primary.url):state.state==="connected"?"Identifying primary…":globalThis.OBS_HOSTED_PRIMARY?"Primary: "+state.state:"No primary server";
 }
 CORE_CONNECTION.subscribe(renderPrimary);
 if(globalThis.OBS_HOSTED_PRIMARY)CORE_CONNECTION.connect(OBS_HOSTED_PRIMARY);
 renderPrimary();
 for(const script of app.scripts)await require(script);
 if(!panel)throw Error("Application did not register a panel: "+id);
 activateTab(id);
}catch(error){
 status.textContent="Startup failed";
 content.textContent=String(error.message||error);
 console.error(error);
}
})();
