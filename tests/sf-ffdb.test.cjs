const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path"),assert=require("node:assert/strict");
const source=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const h={type:"HERMES",cid:"H",name:"Hermes",url:"ws://h:8102/",mode:"hermes",health:"present"};
const j={type:"JANUS",cid:"J",name:"Janus",url:"ws://j:8102/ws",mode:"janus",health:"present"};
const d={type:"DRYAD",cid:"D",name:"Dryad",health:"present"};
let state={url:h.url,state:"connected"}, live=[h,j,d], targets=[h,j], expected=[j,d,{cid:"O",name:"Offline",type:"JANUS"}], notify;
const connection={state:()=>state,rows:()=>live,servers:()=>targets,expected:()=>expected,subscribe(fn){notify=fn;}};
const context=vm.createContext({CORE_CONNECTION:connection,URL});
vm.runInContext(source("ui/sf-tree.browser.js"),context);
const inventory=context.SF_TREE.createInventory();
let snap=inventory();
assert.equal(snap.rows.length,4);assert.equal(snap.rows.find(r=>r.key==="expected:J").target.url,j.url);
assert.equal(snap.rows.find(r=>r.key==="expected:D").target,null);
state={...state,state:"disconnected"};targets=[];live=[];expected=[];
snap=inventory();assert(snap.rows.find(r=>r.key==="expected:J"));assert(!snap.rows.find(r=>r.key==="expected:J").online);
state={url:h.url,state:"connected"};targets=[h,j];live=[h,j,d];expected=[j,d,{cid:"O",name:"Offline",type:"JANUS"}];
const nodes=new Map();
class Element{
 constructor(){this.textContent="";this.hidden=false;this.classList={add(){},remove(){}};}
}
const q=s=>{if(!nodes.has(s))nodes.set(s,new Element());return nodes.get(s);};
let sfActions,sfRows,docOptions,selectedDoc,displayedDocs;
const sfCreate=()=>({render(rows){sfRows=rows;}});
const coreTree={create(options){docOptions=options;return {render(items,selected){displayedDocs=items;selectedDoc=selected;},patch({selected}){selectedDoc=selected;}};}};
const pending=[],calls=[];
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
function makeClient(label){
 const ids=["/CORE/ID","/CORE/Config/startup"];
 let listener;
 return {index(force){calls.push([label,"index",force]);return Promise.resolve(ids);},ids:()=>ids,
  get(id){calls.push([label,"get",id]);const r=deferred();pending.push(r);return r.promise;},
  subscribe(fn){listener=fn;return ()=>{listener=null;};},emit(e){listener?.(e);}};
}
const clients={H:makeClient("H"),J:makeClient("J")};
const inventoryFactory=context.SF_TREE.createInventory;
context.SF_TREE={createInventory:inventoryFactory,create(o){sfActions=o.actions;return sfCreate();}};
Object.assign(context,{IRIS_TREE:coreTree,OBS_WS:{},inittab:()=>({querySelector:q}),CORE_FFDB:{open(url,mode){calls.push(["open",url,mode]);return url===h.url?clients.H:clients.J;}}});
vm.runInContext(source("tabs/sf-ffdb.tab.js"),context);
(async()=>{
 assert(!sfRows.find(r=>r.type==="DRYAD"));
 const a=sfActions[0];
 assert(!a.when(sfRows.find(r=>r.name==="Offline")));
 await a.handler(sfRows.find(r=>r.primary));
 assert.equal(displayedDocs.length,2);
 assert.deepEqual(calls.shift(),["open",h.url,"hermes"]);
 assert.deepEqual(calls.shift(),["H","index",true]);
 assert.equal(calls.length,0,"index must not fetch documents");
 docOptions.onSelect({id:"/CORE/ID",type:"document"});
 assert.deepEqual(calls.shift(),["H","get","/CORE/ID"]);
 // Switch to Janus while the primary read is pending.
 await a.handler(sfRows.find(r=>r.name==="Janus"));
 assert.deepEqual(calls.shift(),["open",j.url,"janus"]);
 assert.deepEqual(calls.shift(),["J","index",true]);
 docOptions.onSelect({id:"/CORE/ID",type:"document"});
 pending[1].resolve({_id:"/CORE/ID",name:"Janus"});await new Promise(setImmediate);
 assert.match(q("pre").textContent,/Janus/);
 pending[0].resolve({_id:"/CORE/ID",name:"Hermes"});await new Promise(setImmediate);
 assert.match(q("pre").textContent,/Janus/,"stale primary response ignored");
 q(".close").onclick();
 assert(q(".viewer").hidden);assert.equal(q("pre").textContent,"");assert.equal(selectedDoc,null);
 // Explicit disconnected target never leaves a visible stale document.
 docOptions.onSelect({id:"/CORE/ID",type:"document"});
 state={...state,state:"disconnected"};targets=[];live=[];expected=[];notify();
 pending[2].resolve({_id:"/CORE/ID",name:"stale"});await new Promise(setImmediate);
 assert(q(".viewer").hidden);assert.equal(q("pre").textContent,"");
 console.log("PASS: common inventory, FFDB index/get only, endpoint isolation, offline and stale-response handling");
})().catch(e=>{console.error(e);process.exitCode=1;});
