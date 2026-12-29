const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const nodes=new Map();
class Element{
 constructor(){this.classList={toggle(){}};this.hidden=false;this.children=[];this.value='';}
 replaceChildren(...v){this.children=v;}addEventListener(){}focus(){}
}
const q=s=>{if(!nodes.has(s))nodes.set(s,new Element());return nodes.get(s);};
const panel={querySelector:q},handlers=new Map(),sockets=[],primarySent=[];
const root={key:'root',name:'blackbody',online:true,primary:true,type:'HERMES',target:{type:'HERMES',cid:'root',url:'ws://hermes:8081/'}};
const d0={key:'d0',name:'d0',online:true,type:'DRYAD',target:{type:'DRYAD',cid:'dryad',url:'ws://d0:8081/ws'}};
const ee={on(n,f){handlers.set(n,f);},emit(n,v){handlers.get(n)?.(v);return true;}};
let select;
class Socket{
 constructor(url){this.url=url;this.readyState=0;this.sent=[];sockets.push(this);}
 send(s){this.sent.push(JSON.parse(s));}
 open(){this.readyState=1;this.onopen();}
 close(){this.readyState=3;}
}
const ctx=vm.createContext({URL,WebSocket:Socket,IRIS_EE:ee,inittab:()=>panel,
 document:{createElement:()=>new Element(),createTextNode:v=>v},window:{addEventListener(){}},
 SF_TREE:{createInventory:()=>()=>({rootURL:root.target.url,rows:[root,d0]}),create(o){select=o.actions[0].handler;return{render(){}};}},
 CORE_CONNECTION:{subscribe(){}},OBS_WS:{subscribe(){},state:()=>({state:'connected'}),send(s){primarySent.push(JSON.parse(s));return true;}},
 setTimeout:()=>1,clearTimeout(){}});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../tabs/console.tab.js'),'utf8'),ctx);
assert(!panel.innerHTML.includes('cc-mid'));
select(d0);assert.equal(sockets.length,1);assert.equal(sockets[0].url,d0.target.url);assert.equal(q('main').hidden,false);assert.equal(q('.cc-switch').hidden,true);
sockets[0].open();assert.deepEqual(sockets[0].sent[0],{event:'console.open',mode:'diagnostic'});
select(d0);assert.equal(sockets.length,1);
q('.cc-close').onclick();assert.equal(sockets[0].readyState,3);
select(d0);assert.equal(sockets.length,2);sockets[1].open();
select(root);assert.equal(sockets[1].readyState,3);assert.deepEqual(primarySent.at(-1),{event:'console.open',mode:'diagnostic'});
assert.equal(q('.cc-switch').hidden,false);assert.equal(q('.cc-switch').textContent,'Linux shell');
q('.cc-switch').onclick();assert.equal(sockets.length,3);assert.equal(sockets[2].url,'ws://hermes:8081/console/shell');
assert.equal(q('.cc-switch').textContent,'IRIS console');sockets[2].open();assert.deepEqual(sockets[2].sent[0],{event:'console.open',mode:'shell'});
q('.cc-switch').onclick();assert.equal(sockets[2].readyState,3);assert.deepEqual(primarySent.at(-1),{event:'console.open',mode:'diagnostic'});
console.log('PASS direct console selection, reconnect, single active connection, explicit Linux shell switch');
