const assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
function bus(){const h=new Map();return {on(n,f){if(!h.has(n))h.set(n,new Set());h.get(n).add(f);},off(n,f){h.get(n)?.delete(f);},emit(n,v){for(const f of h.get(n)||[])f(v);return true;}};}
(async()=>{
const CORE_RTDB=await import("../../corev10/CORE/rtdb.js");
const context={console,CORE_RTDB,IRIS_EE:bus(),OBS_WS:{subscribe(){},send(){}},document:{documentElement:{}},getComputedStyle:()=>({getPropertyValue:()=>"15"})};context.window=context;vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname,"../../corev10/CORE/units.js"),"utf8"),context);
for(const f of ["core/live-rtdb.browser.js","tabs/chartgen3/chartgen3.v10.js","tabs/chartgen3/default-chart.js"])
 vm.runInContext(fs.readFileSync(path.join(__dirname,"..",f),"utf8"),context);
const db=context.OBS_RTDB_CONTEXT.create(()=>{},()=>null,"test.");
const receive=async metrics=>{db.receive({kind:"message",message:{event:"metric",cid:"TEST",metrics}});await new Promise(setImmediate);};
await receive({mid:"d0",type:"dryad",ts:1000,temp0:18,temp1:19,temp3:15,temp4:16,temp20:22,humi0:63,pres0:1007,u:"t,t,t,t,t,%,p"});
await receive({mid:"room",ts:1000,unit:"°C",value:20});
await receive({mid:"price",ts:1000,unit:"EUR/kWh",value:0.34});
await receive({mid:"power",ts:1000,unit:"kW",value:1});
assert.equal(db.AL.temp0.unit,"deg C");assert.equal(db.AL.temp20.unit,"deg C");assert.equal(db.AL.pres0.unit,"hPa");assert.equal(db.AL.humi0.unit,"%");
const adapter=context.NX.createChartV10({AL:db.AL,EE:{}});
const chart=(...mids)=>context.NX.defaultChart(mids.map(mid=>({mid,key:"value"})),adapter,{composeDescriptor:d=>d});
const heat=chart("temp0","temp1","temp3","temp4","temp20","room");
assert.equal(heat.layout.yaxis.title.text,"°C");assert.equal(heat.layout.yaxis2,undefined);
assert.equal(heat.series.length,6);assert.ok(heat.series.every(s=>s.y==="y"));
const mixed=chart("temp0","temp3","humi0","pres0","room");
assert.equal(mixed.layout.yaxis2.title.text,"%");assert.equal(mixed.layout.yaxis3.title.text,"hPa");
assert.equal(mixed.layout.yaxis2.side,"right");assert.equal(mixed.layout.yaxis3.side,"right");
assert.equal(mixed.layout.yaxis4,undefined);
assert.throws(()=>chart("temp0","humi0","pres0","price","power"),/four distinct/);
await receive({mid:"unknown",type:"device",ts:1000,x0:1,x1:2});
assert.equal(chart("x0","x1").series[1].y,"y2");
await receive({mid:"renamed",type:"device",ts:1000,xyz:25,temp99:3,u:"t,n"});
assert.equal(db.AL.xyz.unit,"deg C");assert.equal(db.AL.temp99.unit,"1");
assert.equal(db.AL.renamed.units.xyz,"deg C");
await receive({mid:"bad",type:"device",ts:1000,wrong:2,u:"UNKNOWN"});
assert.equal(db.AL.bad,undefined);assert.equal(db.AL.x0.unit,undefined);
await receive({mid:"two",type:"device",ts:1000,readingA:1,u:"t"});
await receive({mid:"two",type:"device",ts:1000,readingB:2,u:"t"});
await receive({mid:"two",type:"device",ts:2000,readingA:3,u:"t"});
assert.equal(db.AL.readingA.value,3);assert.equal(db.AL.readingB.value,2);
assert.equal(db.AL.two.units.readingB,"deg C");
console.log("PASS: indexed Dryad units, shared temperature scale, distinct engineering axes and unknown-unit isolation");

})().catch(e=>{console.error(e);process.exitCode=1;});
