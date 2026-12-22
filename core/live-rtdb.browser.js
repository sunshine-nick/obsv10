// MID and BV coexist during V10 migration. Latest values only.
(function(){
'use strict';
// Shared legacy channel unit dictionary. Explicit BV units take precedence.
const units = Object.freeze({
    temp:'deg C', temp1:'deg C', temp2:'deg C', DP:'deg C', latemp:'deg C',
    lmxtemp:'deg C', lmntemp:'deg C', datemp:'deg C', dmxtemp:'deg C',
    dmntemp:'deg C', lmxtdif:'deg C', dmntdif:'deg C', tref:'deg C',
    mae:'deg C', rms:'deg C', acorr:'deg C', bcorr:'deg C', ctdiff:'deg C',
    tdiff:'deg C', mv1:'mV', mv2:'mV', gr1ch1:'ohm', gr2ch1:'ohm', gr3ch1:'ohm',
    gr1ch2:'ohm', gr2ch2:'ohm', gr3ch2:'ohm', rdiff:'ohm', aoff:'ohm', boff:'ohm',
    res1:'ohm', res2:'ohm', rvcalc:'%', larv:'%', darv:'%', lmxrv:'%',
    dmxrv:'%', lmnrv:'%', dmnrv:'%', href:'%', humi:'%', rh:'%', co2:'ppm',
    pres:'hPa', press:'hPa', apres:'hPa', ts:'ms', vpd:'kPa', svpd:'kPa', svpw:'kPa', lavpd:'kPa',
    davpd:'kPa', lmxvpd:'kPa', dmxvpd:'kPa', lmnvpd:'kPa', dmnvpd:'kPa',
    vref:'kPa', vp:'kPa', ah:'g/m3', vpd2:'g/m3', lstart:'dec hr', dstart:'dec hr'
  });
function channelUnit(name,explicit){
 if(typeof explicit==='string'&&explicit.trim())return explicit.trim();
 if(typeof name!=='string')return '';
 const key=name.replace(/-\d+$/,'');
 const indexed=/^(temp|humi|pres)\d+$/.exec(key);
 return indexed?units[indexed[1]]:Object.hasOwn(units,key)?units[key]:'';
}

function createContext(notify=()=>{}){
const AL=Object.create(null),groups=Object.create(null);
const BV=new Proxy(Object.create(null),{get(_,name){const d=AL[name];return d?.kind==='bv'?d.value:undefined;}});
function clear(){for(const key of Object.keys(AL))delete AL[key];for(const key of Object.keys(groups))delete groups[key];notify('obs.live.reset');}
function receive(e){
 if(e.kind==='state'){if(['connecting','disconnected','retrying'].includes(e.state))clear();return;}
 const msg=e.message,m=msg?.metrics;
 if(e.kind!=='message'||msg?.event!=='metric'||!m||typeof m.mid!=='string'||!m.mid||!msg.cid||!Number.isFinite(m.ts))return;
 const cid=String(msg.cid);
 if(m.type==='group'){
  const valid=k=>typeof k==='string'&&k.length>0&&k!=='.'&&k!=='..'&&!k.includes('/')&&!['__proto__','constructor','prototype'].includes(k);
  if(!valid(m.mid)||!Array.isArray(m.members)||m.members.some(k=>!valid(k)||k===m.mid||groups[k])||new Set(m.members).size!==m.members.length||Object.values(groups).some(g=>g.members.includes(m.mid)))return;
  const old=groups[m.mid];
  if(old&&(old.cid!==cid||m.ts<=old.last_ts))return;
  groups[m.mid]={mid:m.mid,cid,members:m.members.slice(),last_ts:m.ts};
  if(!old||JSON.stringify(old.members)!==JSON.stringify(m.members))notify('obs.live.groups');
  return;
 }
 // Legacy experimental BV envelopes are not the unified metric format.
 if(msg.type==='bv')return;
 const key=m.mid;
 // Native semantic metric: one MID, one BV object, no device descriptor.
 if(m.type===undefined&&Object.prototype.hasOwnProperty.call(m,'unit')){
  if(typeof m.unit!=='string'||!m.unit.trim()||['__proto__','constructor','prototype'].includes(key))return;
  let b=AL[key];
  if(b&&(b.kind!=='bv'||!b.native_bv||b.cid!==cid||b.unit!==m.unit||m.ts<=b.last_ts)){console.warn('RTDB BV collision or stale sample',key);return;}
  const attrs=Object.keys(m).filter(k=>!['mid','ts','unit','short','reload'].includes(k));
  if(m.reload!==undefined&&typeof m.reload!=='boolean')return;
  if(!attrs.length||attrs.some(k=>['__proto__','constructor','prototype'].includes(k)))return;
  const scalar=attrs.length===1&&attrs[0]==='value';
  const profile=m.form==='series'||m.form==='mission';
  const timed=m.form==='mission'||(profile&&Object.hasOwn(m,'start_ts'));
  if(profile){
    const fields=timed?['form','start_ts','interval','count','values']:['form','count','values'];
    if(attrs.length!==fields.length||attrs.some(k=>!fields.includes(k))||
       (timed&&(!Number.isSafeInteger(m.start_ts)||!Number.isFinite(m.interval)||m.interval<=0))||
       !Number.isSafeInteger(m.count)||m.count<=0||!Array.isArray(m.values)||m.values.length!==m.count||!m.values.every(Number.isFinite))return;
  }
  if(!b)b=AL[key]={kind:'bv',native_bv:true,name:key,mid:key,cid,unit:m.unit,keys:['value'],mcount:0};
  b.value=scalar?m.value:Object.fromEntries(attrs.map(k=>[k,m[k]]));
  b.form=profile?(timed?'mission':'series'):scalar?'scalar':'record';
  if(m.short!==undefined)b.short=m.short;else delete b.short;
  b.reload=m.reload===true;
  if(!scalar)for(const k of attrs)if(!Object.hasOwn(b,k))Object.defineProperty(b,k,{configurable:true,get(){return b.value?.[k];}});
  b.ts=m.ts;b.last_ts=m.ts;b.mcount++;
  notify('obs.live.metric',{mid:key,kind:'bv'});
  return;
 }
 let d=AL[key];
 if(d&&(d.kind!=='mid'||d.cid!==cid)){console.warn('RTDB MID collision',key);return;}
 if(d&&m.ts<=d.last_ts)return;
 if(!d)d=AL[key]={kind:'mid',mid:m.mid,cid,name:msg.name||m.mid,keys:[],mcount:0};
 for(const [k,v] of Object.entries(m)){
  if(['mid','type','ts','ctype','did','__proto__','constructor','prototype','kind','keys','cid','name','mcount','last_ts','view_live_only','view_units'].includes(k))continue;
  if(!d.keys.includes(k))d.keys.push(k);d[k]=v;
  if(k===key){console.warn('RTDB BV/MID collision',k);continue;}
  let b=AL[k];
  if(b&&(b.kind!=='bv'||b.native_bv||b.cid!==cid||b.source_mid!==m.mid)){console.warn('RTDB BV collision',k);continue;}
  if(!b)b=AL[k]={kind:'bv',name:k,mid:k,cid,source_mid:m.mid,keys:['value'],mcount:0};
  b.unit=channelUnit(k,msg.channel_meta?.[k]?.unit||b.unit);
  b.value=v;b.ts=m.ts;b.last_ts=m.ts;b.mcount++;
  notify('obs.live.metric',{mid:k,kind:'bv'});
 }
 d.ts=m.ts;d.last_ts=m.ts;d.mtype=m.type;d.mcount++;
 notify('obs.live.metric',{mid:key,kind:'mid'});
}
return {AL,BV,groups,clear,receive};
}
globalThis.OBS_RTDB_CONTEXT=Object.freeze({create:createContext,unitFor:channelUnit});
const primary=createContext((event,payload)=>IRIS_EE.emit(event,payload));
globalThis.OBS_LIVE_RTDB={AL:primary.AL,BV:primary.BV,groups:primary.groups};globalThis.BV=primary.BV;
OBS_WS.subscribe(e=>{
 primary.receive(e);
 if(e.kind==='state'&&e.state==='connected')OBS_WS.send(JSON.stringify({event:'rtdb.reload'}));
});
})();
