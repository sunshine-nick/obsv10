const vm=require('vm'),fs=require('fs'),assert=require('assert/strict');
class Element{
 constructor(){this.value='';this.options=[];this.textContent='';this.hidden=false;this.disabled=false;this.handlers={};}
 replaceChildren(){this.options=[];this.value='';}
 appendChild(n){this.options.push(n);if(!this.value)this.value=n.value;}
 querySelector(){return this.shellOption??=new Element();}
 addEventListener(n,f){this.handlers[n]=f;} focus(){}
}
const els=new Map();const q=s=>{if(!els.has(s))els.set(s,new Element());return els.get(s);};q('.cc-mode').value='diagnostic';
const handlers={},EE={on:(n,f)=>handlers[n]=f,emit(n,d){handlers[n](d);return true;}};
let ws,primarySent=[];
class Socket{constructor(url){this.url=url;this.readyState=1;ws=this;}send(s){this.sent??=[];this.sent.push(JSON.parse(s));}close(){}}
const nodes=[{url:'ws://janus:8081/ws',type:'JANUS',name:'Janus'}];
const context={inittab:()=>({querySelector:q}),IRIS_EE:EE,CORE_CONNECTION:{primary:()=>({type:'HERMES'}),servers:()=>nodes,subscribe(){}},OBS_WS:{state:()=>({url:'ws://hermes:8081/',state:'connected'}),send:s=>{primarySent.push(JSON.parse(s));return true;},subscribe(){}},document:{createElement:()=>new Element()},window:{addEventListener(){}},WebSocket:Socket,URL,setTimeout:()=>1,clearTimeout(){}};
vm.createContext(context);vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../tabs/console.tab.js'),'utf8'),context);
q('.cc-target').value=nodes[0].url;q('.cc-target').handlers.change();assert.equal(q('.cc-mode').shellOption.disabled,true);
q('.cc-target').value='primary';q('.cc-target').handlers.change();assert.equal(q('.cc-mode').shellOption.disabled,false);
q('.cc-mode').value='shell';q('.cc-mode').onchange();q('.cc-connect').onclick();
assert.equal(ws.url,'ws://hermes:8081/console/shell');ws.onopen();
assert.deepEqual(ws.sent[0],{event:'console.open',mode:'shell'});assert.equal(q('.cc-command').disabled,true);
ws.onmessage({data:JSON.stringify({event:'console.pending',id:'abcdef123456'})});assert.match(q('.cc-output').textContent,/shell-approve/);
ws.onmessage({data:JSON.stringify({event:'console.opened',mode:'shell'})});
ws.onmessage({data:JSON.stringify({event:'console.ready'})});assert.equal(q('.cc-command').disabled,false);
q('.cc-command').value='echo hi';q('form').onsubmit({preventDefault(){}});assert.deepEqual(ws.sent.at(-1),{event:'console.input',text:'echo hi\r'});
q('.cc-close').onclick();q('.cc-mode').value='diagnostic';q('.cc-mode').onchange();q('.cc-connect').onclick();
assert.deepEqual(primarySent.at(-1),{event:'console.open',mode:'diagnostic'});
console.log('PASS OBS mode capabilities, pending approval UI, shell input and preserved IRIS connection');
