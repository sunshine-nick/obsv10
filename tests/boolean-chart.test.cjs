const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const copy=v=>JSON.parse(JSON.stringify(v));
const t=1798482650000;
const AL={
 pid0:{dv_local:true,mid:'pid0',last_ts:t+20000,value:{op:false,pv:20,kp:10,missing:null,label:'x'},units:{op:'1',pv:'deg C',kp:'1'}},
 valve0:{dv_local:true,mid:'valve0',last_ts:t+20000,value:false,unit:'1'}
};
const events=new Map(),history=[],live=[],relayouts=[],observers=[];
const EE={on(n,fn){if(!events.has(n))events.set(n,new Set());events.get(n).add(fn);},off(n,fn){events.get(n)?.delete(fn);},emit(n,v){for(const fn of events.get(n)||[])fn(v);return true;}};
const Plotly={react:async()=>{},Plots:{resize(){}},restyle(div,v,idx){history.push({v:copy(v),idx:copy(idx)});},relayout(div,changes){relayouts.push(copy(changes));},extendTraces(div,v,idx){live.push({v:copy(v),idx:copy(idx)});},purge(){}};
const context=vm.createContext({window:{Plotly},Plotly,ResizeObserver:class{constructor(fn){this.fn=fn;observers.push(this);}observe(div){this.div=div;}disconnect(){this.disconnected=true;}},OBS_LIVE_RTDB:{AL},IRIS_EE:EE,console:{log(){},info(){},error:console.error},getComputedStyle:()=>({getPropertyValue:()=>14}),document:{documentElement:{}}});
for(const p of ['chartgen3.v10.js','chartgen3.engine.js','default-chart.js'])vm.runInContext(read('tabs/chartgen3/'+p),context);
const NX=context.window.NX,V=NX.chartV10;
assert.deepEqual(copy(V.keys('pid0')),['op','pv','kp']);assert.deepEqual(copy(V.keys('valve0')),['value']);
assert.equal(V.value('pid0','op'),0);assert.equal(V.value('valve0','value'),0);assert.equal(V.isBoolean('pid0','op'),true);assert.equal(V.isBoolean('pid0','kp'),false);
const desc=NX.defaultChart([{mid:'pid0',key:'op'},{mid:'pid0',key:'pv'},{mid:'pid0',key:'kp'},{mid:'valve0',key:'value'}]);
assert.deepEqual(copy(desc.data.map(d=>d.type)),['bar','scatter','scatter','bar']);
assert.equal(desc.data[0].yaxis,desc.data[3].yaxis);assert.notEqual(desc.data[0].yaxis,desc.data[2].yaxis);assert.deepEqual(copy(desc.layout.yaxis.tickvals),[0,1]);assert.equal(desc.data[0].width,10000);
assert.equal(desc.data[0].mode,undefined);
const raw=[{name:'value',x:[t,t+10000,t+20000,t+30000],y:[{op:true,pv:20},{op:false,pv:21},{op:null,pv:22},{op:'false',pv:23}]}];
assert.deepEqual(copy(V.historyRows(raw,['op','pv'])),[{name:'op',x:[t,t+10000],y:[1,0]},{name:'pv',x:[t,t+10000,t+20000,t+30000],y:[20,21,22,23]}]);
assert.deepEqual(copy(V.historyRows([{name:'value',x:[t,t+1000],y:[true,false]}],['value'])[0].y),[1,0]);
assert.equal(AL.pid0.value.op,false);assert.equal(AL.valve0.value,false);
(async()=>{
 const div={clientHeight:640};
 const inst=NX.ChartGen3.create({div,desc:NX.defaultChart([{mid:'pid0',key:'pv'},{mid:'pid0',key:'op'}])});
 await new Promise(setImmediate);
 assert.equal(inst.layout.yaxis2.range[1],20);assert.equal(inst.layout.yaxis2.fixedrange,true);assert.equal(inst.layout.yaxis.autorange,true);
 div.clientHeight=1280;observers.at(-1).fn();assert.deepEqual(relayouts.at(-1),{"yaxis2.range":[0,40],"yaxis2.autorange":false});
 assert.equal(inst.layout.yaxis.autorange,true);
 div.clientHeight=320;observers.at(-1).fn();assert.deepEqual(relayouts.at(-1),{"yaxis2.range":[0,10],"yaxis2.autorange":false});
 EE.emit('pid0.ghrdy',[{name:'value',x:[t,t+10000],y:[{op:true},{op:false}]}]);
 assert.deepEqual(history.at(-1).v.y[history.at(-1).idx.indexOf(1)],[1,0]);
 assert.deepEqual(live.at(-1).v.y[live.at(-1).idx.indexOf(1)],[0]);
 AL.pid0.last_ts+=10000;AL.pid0.value.op=true;EE.emit('pid0.drdy');
 assert.deepEqual(live.at(-1).v.y[live.at(-1).idx.indexOf(1)],[1]);
 AL.pid0.last_ts+=10000;AL.pid0.value.op=false;EE.emit('pid0.drdy');
 assert.deepEqual(live.at(-1).v.y[live.at(-1).idx.indexOf(1)],[0]);
 assert.equal(AL.pid0.value.op,false);inst.destroy();assert(observers.at(-1).disconnected);
 // Check the actual property-selection helpers from both RTDB views.
 const tree=read('tabs/devcon/rtdb.tree.panel.js'),a=tree.indexOf('  const plottable='),b=tree.indexOf('  function selectedKeys',a);
 const treectx=vm.createContext({OBS_LIVE_RTDB:{AL},isProfile:()=>false});
 vm.runInContext(tree.slice(a,b),treectx);
 assert.deepEqual(copy(vm.runInContext('numericKeys("pid0")',treectx)),['op','pv','kp']);
 assert.deepEqual(copy(vm.runInContext('numericKeys("valve0")',treectx)),['value']);
 const sf=read('tabs/sf-rtdb.tab.js'),c=sf.indexOf('function leaf('),d=sf.indexOf('function render(',c);
 const created=[];const mk=()=>({children:[],append(...v){this.children.push(...v);}});
 const sfctx=vm.createContext({document:{createElement:mk},checkbox:(p,m,k)=>{created.push([m,k]);return mk();},parent:mk()});
 vm.runInContext(sf.slice(c,d),sfctx);
 vm.runInContext('leaf(parent,"op",false,"1",{},"pid0","op");leaf(parent,"op",true,"1",{},"pid0","op");leaf(parent,"none",null,"",{},"pid0","none");',sfctx);
 assert.deepEqual(created,[['pid0','op'],['pid0','op']]);
 console.log('PASS Boolean RTDB selection, shared state axis, 32px blip cap across resizing, historical/live 0/1 data, numeric traces unchanged');
})().catch(e=>{console.error(e);process.exitCode=1;});
