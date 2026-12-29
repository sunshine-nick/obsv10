const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const source=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
class Element{
 constructor(tag){this.tagName=tag;this.children=[];this.style={};this.hidden=false;this.clientHeight=0;this.classList={add(){},remove(){},toggle(){}};}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 addEventListener(){}
 get childElementCount(){return this.children.length;}
 querySelector(){return null;}
}
const nodes=new Map(),q=s=>{if(!nodes.has(s))nodes.set(s,new Element(s));return nodes.get(s);};
let action,rows,refresh;const calls=[];
const dryad={key:"expected:d0",name:"d0",type:"DRYAD",online:true,parentKey:"primary",target:{url:"ws://d0:8081/ws",mode:"dryad"}};
const root={key:"primary",name:"Hermes",type:"HERMES",online:true,primary:true,target:{url:"ws://hermes:8081/",mode:"hermes"}};
const startup={_id:"/CORE/Config/startup",features:{sensors:true,relay:true,pid:true,rtdb_observer:false},config:{relay:{gpio:3},pid:{gpio:4,kp:10,period_ms:5000,heat:true},sensors:{period_ms:10000,hourly:{climate:false,flow:false}}}};
startup.config.sensors.aht20=56;startup.config.sensors.owt_roms=["2800000000000001"];
const descriptors={
 aht20:{chip:"AHT20",description:"Temperature / humidity",bv:"climate0",status:"detected",address:56,properties:["temp0","humi0"],settings:[{key:"aht20",label:"Address",format:"hex",default:56}],hourly:{key:"climate",fields:[["temp0","temp0_avg","temp0_min","temp0_max"]]}},
 ds18b20:{chip:"DS18B20",description:"Temperature",bv:"flow0",status:"detected",properties:["temp0"],bus:"1-Wire",instances:[{property:"temp0",address:"2800000000000001"}],detected:["2800000000000001","2800000000000002"],settings:[{key:"owt_roms",format:"roms"}],hourly:{key:"flow",fields:[]}},
 relay:{feature:"relay",chip:"Relay",description:"Output device",bv:"valve0",direction:"output",status:"ready",settings:[{key:"gpio",label:"GPIO",default:3}]},
 pid:{feature:"pid",chip:"PID",description:"Virtual output",bv:"pid0",direction:"output",status:"ready",properties:["op","pv","sp","kp"],settings:[{key:"gpio",label:"GPIO",default:4},{key:"kp",label:"Kp",default:10},{key:"period_ms",label:"Scan (ms)",default:10000},{key:"heat",label:"Heating (unchecked = cooling)",default:true}]}
};
let stored=structuredClone(startup),writeMode="ok",readMode="ok",withoutPID=false;
const context=vm.createContext({URL,ResizeObserver:class{observe(){}},document:{createElement:t=>new Element(t)},inittab:()=>({querySelector:q}),
 SF_TREE:{createInventory:()=>()=>({rootURL:root.target.url,rows:[root,dryad]}),create(o){action=o.actions[0];return {render(r){rows=r;}};}},
 CORE_CONNECTION:{subscribe(fn){refresh=fn;}},OBS_WS:{subscribe(){}},
 CORE_FFDB:{open(url,mode){assert.equal(url,dryad.target.url);assert.equal(mode,"dryad");return {
   async get(id){calls.push(["get",id]);if(readMode==="reject")throw Error("WS2 unavailable");return id==="/CORE/ID"?{name:"d0"}:id.startsWith("/CORE/Devices/")?structuredClone(descriptors[id.split("/").at(-1)]):structuredClone(stored);},
   async list(prefix){calls.push(["list",prefix]);return Object.keys(descriptors).filter(k=>!(withoutPID&&k==="pid")).map(k=>prefix+k);},
   async put(id,doc){calls.push(["put",id,structuredClone(doc)]);if(writeMode==="reject")return false;if(writeMode==="ok")stored=structuredClone(doc);return true;},close(){calls.push(["close"]);}
 };}}
});
vm.runInContext(source("tabs/configuration.tab.js"),context);
const tick=()=>new Promise(setImmediate);
function all(node){return [node,...node.children.flatMap(all)];}
(async()=>{
 assert.equal(calls.length,0,"configuration is loaded only on selection");
 const row=rows.find(r=>r.name==="d0");assert(row&&action.when(row));
 readMode="reject";action.handler(row);await tick();
 assert.deepEqual(calls,[["get","/CORE/ID"],["close"]]);
 assert(q(".editor").children.some(n=>n.textContent==="Retry"));
 calls.length=0;readMode="ok";action.handler(row);await tick();
 assert.deepEqual(calls,[["get","/CORE/ID"],["get","/CORE/Config/startup"],["list","/CORE/Devices/"],...["aht20","ds18b20","relay","pid"].map(k=>["get","/CORE/Devices/"+k]),["close"]]);
 const sensors=q(".features").children.find(n=>n.textContent==="Devices");assert(sensors);sensors.onclick();
 const out=q(".editor");assert(out.children[0].children.some(n=>n.tagName==="button"&&n.textContent==="Save"),"Save must be in the heading, before fields");
 assert(all(out).some(n=>n.tagName==="label"&&n.children[0]?.textContent==="flow0"));
 assert(all(out).some(n=>n.textContent==="AHT20"));assert(all(out).some(n=>n.textContent==="Relay"));assert(all(out).some(n=>n.textContent==="pid0"));assert(all(out).filter(n=>n.textContent==="●").length>=4);assert(all(out).some(n=>n.textContent==="Uncommissioned"));
 const address=all(out).find(n=>n.tagName==="input"&&n.value==="0x38");assert(address);address.value="0x39";address.onchange();
 const field=all(out).find(n=>n.tagName==="label"&&n.children[0]?.textContent==="climate0");
 assert(field&&field.children[1].type==="checkbox");field.children[1].checked=true;field.children[1].onchange();
 calls.length=0;await all(out).find(n=>n.tagName==="button"&&n.textContent==="Save").onclick();
 assert.deepEqual(calls[0],["put","/CORE/Config/startup",{...startup,config:{...startup.config,sensors:{...startup.config.sensors,aht20:57,hourly:{climate:true,flow:false}}}}]);
 assert.deepEqual(calls[1],["get","/CORE/Config/startup"]);
 assert.deepEqual(calls[2],["close"]);
 assert.equal(stored.config.sensors.hourly.climate,true);
 assert(all(out).some(n=>n.textContent==="Saved — restart d0 to apply."));
 const save=all(out).find(n=>n.tagName==="button"&&n.textContent==="Save");
 field.children[1].checked=false;field.children[1].onchange();
 writeMode="reject";await save.onclick();
 assert(all(out).some(n=>n.textContent==="Save not confirmed by d0"));
 writeMode="ignore";await save.onclick();
 assert(all(out).some(n=>n.textContent==="Saved configuration differs from requested settings"));
 assert.equal(stored.config.sensors.hourly.climate,true);
 writeMode="ok";
 // Device configuration owns the PID/relay settings, correctly scoped even with duplicate field names.
 const gain=all(out).find(n=>n.tagName==="label"&&n.children[0]?.textContent==="Kp").children[1];gain.value=2.5;gain.valueAsNumber=2.5;gain.onchange();
 const scan=all(out).find(n=>n.tagName==="label"&&n.children[0]?.textContent==="Scan (ms)").children[1];assert.equal(scan.value,5000);scan.value=1000;scan.valueAsNumber=1000;scan.onchange();
 const gpio=all(out).filter(n=>n.tagName==="label"&&n.children[0]?.textContent==="GPIO").map(n=>n.children[1]);assert.deepEqual(gpio.map(n=>n.value).sort(),[3,4]);gpio.find(n=>n.value===4).valueAsNumber=5;gpio.find(n=>n.value===4).onchange();
 const heat=all(out).find(n=>n.tagName==="label"&&n.children[0]?.textContent==="Heating (unchecked = cooling)").children[1];assert.equal(heat.type,"checkbox");assert.equal(heat.checked,true);heat.checked=false;heat.onchange();
 await save.onclick();assert.equal(stored.config.pid.heat,false);assert.equal(stored.config.pid.kp,2.5);assert.equal(stored.config.pid.period_ms,1000);assert.equal(stored.config.sensors.period_ms,10000);assert.equal(stored.config.pid.gpio,5);assert.equal(stored.config.relay.gpio,3);
 const select=name=>q(".features").children.find(n=>n.textContent===name).onclick();
 const clickSave=()=>all(out).find(n=>n.tagName==="button"&&n.textContent==="Save").onclick();
 const toggle=()=>all(out).find(n=>n.tagName==="label"&&n.children[0]?.textContent==="Enabled").children[1];
 select("PID");assert(!all(out).some(n=>n.textContent==="pid0"||n.textContent==="Kp"||n.textContent==="GPIO"));assert.equal(all(out).filter(n=>n.tagName==="input").length,1);
 const enabled=toggle();assert.equal(enabled.disabled,false);enabled.checked=false;enabled.onchange();await clickSave();assert.equal(stored.features.pid,false);assert.equal(stored.features.relay,true);assert.equal(stored.config.pid.kp,2.5);
 select("Devices");assert(!all(out).some(n=>n.textContent==="pid0"));assert(all(out).some(n=>n.textContent==="valve0"));
 select("Relay");assert.equal(all(out).filter(n=>n.tagName==="input").length,1);assert.equal(toggle().checked,true);
 // Re-enable a feature whose descriptor was absent at boot.
 withoutPID=true;dryad.online=false;refresh();dryad.online=true;refresh();action.handler(row);await tick();select("PID");const again=toggle();assert.equal(again.checked,false);again.checked=true;again.onchange();await clickSave();select("Devices");
 assert(all(out).some(n=>n.textContent==="Driver descriptor unavailable until startup."));assert(all(out).some(n=>n.textContent==="valve0"));assert.equal(stored.features.pid,true);assert.equal(stored.config.pid.kp,2.5);assert.equal(stored.config.pid.heat,false);
 select("RTDB Observer");assert.equal(toggle().disabled,false);assert.equal(toggle().checked,false);
 const observer=toggle();observer.checked=true;observer.onchange();await clickSave();assert.equal(stored.features.rtdb_observer,true);
 observer.checked=false;observer.onchange();await clickSave();assert.equal(stored.features.rtdb_observer,false);
 console.log("PASS: Dryad CONFIG selection, lazy document access, nested hourly settings, persistent save and WS2 release");
})().catch(e=>{console.error(e);process.exitCode=1;});


