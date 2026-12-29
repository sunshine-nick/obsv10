(function(){
"use strict";
const panel=inittab("about","About");
panel.innerHTML=`<style>.aboutv10{padding:16px;height:100%;overflow:auto;font-size:var(--fs_panel)}.aboutv10 .bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.aboutv10 input,.aboutv10 button{background:var(--muted);color:var(--text);border:1px solid var(--border);padding:7px;font:inherit}.aboutv10 input{min-width:320px}.aboutv10 table{border-collapse:collapse;width:auto;max-width:100%;margin-top:6px;font-size:0.85em}.aboutv10 td,.aboutv10 th{text-align:left;padding:3px 7px 3px 4px;white-space:nowrap;border-bottom:1px solid var(--border)}.aboutv10 .state{color:var(--acc3)}.aboutv10 .primary tbody td:first-child,.aboutv10 .expected tbody td:first-child,.aboutv10 .live tbody td:first-child{color:#ffae72}</style><div class="aboutv10"><h2>capioCOR OBS V10</h2><div class="bar"><strong>Primary server</strong><input class="url" placeholder="ws://Hermes:8081"><button class="connect">Connect</button><button class="disconnect">Disconnect</button><span class="state"></span></div><h3>Primary server identity</h3><table class="primary"><thead><tr><th>Name</th><th>Type</th><th>CID</th><th>IP address</th><th>Access port</th><th>Health</th><th title="Functional health heartbeat bitmap">HB error</th><th>Sequence</th></tr></thead><tbody></tbody></table><h3>Expected List <span class="expected-count"></span></h3><table class="expected"><thead><tr><th>Name</th><th>Type</th><th>CID</th><th>IP address</th><th>Transport</th><th>Policy</th><th>Enabled</th></tr></thead><tbody></tbody></table><h3>Live List <span class="count"></span></h3><table class="live"><thead><tr><th>Name</th><th>Type</th><th>CID</th><th>Device IP</th><th>Access IP</th><th>Access port</th><th>Transport</th><th>Relationship</th><th>Via</th><th>Admission</th><th>Expected</th><th title="Metric ingress to primary server">In</th><th title="Metric egress from primary server">Out</th><th>Health</th><th title="Functional health heartbeat bitmap">HB error</th><th>Sequence</th></tr></thead><tbody></tbody></table></div>`;
const q=s=>panel.querySelector(s),url=q(".url");
try{url.value=globalThis.OBS_HOSTED_PRIMARY||localStorage.getItem("obsv10.primary")||"";}catch(_){url.value=globalThis.OBS_HOSTED_PRIMARY||"";}
function render(){
 const state=CORE_CONNECTION.state();q(".state").textContent=state.state+(state.url?" · "+state.url:"");
 const primary=CORE_CONNECTION.primary();
 const primaryBody=q(".primary tbody");primaryBody.replaceChildren();
 if(primary){const tr=primaryBody.insertRow();for(const val of [primary.name,primary.type,primary.cid,primary.ip,primary.access_port,primary.health,primary.status,primary.seqnr])tr.insertCell().textContent=val??"—";}
 const expected=CORE_CONNECTION.expected().filter(r=>!primary||r.cid!==primary.cid);
 const enabledExpected=expected.filter(r=>r.enabled===true);
 // Match the actual inventory: a source observation's expected flag can be
 // stale (or false for a configured outbound APP). Never admit by name alone.
 function directEntry(row){
  return expected.find(e=>e.cid&&e.cid===row.cid)||
   expected.find(e=>!e.cid&&e.mac&&row.mac&&String(e.mac).toUpperCase()===String(row.mac).toUpperCase()&&e.name===row.name&&String(e.type).toUpperCase()===String(row.type).toUpperCase())||
   expected.find(e=>row.relationship==="direct"&&e.transport==="colink"&&e.id&&e.id===row.via&&(!e.cid||!row.cid||e.cid===row.cid));
 }
 function inheritedOwner(row){
  return row.relationship==="inherited"&&expected.find(e=>e.transport==="colink"&&e.id&&e.id===row.via);
 }
 function visible(row){
  if(row.cid===primary?.cid||row.admission==="rejected"||row.accepted===false||row.enabled===false)return false;
  const entry=directEntry(row),owner=inheritedOwner(row);
  if(owner&&owner.enabled!==true)return false;
  return entry?entry.enabled===true:owner?.enabled===true;
 }
 const rows=CORE_CONNECTION.rows().filter(visible);q(".count").textContent="("+rows.length+")";
 const body=q(".live tbody");body.replaceChildren();
 function exchange(row){
  if(row.relationship==="inherited")return [undefined,undefined];
  const entry=directEntry(row);
  if(!entry||entry.transport!=="colink")return [undefined,undefined];
  return [entry.enabled===true&&(entry.ingress===undefined||entry.ingress.enabled===true)?"On":"Off",entry.enabled===true&&entry.egress?.enabled===true?"On":"Off"];
 }
 for(const row of rows){const tr=body.insertRow();for(const val of [row.name||row.id,row.type,row.cid,row.ip||row.address,row.access_ip,row.access_port,row.transport,row.relationship,row.via,row.admission,directEntry(row)?.enabled===true?"Yes":inheritedOwner(row)?.enabled===true?"Inherited":"No",...exchange(row),row.health||row.verification,row.status,row.seqnr])tr.insertCell().textContent=val??"—";}
 q(".expected-count").textContent="("+enabledExpected.length+")";
 const expectedBody=q(".expected tbody");expectedBody.replaceChildren();
 for(const row of enabledExpected){const tr=expectedBody.insertRow();for(const val of [row.name||row.id,row.type,row.cid,row.ip||row.address||row.url,row.transport,row.policy,typeof row.enabled==="boolean"?(row.enabled?"Yes":"No"):undefined])tr.insertCell().textContent=val??"—";}
}
q(".connect").onclick=()=>{try{CORE_CONNECTION.connect(url.value);try{localStorage.setItem("obsv10.primary",url.value);}catch(_){}}catch(e){q(".state").textContent=e.message;}};
q(".disconnect").onclick=()=>CORE_CONNECTION.disconnect();
CORE_CONNECTION.subscribe(render);render();
if(url.value.trim()) {
 try{CORE_CONNECTION.connect(url.value);}catch(e){q(".state").textContent=e.message;}
}
})();
