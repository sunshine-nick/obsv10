const vm=require('vm'),fs=require('fs'),assert=require('assert/strict'),path=require('path');
class Element{
 constructor(){this.value='';this.textContent='';this.hidden=false;this.disabled=false;this.handlers={};this.classList={toggle(){}};}
 replaceChildren(...children){this.textContent=children.map(n=>n.textContent).join('');}
 addEventListener(n,f){this.handlers[n]=f;} focus(){}
}
const els=new Map();const q=s=>{if(!els.has(s))els.set(s,new Element());return els.get(s);};
const handlers={},EE={on:(n,f)=>handlers[n]=f,emit(n,d){handlers[n](d);return true;}};
let ws,primarySent=[],refresh,action,treeRows,selected,primaryListener;
const panel={querySelector:q};
class Socket{constructor(url){this.url=url;this.readyState=1;ws=this;}send(s){this.sent??=[];this.sent.push(JSON.parse(s));}close(){this.closed=true;}}
const hermes={url:'ws://hermes:8081/',type:'HERMES',name:'Hermes1',cid:'H',mode:'hermes',health:'present'};
const janus={url:'ws://janus:8081/ws',type:'JANUS',name:'Janus',cid:'J',mode:'janus',health:'present'};
const dryad={type:'DRYAD',name:'Dryad0',cid:'D'};
let nodes=[hermes,janus],observed=[hermes,janus,{...dryad,health:'present'}],expected=[janus,dryad];
let connectionState={url:hermes.url,state:'connected'};
const context={inittab:()=>panel,IRIS_EE:EE,CORE_CONNECTION:{state:()=>connectionState,primary:()=>hermes,rows:()=>observed,expected:()=>expected,servers:()=>nodes,subscribe(fn){refresh=fn;}},OBS_WS:{state:()=>connectionState,send:s=>{primarySent.push(JSON.parse(s));return true;},subscribe(fn){primaryListener=fn;}},document:{createElement:()=>new Element(),createTextNode:textContent=>({textContent})},window:{addEventListener(){}},WebSocket:Socket,URL,setTimeout:()=>1,clearTimeout(){}};
vm.createContext(context);
const source=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
vm.runInContext(source('ui/sf-tree.browser.js'),context);
context.SF_TREE={createInventory:context.SF_TREE.createInventory,create(opts){action=opts.actions[0];return {render(rows,key){treeRows=rows;selected=key;}};}};
vm.runInContext(source('tabs/console.tab.js'),context);
const choose=name=>action.handler(treeRows.find(r=>r.name===name));
assert(q('main').hidden,"console not shown before an interface is chosen");
assert(!panel.innerHTML.includes("cc-command")&&!panel.innerHTML.includes("<form>"),"no separate command bar");
assert(!action.when(treeRows.find(r=>r.name==='Dryad0')),"unreachable Dryad isn't actionable");
choose('Janus');assert(q('.cc-shell').hidden);assert(q('main').hidden);assert.equal(selected,'expected:J');
q('.cc-iris').onclick();assert.equal(ws.url,janus.url);ws.onopen();assert.deepEqual(ws.sent[0],{event:'console.open',mode:'diagnostic'});
const previous=ws;
choose('Hermes1');assert(previous.closed);assert.deepEqual(previous.sent.at(-1),{event:'console.close'});assert(!q('.cc-shell').hidden);assert(q('main').hidden);
q('.cc-shell').onclick();assert.equal(ws.url,'ws://hermes:8081/console/shell');ws.onopen();
assert.deepEqual(ws.sent[0],{event:'console.open',mode:'shell'});assert.equal(q('.cc-keyboard').disabled,true);
ws.onmessage({data:JSON.stringify({event:'console.opened',mode:'shell'})});
ws.onmessage({data:JSON.stringify({event:'console.ready'})});assert.equal(q('.cc-keyboard').disabled,false);
const key=(key,extra={})=>q('.cc-keyboard').handlers.keydown({key,preventDefault(){},...extra});
for(const k of 'echo hi')key(k);
key('Enter');assert.equal(ws.sent.slice(1).map(m=>m.text).join(''),'echo hi\r');
key('ArrowUp');assert.equal(ws.sent.at(-1).text,'\x1b[A');
key('Tab');assert.equal(ws.sent.at(-1).text,'\t');
key('Backspace');assert.equal(ws.sent.at(-1).text,'\x7f');
key('c',{ctrlKey:true});assert.equal(ws.sent.at(-1).text,'\x03');
q('.cc-keyboard').handlers.paste({clipboardData:{getData:()=> 'pwd'},preventDefault(){}});assert.equal(ws.sent.at(-1).text,'pwd');
ws.onmessage({data:JSON.stringify({event:'console.output',text:'abc\bX\r\nnext>'})});
assert.match(q('.cc-output').textContent,/abX\nnext>/);
const shell=ws;
q('.cc-iris').onclick();assert(shell.closed);assert.deepEqual(primarySent.at(-1),{event:'console.open',mode:'diagnostic'});
const receive=message=>primaryListener({kind:'message',message});
receive({event:'console.output',text:'IRIS menu\r\nh Help\r\n'});
receive({event:'console.ready'});
assert.equal(q('.cc-keyboard').disabled,false);
const prior=primarySent.length;
key('h');key('e');key('x');key('Backspace');key('l');key('p');
assert.match(q('.cc-output').textContent,/> help/);
assert.equal(primarySent.length,prior,"IRIS sends complete lines, not keystrokes");
key('Enter');assert.deepEqual(primarySent.at(-1),{event:'console.input',text:'help'});
assert(q('.cc-keyboard').disabled);
receive({event:'console.output',text:'first\nsecond\n'});
receive({event:'console.ready'});assert.match(q('.cc-output').textContent,/first\nsecond\n> /);
key('ArrowUp');assert.match(q('.cc-output').textContent,/> help/);
key('c',{ctrlKey:true});assert.match(q('.cc-output').textContent,/>  $/);
q('.cc-keyboard').handlers.paste({clipboardData:{getData:()=> 'h\n'},preventDefault(){}});
key('Enter');assert.deepEqual(primarySent.at(-1),{event:'console.input',text:'h'});
receive({event:'console.ready'});
q('.cc-direct').onclick();assert.deepEqual(primarySent.at(-1),{event:'console.close'});assert(q('.cc-shell').hidden);assert(!q('.cc-manual').hidden);
q('.cc-url').value='ws://dryad:8081/ws';q('.cc-iris').onclick();assert.equal(ws.url,'ws://dryad:8081/ws');
ws.onopen();assert.deepEqual(ws.sent[0],{event:'console.open',mode:'diagnostic'});
choose('Janus');q('.cc-iris').onclick();const lost=ws;nodes=[hermes];observed=[hermes];refresh();assert(lost.closed);assert(q('main').hidden);assert.equal(selected,'');
console.log('PASS SF tree selection, capability filtering, automatic connection, node switching, manual IRIS, lost endpoint, shared inline terminal for Linux shell and IRIS');

