const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
function bus(){const h=new Map();return {on(n,f){if(!h.has(n))h.set(n,new Set());h.get(n).add(f);},off(n,f){h.get(n)?.delete(f);},emit(n,v){for(const f of h.get(n)||[])f(v);}};}
const primary=bus(),secondary=bus(),calls=[],primaryAL={temp0:{dv_local:true,value:20,last_ts:1000,unit:"C"}};
const Plotly={react:async(d,data)=>{calls.push(["react",d,data]);},restyle:(...a)=>calls.push(["restyle",...a]),relayout:()=>{},extendTraces:(...a)=>calls.push(["extend",...a]),purge:()=>{},Plots:{resize:()=>{}}};
const context={console,Plotly,IRIS_EE:primary,OBS_LIVE_RTDB:{AL:primaryAL},document:{documentElement:{}},getComputedStyle:()=>({getPropertyValue:()=>"15"})};context.window=context;vm.createContext(context);
for(const f of ["chartgen3.v10.js","chartgen3.engine.js","default-chart.js"])vm.runInContext(fs.readFileSync(path.join(__dirname,"../tabs/chartgen3",f),"utf8"),context);
(async()=>{
 const {NX}=context,AL={"a/temp0":{dv_local:true,value:10,unit:"C",last_ts:1000},"b/temp0":{dv_local:true,value:30,unit:"C",last_ts:1000},"a/temp1":{dv_local:true,value:12,unit:"C",last_ts:1000},"b/temp1":{dv_local:true,value:32,unit:"C",last_ts:1000}};
 const reads=[],adapter=NX.createChartV10({AL,EE:secondary,label:id=>id});
 for(const id of Object.keys(AL))secondary.on(id+".ghist",()=>{reads.push(id);secondary.emit(id+".ghrdy",[{name:"value",x:[999],y:[AL[id].value]}]);});
 const engine=NX.createChartEngine(adapter),desc=NX.defaultChart(Object.keys(AL).map(mid=>({mid,key:"value"})),adapter,engine);
 assert.deepEqual(Array.from(desc.data,d=>d.name),["a/temp0","b/temp0","a/temp1","b/temp1"]);
 assert.equal(NX.chartV10.AL,primaryAL);
 const instance=engine.create({div:{},desc});await new Promise(setImmediate);await new Promise(setImmediate);
 assert.deepEqual(reads.sort(),["a/temp0","a/temp1","b/temp0","b/temp1"],"both MIDs request local history immediately");
 assert.equal(calls.filter(c=>c[0]==="restyle").length,4,"each history response draws without drdy");
 const before=calls.length;primary.emit("obs.live.reset");assert(instance.alive);primary.emit("obs.live.metric",{mid:"temp0",dv_local:true});assert.equal(calls.length,before);
 AL["a/temp0"].last_ts=2000;AL["a/temp0"].value=11;secondary.emit("a/temp0.drdy");assert(calls.some(c=>c[0]==="extend"&&c[2].y[0][0]===11));
 instance.destroy();assert(!instance.alive);assert.equal(Object.keys(NX.ChartGen3.registry).length,0);
 const b=AL["b/temp0"];delete AL["b/temp0"];reads.length=0;
 const pending=engine.create({div:{},desc});await new Promise(setImmediate);await new Promise(setImmediate);
 assert.deepEqual(reads,["a/temp0","a/temp1","b/temp1"],"uninitialized MID must wait for d1rdy");
 AL["b/temp0"]=b;secondary.emit("b/temp0.d1rdy");
 assert.deepEqual(reads,["a/temp0","a/temp1","b/temp1","b/temp0"],"d1rdy immediately requests history");
 pending.destroy();
 console.log("PASS: composite chart uses source-specific history/live events and is independent of Operations");
})().catch(e=>{console.error(e);process.exitCode=1;});
