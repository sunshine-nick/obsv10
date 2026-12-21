// Local JOSH loader, based on the OBS V9 vendor loader. Share in-flight loading.
(function(){
"use strict";
let pending=null;
window.ensureJosh=function(){
 if(!document.querySelector("link[data-josh]")){
  const link=document.createElement("link");link.rel="stylesheet";link.href="./vendor/josh.css";link.setAttribute("data-josh","1");document.head.appendChild(link);
 }
 if(window.JSONEditor)return Promise.resolve();
 if(!pending)pending=new Promise((resolve,reject)=>{
  const script=document.createElement("script");script.src="./vendor/josh.js";script.async=true;
  script.onload=()=>window.JSONEditor?resolve():reject(Error("JOSH unavailable"));
  script.onerror=()=>{script.remove();reject(Error("Failed to load josh.js"));};
  document.head.appendChild(script);
 }).catch(e=>{pending=null;throw e;});
 return pending;
};
})();
