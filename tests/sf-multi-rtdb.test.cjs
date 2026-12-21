const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
class Node{
 constructor(tag="div"){this.tag=tag;this.children=[];this.nodes=new Map();this.dataset={};this.style={};this.hidden=false;this.textContent="";this.value="bv";}
 querySelector(s){if(!this.nodes.has(s))this.nodes.set(s,new Node(s));return this.nodes.get(s);}
 querySelectorAll(){return [];}
 append(...nodes){for(const node of nodes){node.parent=this;this.children.push(node);}}
 prepend(node){node.parent=this;this.children.unshift(node);}
 replaceChildren(...nodes){this.children=[];this.append(...nodes);}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
 setAttribute(){} scrollIntoView(){}
}
const panel=new Node(),sockets=[],requests=[],h=new Map();
class Socket{
 static OPEN=1;
 constructor(url){this.url=url;this.readyState=0;sockets.push(this);}
 send(s){this.sent??=[];this.sent.push(JSON.parse(s));}
 open(){this.readyState=1;this.onopen();}
 message(m){this.onmessage({data:JSON.stringify(m)});}
 close(){this.readyState=3;this.closed=true;}
}
let handler,refresh,root="ws://root/",tick;
const rows=Array.from({length:4},(_,i)=>({key:"s"+i,name:"Server "+i,type:"HERMES",online:true,target:{url:"ws://server"+i+"/",mode:"hermes"}}));
const sandbox={console,URL,WebSocket:Socket,ResizeObserver:class{observe(){}},document:{createElement:t=>new Node(t),createDocumentFragment:()=>new Node()},inittab:()=>panel,
 IRIS_EE:{on:(n,f)=>h.set(n,f),off(){},emit:(n,p)=>h.get(n)?.(p),every:(n,ms,f)=>tick=f},
 OBS_WS:{subscribe(){}},SF_TREE:{createInventory:()=>()=>({rootURL:root,rows}),create:o=>{handler=o.actions[0].handler;return{render(){}};}},
 CORE_CONNECTION:{subscribe:f=>refresh=f},CORE_FFDB_TRANSPORT:{create:(url,o)=>{requests.push({url,shared:o.shared});return{get:async()=>null};}},addEventListener(){}};
sandbox.window=sandbox;vm.createContext(sandbox);
for(const f of ["core/live-rtdb.browser.js","tabs/sf-rtdb.tab.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),sandbox);
for(const r of rows)handler(r);
assert.equal(sockets.length,3);assert.equal(panel.querySelector(".panels").children.length,3);
handler(rows[0]);assert.equal(sockets.length,3);sockets[0].open();sockets[1].open();
assert.equal(sockets[0].sent[0].scope,"current");assert.equal(requests[0].shared.state().state,"connected");
const views=panel.querySelector(".panels").children;
views[0].querySelector(".sparse").checked=true;views[0].querySelector(".sparse").onchange();
assert.equal(sockets[0].sent.at(-1).scope,"sparse");
sockets[0].message({event:"rtdb.snapshot.begin"});sockets[0].message({event:"metric",cid:"ABC123",metrics:{mid:"temp0",ts:1000,unit:"C",value:20}});sockets[0].message({event:"rtdb.snapshot.end"});tick();
views[0].querySelector(".close").onclick();assert(sockets[0].closed);assert(!sockets[1].closed);assert.equal(panel.querySelector(".panels").children.length,2);
handler(rows[3]);assert.equal(sockets.length,4);root="ws://other/";refresh();assert(sockets.every(s=>s.closed));assert.equal(panel.querySelector(".panels").children.length,0);
console.log("PASS: three-panel limit, same-socket history adapter, sparse scope, independent close and root disposal");
