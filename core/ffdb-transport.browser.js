// FFDB remote client: sequential transactions, 1200-byte binary Janus streams.
// Hermes retains its existing direct JSON request/response protocol.
(function(){
'use strict';
function create(url, {streamPut=false,shared=null}={}){
 let ws=null,connectedURL='',opening=null,seq=0,queue=Promise.resolve(),job=null,usingShared=false;
 const canonical=value=>{try{return new URL(value).href;}catch{return value;}};
 const matches=value=>canonical(value)===canonical(url);
 function sharedReady(){const s=shared?.state();return !!s&&s.state==='connected'&&matches(s.url);}
 function transmit(data){
  if(usingShared){if(!sharedReady()||!shared.send(data))throw Error('Primary WebSocket disconnected');return;}
  if(!ws||ws.readyState!==WebSocket.OPEN)throw Error('FFDB WebSocket disconnected');
  ws.send(data);
 }
 const changes=new Set();
 const CHUNK=1200;
 const incoming='obs.notes.db.reply.'+Math.random().toString(36).slice(2);
 const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
 function send(event,data){
  transmit(JSON.stringify({event,data}));
 }
 // Protocol selection is private to the WebSocket adapter.
 // The HTTP server advertises its transport capability; application code does not.
 function janus(){return streamPut;}
 function resolveJob(error,result){
  if(!job)return;
  const j=job;job=null;
  clearTimeout(j.timer);
  if(error)j.reject(error);
  else j.resolve(result);
 }
 function watchdog(){
  if(!job)return;
  clearTimeout(job.timer);
  job.timer=setTimeout(()=>{
   const j=job;
   if(j&&janus()){
    try{send('db.stream.abort',{requestId:j.requestId});}catch(_){}
   }
   resolveJob(Error('FFDB timed out: '+(j?.op||'?')+' '+(j?.id||'')));
  },30000);
 }
 function nextWrite(j){
  if(j.offset>=j.payload.length){
   send('db.stream.end',{requestId:j.requestId});
   return;
  }
  const block=j.payload.subarray(j.offset,j.offset+CHUNK);
  transmit(block);
  j.offset+=block.length;
  j.next++;
 }
 function finishStream(j,d){
  if(d.count!==j.next||d.length!==j.received||
     j.received!==j.expected)throw Error('Incomplete FFDB stream');
  const text=decoder.decode(j.buffer);
  if(j.format==='document'){
   const doc=JSON.parse(text);
   resolveJob(null,doc);
  }else if(j.format==='response'){
   const envelope=JSON.parse(text);
   if(envelope.event!=='db.response'||envelope.data?.requestId!==j.requestId)
    throw Error('Invalid FFDB response envelope');
   if(envelope.data.error)throw Error(envelope.data.error);
   resolveJob(null,envelope.data.result);
  }else throw Error('Unknown FFDB stream format');
 }
 function receive(data){
  if(typeof data==="string"){
   let notice;try{notice=JSON.parse(data);}catch(_){}
   if(notice?.event==="db.changed"){for(const fn of changes)try{fn(notice.data);}catch(e){console.error(e);}return;}
  }
  const j=job;
  if(!j)return;
  try{
   if(typeof data!=='string'){
    if(!j.format||j.op==='put')return;
    watchdog();
    const consume=bytes=>{
     if(job!==j)return;
     if(j.received+bytes.byteLength>j.expected||bytes.byteLength>CHUNK)
      throw Error('Invalid FFDB binary block length');
     j.buffer.set(bytes,j.received);
     j.received+=bytes.byteLength;
     send('db.stream.ack',{requestId:j.requestId,seq:j.next++});
    };
    if(data instanceof ArrayBuffer)consume(new Uint8Array(data));
    else if(data instanceof Blob)
     data.arrayBuffer().then(x=>{try{consume(new Uint8Array(x));}catch(e){resolveJob(e);}})
      .catch(e=>resolveJob(e));
    return;
   }
   let msg;
   try{msg=JSON.parse(data);}catch(_){return;}
   const d=msg?.data;
   if(!d||d.requestId!==j.requestId)return;
   watchdog();
   if(msg.event==='db.response'){
    if(d.error)throw Error(d.error);
    resolveJob(null,d.result);
   }else if(msg.event==='db.stream.start'&&j.op!=='put'){
    if(!Number.isSafeInteger(d.length)||d.length<0)
     throw Error('Invalid FFDB byte length');
    if(d.format!=='document'&&d.format!=='response')
     throw Error('Unknown FFDB payload type');
    j.expected=d.length;j.format=d.format;j.buffer=new Uint8Array(d.length);
    j.received=0;j.next=0;
    send('db.stream.ack',{requestId:j.requestId,seq:-1});
   }else if(msg.event==='db.stream.end'&&j.op!=='put'){
    finishStream(j,d);
   }else if(msg.event==='db.stream.ready'&&j.op==='put'){
    nextWrite(j);
   }else if(msg.event==='db.stream.ack'&&j.op==='put'){
    if(d.seq!==j.next-1)throw Error('Out-of-order FFDB write ACK');
    nextWrite(j);
   }
  }catch(error){resolveJob(error);}
 }
 shared?.subscribe(e=>{
  if(e.kind==='state'){
   if(usingShared&&(e.state!=='connected'||!matches(e.url)))resolveJob(Error('Primary WebSocket disconnected'));
   if(matches(e.url)&&ws){const old=ws;ws=null;connectedURL='';old.close();resolveJob(Error('Connection moved to primary; retry request'));}
  }else if(e.kind==='message'&&usingShared&&matches(e.url)&&sharedReady())receive(e.data??e.raw);
 });
 function endpoint(){return url;}
 function setURL(next){
  if(job)throw Error('Wait for pending FFDB DB request');
  if(next&&!/^wss?:\/\/[^\s/]+/.test(next))throw Error('Invalid FFDB server URL');
  if(next===url)return;
  url=next;ws?.close();ws=null;opening=null;connectedURL='';
 }
 function ready(){
  if(!url)return Promise.reject(Error('FFDB server URL not configured'));
  const primary=shared?.state();
  if(primary&&matches(primary.url)){
   if(!sharedReady())return Promise.reject(Error('Connect primary server in About first'));
   usingShared=true;
   if(ws){const old=ws;ws=null;connectedURL='';old.close();}
   return Promise.resolve();
  }
  usingShared=false;
  if(ws?.readyState===WebSocket.OPEN&&connectedURL===url)return Promise.resolve();
  if(opening)return opening;
  opening=new Promise((resolve,reject)=>{
   let socket;
   try{socket=new WebSocket(url,'nexus-protocol');socket.binaryType='arraybuffer';}
   catch(e){opening=null;reject(e);return;}
   ws=socket;
   socket.onopen=()=>{connectedURL=url;opening=null;resolve();};
   socket.onmessage=e=>receive(e.data);
   socket.onerror=()=>{};
   socket.onclose=()=>{
    if(ws!==socket)return;
    ws=null;connectedURL='';
    if(opening){opening=null;reject(Error('FFDB server connection failed: '+url));}
    resolveJob(Error('FFDB server disconnected'));
   };
  });
  return opening;
 }
 async function perform(op,fields){
  await ready();
  const requestId='notes:'+incoming+':'+(++seq);
  return new Promise((resolve,reject)=>{
   const j={requestId,op,id:fields.id||fields.prefix,resolve,reject,
    timer:null,next:0,offset:0,received:0,expected:0,
    format:null,buffer:null,payload:null};
   job=j;
   try{
    if(op==='put'&&janus()){
     if(!fields.doc||typeof fields.doc!=='object'||Array.isArray(fields.doc)||
        (fields.doc._id!==undefined&&fields.doc._id!==fields.id))
      throw Error('FFDB document requires matching _id');
     j.payload=encoder.encode(JSON.stringify({...fields.doc,_id:fields.id}));
     send('db.stream.start',{requestId,op:'put',id:fields.id,length:j.payload.length});
    }else send('db.request',{requestId,op,...fields});
    watchdog();
   }catch(error){resolveJob(error);}
  });
 }
 function request(op,fields){
  const result=queue.then(()=>perform(op,fields));
  queue=result.then(()=>{},()=>{});
  return result;
 }
 return Object.freeze({setURL,url:endpoint,close(){if(job)throw Error("Wait for pending FFDB DB request");if(ws){const old=ws;ws=null;connectedURL="";old.close();}},subscribeChanges(fn){changes.add(fn);return()=>changes.delete(fn);},
  get:id=>request('get',{id}),list:prefix=>request('list',{prefix}),
  xlist:prefix=>request('xlist',{prefix}),
  put:(id,doc)=>request('put',{id,doc}),
  exists:id=>request('exists',{id}),del:id=>request('del',{id})});
}
globalThis.CORE_FFDB_TRANSPORT=Object.freeze({create});
})();