// CORE V10 shared FFDB client. One index/cache per endpoint and transport mode.
(function(){
"use strict";
const servers=new Map();
function open(url,mode="janus",shared=null){
 try{url=new URL(url).href;}catch(_){}
 const key=mode+"|"+url;
 if(servers.has(key))return servers.get(key);
 const wire=CORE_FFDB_TRANSPORT.create(url,{streamPut:false,shared});
 const ids=new Set(),docs=new Map(),pending=new Map(),listeners=new Set();
 let indexed=false,indexJob=null;
 function emit(type,id){for(const fn of listeners)try{fn({type,id});}catch(e){console.error(e);}}
 function index(refresh=false){
  if(indexed&&!refresh)return Promise.resolve([...ids].sort());
  if(indexJob)return indexJob;
  indexJob=(mode==="janus"?wire.xlist("/"):wire.list("/")).then(rows=>{
   if(!Array.isArray(rows))throw Error("Invalid FFDB index");
   ids.clear();for(const row of rows){const id=typeof row==="string"?row:row._id;if(typeof id==="string")ids.add(id);}
   for(const id of docs.keys())if(!ids.has(id))docs.delete(id);
   indexed=true;emit("index");return [...ids].sort();
  }).finally(()=>{indexJob=null;});return indexJob;
 }
 function get(id,refresh=false){
  if(docs.has(id)&&!refresh)return Promise.resolve(docs.get(id));
  if(pending.has(id))return pending.get(id);
  const job=wire.get(id).then(doc=>{if(doc==null)throw Error("Document not found: "+id);docs.set(id,doc);emit("loaded",id);return doc;}).finally(()=>pending.delete(id));
  pending.set(id,job);return job;
 }
 async function put(id,doc){if(!doc||Array.isArray(doc)||doc._id!==id)throw Error("Matching _id required");const result=await wire.put(id,doc);ids.add(id);docs.set(id,doc);emit("put",id);return result;}
 async function del(id){const result=await wire.del(id);if(result===false)throw Error("Delete failed: "+id);ids.delete(id);docs.delete(id);emit("del",id);return result;}
 const client=Object.freeze({index,xlist:async(prefix="/",refresh=false)=>(await index(refresh)).filter(id=>id.startsWith(prefix)).map(_id=>({_id})),list:async(prefix="/")=>(await index()).filter(id=>id.startsWith(prefix)),get,put,del,exists:id=>wire.exists(id),loaded:id=>docs.has(id),unload(id){if(docs.delete(id))emit("unloaded",id);},ids:()=>[...ids].sort(),subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn);}});
 servers.set(key,client);return client;
}
globalThis.CORE_FFDB=Object.freeze({open});
})();
