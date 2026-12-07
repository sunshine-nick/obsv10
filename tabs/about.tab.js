(function(){
"use strict";
const panel=inittab("about","About");
panel.innerHTML=`<style>.aboutv10{padding:16px;height:100%;overflow:auto;font-size:var(--fs_panel)}.aboutv10 .bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.aboutv10 input,.aboutv10 button{background:var(--muted);color:var(--text);border:1px solid var(--border);padding:7px;font:inherit}.aboutv10 input{min-width:320px}.aboutv10 table{border-collapse:collapse;width:auto;max-width:100%;margin-top:6px;font-size:0.85em}.aboutv10 td,.aboutv10 th{text-align:left;padding:3px 12px 3px 5px;white-space:nowrap;border-bottom:1px solid var(--border)}.aboutv10 .state{color:var(--acc3)}</style><div class="aboutv10"><h2>capioCOR OBS V10</h2><div class="bar"><strong>Primary server</strong><input class="url" placeholder="ws://Hermes:8081"><button class="connect">Connect</button><button class="disconnect">Disconnect</button><span class="state"></span></div><h3>Expected List <span class="expected-count"></span></h3><div class="bar"><input class="device-cid" placeholder="Device CID" style="min-width:100px;width:110px"><input class="device-name" placeholder="Device name" style="min-width:120px;width:150px"><label><input class="device-enabled" type="checkbox" checked style="min-width:0"> Enabled</label><button class="device-save">Add / Save</button><button class="device-delete">Delete</button><span class="device-result"></span></div><table class="expected"><thead><tr><th>Name</th><th>Type</th><th>CID</th><th>IP address</th><th>Transport</th><th>Policy</th><th>Enabled</th></tr></thead><tbody></tbody></table><h3>Live List <span class="count"></span></h3><table class="live"><thead><tr><th>Name</th><th>Type</th><th>CID</th><th>IP address</th><th>Access port</th><th>Transport</th><th>Relationship</th><th>Via</th><th>Admission</th><th>Expected</th><th>Health</th><th>Sequence</th></tr></thead><tbody></tbody></table></div>`;
const q=s=>panel.querySelector(s),url=q(".url");
try{url.value=globalThis.OBS_HOSTED_PRIMARY||localStorage.getItem("obsv10.primary")||"";}catch(_){url.value=globalThis.OBS_HOSTED_PRIMARY||"";}
function render(){
 const state=CORE_CONNECTION.state();q(".state").textContent=state.state+(state.url?" · "+state.url:"");
 const rows=CORE_CONNECTION.rows();q(".count").textContent="("+rows.length+")";
 const body=q(".live tbody");body.replaceChildren();
 for(const row of rows){const tr=body.insertRow();if(row.cid&&!row.relationship&&String(row.type).toUpperCase()!=="HERMES"){tr.style.cursor="pointer";tr.onclick=()=>selectDevice(row);}for(const val of [row.name||row.id,row.type,row.cid,row.ip||row.address,row.access_port,row.transport,row.relationship,row.via,row.admission,typeof row.expected==='boolean'?(row.expected?'Yes':'No'):undefined,row.health||row.verification,row.seqnr])tr.insertCell().textContent=val??"—";}
 const expected=CORE_CONNECTION.expected();q(".expected-count").textContent="("+expected.length+")";
 const expectedBody=q(".expected tbody");expectedBody.replaceChildren();
 for(const row of expected){const tr=expectedBody.insertRow();if(row.cid&&!row.url){tr.style.cursor="pointer";tr.onclick=()=>selectDevice(row);}for(const val of [row.name||row.id,row.type,row.cid,row.ip||row.address||row.url,row.transport,row.policy,typeof row.enabled==="boolean"?(row.enabled?"Yes":"No"):undefined])tr.insertCell().textContent=val??"—";}
}
let selected=null;
function selectDevice(row){
 selected=row;q(".device-cid").value=row.cid;q(".device-name").value=row.name||row.cid;
 q(".device-enabled").checked=row.enabled!==false;
}
function editDevice(action){
 const cid=q(".device-cid").value.trim().toUpperCase();
 if(!/^[0-9A-HJKMNP-TV-Z]{6}$/.test(cid)){q(".device-result").textContent="Invalid CID";return;}
 const old=CORE_CONNECTION.expected().find(r=>r.cid===cid&&!r.url);
 const row=old||(selected?.cid===cid?selected:{});
 const data={cid,name:q(".device-name").value.trim()||cid,type:row.type||"JANUS",enabled:q(".device-enabled").checked};
 if(row.mac)data.mac=row.mac;
 if(action==="delete"&&!old){q(".device-result").textContent="Device not in Expected List";return;}
 if(action==="delete"&&!confirm("Delete expected device "+cid+"?"))return;
 q(".device-result").textContent=OBS_WS.send(JSON.stringify({event:"inventory.device",action,data}))?"Request sent":"Not connected";
}
q(".device-save").onclick=()=>editDevice("put");
q(".device-delete").onclick=()=>editDevice("delete");
OBS_WS.subscribe(e=>{if(e.kind==="message"&&e.message?.event==="inventory.error")q(".device-result").textContent=e.message.error;});
q(".connect").onclick=()=>{try{CORE_CONNECTION.connect(url.value);try{localStorage.setItem("obsv10.primary",url.value);}catch(_){}}catch(e){q(".state").textContent=e.message;}};
q(".disconnect").onclick=()=>CORE_CONNECTION.disconnect();
CORE_CONNECTION.subscribe(render);render();
if(url.value.trim()) {
 try{CORE_CONNECTION.connect(url.value);}catch(e){q(".state").textContent=e.message;}
}
})();
