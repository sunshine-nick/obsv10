/* Portable bounded event transfers. Single-entry snapshots and configuration, never metrics. */
(function(root) {
  'use strict';
  let serial=0;
  function regBytes(text) {
    let size=0;
    for(const ch of text) {const c=ch.codePointAt(0);size+=c<128?1:c<2048?2:c<65536?3:4;}
    return size;
  }
  function splitREG(message,reserveSID=false) {
    const measure=p=>regBytes(JSON.stringify(reserveSID?{...p,sid:'ws:999999999999'}:p));
    if(measure(message)<=200)return [message];
    const text=JSON.stringify(message.data);
    if(regBytes(text)>8192)throw Error('REG transfer exceeds 8192 bytes');
    const chars=Array.from(text),packets=[],id=(++serial).toString(36);
    let offset=0;
    while(offset<chars.length) {
      const packet={...message,data:{_chunk:id,i:packets.length,n:999,text:''}};
      let fragment='';
      while(offset<chars.length) {
        packet.data.text=fragment+chars[offset];
        if(measure(packet)>200)break;
        fragment+=chars[offset++];
      }
      if(!fragment)throw Error('REG envelope exceeds event limit');
      packet.data.text=fragment;packets.push(packet);
    }
    for(const packet of packets)packet.data.n=packets.length;
    return packets;
  }
  function createREGAssembler() {
    const transfers=new Map();
    return message=>{
      const part=message.data;
      if(!part || typeof part._chunk!=='string')return message;
      const now=Date.now();
      for(const [key,value]of transfers)if(now-value.time>30000)transfers.delete(key);
      const key=JSON.stringify([message.event,message.cid,message.sid,part._chunk]);
      if(!Number.isInteger(part.i)||!Number.isInteger(part.n)||part.n<1||part.n>999||
          part.i<0||part.i>=part.n||typeof part.text!=='string')throw Error('Invalid REG chunk');
      let transfer=transfers.get(key);
      if(part.i===0) {
        if(transfers.size>=4&&!transfers.has(key))throw Error('REG transfers busy');
        transfer={time:now,next:0,total:part.n,text:''};transfers.set(key,transfer);
      }
      if(!transfer||transfer.next!==part.i||transfer.total!==part.n) {
        transfers.delete(key);throw Error('REG chunk missing or out of order');
      }
      transfer.text+=part.text;transfer.next++;transfer.time=now;
      if(regBytes(transfer.text)>8192) {transfers.delete(key);throw Error('REG transfer exceeds 8192 bytes');}
      if(transfer.next<transfer.total)return null;
      transfers.delete(key);return {...message,data:JSON.parse(transfer.text)};
    };
  }
  const api={splitREG,createREGAssembler,regBytes};root.NEXUS_WIRE=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(globalThis);
