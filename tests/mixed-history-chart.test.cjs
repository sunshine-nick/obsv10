const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const t=1798482600000,m=60000,ts=n=>t+n*m;
const copy=v=>JSON.parse(JSON.stringify(v));
function setup(AL){
 const listeners=new Map(),restyles=[],extensions=[],ranges=[];
 const EE={on(n,f){if(!listeners.has(n))listeners.set(n,new Set());listeners.get(n).add(f);},off(n,f){listeners.get(n)?.delete(f);},emit(n,v){for(const f of listeners.get(n)||[])f(v);return true;}};
 const Plotly={react:async()=>{},Plots:{resize(){}},restyle(d,v,idx){restyles.push({v:copy(v),idx:copy(idx)});},relayout(d,v){ranges.push(copy(v));},extendTraces(d,v,idx){extensions.push({v:copy(v),idx:copy(idx)});},purge(){}};
 const ctx=vm.createContext({window:{Plotly},Plotly,IRIS_EE:EE,OBS_LIVE_RTDB:{AL},document:{documentElement:{}},getComputedStyle:()=>({getPropertyValue:()=>14}),console:{info(){},log(){},error:console.error}});
 for(const file of ['chartgen3.v10.js','chartgen3.engine.js','default-chart.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../tabs/chartgen3',file),'utf8'),ctx);
 return {NX:ctx.window.NX,EE,restyles,extensions,ranges};
}
function rows(times,values){return [{name:'value',x:times.map(ts),y:values??times.map(n=>({pv:n,sp:22,op:n%2===0}))}];}
test('mixed-resolution pull preserves timestamp order, real gaps, missing properties and the A/B boundary',()=>{
 const AL={pid:{dv_local:true,value:{pv:28,sp:22,op:true},blast:6,history_nl:{interval_ms:5*m}}};
 const {NX}=setup(AL),raw=rows([0,5,10,20,21,22,23,24,27,28]);
 const [pv]=copy(NX.chartV10.historyRows(raw,['pv'],'pid'));
 assert.deepEqual(pv.x,[0,5,10,15,20,21,22,23,24,25.5,27,28].map(ts));
 assert.deepEqual(pv.y,[0,5,10,null,20,21,22,23,24,null,27,28]);
 assert.equal(NX.chartV10.historyCadence(raw,'pid'),m);
 // The coarse-to-fine transition is allowed to be a full coarse interval.
 const normal=rows([0,5,10,14,15,16,17,18,19]);AL.pid.blast=6;
 assert.deepEqual(copy(NX.chartV10.historyRows(normal,['pv'],'pid'))[0].y,[0,5,10,14,15,16,17,18,19]);
 const missing=rows([0,5,10,14,15,16,17,18,19],Array.from({length:9},(_,i)=>i<3?{pv:i}:i===5?{pv:i,op:null}:{pv:i,op:true}));
 assert.deepEqual(copy(NX.chartV10.historyRows(missing,['op'],'pid'))[0].y,[null,null,null,1,1,null,1,1,1]);
 // Do not infer a sampling interval for irregular, event-driven history.
 AL.pid.history_nl=undefined;AL.pid.blast=5;
 const irregular=rows([0,1,8,12,30]);
 assert.deepEqual(copy(NX.chartV10.historyRows(irregular,['pv'],'pid'))[0].y,[0,1,8,12,30]);
});
test('shared engine preserves live gaps, refreshes the local ring after wrap, and shows all history',async()=>{
 const AL={pid:{dv_local:true,value:{pv:28,op:true},last_ts:ts(28),blast:6,bsize:6,bhead:0,bwrap:true,history_nl:{interval_ms:5*m,older:{blast:4}},units:{pv:'deg C',op:'1'}}};
 const {NX,EE,restyles,extensions,ranges}=setup(AL);
 let payload=rows([0,5,10,20,21,22,23,24,27,28]),requests=0;
 EE.on('pid.ghist',()=>{requests++;EE.emit('pid.ghrdy',payload);});
 const inst=NX.ChartGen3.create({div:{},desc:NX.defaultChart([{mid:'pid',key:'pv'},{mid:'pid',key:'op'}])});
 await new Promise(setImmediate);
 assert.equal(requests,1);assert.equal(inst.data[0].connectgaps,false);
 inst.rescale(0);assert.deepEqual(ranges.at(-1).xaxis.range,[ts(0),ts(28)]);
 AL.pid.last_ts=ts(31);AL.pid.value={pv:31,op:false};EE.emit('pid.drdy');
 assert.deepEqual(extensions.at(-1).v.y[0],[null,31]);
 assert.deepEqual(extensions.at(-1).v.y[1],[0]);
 AL.pid.last_ts=ts(32);AL.pid.value={pv:null,op:false};EE.emit('pid.drdy');
 assert.deepEqual(extensions.at(-1).v.y[0],[null]);
 // The ring moves: discard obsolete fine history, don't append it again.
 AL.pid.bhead=1;AL.pid.last_ts=ts(33);AL.pid.value={pv:33,op:true};
 payload=rows([5,10,20,22,23,24,27,28,33]);
 EE.emit('pid.drdy');assert.equal(requests,2);
 assert.equal(restyles.at(-1).v.x[0][0],ts(5));
 assert.equal(restyles.at(-1).v.x[0].at(-1),ts(33));
 assert.equal(ranges.at(-1).xaxis.range[0],ts(5));
 EE.emit('pid.drdy');assert.equal(requests,2);
 inst.destroy();
});
test('FAST-only MID starts plotting immediately with no empty-history wait',async()=>{
 const AL={temp:{dv_local:true,value:20,last_ts:ts(1),blast:0,bsize:6,unit:'deg C'}};
 const {NX,EE,extensions}=setup(AL);let pulls=0;
 EE.on('temp.ghist',()=>pulls++);
 const inst=NX.ChartGen3.create({div:{},desc:NX.defaultChart([{mid:'temp',key:'value'}])});
 await new Promise(setImmediate);
 assert.equal(pulls,0);assert.deepEqual(extensions.at(-1).v.y,[[20]]);
 AL.temp.last_ts=ts(2);AL.temp.value=21;EE.emit('temp.drdy');
 assert.deepEqual(extensions.at(-1).v.y,[[21]]);inst.destroy();
});
