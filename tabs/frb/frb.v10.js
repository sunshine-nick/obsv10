// FRB V10: scene-owned default objects; existing legacy references remain readable.
(function(){
 const root=inittab("frb","FRB"),NX=window.NX,EE=IRIS_EE,PREFIX="/frb/boards/";
 root.innerHTML=`<style>
 .fv10{display:flex;flex-direction:column;height:100%;gap:8px;min-height:0}.fv10-toolbar{display:flex;gap:6px;align-items:center;flex-wrap:wrap}.fv10-tools,.fv10-scenes{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.fv10-scenes{margin-left:auto}.fv10-scenes input{width:160px}
 .fv10 button,.fv10 select,.fv10 input{background:var(--bg2);color:var(--text);border:1px solid var(--border);border-radius:5px;padding:5px;font:inherit}
 .fv10-area{position:relative;flex:1;overflow:auto;min-height:0;background:var(--bg2);border:1px solid var(--border);border-radius:8px}
 .fv10-canvas{position:relative;width:1800px;height:1200px}.fv10-object{position:absolute;display:flex;flex-direction:column;box-sizing:border-box;border:1px solid var(--border);background:var(--bg);border-radius:7px;overflow:hidden}
 .fv10-head{display:flex;align-items:center;gap:5px;padding:3px 6px;background:var(--bg2);cursor:move;touch-action:none}.fv10-head span{flex:1;color:#ffae72}
 .fv10-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}.fv10-plot{position:relative;flex:1;min-height:0}.fv10 .fv10-panel-toggle{display:none;position:absolute;top:8px;right:8px;width:14px;height:14px;margin:0;padding:0;cursor:pointer;accent-color:var(--acc3);z-index:1}.fv10-plot:has(.ndd-controls[data-interactive="true"]) .fv10-panel-toggle{display:block}.fv10-plot:has(.ndd-controls[data-interactive="true"]) .ndd-title,.fv10-plot:has(.ndd-controls[data-interactive="true"]) .ndd-cell{padding-right:22px}.fv10-bar{flex:none}.fv10-resize{position:absolute;right:0;bottom:0;width:17px;height:17px;cursor:nwse-resize;background:linear-gradient(135deg,transparent 50%,#e87932 50%);touch-action:none}
 .fv10-editor{position:absolute;z-index:5;right:12px;top:10px;width:340px;max-height:85%;overflow:auto;background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:12px;box-shadow:0 6px 20px #0008}.fv10-editor[hidden]{display:none}
 .fv10-editor label{display:flex;gap:6px;align-items:center;padding:3px}.fv10-editor strong{color:#ffae72}.fv10-run .fv10-head,.fv10-run .fv10-resize{display:none}
 </style><div class="fv10"><div class="fv10-toolbar"><div class="fv10-tools"><button data-act="mode">Run</button><button data-act="new">New scene</button><button data-act="add">+ Default chart</button><button data-act="panel">+ Default panel</button></div><div class="fv10-scenes"><select data-scenes aria-label="Recall scene"><option value="">Recall scene…</option></select><input data-name placeholder="Scene name" aria-label="Scene name"><button data-act="save">Save scene</button><span data-status></span></div></div><div class="fv10-area"><div class="fv10-canvas"></div><div class="fv10-editor" hidden></div></div></div>`;
 const q=s=>root.querySelector(s),canvas=q(".fv10-canvas"),editor=q(".fv10-editor"),status=s=>q("[data-status]").textContent=s;
 let V10,db;
 let scene={v:1,kind:"frb-board",name:"",items:[]},design=true,editing=null,epoch=0,ready=false,recallTurn=0;
 const mounted=new Map();
 let editTree=null,refreshEditUnavailable=null;
 function closeEditor(){if(editTree){editTree.destroy();editTree=null;}refreshEditUnavailable=null;editor.hidden=true;editing=null;}
 function stop(m){m.turn++;if(m.inst)m.inst.destroy();m.inst=null;m.plot.replaceChildren();m.bar.replaceChildren();}
 function clear(){epoch++;for(const m of mounted.values()){stop(m);m.observer.disconnect();}mounted.clear();canvas.replaceChildren();closeEditor();}
 function position(item,m){Object.assign(m.box.style,{left:item.x+"px",top:item.y+"px",width:item.w+"px",height:item.h+"px"});}
 const isPanel=item=>item.kind==="panel"||item.kind==="default-panel";
 function emptyPanel(){const desc=NX.NDD.fresh();desc.title="Default panel";return desc;}
 function available(item){return (item.bindings||[]).filter(b=>V10.keys(b.mid).includes(b.key));}
 function signature(item){return JSON.stringify(available(item).map(b=>[b.mid,b.key,V10.timebase(b.mid),V10.AL[b.mid]?.unit]));}
 async function mount(item,m,force=false){
  if(!ready)return;
  const sig=item.kind==="default-chart"?signature(item):item.kind==="default-panel"?JSON.stringify(item.descriptor):item.ref;
  if(!force&&sig===m.sig)return;
  m.sig=sig;stop(m);const turn=m.turn,gen=epoch;
  try{
   let desc;
   if(item.kind==="default-chart")desc=NX.defaultChart(available(item));
   else if(item.kind==="default-panel")desc=NX.NDD.validate(item.descriptor,false);
   else {desc=await db.get(item.ref);if(item.kind==="panel")NX.NDD.validate(desc);else if(desc?.v!==4)throw Error("Named chart unavailable");}
   if(gen!==epoch||turn!==m.turn)return;
   if(!desc)return;
   if(isPanel(item)){
    const element=document.createElement("div");element.style.cssText="width:100%;height:100%";m.plot.append(element);
    if(item.kind==="default-panel"){
     const toggle=document.createElement("input");toggle.type="checkbox";toggle.className="fv10-panel-toggle";toggle.title="Show editing controls";toggle.setAttribute("aria-label",toggle.title);m.plot.append(toggle);
     m.inst=NX.NDD.create({element,descriptor:desc,onEdit:OBS_IO.request,enabled:()=>!design,showControls:()=>toggle.checked});
     toggle.onchange=()=>m.inst?.refresh();
    }else m.inst=NX.NDD.create({element,descriptor:desc,onEdit:OBS_IO.request,enabled:()=>!design});
    return;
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
  function move(ev){const dx=ev.clientX-x,dy=ev.clientY-y;if(resize){item.w=Math.max(isPanel(item)?140:300,start.w+dx);item.h=Math.max(isPanel(item)?65:240,start.h+dy);}else{item.x=Math.max(0,start.x+dx);item.y=Math.max(0,start.y+dy);}position(item,m);}
  function end(){handle.removeEventListener("pointermove",move);handle.removeEventListener("pointerup",end);handle.removeEventListener("pointercancel",end);}
  handle.addEventListener("pointermove",move);handle.addEventListener("pointerup",end);handle.addEventListener("pointercancel",end);
 }
 function edit(item){
  closeEditor();editing=item;editor.hidden=false;editor.replaceChildren();
  const close=document.createElement("button");close.textContent="Close";close.style.float="right";close.onclick=closeEditor;editor.append(close);
  const host=document.createElement("div");host.style.cssText="min-height:180px;max-height:55vh;clear:both";editor.append(host);
  const unavailable=document.createElement("div");editor.append(unavailable);
  const panel=item.kind==="default-panel";
  const bindings=()=>panel?item.descriptor.items:(item.bindings||[]);
  const has=(mid,key)=>bindings().some(b=>b.mid===mid&&b.key===key);
  const keysFor=mid=>panel?NX.NDD.keys(mid):V10.keys(mid);
  function select(mid,key,checked){
   if(panel){
    if(checked)item.descriptor=NX.NDD.defaultPanel(mid,key);
    else if(has(mid,key))item.descriptor=emptyPanel();
   }else{
    item.bindings=bindings().filter(b=>b.mid!==mid||b.key!==key);
    if(checked)item.bindings.push({mid,key});
   }
   refreshUnavailable();editTree.refreshSelection();void mount(item,mounted.get(item.id));
  }
  let unavailableSignature=null;
  function refreshUnavailable(){
   const missing=bindings().filter(binding=>!keysFor(binding.mid).includes(binding.key)),sig=JSON.stringify(missing);
   if(sig===unavailableSignature)return;unavailableSignature=sig;
   unavailable.replaceChildren();
   for(const binding of missing){
    const row=document.createElement("div"),name=document.createElement("span"),remove=document.createElement("button");
    name.textContent=(binding.key==="value"?binding.mid:binding.mid+"."+binding.key)+" (not live) ";
    remove.textContent="Remove";remove.onclick=()=>select(binding.mid,binding.key,false);
    row.append(name,remove);unavailable.append(row);
   }
  }
  editTree=OBS_RTDB_TREE.create({host,context:OBS_LIVE_RTDB,selectionLabel:panel?"Display":"Plot",selected:has,
   ...(panel?{keysFor}:{}),onSelect:select
  });
  refreshEditUnavailable=refreshUnavailable;refreshUnavailable();
 }
 function addBox(item){
  const box=document.createElement("div");box.className="fv10-object";
  box.innerHTML='<div class="fv10-head"><span></span><button data-edit>MIDs</button><button data-remove>×</button></div><div class="fv10-body"><div class="fv10-plot"></div><div class="fv10-bar"></div></div><div class="fv10-resize"></div>';
  const m={box,plot:box.querySelector(".fv10-plot"),bar:box.querySelector(".fv10-bar"),turn:0,inst:null,sig:null};
  box.querySelector(".fv10-head span").textContent=item.kind==="default-chart"?"Default chart":item.kind==="default-panel"?"Default panel":item.ref.split("/").pop();
  const editButton=box.querySelector("[data-edit]");editButton.hidden=!["default-chart","default-panel"].includes(item.kind);editButton.onclick=()=>edit(item);
  box.querySelector("[data-remove]").onclick=()=>{if(editing===item)closeEditor();stop(m);m.observer.disconnect();mounted.delete(item.id);scene.items=scene.items.filter(v=>v!==item);box.remove();};
  box.querySelector(".fv10-head").onpointerdown=e=>drag(e,item,m,false);box.querySelector(".fv10-resize").onpointerdown=e=>drag(e,item,m,true);
  box.oncontextmenu=e=>{if(design&&["default-chart","default-panel"].includes(item.kind)){e.preventDefault();edit(item);}};
  canvas.append(box);position(item,m);mounted.set(item.id,m);
  m.observer=new ResizeObserver(()=>{if(!isPanel(item)&&m.inst?.alive&&m.plot.clientWidth&&m.plot.clientHeight)try{Plotly.Plots.resize(m.plot);}catch(_){}});m.observer.observe(m.plot);
  void mount(item,m);
 }
 function render(){clear();for(const item of scene.items)addBox(item);}
 function add(kind){
  const i=scene.items.length,item={id:globalThis.crypto?.randomUUID?.()||String(Date.now())+"-"+i,kind,x:20+(i%2)*620,y:20+Math.floor(i/2)*340,w:600,h:320};
  if(kind==="default-chart")item.bindings=[];
  else{item.descriptor=emptyPanel();item.w=300;item.h=215;}
  scene.items.push(item);addBox(item);edit(item);
 }
 async function lists(){
  const select=q("[data-scenes]"),ids=await db.list(PREFIX);
  select.replaceChildren(new Option("Recall scene…",""));
  for(const id of ids)select.add(new Option(id.slice(PREFIX.length),id));
 }
 function mode(){design=!design;q(".fv10").classList.toggle("fv10-run",!design);q('[data-act="mode"]').textContent=design?"Run":"Design";closeEditor();for(const item of scene.items)if(isPanel(item))mounted.get(item.id)?.inst?.refresh();for(const act of ["add","panel","new","save"])q('[data-act="'+act+'"]').disabled=!design;}
 root.addEventListener("click",async e=>{
  const act=e.target.dataset.act;if(!act||!ready||e.target.disabled)return;
  try{
   if(act==="mode")mode();
   if(act==="new"){recallTurn++;scene={v:1,kind:"frb-board",name:"",items:[]};q("[data-name]").value="";q("[data-scenes]").value="";status("");render();}
   if(act==="add")add("default-chart");
   if(act==="panel")add("default-panel");
   if(act==="save"){const name=q("[data-name]").value.trim();if(!name)throw Error("Enter scene name");const id=PREFIX+name.replace(/[^a-zA-Z0-9_.-]/g,"_");scene.name=name;await db.put(id,{...scene,_id:id});await lists();status("Saved "+name);}
  }catch(err){status(String(err.message||err));}
 });
 q("[data-scenes]").addEventListener("change",async e=>{
  const id=e.target.value;if(!id||!ready)return;const turn=++recallTurn;
  e.target.value="";
  try{
   const doc=await db.get(id);if(turn!==recallTurn)return;
   if(doc?.kind!=="frb-board"||!Array.isArray(doc.items)||doc.items.some(i=>!["default-chart","default-panel","chart","panel"].includes(i.kind)))throw Error("Not a V10 scene");
   for(const item of doc.items)if(item.kind==="default-panel")NX.NDD.validate(item.descriptor,false);
   scene=JSON.parse(JSON.stringify(doc));q("[data-name]").value=scene.name;render();status("Opened "+scene.name);
  }catch(err){if(turn===recallTurn)status(String(err.message||err));}
 });
 EE.on("obs.live.metric",metric=>{editTree?.metric(metric);refreshEditUnavailable?.();for(const item of scene.items)if(item.kind==="default-chart")void mount(item,mounted.get(item.id));});
 EE.on("obs.chart.policy",()=>{for(const item of scene.items)if(item.kind==="default-chart")void mount(item,mounted.get(item.id),true);});
 EE.on("obs.live.groups",()=>editTree?.redraw());
 EE.on("obs.live.reset",()=>{editTree?.reset();refreshEditUnavailable?.();for(const item of scene.items)if(item.kind==="default-chart")void mount(item,mounted.get(item.id),true);});
 EE.on("obs.panel.saved",({id})=>{if(!ready)return;for(const item of scene.items)if(item.kind==="panel"&&item.ref===id)void mount(item,mounted.get(item.id),true);});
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


