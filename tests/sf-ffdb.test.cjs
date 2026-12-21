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
 constructor(){this.textContent="";this.value="";this.hidden=false;this.children=[];this.classList={add(){},remove(){},toggle(){}};}
 setAttribute(){}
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
let approve=true,josh,downloaded,joshLoads=0;
class MockJosh{
 constructor(host,options){this.options=options;josh=this;this.value="";}
 setText(value){this.value=this.options.mode==="code"?value:JSON.stringify(JSON.parse(value));}
 destroy(){this.destroyed=true;}
 getText(){return this.value;}
 edit(value){this.value=value;this.options.onChange();}
}
class MockBlob{constructor(parts,options){this.parts=parts;this.type=options.type;}}
class MockURL extends URL{static createObjectURL(blob){downloaded={blob};return "blob:test";}static revokeObjectURL(){}}
Object.assign(context,{confirm:()=>approve,ensureJosh:async()=>{joshLoads++;},JSONEditor:MockJosh,Blob:MockBlob,URL:MockURL,setTimeout:fn=>fn(),document:{body:{append(){}},createElement:()=>({click(){downloaded.name=this.download;},remove(){}})},IRIS_TREE:coreTree,OBS_WS:{},inittab:()=>({querySelector:q}),CORE_FFDB:{open(url,mode){calls.push(["open",url,mode]);return url===h.url?clients.H:clients.J;}}});
vm.runInContext(source("tabs/sf-ffdb.tab.js"),context);
const value=()=>q(".plain").hidden?josh.getText():q(".plain").value;
const edit=v=>{if(q(".plain").hidden)josh.edit(v);else{q(".plain").value=v;q(".plain").oninput();}};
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
 assert.match(value(),/Janus/);
 assert(!q(".plain").hidden&&q(".json").hidden,"simple editor by default");
 assert.equal(joshLoads,0,"JOSH loaded only on demand");
 await q(".josh-toggle").onclick();assert.equal(josh.options.mode,"preview");
 await q(".josh-toggle").onclick();
 assert.equal(value(),JSON.stringify({_id:"/CORE/ID",name:"Janus"},null,2));
 assert(q(".save").disabled,"formatting alone does not make document dirty");
 edit(JSON.stringify({_id:"/CORE/ID",name:"Janus edited"}));
 await q(".josh-toggle").onclick();assert(q(".plain").hidden&&!q(".json").hidden);
 assert.equal(josh.options.mode,"preview");
 assert.deepEqual(Array.from(josh.options.modes),["tree","form","view","code","text","preview"]);
 assert.match(value(),/Janus edited/);assert(!q(".save").disabled,"dirty edits retained in JOSH");
 edit(JSON.stringify({_id:"/CORE/ID",name:"Janus JOSH"}));
 await q(".josh-toggle").onclick();assert(!q(".plain").hidden&&q(".json").hidden);
 assert.equal(value(),JSON.stringify({_id:"/CORE/ID",name:"Janus JOSH"},null,2));assert(!q(".save").disabled);
 edit("{ invalid");await q(".josh-toggle").onclick();assert.equal(josh.options.mode,"code");assert.equal(value(),"{ invalid");
 await q(".josh-toggle").onclick();assert.equal(value(),"{ invalid");
 edit(JSON.stringify({_id:"/CORE/ID",name:"Janus"}));

 pending[0].resolve({_id:"/CORE/ID",name:"Hermes"});await new Promise(setImmediate);
 assert.match(value(),/Janus/,"stale primary response ignored");
 q(".close").onclick();
 assert(!q(".viewer").hidden);assert(q(".json").hidden&&q(".plain").hidden);assert.equal(selectedDoc,"/");
 // Writes remain bound to the selected Janus endpoint.
 docOptions.onSelect({id:"/CORE/ID",type:"document"});
 pending[2].resolve({_id:"/CORE/ID",name:"Janus"});await new Promise(setImmediate);
 edit(JSON.stringify({_id:"/CORE/ID",name:"Updated"}));
 assert(!q(".save").disabled);
 approve=false;await a.handler(sfRows.find(r=>r.primary));assert.equal(value(),JSON.stringify({_id:"/CORE/ID",name:"Updated"}));
 approve=true;await q(".save").onclick();
 assert.deepEqual(calls.at(-1),["J","put","/CORE/ID",{_id:"/CORE/ID",name:"Updated"}]);
 assert(q(".save").disabled);
 // Remote changes must not overwrite edits.
 edit(JSON.stringify({_id:"/CORE/ID",name:"unsaved"}));
 clients.J.emit({type:"put",id:"/CORE/ID",remote:true});
 assert.match(q(".feedback").textContent,/unsaved edits retained/);
 approve=false;await q(".save").onclick();assert.equal(calls.at(-1)[3].name,"Updated");
 approve=true;await q(".save").onclick();assert.equal(calls.at(-1)[3].name,"unsaved");
 // Copy captures the selected document in a local clipboard, not a write.
 const n=calls.length;q(".copy").onclick();assert.equal(calls.length,n);
 // Recall holds the document while the tree selects a new folder, even across servers.
 q(".recall").onclick();assert.equal(JSON.parse(value())._id,"/CORE/ID");
 docOptions.onSelect({id:"/CORE/Config",type:"folder",inferred:true});
 assert.equal(JSON.parse(value())._id,"/CORE/Config/ID");
 await a.handler(sfRows.find(r=>r.primary));assert.equal(JSON.parse(value())._id,"/ID");
 docOptions.onSelect({id:"/CORE/Config",type:"folder",inferred:true});
 assert.equal(JSON.parse(value())._id,"/CORE/Config/ID");
 await q(".save").onclick();
 assert.deepEqual(calls.at(-1),["H","put","/CORE/Config/ID",{_id:"/CORE/Config/ID",name:"unsaved"}]);
 // New document follows folder selection and preserves payload.
 q(".new").onclick();edit(JSON.stringify({_id:"/CORE/Config/new",x:1}));
 docOptions.onSelect({id:"/CORE",type:"folder",inferred:true});
 assert.deepEqual(JSON.parse(value()),{_id:"/CORE/new",x:1});
 await q(".save").onclick();assert.deepEqual(calls.at(-1),["H","put","/CORE/new",{_id:"/CORE/new",x:1}]);
 q(".download").onclick();assert.equal(downloaded.name,"new.json");assert.deepEqual(JSON.parse(downloaded.blob.parts[0]),{_id:"/CORE/new",x:1});
 await q(".delete").onclick();assert.deepEqual(calls.at(-1),["H","del","/CORE/new"]);
 // Explicit disconnected target never leaves a visible stale document.
 docOptions.onSelect({id:"/CORE/ID",type:"document"});
 state={...state,state:"disconnected"};targets=[];live=[];expected=[];notify();
 pending.at(-1).resolve({_id:"/CORE/ID",name:"stale"});await new Promise(setImmediate);
 assert(q(".viewer").hidden);assert(q(".json").hidden);
 assert(!source("index.js").includes('require("./tabs/db.tab.js")'));
 assert(source("index.js").includes('require("./vendor/loadJosh.js")'));
 console.log("PASS: optional JOSH with all six modes, simple default, unsaved/invalid text switching, JOSH workflow, dirty guard, remote changes, clipboard Recall across servers, movable drafts, download and endpoint isolation");
})().catch(e=>{console.error(e);process.exitCode=1;});

