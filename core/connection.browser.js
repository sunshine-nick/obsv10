// CORE V10 browser connection/LL service. About owns the primary connection.
(function(){
"use strict";
let engine, ll, assemble, rootCID="", rootURL="", rootIdentity=null, inventory=new Map(), access=new Map(), observed=new Map();
const listeners=new Set();
function notify(){for(const fn of listeners)try{fn();}catch(e){console.error(e);}}
function reset(){ll.clear();inventory.clear();access.clear();observed.clear();rootCID="";rootIdentity=null;assemble=NEXUS_WIRE.createREGAssembler();}
function configure(events){
 engine=events;
 ll=NEXUS_LL.createLiveList({observer:true,monotonic:()=>performance.now(),onChange:notify});
 assemble=NEXUS_WIRE.createREGAssembler();
 events.on("heartbeat",msg=>{
  const result=ll.observe(msg);
  if(result.release&&(rootCID===msg.cid||(!rootCID&&["HIRS","HERMES","S3","JANUS","APP"].includes(String(msg.type).toUpperCase())&&msg.ip===new URL(rootURL).hostname))){
   // A direct Janus is a valid primary; Hermes snapshots identify its own CID.
   rootCID=msg.cid;
   if(OBS_WS.send(JSON.stringify({event:"release",cid:msg.cid,data:{cid:msg.cid}})))ll.releaseSent(msg.cid);
  }
  notify();
 });
 OBS_WS.subscribe(e=>{
  if(e.kind==="state"){
   if(e.state==="connecting"||e.state==="disconnected"||e.state==="retrying"){reset();rootURL=e.url;}
   notify();return;
  }
  if(e.kind!=="message"||!e.message)return;
  let m=e.message;
  if(m.event==="server.identity"&&m.data?.cid){rootIdentity={...m.data};rootCID=m.data.cid;access.set(rootCID,{ip:m.data.ip,host:m.data.access_ip||m.data.ip,port:m.data.access_port});notify();return;}
  if(!["inventory.reset","inventory.entry","inventory.end","ll.entry"].includes(m.event))return;
  try{m=assemble(m);if(!m)return;}catch(err){console.error("LL transfer",err);return;}
  if(m.event==="inventory.reset")inventory.clear();
  if(m.event==="inventory.entry"&&m.data)inventory.set(m.data.id||m.data.cid||m.data.type+":"+m.data.name,m.data);
  if(m.event==="ll.entry"&&m.data?.relationship&&m.data.id){observed.set(m.data.id,m.data);notify();return;}
  if(m.event==="ll.entry"&&m.data){
   if(m.data.cid)access.set(m.data.cid,{ip:m.data.ip,host:m.data.access_ip||(Number.isInteger(m.data.access_port)?new URL(rootURL).hostname:null),port:m.data.access_port});
   ll.seed(m.data);
  }
  notify();
 });
 events.every("browser.ll.tick",1000,()=>ll.tick(),null);
}
function sorted(rows){
 return rows.sort((a,b)=>String(a.name||a.id||a.cid).localeCompare(String(b.name||b.id||b.cid)));
}
function expected(){
 return sorted([...inventory.values()].map(r=>({...r})));
}
function rows(){
 const direct=ll.snapshot().map(r=>({...r,access_ip:access.get(r.cid)?.ip===r.ip?access.get(r.cid).host:null,access_port:access.get(r.cid)?.ip===r.ip?access.get(r.cid).port:null}));
 const canonical=new Set(direct.map(r=>r.cid));
 // Legacy servers may emit metric-only observations for a discovered CID.
 // Never allow those to replace the authoritative discovered identity.
 return sorted([...direct,...[...observed.values()].filter(r=>!(r.id?.startsWith("source:")&&r.relationship==="direct"&&canonical.has(r.cid)))]);
}
function primary(){
 if(!rootCID||OBS_WS.state().state!=="connected")return null;
 const row=ll.get(rootCID);const endpoint=new URL(rootURL);
 return {...rootIdentity,...row,cid:rootCID,ip:row?.ip||rootIdentity?.ip||endpoint.hostname,access_port:rootIdentity?.access_port||Number(endpoint.port|| (endpoint.protocol==="wss:"?443:80)),health:row?.health||"connecting",url:rootURL};
}
function servers(){
 if(OBS_WS.state().state!=="connected")return [];
 const self=primary();
 const remote=rows().filter(r=>r.cid!==self?.cid);
 // Prefer the actual negotiated CID record over inherited/metric-only observations.
 const rank=r=>r.phase==="active"&&!r.id?4:r.access_port&&r.relationship==="direct"?3:r.access_port?2:1;
 const unique=new Map();for(const r of remote){const old=unique.get(r.cid);if(!old||rank(r)>rank(old))unique.set(r.cid,r);}
 remote.splice(0,remote.length,...unique.values());
 return [...(self?[self]:[]),...remote].flatMap(r=>{
  const type=String(r.type||"").toUpperCase(),hermes=type==="HIRS"||type==="HERMES"||type==="APP",janus=type==="S3"||type==="JANUS",dryad=type==="DRYAD";
  const ip=r.ip||r.address;
  if((!hermes&&!janus&&!dryad)||dryad&&(r.phase!=="active"||r.expected!==true)||r.health==="lost"||r.health==="connecting"||r.verification==="duplicate CID"||r.enabled===false||r.accepted===false)return [];
  let url;
  try{
   if(r.cid===rootCID)url=rootURL;
   else {
    if(!r.access_ip||!Number.isInteger(r.access_port)||r.access_port<1||r.access_port>65535)return [];
    const endpoint=new URL(rootURL);endpoint.hostname=r.access_ip;endpoint.port=String(r.access_port);endpoint.pathname=janus||dryad?"/ws":"/";endpoint.search="";endpoint.hash="";url=endpoint.href;
   }
  }catch(_){return [];}
  return [{...r,url,mode:hermes?"hermes":dryad?"dryad":"janus"}];
 });
}
function connect(url){
 const endpoint=new URL(url.trim());
 if(!["ws:","wss:"].includes(endpoint.protocol)||!endpoint.hostname)throw Error("WebSocket URL required");
 rootURL=endpoint.href;
 engine.emit("obs.ws.command",{action:"connect",url:rootURL,target:"Primary",reconnect:true});
}
globalThis.CORE_CONNECTION=Object.freeze({configure,connect,disconnect:()=>engine.emit("obs.ws.command",{action:"disconnect"}),state:()=>OBS_WS.state(),rows,expected,servers,primary,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);}});
})();
