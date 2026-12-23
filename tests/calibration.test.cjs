const assert=require('node:assert/strict');
const m=require('../tabs/calibration/calibration.math.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,`${a} != ${b}`);
const c=m.twoPoint(1,101,0,100);near(c.slope,1);near(c.offset,-1);
assert.throws(()=>m.twoPoint(1,1,0,100));
const ref=[{t:0,v:11},{t:100,v:21},{t:200,v:31},{t:3000,v:41}];
const target=[{t:50,v:8},{t:100,v:10.5},{t:150,v:13},{t:1000,v:20}];
const pairs=m.pair(target,ref,c,0,3000,200);assert.equal(pairs.length,3);
const fit=m.fit(pairs);near(fit.slope,2);near(fit.offset,-1);near(fit.r2,1);near(fit.rms,0);
assert.throws(()=>m.fit([{raw:1,ref:2},{raw:1,ref:3},{raw:1,ref:4}]));
const v=m.stats([{raw:5,ref:10},{raw:6,ref:12}],{slope:2,offset:1});near(v.bias,1);near(v.rms,1);near(v.max,1);near(v.r2,0);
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
 assert.equal(c.OBS_LIVE_RTDB.AL.temp0,undefined);context.close();assert.equal(Object.keys(context.AL).length,0);
 console.log('Calibration shadow RTDB: independent, full acquisition history, local ghist passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
