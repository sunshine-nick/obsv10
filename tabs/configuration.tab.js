(function(){
"use strict";
const panel=inittab("configuration","Configuration");
panel.innerHTML=`<style>
.cfgv10{height:100%;display:grid;grid-template-columns:220px minmax(0,1fr);font-size:var(--fs_panel)}
.cfgv10 nav{padding:12px;border-right:1px solid var(--border);overflow:auto}
.cfgv10 .node{margin-bottom:8px}.cfgv10 .name{padding:4px 0}
.cfgv10 .page{display:block;width:100%;text-align:left;padding:5px 0 5px 20px;font:inherit;color:inherit;background:transparent;border:0;cursor:pointer}
.cfgv10 .offline{opacity:.42}.cfgv10 .page:disabled{cursor:default}
.cfgv10 .selected{background:var(--muted);color:var(--acc3)}
.cfgv10 pre{margin:0;padding:16px;overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;font-size:var(--fs_mono);font-family:monospace}
</style><div class="cfgv10"><nav aria-label="Configuration"></nav><pre aria-live="polite"></pre></div>`;
const nav=panel.querySelector("nav"),out=panel.querySelector("pre");
let selected="",signature="",inventory=[],inventoryRoot="",generation=0;
const canonical=u=>{try{return new URL(u).href;}catch{return u||"";}};
const type=r=>String(r.type||"").toUpperCase();
const supported=r=>["HIRS","HERMES","S3","JANUS","JANUS32"].includes(type(r));
const platform=r=>["HIRS","HERMES"].includes(type(r))?"hermes":"janus32";
const match=(e,r)=>!!(e.cid&&r.cid===e.cid||e.id&&(r.id===e.id||r.via===e.id)||e.name&&r.name===e.name||e.url&&r.url&&canonical(e.url)===canonical(r.url));
function model(){
 const state=CORE_CONNECTION.state(),rootURL=canonical(state.url),connected=state.state==="connected";
 const live=CORE_CONNECTION.rows(),accessible=CORE_CONNECTION.servers(),expected=CORE_CONNECTION.expected();
 if(rootURL!==inventoryRoot){inventory=[];inventoryRoot=rootURL;}
 if(connected&&(expected.length||live.length))inventory=expected;
 const root=accessible.find(r=>canonical(r.url)===rootURL);
 const result=[];
 if(rootURL)result.push({key:"primary",name:root?.name||root?.id||"Primary server",online:connected,platform:root?platform(root):"hermes",primary:true});
 for(const e of inventory){
  if(!supported(e))continue;
  if(root&&(e.cid&&e.cid===root.cid||e.url&&canonical(e.url)===rootURL))continue;
  const online=connected&&e.enabled!==false&&live.some(r=>match(e,r)&&r.health==="present");
  result.push({key:"expected:"+(e.cid||e.id||e.name||e.url),name:e.name||e.id||e.cid,online,platform:platform(e),primary:false});
 }
 // Include live Janus nodes even when inherited inventory lacks their entry.
 for(const r of live){
  if(!supported(r)||r.health!=="present"||r.relationship==="direct"&&r.transport==="colink"||root&&r.cid===root.cid||inventory.some(e=>match(e,r)))continue;
  const key="live:"+(r.cid||r.id||r.name);
  if(!result.some(e=>e.key===key))result.push({key,name:r.name||r.id||r.cid,online:connected,platform:platform(r),primary:false});
 }
 return result;
}
function refresh(){
 const list=model(),next=JSON.stringify(list);
 if(next===signature)return;signature=next;
 if(selected&&!list.some(r=>r.key===selected&&r.online)){selected="";generation++;out.textContent="";}
 nav.replaceChildren();
 for(const r of list){
  const node=document.createElement("div");node.className="node"+(r.online?"":" offline");
  const name=document.createElement("div");name.className="name";name.textContent=r.name;
  const page=document.createElement("button");page.type="button";page.className="page"+(r.key===selected?" selected":"");page.textContent="CORE";page.disabled=!r.online;
  page.onclick=()=>load(r.key);node.append(name,page);nav.append(node);
 }
}
let referenceJob;
function reference(){
 if(globalThis.CORE_CONFIG_REFERENCE)return Promise.resolve(globalThis.CORE_CONFIG_REFERENCE);
 if(!referenceJob){
  const path=location.protocol==="file:"?"../corev10/CORE/config-reference.js":"./core/config-reference.js";
  referenceJob=require(path).then(()=>{if(!globalThis.CORE_CONFIG_REFERENCE)throw Error("CORE reference unavailable");return globalThis.CORE_CONFIG_REFERENCE;}).catch(e=>{referenceJob=null;throw e;});
 }
 return referenceJob;
}
async function load(key){
 const r=model().find(r=>r.key===key);if(!r?.online)return;
 selected=key;signature="";refresh();const request=++generation;out.textContent="";
 try{
  const definitions=await reference();
  if(request!==generation)return;
  // Hermes references describe v10 source settings, not legacy live settings.
  out.textContent=JSON.stringify(definitions.get(r.platform),null,2);
  out.title=r.platform==="hermes"?"Hermes v10 source reference — not live node settings":"Janus32 source reference — not live node settings; credentials omitted";
 }catch(e){if(request===generation)out.textContent="CORE reference unavailable: "+(e.message||e);}
}
CORE_CONNECTION.subscribe(refresh);refresh();
})();
