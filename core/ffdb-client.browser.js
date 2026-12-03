// CORE V10 shared FFDB client. One index per endpoint and transport mode; document reads always go to target.
(function(){
"use strict";
const servers=new Map(),changeListeners=new Set();
function open(url,mode="janus",shared=null){
 try{url=new URL(url).href;}catch(_){}
 const key=mode+"|"+url;
 if(servers.has(key))return servers.get(key);
 const wire=CORE_FFDB_TRANSPORT.create(url,{streamPut:false,shared});
 const ids=new Set(),listeners=new Set();
 let indexed=false,indexJob=null;
 function emit(type,id,remote=false,indexChanged=false){for(const fn of listeners)try{fn({type,id,remote,indexChanged});}catch(e){console.error(e);}}
 function index(refresh=false){
  if(indexed&&!refresh)return Promise.resolve([...ids].sort());
  if(indexJob)return indexJob;
  indexJob=(mode==="janus"?wire.xlist("/"):wire.list("/")).then(rows=>{
   if(!Array.isArray(rows))throw Error("Invalid FFDB index");
   ids.clear();for(const row of rows){const id=typeof row==="string"?row:row._id;if(typeof id==="string")ids.add(id);}
   indexed=true;emit("index");return [...ids].sort();
  }).finally(()=>{indexJob=null;});return indexJob;
 }
 wire.subscribeChanges(change=>{
  const id=change?.id,op=change?.op;
  if(typeof id!=="string"||!id.startsWith("/")||!["put","del"].includes(op))return;
  const existed=ids.has(id);
  if(op==="put")ids.add(id);else ids.delete(id);
  emit(op,id,true,op==="put"?!existed:existed);
  for(const fn of changeListeners)try{fn({cid:change.cid||"",id,op,url});}catch(e){console.error(e);}
 });
 async function get(id){
  const doc=await wire.get(id);
  if(doc==null)throw Error("Document not found: "+id);
  return doc;
 }
 async function put(id,doc){if(!doc||Array.isArray(doc)||doc._id!==id)throw Error("Matching _id required");const result=await wire.put(id,doc);ids.add(id);emit("put",id);return result;}
 async function del(id){const result=await wire.del(id);if(result===false)throw Error("Delete failed: "+id);ids.delete(id);emit("del",id);return result;}
 const client=Object.freeze({index,xlist:async(prefix="/",refresh=false)=>(await index(refresh)).filter(id=>id.startsWith(prefix)).map(_id=>({_id})),list:async(prefix="/")=>(await index()).filter(id=>id.startsWith(prefix)),get,put,del,exists:id=>wire.exists(id),ids:()=>[...ids].sort(),subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);}});
 servers.set(key,client);return client;
}
globalThis.CORE_FFDB=Object.freeze({open,subscribeChanges(fn){changeListeners.add(fn);return()=>changeListeners.delete(fn);}});
})();
