const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const flush=()=>new Promise(resolve=>setImmediate(resolve));
function panel(){
 const nodes=new Map();
 return {active:false,style:{},classList:{contains:()=>root.active},querySelector(s){if(!nodes.has(s))nodes.set(s,{value:"",replaceChildren(){},add(){}});return nodes.get(s);},addEventListener(){}};
}
let root;
async function test(){
 const calls=[],wire={subscribeChanges(){},get:id=>{calls.push(["get",id]);return Promise.resolve({_id:id});},list:prefix=>{calls.push(["list",prefix]);return Promise.resolve([prefix+"doc"]);}};
 const ffdb=vm.createContext({URL,CORE_FFDB_TRANSPORT:{create:()=>wire}});
 vm.runInContext(read("core/ffdb-client.browser.js"),ffdb);
 const client=ffdb.CORE_FFDB.open("ws://test:8081/","hermes");
 await client.get("/RTDB/temp0");await client.list("/frb/boards/");
 assert.deepEqual(calls,[["get","/RTDB/temp0"],["list","/frb/boards/"]]);assert.equal(client.ids().length,0);
 await client.index();assert.deepEqual(calls.at(-1),["list","/"]);
 calls.length=0;
 root=panel();
 const nx={chartV10:{db:{list:prefix=>{calls.push(["list",prefix]);return Promise.resolve([]);}}}};
 let notify;
 const context=vm.createContext({window:{NX:nx},IRIS_EE:{on(){}},inittab:()=>root,CORE_CONNECTION:{primary:()=>true,subscribe:fn=>notify=fn},require:async p=>{calls.push(["require",p]);},Option:class{},console});
 vm.runInContext(read("tabs/frb/frb.v10.js"),context);
 notify();await flush();
 assert.deepEqual(calls,[],"hidden FRB must perform no startup requests");
 root.active=true;root.onactivate();await flush();
 assert.deepEqual(calls.filter(c=>c[0]==="list"),[["list","/frb/boards/"],["list","/chartgen3/descriptors/"]]);
 calls.length=0;root.active=false;notify();await flush();assert.deepEqual(calls,[]);
 root=panel();calls.length=0;
 const panels=Object.fromEntries(["lhp","midp","rhp"].map(n=>["chartgen3_"+n,{init(){calls.push(["init",n]);},refresh(){calls.push(["refresh",n]);}}]));
 const chart=vm.createContext({window:{NX:{panels}},inittab:()=>root,require:async p=>{calls.push(["require",p]);},console});
 vm.runInContext(read("tabs/chartgen3/chartgen3.tab.js"),chart);await flush();
 assert.deepEqual(calls,[],"hidden Chart Generator must not load optional panels");
 root.active=true;root.onactivate();await flush();
 assert.deepEqual(calls.filter(c=>c[0]==="init"),[["init","lhp"],["init","midp"],["init","rhp"]]);
 calls.length=0;root.onactivate();assert.deepEqual(calls,[["refresh","lhp"]]);
 console.log("PASS: direct scoped FFDB list; FRB and Chart Generator wait for activation");
}
test().catch(e=>{console.error(e);process.exitCode=1;});
