// Reusable browser CORE tree. No FFDB, application paths, record types, or menus embedded.
(function(){
'use strict';
function create({host,root='/',rootLabel='Root',onSelect=()=>{},onCommand=()=>{},emptyText='No records',showRoot=true,rootCommand=null,expansionControl=false,renderRow=null,expandInitially=()=>false,menuClass=''}={}){
 if(!host)throw Error('CORE tree host required');
 const state={items:[],selected:null,expanded:new Set(),commands:[],root};
 const nodes=new Map();
 const seen=new Set();
 let single=false;
 function closeSiblings(node){
  if(!single||!node.parentElement)return;
  for(const sibling of node.parentElement.children){
   if(sibling!==node&&sibling.tagName==='DETAILS'&&sibling.open){
    sibling.open=false;state.expanded.delete(sibling.dataset.id);
   }
  }
 }
 function openBranch(node){
  closeSiblings(node);node.open=true;state.expanded.add(node.dataset.id);
 }
 function onToggle(event){
  const node=event.target;
  if(node.tagName!=='DETAILS'||!node.dataset.id)return;
  if(node.open){closeSiblings(node);state.expanded.add(node.dataset.id);}
  else state.expanded.delete(node.dataset.id);
 }
 host.addEventListener('toggle',onToggle,true);
 function normalize(parent){
  const open=[...parent.children].filter(n=>n.tagName==='DETAILS'&&n.open);
  const preferred=open.find(n=>state.selected===n.dataset.id||state.selected?.startsWith(n.dataset.id+'/'))||open[0];
  if(preferred)closeSiblings(preferred);
  for(const node of parent.children)if(node.tagName==='DETAILS')normalize(node);
 }
 function expansionButton(){
  const button=document.createElement('button');
  button.type='button';button.className='core-tree-expansion';
  function update(){
   button.textContent=single?'Branches: Single':'Branches: Multiple';
   button.title=single?'Allow multiple open sibling branches':'Allow only one open sibling branch per level';
   button.setAttribute('aria-pressed',String(single));
  }
  button.onclick=()=>{single=!single;if(single)normalize(host);update();};
  update();return button;
 }
 const context=document.createElement('div');
 context.className='core-tree-menu'+(menuClass?' '+menuClass:'');
 context.hidden=true;context.setAttribute('role','menu');
 document.body.append(context);
 let contextItem=null,disposed=false;
 const prefix=root.endsWith('/')?root:root+'/';
 const base=prefix.slice(0,-1);
 function isUnder(id){return typeof id==='string'&&id.startsWith(prefix);}
 function close(){context.hidden=true;contextItem=null;context.replaceChildren();}
 function commands(items){state.commands=items.slice();close();}
 function openMenu(event,item){
  event.preventDefault();event.stopPropagation();
  close();contextItem=item;
  for(const command of state.commands){
   if(typeof command.when==='function'&&!command.when(item))continue;
   const button=document.createElement('button');
   button.type='button';button.setAttribute('role','menuitem');
   button.textContent=command.label;
   button.disabled=typeof command.enabled==='function'&&!command.enabled(item);
   button.onclick=()=>{const chosen=contextItem;close();onCommand(command.id,chosen);};
   context.append(button);
  }
  if(!context.children.length)return;
  context.hidden=false;
  const left=Math.max(4,Math.min(event.clientX,innerWidth-220));
  const top=Math.max(4,Math.min(event.clientY,innerHeight-Math.max(80,context.children.length*40+14)));
  context.style.left=left+'px';context.style.top=top+'px';
  const first=context.querySelector('button:not(:disabled)');if(first)first.focus();
 }
 // Empty tree space provides the root-level New Notebook command.
 host.addEventListener('contextmenu',e=>{
  if(!showRoot && (e.target===host || e.target.closest('.core-tree-empty')))
   openMenu(e,{id:root,type:'root',title:rootLabel});
 });
 function render(items=state.items,selected=state.selected){
  if(disposed)return;
  // Disclosures persist across redraws. Missing folders can be inferred from paths.
  host.querySelectorAll('details[data-id]').forEach(d=>{
   if(d.open)state.expanded.add(d.dataset.id);else state.expanded.delete(d.dataset.id);
  });
  if(renderRow)close();
  state.items=items;state.selected=selected;
  nodes.clear();host.replaceChildren();
  if(showRoot){
   const rootButton=document.createElement('button');
   rootButton.type='button';rootButton.className='core-tree-root';
   rootButton.textContent='▤ '+rootLabel;
   rootButton.title=rootLabel;
   if(rootCommand){
    rootButton.onclick=()=>onCommand(rootCommand,{id:root,type:'root',title:rootLabel});
    rootButton.oncontextmenu=e=>e.preventDefault();
   }else rootButton.oncontextmenu=e=>openMenu(e,{id:root,type:'root',title:rootLabel});
   host.append(rootButton);
  }
  if(expansionControl)host.append(expansionButton());
  const rootNode={children:new Map(),item:null};
  function insert(parts){let n=rootNode;for(const part of parts){
   if(!n.children.has(part))n.children.set(part,{children:new Map(),item:null});
   n=n.children.get(part);
  }return n;}
  for(const item of state.items){
   if(!isUnder(item.id))continue;
   const parts=item.id.slice(prefix.length).split('/').filter(Boolean);
   if(!parts.length)continue;
   insert(parts).item=item;
  }
  function nodeContent(node,name,id,depth){
   const item=node.item||{id,title:name,type:'folder',inferred:true};
   const isGroup=node.children.size>0||item.type!=='note'&&item.type!=='leaf'&&item.type!=='document';
   if(isGroup){
    const details=document.createElement('details');
    details.dataset.id=id;details.dataset.level=String(depth);
    nodes.set(id,details);
    details.open=state.expanded.has(id)||(!seen.has(id)&&expandInitially(item));
    const summary=renderRow?renderRow({item,group:true,selected:item.id===state.selected,select:()=>onSelect(item),menu:e=>openMenu(e,item)}):document.createElement('summary');
    if(!renderRow){
    summary.textContent='▤ '+(item.title||name);
    summary.classList.toggle('selected',item.id===state.selected);
    summary.title=id;
    summary.onclick=()=>onSelect(state.items.find(x=>x.id===id)||item);
    summary.oncontextmenu=e=>openMenu(e,state.items.find(x=>x.id===id)||item);
    }
    seen.add(id);
    details.append(summary);
    for(const [part,child] of [...node.children].sort((a,b)=>a[0].localeCompare(b[0])))
     details.append(nodeContent(child,part,id+'/'+part,depth+1));
    return details;
   }
   const button=renderRow?renderRow({item,group:false,selected:item.id===state.selected,select:()=>onSelect(item),menu:e=>openMenu(e,item)}):document.createElement('button');
   if(!renderRow){button.type='button';button.textContent=item.title||name;
   button.dataset.id=id;nodes.set(id,button);
   button.title=id;button.classList.toggle('selected',item.id===state.selected);
   button.onclick=()=>onSelect(state.items.find(x=>x.id===id)||item);
   button.oncontextmenu=e=>openMenu(e,state.items.find(x=>x.id===id)||item);}
   button.dataset.id=id;nodes.set(id,button);
   return button;
  }
  for(const [name,node] of [...rootNode.children].sort((a,b)=>a[0].localeCompare(b[0])))
   host.append(nodeContent(node,name,prefix+name,0));
  if(single)normalize(host);
  if(host.children.length===((showRoot?1:0)+(expansionControl?1:0))){const info=document.createElement('div');info.className='core-tree-empty';info.textContent=emptyText;host.append(info);}
 }

 // Apply authoritative FFDB operation results directly to the existing DOM.
 // Only affected nodes are inserted, changed or removed; the entire tree is
 // constructed only at startup or explicit reload.
 function patch({upsert=[],remove=[],selected=state.selected}={}){
  if(disposed)return;
  if(renderRow){
   const next=new Map(state.items.filter(item=>!remove.some(id=>item.id===id||item.id.startsWith(id+'/'))).map(item=>[item.id,item]));
   for(const item of upsert)next.set(item.id,item);
   render([...next.values()],selected);return;
  }
  for(const id of remove){
   const node=nodes.get(id);
   if(node)node.remove();
   for(const key of [...nodes.keys()]){
    if(key===id||key.startsWith(id+'/'))nodes.delete(key);
   }
   for(let i=state.items.length-1;i>=0;i--)
    if(state.items[i].id===id||state.items[i].id.startsWith(id+'/'))state.items.splice(i,1);
   for(const key of [...state.expanded])
    if(key===id||key.startsWith(id+'/'))state.expanded.delete(key);
  }
  function itemFor(id){return state.items.find(item=>item.id===id);}
  function ensure(id){
   let node=nodes.get(id);
   if(node)return node;
   const item=itemFor(id),name=id.slice(id.lastIndexOf('/')+1);
   const group=!item||item.type!=='note'&&item.type!=='leaf'&&item.type!=='document';
   if(group){
    node=document.createElement('details');
    node.dataset.id=id;node.dataset.level=String(id.slice(prefix.length).split('/').length-1);
    node.open=state.expanded.has(id);
    const summary=document.createElement('summary');
    summary.textContent='▤ '+(item?.title||name);
    summary.title=id;
    summary.onclick=()=>onSelect(itemFor(id)||{id,type:'folder',title:name,inferred:true});
    summary.oncontextmenu=e=>openMenu(e,itemFor(id)||{id,type:'folder',title:name,inferred:true});
    node.append(summary);
   }else{
    node=document.createElement('button');
    node.type='button';node.dataset.id=id;node.title=id;
    node.textContent=item.title||name;
    node.onclick=()=>onSelect(itemFor(id));
    node.oncontextmenu=e=>openMenu(e,itemFor(id));
   }
   nodes.set(id,node);
   const parent=id.slice(0,id.lastIndexOf('/'));
   const container=parent===base?host:ensure(parent);
   const siblings=[...container.children];
   const next=siblings.find(other=>other.dataset?.id&&
    other.dataset.id.slice(other.dataset.id.lastIndexOf('/')+1).localeCompare(name)>0);
   container.insertBefore(node,next||null);
   return node;
  }
  const inserted=[];
  for(const item of upsert){
   const index=state.items.findIndex(old=>old.id===item.id);
   if(index>=0)state.items[index]=item;
   else state.items.push(item);
   const wasPresent=nodes.has(item.id);
   const node=ensure(item.id);
   if(!wasPresent)inserted.push(node);
   const text='▤ '+item.title;
   if(node.tagName==='DETAILS')node.querySelector('summary').textContent=text;
   else node.textContent=item.title;
  }
  // Newly inserted copies must be visible even if selection stays elsewhere.
  for(const node of inserted)
   for(let p=node.parentElement;p&&p!==host;p=p.parentElement)
    if(p.tagName==='DETAILS')openBranch(p);
  const changedSelection=state.selected!==selected;
  const old=nodes.get(state.selected);
  if(old)(old.tagName==='DETAILS'?old.querySelector('summary'):old).classList.remove('selected');
  state.selected=selected;
  const current=nodes.get(selected);
  if(current){
   (current.tagName==='DETAILS'?current.querySelector('summary'):current).classList.add('selected');
   // A newly created entry must become visible even in a collapsed section.
   for(let ancestor=changedSelection?current.parentElement:null;ancestor&&ancestor!==host;ancestor=ancestor.parentElement)
    if(ancestor.tagName==='DETAILS')openBranch(ancestor);
  }
  const empty=host.querySelector('.core-tree-empty');
  if(empty&&nodes.size)empty.remove();
  else if(!nodes.size&&!empty){
   const info=document.createElement('div');info.className='core-tree-empty';info.textContent=emptyText;host.append(info);
  }
 }
 host.addEventListener('contextmenu',onRootMenu);
 function onRootMenu(event){
  if(event.target===host||event.target.parentNode===host&&event.target.tagName==='DIV')
   openMenu(event,{id:root,type:'root',title:root});
 }
 function onOutside(event){if(!context.hidden&&!context.contains(event.target))close();}
 function onEscape(event){if(event.key==='Escape')close();}
 document.addEventListener('pointerdown',onOutside);
 document.addEventListener('keydown',onEscape);
 function dispose(){if(disposed)return;disposed=true;host.removeEventListener('toggle',onToggle,true);host.removeEventListener('contextmenu',onRootMenu);document.removeEventListener('pointerdown',onOutside);document.removeEventListener('keydown',onEscape);context.remove();}
 function markLoaded(id,loaded){if(renderRow)return;const node=nodes.get(id);if(!node)return;const el=node.tagName==='DETAILS'?node.querySelector('summary'):node;const item=state.items.find(x=>x.id===id);if(!item)return;el.classList.toggle('loaded',loaded);el.textContent=(node.tagName==='DETAILS'?'▤ ':'')+(item.title||id)+(loaded?' *':'');}
 return Object.freeze({render,patch,markLoaded,setCommands:commands,close,dispose,selected:()=>state.selected,expanded:()=>new Set(state.expanded)});
}
globalThis.IRIS_TREE=Object.freeze({create});
})();
