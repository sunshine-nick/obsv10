const assert=require('node:assert/strict');
const m=require('../tabs/calibration/calibration.math.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const c=m.twoPoint(1,101,0,100);near(c.slope,1);near(c.offset,-1);
assert.throws(()=>m.twoPoint(1,1,0,100));
const ref=[{t:0,v:11},{t:100,v:21},{t:200,v:31},{t:3000,v:41}];
const target=[{t:50,v:8},{t:100,v:10.5},{t:150,v:13},{t:1000,v:20}];
const pairs=m.pair(target,ref,c,0,3000,200);assert.equal(pairs.length,3);
const fit=m.fit(pairs);near(fit.slope,2);near(fit.offset,-1);near(fit.r2,1);near(fit.r,1);near(fit.rms,0);
assert.throws(()=>m.fit([{raw:1,ref:2},{raw:1,ref:3},{raw:1,ref:4}]));
const v=m.stats([{raw:5,ref:10},{raw:6,ref:12}],{slope:2,offset:1});near(v.bias,1);near(v.rms,1);near(v.max,1);near(v.r2,0);near(v.r,1);
// Independent verification: Pearson remains perfect despite a nonzero offset.
near(m.stats([{raw:1,ref:3},{raw:2,ref:2},{raw:3,ref:1}],{slope:1,offset:0}).r,-1);
assert.equal(m.stats([{raw:1,ref:2},{raw:1,ref:3}],{slope:1,offset:0}).r,null);
assert.equal(m.stats([{raw:1,ref:2}],c).r,null);
assert.equal(m.stats([{raw:1,ref:2}],c).r2,null);
assert.deepEqual(m.points({x:[1700000000,1700000060],y:[1,2]}, {last_ts:1700000060000,value:3}),[{t:1700000000000,v:1},{t:1700000060000,v:3}]);
console.log('Calibration tests passed');

// The calibration app uses the same d1rdy/drdy and ghist/ghrdy interface,
// with one sample per acquisition and no server history.
(async()=>{
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
 const CORE_RTDB=await import('../../corev10/CORE/rtdb.js');
 const c={console,CORE_RTDB,performance,OBS_WS:{subscribe(){}}};c.window=c;vm.createContext(c);
 for(const file of ['core/ee_v9.browser.js','core/live-rtdb.browser.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),c);
 const EE=c.IRIS_EE;EE.configure({tick_ms:5},{now_ms:()=>performance.now()});
 const notices=[],prefix='cal.test.',context=c.OBS_RTDB_CONTEXT.create((e,d)=>notices.push([e,d]),()=>Promise.resolve(null),prefix,1);
 const flush=async()=>{EE.schedule();await new Promise(setImmediate);EE.schedule();await new Promise(setImmediate);EE.schedule()};
 for(let i=0;i<4;i++){context.receive({kind:'message',message:{event:'metric',cid:'C063WM',metrics:{mid:'d0',type:'dryad',ts:1700000000000+i*10000,temp0:20+i,u:'t'}}});await flush();}
 let traces;EE.on(prefix+'temp0.ghrdy',v=>traces=v);EE.emit(prefix+'temp0.ghist',null);await flush();
 assert.equal(traces[0].y.length,4);assert.deepEqual(Array.from(traces[0].y),[20,21,22,23]);
 assert.equal(c.OBS_LIVE_RTDB.AL.temp0,undefined);
 const mirror=c.OBS_RTDB_CONTEXT.create(()=>{},mid=>Promise.resolve(m.importHistory(context.AL[mid],'d0',mid,'C063WM')),'cal.mirror.',1);
 mirror.receive({kind:'message',message:{event:'metric',cid:'C063WM',metrics:{mid:'d0',type:'dryad',ts:1700000040000,temp0:24,u:'t'}}});await flush();
 mirror.receive({kind:'message',message:{event:'metric',cid:'C063WM',metrics:{mid:'d0',type:'dryad',ts:1700000050000,temp0:25,u:'t'}}});await flush();
 assert.equal(mirror.AL.temp0.value,25);assert.equal(context.AL.temp0.value,23);
 assert.equal(context.AL.temp0.metrics.length,4);assert.notEqual(mirror.AL.temp0.metrics,context.AL.temp0.metrics);
 mirror.close();context.close();assert.equal(Object.keys(context.AL).length,0);
 console.log('Calibration shadow RTDB: independent, full acquisition history, local ghist passed');
})().catch(e=>{console.error(e);process.exitCode=1;});

// Selection is immutable, corrections never include earlier samples,
// and shadow-history copies must match the discovered Dryad identity.
const hist={_id:'/RTDB/temp13',mid:'temp13',source_mid:'d1',cid:'D1',dv_local:true,bsize:8,metrics:[{ts:1000,value:16}]};
assert.equal(m.parentMID('d1','temp3'),'temp13');
const imported=m.importHistory(hist,'d1','temp3','D1');
assert.equal(imported.mid,'temp3');assert.equal(imported._id,'/RTDB/temp3');
imported.metrics[0].value=99;assert.equal(hist.metrics[0].value,16);
assert.equal(m.importHistory(hist,'d1','temp3','OTHER'),null);
assert.equal(m.importHistory(hist,'d0','temp3','D1'),null);
const sample=[{t:0,v:1},{t:1000,v:2},{t:2000,v:3},{t:3000,v:4}];
const fitRange=m.windowFor(3000,60,{start:1000,end:2000});
assert.deepEqual(m.inWindow(sample,fitRange),sample.slice(1,3));
assert.deepEqual(m.inWindow(sample,{start:0,end:3000},fitRange.start),sample.slice(1));
assert.equal(m.plotTime('2026-12-24 13:15:00'),Date.UTC(2026,11,24,13,15));
assert.equal(m.plotTime(1700000000000),1700000000000);
console.log('Calibration history identity, selected range and live correction window passed');

// The Calc action is per sensor; an existing Apply switch stays latched
// until the user clears it. Unchecked results never change raw values.
const aPairs=[{raw:1,ref:3},{raw:2,ref:5},{raw:3,ref:7}];
const bPairs=[{raw:1,ref:2},{raw:2,ref:3},{raw:3,ref:4}];
const channels={temp0:m.fitChannel(null,aPairs,{start:100,end:200}),temp1:m.fitChannel(null,bPairs,{start:300,end:400})};
assert.equal(channels.temp0.applied,false);assert.equal(m.localValue(4,channels.temp0),4);
channels.temp0.applied=true;near(m.localValue(4,channels.temp0),9);assert.equal(m.localValue(4,channels.temp1),4);
const previous=channels.temp1;
channels.temp0=m.fitChannel(channels.temp0,bPairs,{start:500,end:600});
assert.equal(channels.temp0.applied,true);near(m.localValue(4,channels.temp0),5);assert.equal(channels.temp1,previous);
channels.temp0.applied=false;assert.equal(m.localValue(4,channels.temp0),4);
assert.deepEqual(aPairs,[{raw:1,ref:3},{raw:2,ref:5},{raw:3,ref:7}]);
assert.deepEqual(channels.temp0.window,{start:500,end:600});
console.log('Independent Calc and Apply controls passed');
