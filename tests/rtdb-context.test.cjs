const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
(async()=>{
const CORE_RTDB=await import('../../corev10/CORE/rtdb.js');
let ingest;const events=[],sent=[],handlers=new Map();
const sandbox={console,CORE_RTDB,IRIS_EE:{on(n,f){if(!handlers.has(n))handlers.set(n,new Set());handlers.get(n).add(f);},off(n,f){handlers.get(n)?.delete(f);},emit(n,v){events.push([n,v]);for(const f of handlers.get(n)||[])f(v);return true;}},OBS_WS:{subscribe:f=>ingest=f,send:v=>sent.push(JSON.parse(v)),state:()=>({url:'ws://test/'})},CORE_CONNECTION:{primary:()=>null},CORE_FFDB:{open:()=>({get:async()=>null})}};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(__dirname,'../core/live-rtdb.browser.js'),'utf8'),sandbox);
const temp=sandbox.OBS_RTDB_CONTEXT.create(()=>{},()=>null,'temp.');
const message=(val,ts)=>({kind:'message',message:{event:'metric',cid:'ABC123',metrics:{mid:'temp',ts,unit:'C',value:val}}});
ingest({kind:'state',state:'connected'});assert.equal(sent[0].event,'rtdb.reload');
ingest(message(21,1000));temp.receive(message(17,1000));await new Promise(setImmediate);
assert.equal(sandbox.OBS_LIVE_RTDB.AL.temp.value,21);
assert.equal(temp.AL.temp.value,17);
const n=events.length;temp.receive(message(18,2000));assert(events.slice(n).every(e=>e[0].startsWith('temp.')));
temp.clear();assert.equal(temp.AL.temp,undefined);assert.equal(sandbox.OBS_LIVE_RTDB.AL.temp.value,21);
const dryad=sandbox.OBS_RTDB_CONTEXT.create(()=>{},null,'dryad.');
dryad.receive(message(16,1000));await new Promise(setImmediate);assert.equal(dryad.AL.temp.value,16);
dryad.clear();assert.equal(dryad.AL.temp,undefined);dryad.close();
console.log('PASS: independent primary and temporary RTDB contexts');

})().catch(e=>{console.error(e);process.exitCode=1;});
