(function(){
"use strict";
const ID="/CORE/LL/expected",panel=inittab("configuration","Configuration");
panel.innerHTML=`<style>
.cfgv10{height:100%;display:grid;grid-template-columns:220px minmax(0,1fr);font-size:var(--fs_panel)}
.cfgv10 nav{padding:14px 10px;border-right:1px solid var(--border);overflow:auto}
.cfgv10 nav h3{margin:0 0 12px;font-size:.95em}
.cfgv10 .tree details{padding-left:12px}.cfgv10 .tree summary{cursor:pointer;padding:7px 3px}
.cfgv10 .tree button{display:block;width:100%;text-align:left;background:transparent;border:0;padding:7px 12px;color:var(--text);cursor:pointer;font:inherit}
.cfgv10 .tree .selected{color:var(--acc3);background:var(--muted)}
.cfgv10 article{padding:20px 24px;overflow:auto;min-width:0}
.cfgv10 .heading,.cfgv10 .section,.cfgv10 .entry{display:flex;align-items:center;gap:12px;justify-content:space-between}
.cfgv10 h2,.cfgv10 h3{margin:0}.cfgv10 .section{margin-top:24px;padding-bottom:8px;border-bottom:1px solid var(--border)}
.cfgv10 button{font:inherit;color:var(--text);background:transparent;border:0;cursor:pointer;padding:5px 8px}
.cfgv10 button:hover{color:var(--acc3)}.cfgv10 button:disabled{opacity:.4;cursor:default}
.cfgv10 .save{background:var(--acc);border-radius:5px;padding:7px 16px}
.cfgv10 .entry{padding:10px 0;border-bottom:1px solid var(--border)}
.cfgv10 .entry summary{cursor:pointer;flex:1;min-width:0}
.cfgv10 .entry .sub,.cfgv10 .status,.cfgv10 .hint{font-size:.85em;opacity:.72}
.cfgv10 .entry-name{font-weight:600}.cfgv10 .fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;padding:12px 0}
.cfgv10 label{display:flex;flex-direction:column;gap:4px;font-size:.9em}
.cfgv10 input:not([type=checkbox]){width:100%;font:inherit;color:var(--text);background:transparent;border:0;border-bottom:1px solid var(--border);padding:5px 0}
.cfgv10 input:focus{outline:none;border-color:var(--acc3)}
.cfgv10 input[type=checkbox]{accent-color:var(--acc3)}
.cfgv10 .status{margin-top:12px}.cfgv10 .actions{display:flex;align-items:center;gap:6px}
</style><div class="cfgv10"><nav><h3>Configuration</h3><div class="tree"></div></nav><article><div class="heading"><h2 class="title">CORE</h2><button class="save" disabled>Save</button></div><div class="status">Waiting for available servers</div><div class="pages" hidden><div class="section"><h3>Expected servers</h3><button data-add="servers">+ Add</button></div><div class="servers"></div><div class="section"><h3>Expected devices</h3><button data-add="devices">+ Add</button></div><div class="devices"></div><p class="hint">Changes are stored in FFDB. Restart the target runtime to apply.</p></div></article></div>`;
const q=s=>panel.querySelector(s),status=s=>q(".status").textContent=s;
let doc=null,loaded=null,baseline="",busy=false,signature="",selected=null;
const fields={servers:[["id","ID"],["name","Name"],["url","WebSocket URL"],["policy","Policy"]],devices:[["id","Name / ID"],["cid","CID"],["mac","MAC"],["type","Type"],["address","Address"]]};
const dirty=()=>!!doc&&JSON.stringify(doc)!==baseline;
const canonical=u=>{try{return new URL(u).href;}catch{return u;}};
function targets(){
 const list=CORE_CONNECTION.servers().slice(),seen=new Set(list.map(t=>canonical(t.url)));
 // Directly reachable coLink servers already advertise their WS endpoint.
 for(const row of CORE_CONNECTION.rows()){
  if(row.relationship!=="direct"||row.transport!=="colink"||row.health!=="present"||!row.url||!/^wss?:\/\//.test(row.url))continue;
  const url=canonical(row.url);if(seen.has(url))continue;seen.add(url);list.push({...row,url,mode:"hermes"});
 }
 return list;
}
const key=t=>"/"+encodeURIComponent(canonical(t.url));
function buttons(){q(".save").disabled=busy||!dirty();q(".pages").hidden=!doc;for(const b of q(".pages").querySelectorAll("button,input"))b.disabled=busy;}
const tree=IRIS_TREE.create({host:q(".tree"),showRoot:false,emptyText:"No available servers",onSelect:item=>{if(item.target)select(item.target);}});
function refresh(){
 const list=targets(),next=JSON.stringify(list.map(t=>[canonical(t.url),t.name,t.cid]));
 if(next===signature)return;signature=next;
 const items=list.flatMap(t=>[{id:key(t),title:t.name||t.cid,type:"folder",target:t},{id:key(t)+"/CORE",title:"CORE",type:"leaf",target:t}]);
 tree.render(items,selected?key(selected)+"/CORE":null);
 if(selected&&!list.some(t=>canonical(t.url)===canonical(selected.url))){status("Target unavailable");buttons();return;}
 if(!selected&&!busy){const t=list.find(t=>canonical(t.url)===canonical(OBS_WS.state().url))||list[0];if(t)select(t);}
}
function render(){
 for(const kind of ["servers","devices"]){
  const host=q("."+kind);host.replaceChildren();if(!doc)continue;
  if(!doc[kind].length){const p=document.createElement("p");p.className="hint";p.textContent="No entries";host.append(p);}
  for(const [i,row] of doc[kind].entries()){
   const wrapper=document.createElement("div"),entry=document.createElement("div"),details=document.createElement("details");
   entry.className="entry";details.style.flex="1";details.style.minWidth="0";
   const summary=document.createElement("summary"),name=document.createElement("span"),sub=document.createElement("span");
   name.className="entry-name";name.textContent=row.name||row.id||"New entry";sub.className="sub";sub.textContent=" · "+(kind==="servers"?row.url||"coLink":row.cid||row.type||"Device");summary.append(name,sub);details.append(summary);
   const actions=document.createElement("div");actions.className="actions";
   const toggle=document.createElement("input");toggle.type="checkbox";toggle.checked=row.enabled===true;toggle.title="Enabled";toggle.setAttribute("aria-label","Enabled");toggle.onchange=()=>{row.enabled=toggle.checked;changed();};
   const remove=document.createElement("button");remove.textContent="Delete";remove.onclick=()=>{if(confirm("Delete "+(row.id||"entry")+"?")){doc[kind].splice(i,1);render();changed();}};actions.append(toggle,remove);
   const form=document.createElement("div");form.className="fields";
   for(const [field,label] of fields[kind]){
    const l=document.createElement("label"),input=document.createElement("input");l.textContent=label;input.value=row[field]??"";input.spellcheck=false;
    input.oninput=()=>{row[field]=input.value;name.textContent=row.name||row.id||"New entry";sub.textContent=" · "+(kind==="servers"?row.url||"coLink":row.cid||row.type||"Device");changed();};l.append(input);form.append(l);
   }
   details.append(form);entry.append(details,actions);wrapper.append(entry);host.append(wrapper);
  }
 }
 buttons();
}
function changed(){status("Unsaved changes");q(".save").disabled=busy||!dirty();}
async function select(t){
 if(busy)return;
 if(selected&&canonical(selected.url)===canonical(t.url)&&doc)return;
 if(dirty()&&!confirm("Discard unsaved changes?"))return;
 selected=t;loaded=null;doc=null;busy=true;tree.patch({selected:key(t)+"/CORE"});q(".title").textContent=(t.name||t.cid)+" / CORE";status("Loading configuration…");render();
 try{
  const client=CORE_FFDB.open(t.url,t.mode,OBS_WS),data=await client.get(ID);
  if(data._id!==ID||!Array.isArray(data.devices)||data.servers!==undefined&&!Array.isArray(data.servers))throw Error("Unsupported CORE Expected List");
  data.servers??=[];doc=data;loaded={url:t.url,client};baseline=JSON.stringify(doc);status("Expected List");
 }catch(e){status("CORE configuration unavailable: "+(e.message||e));}
 finally{busy=false;render();}
}
function validate(){
 const ids=new Set(),cids=new Set();
 for(const d of doc.devices){
  d.id=String(d.id||"").trim();d.cid=String(d.cid||"").trim().toUpperCase();d.mac=String(d.mac||"").trim().toUpperCase();
  if(!d.id||!d.type||!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(d.cid)||cids.has(d.cid)||ids.has(d.id)||d.mac&&!/^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(d.mac))throw Error("Invalid or duplicate device ID, CID or MAC");
  ids.add(d.id);cids.add(d.cid);
 }
 for(const s of doc.servers){
  s.id=String(s.id||"").trim();s.name=String(s.name||"").trim();
  if(!s.id||ids.has(s.id)||["udp","ws","local"].includes(s.id))throw Error("Invalid or duplicate server ID");
  const u=new URL(s.url);if(!["ws:","wss:"].includes(u.protocol)||!u.hostname||!["direct","negotiated","blocked"].includes(s.policy))throw Error("Invalid server URL or policy");
  ids.add(s.id);
 }
}
q(".save").onclick=async()=>{
 if(busy||!loaded||!targets().some(t=>canonical(t.url)===canonical(loaded.url)))return status("Target unavailable");
 busy=true;buttons();try{validate();await loaded.client.put(ID,doc);baseline=JSON.stringify(doc);status("Saved · restart target to apply");}catch(e){status(e.message||String(e));}finally{busy=false;buttons();}
};
for(const b of panel.querySelectorAll("[data-add]"))b.onclick=()=>{
 if(!doc||busy)return;const kind=b.dataset.add;
 doc[kind].push(kind==="servers"?{id:"",name:"",type:"HERMES",transport:"colink",url:"ws://",enabled:false,policy:"direct"}:{id:"",cid:"",mac:"",type:"JANUS",address:"",enabled:false,accepted:false});
 render();q("."+kind).querySelector("div:last-child details")?.setAttribute("open","");changed();
};
CORE_CONNECTION.subscribe(refresh);refresh();buttons();
})();
