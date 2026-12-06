(function(){
"use strict";
const ID="/CORE/LL/expected",panel=inittab("configuration","Configuration");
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
let selected="",signature="",generation=0,inventory=[],inventoryRoot="";
const canonical=u=>{try{return new URL(u).href;}catch{return u||"";}};
const type=r=>String(r.type||"").toUpperCase();
const supported=r=>["HIRS","HERMES","S3","JANUS","JANUS32"].includes(type(r));
function model(){
 const state=CORE_CONNECTION.state(),rootURL=canonical(state.url);
 const live=CORE_CONNECTION.rows(),accessible=CORE_CONNECTION.servers();
 const expected=CORE_CONNECTION.expected();
 if(rootURL!==inventoryRoot){inventory=[];inventoryRoot=rootURL;}
 if(expected.length||state.state==="connected"&&live.length)inventory=expected;
 const root=accessible.find(r=>canonical(r.url)===rootURL);
 const result=[];
 if(rootURL)result.push({key:"primary",name:root?.name||root?.id||"Primary server",target:root||null});
 for(const e of inventory){
  if(!supported(e))continue;
  if(root&&(e.cid&&e.cid===root.cid||e.url&&canonical(e.url)===rootURL))continue;
  const match=r=>!!(e.cid&&r.cid===e.cid||e.id&&r.id===e.id||e.name&&r.name===e.name||e.url&&r.url&&canonical(e.url)===canonical(r.url));
  let target=accessible.find(match);
  if(!target&&["HIRS","HERMES"].includes(type(e))&&e.url){
   const peer=live.find(r=>match(r)&&r.relationship==="direct"&&r.transport==="colink"&&r.health==="present");
   if(peer&&state.state==="connected")target={...e,...peer,url:canonical(e.url),mode:"hermes"};
  }
  if(e.enabled===false||state.state!=="connected")target=null;
  result.push({key:"expected:"+(e.cid||e.id||e.name||e.url),name:e.name||e.id||e.cid,target});
 }
 return result;
}
function refresh(){
 const list=model(),next=JSON.stringify(list.map(r=>[r.key,r.name,r.target?.url||""]));
 if(next===signature)return;signature=next;
 nav.replaceChildren();
 for(const r of list){
  const node=document.createElement("div");node.className="node"+(r.target?"":" offline");
  const name=document.createElement("div");name.className="name";name.textContent=r.name;
  const page=document.createElement("button");page.type="button";page.className="page"+(r.key===selected?" selected":"");page.textContent="CORE";page.disabled=!r.target;
  page.onclick=()=>load(r.key);node.append(name,page);nav.append(node);
 }
 if(selected&&!list.some(r=>r.key===selected&&r.target)){generation++;selected="";out.textContent="";}
}
async function load(key){
 const r=model().find(r=>r.key===key);if(!r?.target)return;
 selected=key;signature="";refresh();const request=++generation;
 out.textContent="";
 try{
  const t=r.target,client=CORE_FFDB.open(t.url,t.mode,OBS_WS),data=await client.get(ID);
  if(request===generation)out.textContent=JSON.stringify(data,null,2);
 }catch(e){if(request===generation)out.textContent="CORE configuration unavailable: "+(e.message||e);}
}
CORE_CONNECTION.subscribe(refresh);refresh();
})();
