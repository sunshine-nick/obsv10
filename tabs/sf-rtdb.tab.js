(function(){
"use strict";
const panel=inittab("sf-rtdb","SF: Browse RTDB");
panel.innerHTML=`<style>
.sfrtdb{height:100%;min-height:0;display:grid;grid-template-columns:minmax(120px,16%) minmax(270px,min(390px,40%)) minmax(0,1fr);font-size:var(--fs_panel);--path1:color-mix(in srgb,var(--bg2) 88%,#d98a42 12%);--path2:color-mix(in srgb,var(--bg2) 76%,#d98a42 24%)}
.sfrtdb nav,.sfrtdb .mid,.sfrtdb .work{padding:12px;min-width:0;min-height:0;overflow:auto}
.sfrtdb.active .mid{background:var(--path1);border-radius:8px}
.sfrtdb .viewer{box-sizing:border-box;width:100%;height:100%;background:var(--path2);padding:8px 10px;border-radius:8px;display:flex;flex-direction:column;min-height:0}
.sfrtdb .viewer[hidden]{display:none}
.sfrtdb .head{display:flex;align-items:center;gap:6px}
.sfrtdb .head h3{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.sfrtdb .head select{max-width:95px}
.sfrtdb .mid{padding:8px}
@media(max-width:720px){.sfrtdb{grid-template-columns:minmax(100px,28%) minmax(0,1fr)}.sfrtdb .work{display:none}}
.sfrtdb h3{margin:0;font-size:1.05em}
.sfrtdb select,.sfrtdb .close{background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:5px;font:inherit;padding:4px 8px}
.sfrtdb .close{cursor:pointer}
.sfrtdb .status{color:var(--text2);font-size:.8em;margin:6px 0}
.sfrtdb .values{background:var(--bg2);border:1px solid var(--border);border-radius:6px;padding:5px;flex:1;min-height:0;overflow:auto;font:var(--fs_mono)/1.5 monospace}
.sfrtdb details{margin-left:6px;border-left:1px solid var(--border);padding-left:4px}
.sfrtdb summary{cursor:pointer;color:var(--text)}
.sfrtdb .leaf{display:flex;gap:6px;align-items:baseline;justify-content:space-between;padding-left:9px;min-width:0;overflow-wrap:anywhere}
.sfrtdb .key{color:var(--acc3)}.sfrtdb .value{color:var(--text);text-align:right}
</style><div class="sfrtdb"><nav aria-label="Semantic Fabric"></nav><div class="mid"><section class="viewer" hidden><div class="head"><h3></h3><select aria-label="RTDB view"><option value="bv">BV tree</option><option value="mid">MID tree</option></select><button class="close" type="button" aria-label="Close RTDB">×</button></div><p class="status"></p><div class="values" aria-label="Current RTDB values"></div></section></div><div class="work" aria-label="RTDB workspace"></div></div>`;
const q=s=>panel.querySelector(s),layout=q(".sfrtdb"),viewer=q(".viewer"),list=q(".values"),status=q(".status"),view=q("select");
const inventory=SF_TREE.createInventory(),canBrowse=r=>r.online&&!!r.target?.url&&["hermes","janus"].includes(r.target.mode)&&r.type!=="DRYAD";
const tree=SF_TREE.create({host:q("nav"),actions:[{id:"rtdb",label:"Browse RTDB",when:canBrowse,handler:choose}]});
const EE=IRIS_EE;
let selected="",target=null,socket=null,context=null,generation=0,dirty=false,complete=false,signature="",scope="";
function close(){
 generation++;const old=socket;socket=null;
 if(old){old.onopen=old.onmessage=old.onerror=old.onclose=null;old.close();}
 context=null;complete=false;dirty=false;viewer.hidden=true;layout.classList.remove("active");list.replaceChildren();status.textContent="";
}
function choose(row){close();selected=row.key;target=row.target;refresh();open();}
function open(){
 if(!target)return;close();
 const token=generation;context=OBS_RTDB_CONTEXT.create(()=>{dirty=true;});
 viewer.hidden=false;layout.classList.add("active");q("h3").textContent=target.name||target.id||target.cid;
 status.textContent="Connecting…";
 try{
  socket=new WebSocket(target.url,"nexus-protocol");
  const current=socket;
  const post=(kind,fields={})=>EE.emit("obs.sf.rtdb.packet",{kind,token,current,...fields});
  current.onopen=()=>post("open");
  current.onmessage=e=>{if(typeof e.data==="string")post("message",{raw:e.data});};
  current.onclose=()=>post("close");
  current.onerror=()=>post("error");
 }catch(e){status.textContent=String(e);}
}
EE.on("obs.sf.rtdb.packet",e=>{
 if(e.token!==generation||e.current!==socket||!context)return;
 if(e.kind==="open"){
  socket.send(JSON.stringify({event:"rtdb.reload",scope:"current"}));
  status.textContent="Connected · waiting for snapshot";
 }else if(e.kind==="message"){
  let m;try{m=JSON.parse(e.raw);}catch(_){return;}
  if(m.event==="rtdb.snapshot.begin"){context.clear();complete=false;status.textContent="Receiving current values…";}
  else if(m.event==="rtdb.snapshot.end"){complete=true;status.textContent="Live · current values only";dirty=true;}
  else if(m.event==="rtdb.error"){status.textContent=m.error||"RTDB unavailable";}
  else if(m.event==="metric"){
   context.receive({kind:"message",message:m});
   if(!complete)status.textContent="Live · snapshot unconfirmed";
  }
 }else if(e.kind==="close"||e.kind==="error"){status.textContent="Connection closed or unavailable";const old=socket;socket=null;old.onopen=old.onmessage=old.onerror=old.onclose=null;old.close();context=null;list.replaceChildren();}
},null);
function leaf(key,value,unit){const row=document.createElement("div");row.className="leaf";const k=document.createElement("span");k.className="key";k.textContent=key;const v=document.createElement("span");v.className="value";v.textContent=(value===undefined?"—":JSON.stringify(value))+(unit?" "+unit:"");row.append(k,v);return row;}
function render(){
 if(!context||!dirty)return;dirty=false;
 const opened=new Set([...list.querySelectorAll("details[open]")].map(d=>d.dataset.key));
 const seen=new Set([...list.querySelectorAll("details")].map(d=>d.dataset.key));
 const fragment=document.createDocumentFragment(),AL=context.AL;
 function folder(key,label,parent,defaultOpen=false){const d=document.createElement("details");d.dataset.key=key;d.open=seen.has(key)?opened.has(key):defaultOpen;const s=document.createElement("summary");s.textContent=label;d.append(s);parent.append(d);return d;}
 function value(parent,name,v,unit,key){
  if(v!==null&&typeof v==="object"&&!Array.isArray(v)){
   const d=folder(key,name,parent);for(const [k,x] of Object.entries(v))value(d,k,x,undefined,key+"/"+k);
  }else if(Array.isArray(v)){const d=folder(key,name+" ["+v.length+"]",parent);v.forEach((x,i)=>value(d,String(i),x,undefined,key+"/"+i));}
  else parent.append(leaf(name,v,unit));
 }
 const shown=new Set();
 if(view.value==="bv"){
  for(const g of Object.values(context.groups).sort((a,b)=>a.mid.localeCompare(b.mid))){
   const d=folder("group/"+g.mid,g.mid+" ("+g.members.length+")",fragment,true);
   for(const name of g.members){const b=AL[name];if(b?.kind==="bv"){value(d,name,b.value,b.unit,"bv/"+name);shown.add(name);}}
  }
 }
 for(const d of Object.values(AL).sort((a,b)=>a.mid.localeCompare(b.mid))){
  if(view.value==="bv"&&d.kind==="bv"&&!shown.has(d.mid))value(fragment,d.mid,d.value,d.unit,"bv/"+d.mid);
  if(view.value==="mid"&&d.kind==="mid"){const f=folder("mid/"+d.mid,d.mid+" ("+d.keys.length+")",fragment,true);for(const k of d.keys)value(f,k,d[k],undefined,"mid/"+d.mid+"/"+k);}
  if(view.value==="mid"&&d.kind==="bv"&&d.native_bv)value(fragment,d.mid,d.value,d.unit,"bv/"+d.mid);
 }
 list.replaceChildren(fragment);
}
EE.every("obs.sf.rtdb.render",250,render,null);
function refresh(){
 const s=inventory();
 if(scope!==s.rootURL){scope=s.rootURL;close();selected="";target=null;layout.classList.remove("active");}
 if(selected&&!s.rows.some(r=>r.key===selected&&canBrowse(r)&&r.target.url===target?.url)){close();selected="";target=null;layout.classList.remove("active");}
 const next=JSON.stringify(s.rows.map(r=>[r.key,r.name,r.parentKey,r.online,r.target?.url,selected]));
 if(next!==signature){signature=next;tree.render(s.rows,selected);}
}
q(".close").onclick=()=>{close();selected="";target=null;refresh();};view.onchange=()=>{dirty=true;render();};
CORE_CONNECTION.subscribe(refresh);refresh();
window.addEventListener("pagehide",close,{once:true});
})();
