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
let action,rows;const calls=[];
const dryad={key:"expected:d0",name:"d0",type:"DRYAD",online:true,parentKey:"primary",target:{url:"ws://d0:8081/ws",mode:"dryad"}};
const root={key:"primary",name:"Hermes",type:"HERMES",online:true,primary:true,target:{url:"ws://hermes:8081/",mode:"hermes"}};
const startup={_id:"/CORE/Config/startup",features:{sensors:true},config:{sensors:{period_ms:10000,hourly:{climate:false,flow:false}}}};
let stored=structuredClone(startup),writeMode="ok",readMode="ok";
const context=vm.createContext({URL,ResizeObserver:class{observe(){}},document:{createElement:t=>new Element(t)},inittab:()=>({querySelector:q}),
 SF_TREE:{createInventory:()=>()=>({rootURL:root.target.url,rows:[root,dryad]}),create(o){action=o.actions[0];return {render(r){rows=r;}};}},
 CORE_CONNECTION:{subscribe(){}},OBS_WS:{subscribe(){}},
 CORE_FFDB:{open(url,mode){assert.equal(url,dryad.target.url);assert.equal(mode,"dryad");return {
   async get(id){calls.push(["get",id]);if(readMode==="reject")throw Error("WS2 unavailable");return id==="/CORE/ID"?{name:"d0"}:structuredClone(stored);},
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
 assert.deepEqual(calls,[["get","/CORE/ID"],["get","/CORE/Config/startup"],["close"]]);
 const sensors=q(".features").children.find(n=>n.textContent==="sensors");assert(sensors);sensors.onclick();
 const out=q(".editor");assert(out.children[0].children.some(n=>n.tagName==="button"&&n.textContent==="Save"),"Save must be in the heading, before fields");
 assert(out.children.some(n=>n.tagName==="label"&&n.children[0]?.textContent==="hourly : flow"));
 const field=all(out).find(n=>n.tagName==="label"&&n.children[0]?.textContent==="hourly : climate");
 assert(field&&field.children[1].type==="checkbox");field.children[1].checked=true;field.children[1].onchange();
 await all(out).find(n=>n.tagName==="button"&&n.textContent==="Save").onclick();
 assert.deepEqual(calls[3],["put","/CORE/Config/startup",{...startup,config:{sensors:{period_ms:10000,hourly:{climate:true,flow:false}}}}]);
 assert.deepEqual(calls[4],["get","/CORE/Config/startup"]);
 assert.deepEqual(calls[5],["close"]);
 assert.equal(stored.config.sensors.hourly.climate,true);
 assert(all(out).some(n=>n.textContent==="Saved — restart d0 to apply."));
 const save=all(out).find(n=>n.tagName==="button"&&n.textContent==="Save");
 field.children[1].checked=false;field.children[1].onchange();
 writeMode="reject";await save.onclick();
 assert(all(out).some(n=>n.textContent==="Save not confirmed by d0"));
 writeMode="ignore";await save.onclick();
 assert(all(out).some(n=>n.textContent==="Saved configuration differs from requested settings"));
 assert.equal(stored.config.sensors.hourly.climate,true);
 console.log("PASS: Dryad CONFIG selection, lazy document access, nested hourly settings, persistent save and WS2 release");
})().catch(e=>{console.error(e);process.exitCode=1;});

