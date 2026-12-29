// FRB V10 initial chart scene: semantic default objects and external named charts.
(function(){
 const root=inittab("frb","FRB"),NX=window.NX,EE=IRIS_EE,PREFIX="/frb/boards/";
 root.innerHTML=`<style>
 .fv10{display:flex;flex-direction:column;height:100%;gap:8px;min-height:0}.fv10-toolbar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
 .fv10 button,.fv10 select,.fv10 input{background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:5px;padding:5px;font:inherit}
 .fv10-area{position:relative;flex:1;overflow:auto;min-height:0;background:var(--bg2);border:1px solid var(--border);border-radius:8px}
 .fv10-canvas{position:relative;width:1800px;height:1200px}.fv10-object{position:absolute;display:flex;flex-direction:column;box-sizing:border-box;border:1px solid var(--border);background:var(--bg);border-radius:7px;overflow:hidden}
 .fv10-head{display:flex;align-items:center;gap:5px;padding:3px 6px;background:var(--bg2);cursor:move;touch-action:none}.fv10-head span{flex:1;color:#ffae72}
 .fv10-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}.fv10-plot{flex:1;min-height:0}.fv10-bar{flex:none}.fv10-resize{position:absolute;right:0;bottom:0;width:17px;height:17px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,#e87932 50%);touch-action:none}
 .fv10-editor{position:absolute;z-index:5;right:12px;top:10px;width:340px;max-height:85%;overflow:auto;background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:12px;box-shadow:0 6px 20px #0008}.fv10-editor[hidden]{display:none}
 .fv10-editor label{display:flex;gap:6px;align-items:center;padding:3px}.fv10-editor strong{color:#ffae72}.fv10-run .fv10-head,.fv10-run .fv10-resize{display:none}
 </style><div class="fv10"><div class="fv10-toolbar"><button data-act="mode">Run</button><button data-act="new">New scene</button><button data-act="add">+ Default chart</button><select data-named><option value="">Named chart…</option></select><button data-act="named">+ Named chart</button><select data-panels><option value="">Named panel…</option></select><button data-act="panel">+ Named panel</button><input data-name placeholder="Scene name"><button data-act="save">Save scene</button><select data-scenes><option value="">Saved scenes…</option></select><button data-act="open">Open</button><button data-act="refresh">Refresh list</button><span data-status></span></div><div class="fv10-area"><div class="fv10-canvas"></div><div class="fv10-editor" hidden></div></div></div>`;
 const q=s=>root.querySelector(s),canvas=q(".fv10-canvas"),editor=q(".fv10-editor"),status=s=>q("[data-status]").textContent=s;
 let V10,db;
 let scene={v:1,kind:"frb-board",name:"",items:[]},design=true,editing=null,epoch=0,ready=false;
 const mounted=new Map();
 let editTree=null,refreshEditUnavailable=null;
 function closeEditor(){if(editTree){editTree.destroy();editTree=null;}refreshEditUnavailable=null;editor.hidden=true;editing=null;}
 function stop(m){m.turn++;if(m.inst)m.inst.destroy();m.inst=null;m.plot.replaceChildren();m.bar.replaceChildren();}
 function clear(){epoch++;for(const m of mounted.values()){stop(m);m.observer.disconnect();}mounted.clear();canvas.replaceChildren();closeEditor();}
 function position(item,m){Object.assign(m.box.style,{left:item.x+"px",top:item.y+"px",width:item.w+"px",height:item.h+"px"});}
 function available(item){return (item.bindings||[]).filter(b=>V10.keys(b.mid).includes(b.key));}
 function signature(item){return JSON.stringify(available(item).map(b=>[b.mid,b.key,V10.timebase(b.mid),V10.AL[b.mid]?.unit]));}
 async function mount(item,m,force=false){
  if(!ready)return;
  const sig=item.kind==="default-chart"?signature(item):item.ref;
  if(!force&&sig===m.sig)return;
  m.sig=sig;stop(m);const turn=m.turn,gen=epoch;
  try{
   let desc;
   if(item.kind==="default-chart")desc=NX.defaultChart(available(item));
   else {desc=await db.get(item.ref);if(item.kind==="panel")NX.NDD.validate(desc);else if(desc?.v!==4)throw Error("Named chart unavailable");}
   if(gen!==epoch||turn!==m.turn)return;
   if(!desc)return;
   if(item.kind==="panel"){
    const element=document.createElement("div");element.style.cssText="width:100%;height:100%";m.plot.append(element);
    m.inst=NX.NDD.create({element,descriptor:desc,onEdit:OBS_IO.request,enabled:()=>!design});return;
   }
   desc=JSON.parse(JSON.stringify(desc));delete desc.layout.width;delete desc.layout.height;desc.layout.autosize=true;
   // FRB plot geometry belongs to the scene object.
   m.inst=NX.ChartGen3.create({div:m.plot,barDiv:m.bar,desc,hideExtraButtons:true,onlog:()=>{}});
   if(m.inst?.alive&&m.plot.clientWidth&&m.plot.clientHeight)Plotly.Plots.resize(m.plot);
  }catch(e){if(gen===epoch&&turn===m.turn)m.plot.textContent=String(e.message||e);}
 }
 function drag(e,item,m,resize){
  if(!design||e.button!==0||e.target.closest("button"))return;e.preventDefault();
  const x=e.clientX,y=e.clientY,start={x:item.x,y:item.y,w:item.w,h:item.h};
  const handle=e.currentTarget;handle.setPointerCapture(e.pointerId);
  function move(ev){const dx=ev.clientX-x,dy=ev.clientY-y;if(resize){item.w=Math.max(item.kind==="panel"?140:300,start.w+dx);item.h=Math.max(item.kind==="panel"?65:240,start.h+dy);}else{item.x=Math.max(0,start.x+dx);item.y=Math.max(0,start.y+dy);}position(item,m);}
  function end(){handle.removeEventListener("pointermove",move);handle.removeEventListener("pointerup",end);handle.removeEventListener("pointercancel",end);}
  handle.addEventListener("pointermove",move);handle.addEventListener("pointerup",end);handle.addEventListener("pointercancel",end);
 }
 function edit(item){
  closeEditor();editing=item;editor.hidden=false;editor.replaceChildren();
  const close=document.createElement("button");close.textContent="Close";close.style.float="right";close.onclick=closeEditor;editor.append(close);
  const host=document.createElement("div");host.style.cssText="min-height:180px;max-height:55vh;clear:both";editor.append(host);
  const unavailable=document.createElement("div");editor.append(unavailable);
  const has=(mid,key)=>(item.bindings||[]).some(b=>b.mid===mid&&b.key===key);
  let unavailableSignature=null;
  function refreshUnavailable(){
   const missing=(item.bindings||[]).filter(binding=>!V10.keys(binding.mid).includes(binding.key)),sig=JSON.stringify(missing);
   if(sig===unavailableSignature)return;unavailableSignature=sig;
   unavailable.replaceChildren();
   for(const binding of missing){
    const row=document.createElement("div"),name=document.createElement("span"),remove=document.createElement("button");
    name.textContent=(binding.key==="value"?binding.mid:binding.mid+"."+binding.key)+" (not live) ";
    remove.textContent="Remove";remove.onclick=()=>{item.bindings=item.bindings.filter(b=>b!==binding);refreshUnavailable();editTree.refreshSelection();void mount(item,mounted.get(item.id));};
    row.append(name,remove);unavailable.append(row);
   }
  }
  editTree=OBS_RTDB_TREE.create({host,context:OBS_LIVE_RTDB,selectionLabel:"Plot",selected:has,
   onSelect(mid,key,checked){
    item.bindings=(item.bindings||[]).filter(b=>b.mid!==mid||b.key!==key);
    if(checked)item.bindings.push({mid,key});
    refreshUnavailable();void mount(item,mounted.get(item.id));
   }
  });
  refreshEditUnavailable=refreshUnavailable;refreshUnavailable();
 }
 function addBox(item){
  const box=document.createElement("div");box.className="fv10-object";
  box.innerHTML='<div class="fv10-head"><span></span><button data-edit>MIDs</button><button data-remove>×</button></div><div class="fv10-body"><div class="fv10-plot"></div><div class="fv10-bar"></div></div><div class="fv10-resize"></div>';
  const m={box,plot:box.querySelector(".fv10-plot"),bar:box.querySelector(".fv10-bar"),turn:0,inst:null,sig:null};
  box.querySelector(".fv10-head span").textContent=item.kind==="default-chart"?"Default chart":item.ref.split("/").pop();
  const editButton=box.querySelector("[data-edit]");editButton.hidden=item.kind!=="default-chart";editButton.onclick=()=>edit(item);
  box.querySelector("[data-remove]").onclick=()=>{if(editing===item)closeEditor();stop(m);m.observer.disconnect();mounted.delete(item.id);scene.items=scene.items.filter(v=>v!==item);box.remove();};
  box.querySelector(".fv10-head").onpointerdown=e=>drag(e,item,m,false);box.querySelector(".fv10-resize").onpointerdown=e=>drag(e,item,m,true);
  box.oncontextmenu=e=>{if(design&&item.kind==="default-chart"){e.preventDefault();edit(item);}};
  canvas.append(box);position(item,m);mounted.set(item.id,m);
  m.observer=new ResizeObserver(()=>{if(item.kind!=="panel"&&m.inst?.alive&&m.plot.clientWidth&&m.plot.clientHeight)try{Plotly.Plots.resize(m.plot);}catch(_){}});m.observer.observe(m.plot);
  void mount(item,m);
 }
 function render(){clear();for(const item of scene.items)addBox(item);}
 function add(kind,ref,descriptor){
  const i=scene.items.length,item={id:globalThis.crypto?.randomUUID?.()||String(Date.now())+"-"+i,kind,x:20+(i%2)*620,y:20+Math.floor(i/2)*340,w:600,h:320};
  if(kind==="default-chart")item.bindings=[];else item.ref=ref;
  if(kind==="panel"){item.w=descriptor.design.width;item.h=descriptor.design.height+30;}
  scene.items.push(item);addBox(item);if(kind==="default-chart")edit(item);
 }
 async function lists(){
  for(const [selector,prefix,placeholder] of [["[data-scenes]",PREFIX,"Saved scenes…"],["[data-named]","/chartgen3/descriptors/","Named chart…"],["[data-panels]",NX.NDD.prefix,"Named panel…"]]){
   const select=q(selector),old=select.value;select.replaceChildren(new Option(placeholder,""));
   for(const id of await db.list(prefix))select.add(new Option(id.slice(prefix.length),id));select.value=old;
  }
 }
 function mode(){design=!design;q(".fv10").classList.toggle("fv10-run",!design);q('[data-act="mode"]').textContent=design?"Run":"Design";closeEditor();for(const item of scene.items)if(item.kind==="panel")mounted.get(item.id)?.inst?.refresh();for(const act of ["add","named","panel","new","save"])q('[data-act="'+act+'"]').disabled=!design;}
 root.addEventListener("click",async e=>{
  const act=e.target.dataset.act;if(!act||!ready)return;
  try{
   if(act==="mode")mode();
   if(act==="new"){scene={v:1,kind:"frb-board",name:"",items:[]};q("[data-name]").value="";render();}
   if(act==="add")add("default-chart");
   if(act==="named"&&q("[data-named]").value)add("chart",q("[data-named]").value);
   if(act==="panel"&&q("[data-panels]").value){const id=q("[data-panels]").value,gen=epoch,p=await db.get(id);if(gen!==epoch||!design)return;NX.NDD.validate(p);add("panel",id,p);}
   if(act==="refresh")await lists();
   if(act==="save"){const name=q("[data-name]").value.trim();if(!name)throw Error("Enter scene name");const id=PREFIX+name.replace(/[^a-zA-Z0-9_.-]/g,"_");scene.name=name;await db.put(id,{...scene,_id:id});await lists();status("Saved "+name);}
   if(act==="open"&&q("[data-scenes]").value){const doc=await db.get(q("[data-scenes]").value);if(doc?.kind!=="frb-board"||!Array.isArray(doc.items)||doc.items.some(i=>!["default-chart","chart","panel"].includes(i.kind)))throw Error("Not a V10 scene");scene=JSON.parse(JSON.stringify(doc));q("[data-name]").value=scene.name;render();status("Opened "+scene.name);}
  }catch(err){status(String(err.message||err));}
 });
 EE.on("obs.live.metric",metric=>{editTree?.metric(metric);refreshEditUnavailable?.();for(const item of scene.items)if(item.kind==="default-chart")void mount(item,mounted.get(item.id));});
 EE.on("obs.chart.policy",()=>{for(const item of scene.items)if(item.kind==="default-chart")void mount(item,mounted.get(item.id),true);});
 EE.on("obs.live.groups",()=>editTree?.redraw());
 EE.on("obs.live.reset",()=>{editTree?.reset();refreshEditUnavailable?.();for(const item of scene.items)if(item.kind==="default-chart")void mount(item,mounted.get(item.id),true);});
 EE.on("obs.panel.saved",({id})=>{if(!ready)return;for(const item of scene.items)if(item.kind==="panel"&&item.ref===id)void mount(item,mounted.get(item.id),true);if(root.classList.contains("active"))void lists().catch(e=>status(e.message));});
 let listed=false,bootJob=null;
 function refreshLists(){
  if(!CORE_CONNECTION.primary()){listed=false;return;}
  if(!ready||!root.classList.contains("active")||listed)return;
  listed=true;void lists().catch(e=>{listed=false;status(String(e.message||e));});
 }
 CORE_CONNECTION.subscribe(refreshLists);
 root.onactivate=()=>{
  listed=false;
  if(!bootJob)bootJob=(async()=>{
   await require("./tabs/chartgen3/chartgen3.v10.js");await require("./vendor/plotly.min.js");
   await require("./tabs/chartgen3/chartgen3.engine.js");await require("./tabs/chartgen3/default-chart.js");
   V10=NX.chartV10;db=V10.db;ready=true;render();refreshLists();
  })().catch(e=>{bootJob=null;status(String(e));});
  else refreshLists();
 };
})();

