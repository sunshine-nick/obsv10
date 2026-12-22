// Configuration requests reuse an open OBS session, or a short-lived connection.
(function(){
"use strict";
let sequence=0;
const canonical=url=>new URL(url).href;
function request(url,rows,defaults){
 const endpoint=canonical(url),id="egress:"+Date.now()+":"+(++sequence);
 const message=JSON.stringify({event:rows===undefined?"rtdb.egress.get":"rtdb.egress.set",request:id,...(rows===undefined?{}:{rows}),...(defaults===undefined?{}:{defaults})});
 const primary=OBS_WS.state(),shared=primary.state==="connected"&&canonical(primary.url)===endpoint?OBS_WS:globalThis.OBS_SF_RTDB_CONNECTIONS?.get(endpoint);
 return new Promise((resolve,reject)=>{
  let socket=null,unsubscribe=null,finished=false;
  const timer=setTimeout(()=>finish(Error("Metric egress request timed out (server may need updating)")),6000);
  function finish(error,result){
   if(finished)return;finished=true;clearTimeout(timer);unsubscribe?.();
   if(socket){socket.onopen=socket.onmessage=socket.onerror=socket.onclose=null;socket.close();}
   if(error)reject(error);else resolve(result);
  }
  function receive(m){if(m?.event!=="rtdb.egress.result"||m.request!==id)return;if(m.error)finish(Error(m.error));else if(!Array.isArray(m.rows))finish(Error("Invalid metric egress response"));else finish(null,m);}
  function parse(raw){if(typeof raw==="string")try{receive(JSON.parse(raw));}catch(_){}}
  if(shared?.state().state==="connected"){
   unsubscribe=shared.subscribe(e=>{if(e.kind==="state"&&e.state!=="connected")finish(Error("Server disconnected"));else if(e.kind==="message"){if(e.message)receive(e.message);else parse(e.data??e.raw);}});
   if(!shared.send(message))finish(Error("Server disconnected"));
  }else{
   try{socket=new WebSocket(endpoint,"nexus-protocol");socket.onopen=()=>socket.send(message);socket.onmessage=e=>parse(e.data);socket.onerror=socket.onclose=()=>finish(Error("Server unavailable"));}
   catch(e){finish(e);}
  }
 });
}
globalThis.CORE_METRIC_EGRESS=Object.freeze({get:url=>request(url),set:(url,rows,defaults)=>request(url,rows,defaults)});
})();

