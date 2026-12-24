const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../apphost.js"),"utf8");

function run(search,endpoint){
 const calls=[],elements=Object.create(null);
 function element(){
  const classes=new Set();
  return {textContent:"",className:"",dataset:{},children:[],
   classList:{contains:c=>classes.has(c),add:c=>classes.add(c)},
   replaceChildren(...children){this.children=children;}};
 }
 let primary=null,notify;
 const document={title:"",getElementById(id){return elements[id]??=element();},createElement:element};
 const context=vm.createContext({document,location:{search,reload(){calls.push("reload");}},URLSearchParams,console:{error(){}},OBS_HOSTED_PRIMARY:endpoint,
  CORE_CONNECTION:{subscribe(fn){notify=fn;},primary:()=>primary,state:()=>({state:primary?"connected":"disconnected"}),
   connect(url){calls.push(["connect",url]);primary={name:"blackbody",url};notify();}},
  CAPIO_BROWSER_STARTUP:async()=>{calls.push("CORE startup");},
  require:async script=>{
   calls.push(script);
   if(script.endsWith("calibration.tab.js")){
    const panel=context.inittab("calibration","Calibration");
    assert.equal(panel.classList.contains("active"),false);
    panel.onactivate=()=>{assert.equal(panel.classList.contains("active"),true);calls.push("activate");};
   }
  }});
 return {context,calls,elements,done:vm.runInContext(source,context)};
}
test("AppHost loads only the requested application and activates its existing tab after registration",async()=>{
 const app=run("?app=calibration","ws://blackbody:8081/");
 await app.done;
 assert.deepEqual(app.calls,["./core/browser-startup.js","CORE startup",["connect","ws://blackbody:8081/"],"./tabs/calibration/calibration.math.js","./tabs/calibration/calibration.tab.js","activate"]);
 assert.equal(app.elements["primary-status"].textContent,"Primary: blackbody");
 assert.equal(app.elements.tabcontent.children[0].dataset.tab,"calibration");
 app.context.activateTab("calibration");
 assert.equal(app.calls.filter(c=>c==="activate").length,1);
 app.elements["reload-btn"].onclick();assert.equal(app.calls.at(-1),"reload");
});
test("AppHost can run without a hosted primary and rejects unregistered application paths",async()=>{
 const standalone=run("?app=calibration",undefined);await standalone.done;
 assert.equal(standalone.elements["primary-status"].textContent,"No primary server");
 assert.equal(standalone.calls.at(-1),"activate");
 const missing=run("?app=../index",undefined);await missing.done;
 assert.deepEqual(missing.calls,[]);
 assert.equal(missing.elements.tabcontent.textContent,"Unknown application: ../index");
});
