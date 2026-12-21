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
 constructor(){this.textContent="";this.value="";this.hidden=false;this.children=[];this.classList={add(){},remove(){}};}
 append(n){this.children.push(n);}
 replaceChildren(){this.children=[];this.value="";}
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
  put(id,doc){calls.push([label,"put",id,JSON.parse(JSON.stringify(doc))]);if(!ids.includes(id))ids.push(id);listener?.({type:"put",id,remote:false});return Promise.resolve(true);},
  del(id){calls.push([label,"del",id]);const at=ids.indexOf(id);if(at>=0)ids.splice(at,1);listener?.({type:"del",id,remote:false});return Promise.resolve(true);},
  subscribe(fn){listener=fn;return ()=>{listener=null;};},emit(e){listener?.(e);}};
}
const clients={H:makeClient("H"),J:makeClient("J")};
const inventoryFactory=context.SF_TREE.createInventory;
context.SF_TREE={createInventory:inventoryFactory,create(o){sfActions=o.actions;return sfCreate();}};
let approve=true;Object.assign(context,{confirm:()=>approve,document:{createElement:()=>new Element()},IRIS_TREE:coreTree,OBS_WS:{},inittab:()=>({querySelector:q}),CORE_FFDB:{open(url,mode){calls.push(["open",url,mode]);return url===h.url?clients.H:clients.J;}}});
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
 assert.match(q(".json").value,/Janus/);
 pending[0].resolve({_id:"/CORE/ID",name:"Hermes"});await new Promise(setImmediate);
 assert.match(q(".json").value,/Janus/,"stale primary response ignored");
 q(".close").onclick();
 assert(q(".viewer").hidden);assert.equal(q(".json").value,"");assert.equal(selectedDoc,"/");
 // Writes remain bound to the selected Janus endpoint.
 docOptions.onSelect({id:"/CORE/ID",type:"document"});
 pending[2].resolve({_id:"/CORE/ID",name:"Janus"});await new Promise(setImmediate);
 q(".json").value=JSON.stringify({_id:"/CORE/ID",name:"Updated"});q(".json").oninput();
 assert(!q(".save").disabled);
 approve=false;await a.handler(sfRows.find(r=>r.primary));assert.equal(q(".json").value,JSON.stringify({_id:"/CORE/ID",name:"Updated"}));
 approve=true;await q(".save").onclick();
 assert.deepEqual(calls.at(-1),["J","put","/CORE/ID",{_id:"/CORE/ID",name:"Updated"}]);
 assert(q(".save").disabled);
 // Remote changes must not overwrite edits.
 q(".json").value=JSON.stringify({_id:"/CORE/ID",name:"unsaved"});q(".json").oninput();
 clients.J.emit({type:"put",id:"/CORE/ID",remote:true});
 assert.match(q(".feedback").textContent,/unsaved edits retained/);
 approve=false;await q(".save").onclick();assert.equal(calls.at(-1)[3].name,"Updated");
 approve=true;await q(".save").onclick();assert.equal(calls.at(-1)[3].name,"unsaved");
 // New and delete.
 q(".new").onclick();q(".json").value=JSON.stringify({_id:"/CORE/new",x:1});q(".json").oninput();await q(".save").onclick();
 assert.deepEqual(calls.at(-1),["J","put","/CORE/new",{_id:"/CORE/new",x:1}]);
 await q(".delete").onclick();assert.deepEqual(calls.at(-1),["J","del","/CORE/new"]);
 // Upload is a draft, not an immediate write.
 await q(".file").onchange({target:{files:[{text:async()=>JSON.stringify({_id:"/upload",x:2})}],value:"chosen"}});
 await new Promise(setImmediate);assert.equal(JSON.parse(q(".json").value)._id,"/upload");
 assert.deepEqual(calls.at(-1),["J","del","/CORE/new"]);
 await q(".save").onclick();assert.deepEqual(calls.at(-1),["J","put","/upload",{_id:"/upload",x:2}]);
 // Contextual cross-server copy preserves source and writes target only.
 q(".copy").onclick();q(".copy-target").value="primary";await q(".copy-target").onchange();
 q(".copy-folder").value="/CORE";
 const transfer=q(".copy-go").onclick();
 pending.at(-1).resolve({_id:"/upload",x:2});await transfer;
 assert.deepEqual(calls.at(-1),["H","put","/CORE/upload",{_id:"/CORE/upload",x:2}]);
 // Explicit disconnected target never leaves a visible stale document.
 q(".copy-close").onclick();
 docOptions.onSelect({id:"/CORE/ID",type:"document"});
 state={...state,state:"disconnected"};targets=[];live=[];expected=[];notify();
 pending.at(-1).resolve({_id:"/CORE/ID",name:"stale"});await new Promise(setImmediate);
 assert(q(".viewer").hidden);assert.equal(q(".json").value,"");
 assert(!source("index.js").includes('require("./tabs/db.tab.js")'));
 console.log("PASS: common inventory, FFDB read/write, dirty guard, remote changes, create/delete/upload/copy, endpoint isolation");
})().catch(e=>{console.error(e);process.exitCode=1;});
