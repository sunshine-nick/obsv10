(function(){
"use strict";
const ID="/CORE/LL/expected",panel=inittab("configuration","Configuration");
panel.innerHTML=`<style>
.cfgv10{height:100%;overflow:auto;padding:16px;font-size:var(--fs_panel)}
.cfgv10 .bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.cfgv10 input,.cfgv10 select,.cfgv10 button{background:var(--muted);color:var(--text);border:1px solid var(--border);padding:6px;font:inherit}
.cfgv10 button{cursor:pointer;background:var(--acc)}
.cfgv10 button:disabled{opacity:.5;cursor:default}
.cfgv10 table{border-collapse:collapse;margin:8px 0;max-width:100%}
.cfgv10 td,.cfgv10 th{padding:4px;text-align:left;border-bottom:1px solid var(--border)}
.cfgv10 td input:not([type=checkbox]){width:125px}.cfgv10 td input[data-key=url]{width:250px}
.cfgv10 .tables{overflow:auto}
</style><div class="cfgv10"><h2>Configuration</h2><div class="bar"><label>Target server <select class="target"></select></label><button data-op="load">Load</button><button data-op="save" disabled>Save</button><span class="status">Select a server</span></div><p>Expected List · /CORE/LL/expected</p><div class="tables"><h3>Expected servers</h3><div class="servers"></div><button data-op="add-server" disabled>Add server</button><h3>Expected devices</h3><div class="devices"></div><button data-op="add-device" disabled>Add device</button></div><p>Saved settings take effect when Hermes restarts.</p></div>`;
const q=s=>panel.querySelector(s),target=q(".target"),status=s=>q(".status").textContent=s;
let doc=null,loaded=null,baseline="",busy=false,signature="";
const fields={servers:[["id","ID"],["name","Name"],["url","WebSocket URL"],["enabled","Enabled"]],devices:[["id","Name / ID"],["cid","CID"],["mac","MAC"],["type","Type"],["address","Address"],["enabled","Enabled"]]};
const dirty=()=>doc&&JSON.stringify(doc)!==baseline;
function targets(){return CORE_CONNECTION.servers().filter(t=>t.mode==="hermes");}
function buttons(){for(const b of panel.querySelectorAll("button"))b.disabled=busy||(b.dataset.op==="load"?!target.value:!doc);target.disabled=busy;}
function refresh(){
 const list=targets(),next=JSON.stringify(list.map(t=>[t.url,t.name,t.cid]));
 if(next===signature)return;signature=next;
 const old=target.value;target.replaceChildren(new Option("Select server",""));
 for(const t of list)target.add(new Option((t.name||t.cid)+" · "+t.url,t.url));
 const primary=OBS_WS.state().url;
 target.value=list.some(t=>t.url===old)?old:(list.find(t=>t.url===primary)?.url||"");
 if(loaded&&!list.some(t=>t.url===loaded.url)){status("Target unavailable; reload after reconnecting");}
 buttons();
}
function render(){
 for(const kind of ["servers","devices"]){
  const host=q("."+kind);host.replaceChildren();
  if(!doc)continue;
  const table=document.createElement("table"),head=table.createTHead().insertRow();
  for(const [,label] of fields[kind]){const th=document.createElement("th");th.textContent=label;head.append(th);}
  head.append(document.createElement("th"));
  const body=table.createTBody();
  for(const [i,row] of doc[kind].entries()){
   const tr=body.insertRow();
   for(const [key,label] of fields[kind]){
    const input=document.createElement("input");input.dataset.key=key;input.setAttribute("aria-label",label);
    if(key==="enabled"){input.type="checkbox";input.checked=row[key]===true;}else{input.value=row[key]??"";input.spellcheck=false;}
    input.oninput=()=>{row[key]=key==="enabled"?input.checked:input.value;status("Unsaved changes");};
    tr.insertCell().append(input);
   }
   const remove=document.createElement("button");remove.textContent="Delete";remove.onclick=()=>{if(busy)return;doc[kind].splice(i,1);render();status("Unsaved changes");};tr.insertCell().append(remove);
  }
  host.append(table);
 }
 buttons();
}
async function run(fn){if(busy)return;busy=true;buttons();try{await fn();}catch(e){status(e.message||String(e));}finally{busy=false;buttons();}}
function validate(){
 const ids=new Set(),cids=new Set();
 for(const d of doc.devices){
  d.id=d.id.trim();d.cid=d.cid.trim().toUpperCase();d.mac=d.mac.trim().toUpperCase();
  if(!d.id||!d.type||!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(d.cid)||cids.has(d.cid)||ids.has(d.id)||d.mac&&!/^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(d.mac))throw Error("Invalid or duplicate device ID, CID or MAC");
  ids.add(d.id);cids.add(d.cid);
 }
 for(const s of doc.servers){
  s.id=s.id.trim();s.name=s.name.trim();
  if(!s.id||ids.has(s.id)||["udp","ws","local"].includes(s.id))throw Error("Invalid or duplicate server ID");
  const u=new URL(s.url);if(!["ws:","wss:"].includes(u.protocol)||!u.hostname)throw Error("Invalid server URL");
  ids.add(s.id);
 }
}
target.onchange=()=>{if(dirty()&&!confirm("Discard unsaved changes?")){target.value=loaded.url;return;}doc=null;loaded=null;render();status("Load selected server");};
q('[data-op="load"]').onclick=()=>run(async()=>{
 if(dirty()&&!confirm("Discard unsaved changes?"))return;
 const t=targets().find(t=>t.url===target.value);if(!t)throw Error("Select an available Hermes server");
 const client=CORE_FFDB.open(t.url,t.mode,OBS_WS),data=await client.get(ID);
 if(data._id!==ID||!Array.isArray(data.devices)||data.servers!==undefined&&!Array.isArray(data.servers))throw Error("Invalid Expected List");
 data.servers??=[];doc=data;loaded={url:t.url,client};baseline=JSON.stringify(doc);render();status("Loaded "+ID);
});
q('[data-op="save"]').onclick=()=>run(async()=>{
 if(!doc||!loaded||target.value!==loaded.url||!targets().some(t=>t.url===loaded.url))throw Error("Load an available target first");
 validate();await loaded.client.put(ID,doc);baseline=JSON.stringify(doc);render();status("Saved · restart Hermes to apply");
});
q('[data-op="add-server"]').onclick=()=>{if(!doc||busy)return;doc.servers.push({id:"",name:"",type:"HERMES",transport:"colink",url:"ws://",enabled:false,policy:"direct"});render();status("Unsaved changes");};
q('[data-op="add-device"]').onclick=()=>{if(!doc||busy)return;doc.devices.push({id:"",cid:"",mac:"",type:"JANUS",address:"",enabled:false,accepted:false});render();status("Unsaved changes");};
CORE_CONNECTION.subscribe(refresh);refresh();render();
})();
