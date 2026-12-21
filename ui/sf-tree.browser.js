// SF navigation adapter. The objective owns actions and their handlers;
// the CORE tree owns hierarchy, disclosure, selection and contextual menus.
(function(){
"use strict";
function create({host,actions=[],emptyText="Connect in About"}){
 const available=row=>actions.filter(a=>row&&(!a.when||a.when(row)));
 function invoke(action,row){if(action&&available(row).includes(action))action.handler(row);}
 const style=document.getElementById("sf-tree-style");
 if(!style){
  const css=document.createElement("style");css.id="sf-tree-style";
  css.textContent=`
.sf-tree{min-width:0;color:var(--text);font:inherit}
.sf-tree details{margin:0;padding:0}
.sf-tree details>details,.sf-tree details>div.sf-row{margin-left:12px;border-left:1px solid var(--border)}
.sf-tree summary.sf-row{display:flex;align-items:center;list-style:none;cursor:pointer}
.sf-tree summary.sf-row::-webkit-details-marker{display:none}
.sf-tree summary.sf-row::before{content:"▸";flex:0 0 15px;text-align:center;color:var(--text2);font-size:.85em}
.sf-tree details[open]>summary.sf-row::before{content:"▾"}
.sf-tree .sf-row{display:flex;align-items:center;min-width:0;border-radius:8px 0 0 8px;min-height:32px;gap:3px}
.sf-tree div.sf-row::before{content:"";flex:0 0 15px}
.sf-tree .sf-row.selected{background:var(--path1,var(--active));color:var(--acc3);font-weight:600}
.sf-tree .sf-row:hover:not(.selected){background:var(--hover)}
.sf-tree .sf-row.offline{opacity:.42}
.sf-tree .sf-label,.sf-tree .sf-menu-trigger{border:0;background:transparent;color:inherit;font:inherit;cursor:pointer}
.sf-tree .sf-label{flex:1;min-width:0;text-align:left;overflow-wrap:anywhere;padding:6px 2px}
.sf-tree .sf-label:disabled{cursor:default}
.sf-tree .sf-row:not(.offline) .sf-label:disabled{opacity:.55}
.sf-tree .sf-menu-trigger{flex:none;padding:4px 8px}
.sf-tree .sf-label:focus-visible,.sf-tree .sf-menu-trigger:focus-visible{outline:1px solid var(--acc3);outline-offset:-1px}
.sf-context{position:fixed;z-index:25;background:var(--muted);border:1px solid var(--border);border-radius:8px;padding:4px;box-shadow:0 4px 18px #0008}
.sf-context[hidden]{display:none}
.sf-context button{display:block;width:100%;text-align:left;background:transparent;color:var(--text);font:inherit;border:0;border-radius:5px;padding:6px 12px;cursor:pointer}
.sf-context button:hover,.sf-context button:focus-visible{background:var(--acc)}
`;
  document.head.append(css);
 }
 host.classList.add("sf-tree");
 const tree=IRIS_TREE.create({host,showRoot:false,emptyText,menuClass:"sf-context",
  expandInitially:item=>!!item.row?.primary,
  renderRow({item,group,selected,menu}){
   const row=item.row,options=available(row);
   const element=document.createElement(group?"summary":"div");
   element.className="sf-row"+(selected?" selected":"")+(row?.online===false?" offline":"");
   const label=document.createElement("button");label.type="button";label.className="sf-label";
   label.textContent=item.title;label.title=row?.hint||item.title;
   label.disabled=!options.length;
   label.setAttribute("aria-current",selected?"true":"false");
   const showMenu=e=>{const b=e.currentTarget.getBoundingClientRect();menu({preventDefault:()=>e.preventDefault(),stopPropagation:()=>e.stopPropagation(),clientX:b.left,clientY:b.bottom});};
   label.onclick=e=>{e.preventDefault();e.stopPropagation();if(options.length===1)invoke(options[0],row);else if(options.length>1)showMenu(e);};
   element.append(label);
   if(options.length>1){
    const button=document.createElement("button");button.type="button";button.className="sf-menu-trigger";button.textContent="▾";button.title="Available actions";button.setAttribute("aria-label","Actions for "+item.title);
    button.onclick=showMenu;element.append(button);
   }
   if(options.length)element.oncontextmenu=menu;
   return element;
  },
  onCommand(id,item){invoke(actions.find(a=>a.id===id),item.row);}
 });
 tree.setCommands(actions.map(a=>({id:a.id,label:a.label,when:item=>available(item.row).includes(a)})));
 // Rows have stable keys and optional parentKey. Only use parentage supplied by
 // the topology provider; unknown parents stay at the visible scope root.
 function render(rows,selected){
  const byKey=new Map(rows.map(r=>[r.key,r]));
  function path(row){
   const parts=[],seen=new Set();let current=row;
   while(current&&!seen.has(current.key)){
    seen.add(current.key);parts.unshift(encodeURIComponent(current.key));current=byKey.get(current.parentKey);
   }
   return "/"+parts.join("/");
  }
  tree.render(rows.map(row=>({id:path(row),title:row.name||row.key,type:"leaf",row})),byKey.has(selected)?path(byKey.get(selected)):null);
 }
 return Object.freeze({render,dispose:tree.dispose,close:tree.close});
}

// Common entry-server inventory projection. This is not a recursive
// fabric discovery protocol: parentage beyond this scope is not inferred.
const canonical=url=>{try{return new URL(url).href;}catch{return url||"";}};
const kind=row=>String(row?.type||"").toUpperCase();
function matches(expected,row){
 if(expected.cid)return expected.cid===row.cid;
 if(expected.id&&(expected.id===row.id||expected.id===row.via))return true;
 if(expected.url&&row.url&&canonical(expected.url)===canonical(row.url))return true;
 return !!(expected.name&&expected.name===row.name);
}
function createInventory(connection=CORE_CONNECTION){
 let inventory=[],scope="";
 return function snapshot(){
  const state=connection.state(),rootURL=canonical(state.url),connected=state.state==="connected";
  const live=connection.rows(),targets=connection.servers(),expected=connection.expected();
  if(rootURL!==scope){scope=rootURL;inventory=[];}
  if(connected&&(expected.length||live.length))inventory=expected;
  const root=targets.find(r=>canonical(r.url)===rootURL),result=[];
  const attach=(row,source,online,target)=>({
   key:source+":"+(row.cid||row.id||row.name||row.url),name:row.name||row.id||row.cid||row.url,
   type:kind(row),source,online,primary:false,parentKey:"primary",target:target||null,
   relationship:row.relationship,transport:row.transport
  });
  const uniqueTarget=e=>{const found=targets.filter(t=>matches(e,t));return found.length===1?found[0]:null;};
  if(rootURL)result.push({key:"primary",name:root?.name||root?.id||"Primary server",type:kind(root)||"HERMES",
   source:"primary",online:connected,primary:true,target:root||null});
  for(const e of inventory){
   if(root&&(e.cid&&e.cid===root.cid||e.url&&canonical(e.url)===rootURL))continue;
   const target=uniqueTarget(e);
   const online=connected&&e.enabled!==false&&(live.some(r=>matches(e,r)&&r.health==="present")||!!target);
   result.push(attach(e,"expected",online,e.enabled===false?null:target));
  }
  for(const r of [...live,...targets]){
   if(root&&r.cid===root.cid||inventory.some(e=>matches(e,r)))continue;
   const target=uniqueTarget(r);
   if(r.health!=="present"&&!target)continue;
   const node=attach(r,"live",connected,target);
   if(!result.some(e=>e.key===node.key))result.push(node);
  }
  return {rootURL,rows:result};
 };
}
globalThis.SF_TREE=Object.freeze({create,createInventory});
})();

