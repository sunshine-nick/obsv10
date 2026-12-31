const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
class Node{
 constructor(tag="div"){this.tag=tag;this.children=[];this.nodes=new Map();this.dataset={};this.classList={add(){},remove(){}};this.style={};this.hidden=false;this.textContent="";this.value="bv";}
 querySelector(s){if(!this.nodes.has(s))this.nodes.set(s,Object.assign(new Node(s),{parentElement:new Node("label")}));return this.nodes.get(s);}
 querySelectorAll(){return [];}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 prepend(node){node.parent=this;this.children.unshift(node);}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 setAttribute(){} scrollIntoView(){}
}
const panel=new Node(),sockets=[],requests=[],h=new Map(),wakes=[];let queueWake=false;
class Socket{
 static OPEN=1;
 constructor(url){this.url=url;this.readyState=0;sockets.push(this);}
 send(s){this.sent??=[];this.sent.push(JSON.parse(s));}
 open(){this.readyState=1;this.onopen();}
 message(m){this.onmessage({data:JSON.stringify(m)});}
 close(){this.readyState=3;this.closed=true;}
}
let handler,filterHandler,actions,refresh,root="ws://root/",tick;
const rows=Array.from({length:4},(_,i)=>({key:"s"+i,name:"Server "+i,type:"HERMES",online:true,target:{url:"ws://server"+i+"/",mode:"hermes"}}));
(async()=>{
const CORE_RTDB=await import('../../corev10/CORE/rtdb.js');
const writes=[];const sandbox={console,URL,CORE_RTDB,OBS_RTDB_TREE:{create:()=>({destroy(){},reset(){},redraw(){},metric(){},refreshSelection(){}})},WebSocket:Socket,CORE_METRIC_EGRESS:{get:async()=>({defaults:{parent:true,sparse:false},rows:[{mid:"temp0",parent:false,sparse:false}]}),set:async(url,rows)=>{writes.push({url,rows});return {defaults:{parent:true,sparse:false},rows:rows.map(r=>({...r,parent:false}))};}},ResizeObserver:class{observe(){}},document:{createElement:t=>new Node(t),createDocumentFragment:()=>new Node()},inittab:()=>panel,
 IRIS_EE:{on:(n,f)=>h.set(n,f),off(n,f){if(h.get(n)===f)h.delete(n);},emit:(n,p)=>{if(queueWake&&n==="obs.sf.rtdb.packet"){wakes.push(()=>h.get(n)?.(p));return true;}h.get(n)?.(p);return true;},every:(n,ms,f)=>tick=f},
 OBS_WS:{subscribe(){}},SF_TREE:{createInventory:()=>()=>({rootURL:root,rows}),create:o=>{actions=o.actions;handler=o.actions[0].handler;filterHandler=o.actions.find(a=>a.id==="sparse-egress").handler;return{render(){}};}},
 CORE_CONNECTION:{subscribe:f=>refresh=f},CORE_FFDB_TRANSPORT:{create:(url,o)=>{requests.push({url,shared:o.shared});return{get:async()=>null};}},addEventListener(){}};
sandbox.window=sandbox;vm.createContext(sandbox);
for(const f of ["core/live-rtdb.browser.js","tabs/sf-rtdb.tab.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),sandbox);
for(const r of rows)handler(r);
assert.equal(sockets.length,3);assert.equal(panel.querySelector(".panels").children.length,3);
handler(rows[0]);assert.equal(sockets.length,3);sockets[0].open();sockets[1].open();
assert.equal(sockets[0].sent[0].scope,"current");assert.equal(requests[0].shared.state().state,"connected");
const views=panel.querySelector(".panels").children;
filterHandler(rows[0]);await new Promise(setImmediate);
assert.equal(panel.querySelector(".filter").hidden,false);
assert.equal(sockets.length,3);assert.equal(sockets[0].sent.at(-1).scope,"sparse");
const filterRows=panel.querySelector(".filter-list").children;
assert.equal(filterRows.length,2);
const check=filterRows[1].children[1];check.checked=true;check.onchange();await new Promise(setImmediate);
assert.deepEqual(JSON.parse(JSON.stringify(writes[0].rows)),[{mid:"temp0",sparse:true}]);
panel.querySelector(".filter-close").onclick();assert.equal(panel.querySelector(".filter").hidden,true);assert(!sockets[0].closed);
views[0].querySelector(".sparse").checked=true;views[0].querySelector(".sparse").onchange();
assert.equal(sockets[0].sent.at(-1).scope,"sparse");
queueWake=true;
sockets[0].message({event:"rtdb.snapshot.begin"});
for(let i=0;i<100;i++)sockets[0].message({event:"metric",cid:"ABC123",metrics:{mid:"temp"+i,ts:1000,unit:"C",value:i}});
sockets[0].message({event:"rtdb.snapshot.end"});
assert.equal(wakes.length,1,"burst must coalesce into one scheduler wake");
while(wakes.length)wakes.shift()();queueWake=false;await new Promise(setImmediate);tick();
assert.equal(views[0].querySelector(".state").textContent,"Live · sparse values");
views[0].querySelector(".close").onclick();assert(sockets[0].closed);assert(!sockets[1].closed);assert.equal(panel.querySelector(".panels").children.length,2);
rows[3].type="DRYAD";rows[3].target.mode="dryad";
assert(actions[0].when(rows[3]));assert(!actions[1].when(rows[3]));
const before=requests.length;handler(rows[3]);assert.equal(sockets.length,4);
assert.equal(requests.length,before,"Dryad does not open an FFDB history adapter");
const dryadView=panel.querySelector(".panels").children.at(-1);
assert(dryadView.querySelector(".sparse").parentElement.hidden);
sockets[3].open();assert.equal(sockets[3].sent[0].scope,"current");
sockets[3].message({event:"rtdb.snapshot.begin"});
sockets[3].message({event:"metric",cid:"ABC123",fast:1,metrics:{mid:"climate0",ts:1000,temp0:20,humi0:55,u:"t,%"}});
sockets[3].message({event:"rtdb.snapshot.end"});await new Promise(setImmediate);tick();
assert.equal(dryadView.querySelector(".state").textContent,"Live · current values");
assert.equal(requests.length,before);root="ws://other/";refresh();assert(sockets.every(s=>s.closed));assert.equal(panel.querySelector(".panels").children.length,0);
console.log("PASS: three-panel limit, inline sparse-only edits, same-socket history adapter, independent close and root disposal");
})().catch(e=>{console.error(e);process.exitCode=1;});

