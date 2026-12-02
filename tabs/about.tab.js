(function(){
"use strict";
const panel=inittab("about","About");
panel.innerHTML=`<style>.aboutv10{padding:16px;height:100%;overflow:auto;font-size:var(--fs_panel)}.aboutv10 .bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.aboutv10 input,.aboutv10 button{background:var(--muted);color:var(--text);border:1px solid var(--border);padding:7px;font:inherit}.aboutv10 input{min-width:320px}.aboutv10 table{border-collapse:collapse;width:100%;margin-top:12px}.aboutv10 td,.aboutv10 th{text-align:left;padding:7px;border-bottom:1px solid var(--border)}.aboutv10 .state{color:var(--acc3)}</style><div class="aboutv10"><h2>capioCOR OBS V10</h2><div class="bar"><strong>Primary server</strong><input class="url" placeholder="ws://Hermes:8081"><button class="connect">Connect</button><button class="disconnect">Disconnect</button><span class="state"></span></div><h3>Live List <span class="count"></span></h3><table><thead><tr><th>Name</th><th>Type</th><th>CID</th><th>IP address</th><th>Health</th><th>Sequence</th></tr></thead><tbody></tbody></table></div>`;
const q=s=>panel.querySelector(s),url=q(".url");
try{url.value=localStorage.getItem("obsv10.primary")||"";}catch(_){}
function render(){
 const state=CORE_CONNECTION.state();q(".state").textContent=state.state+(state.url?" · "+state.url:"");
 const rows=CORE_CONNECTION.rows();q(".count").textContent="("+rows.length+")";
 const body=q("tbody");body.replaceChildren();
 for(const row of rows){const tr=body.insertRow();for(const val of [row.name||row.id,row.type,row.cid,row.ip||row.address,row.health||row.verification||"expected",row.seqnr])tr.insertCell().textContent=val??"—";}
}
q(".connect").onclick=()=>{try{CORE_CONNECTION.connect(url.value);try{localStorage.setItem("obsv10.primary",url.value);}catch(_){}}catch(e){q(".state").textContent=e.message;}};
q(".disconnect").onclick=()=>CORE_CONNECTION.disconnect();
CORE_CONNECTION.subscribe(render);render();
})();
