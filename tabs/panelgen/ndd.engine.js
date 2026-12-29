// Numeric Display Descriptor engine. One renderer for the editor and FRB instances.
;(function () {
  const NX = (window.NX = window.NX || {});
  if (NX.NDD) return;
  const esc = value => String(value ?? "").replace(/[&<>"']/g,
    c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

  const style = document.createElement("style");
  style.textContent = `
    .ndd-box{box-sizing:border-box;display:flex;flex-direction:column;gap:.4em;padding:12px;
      background:#172335;border:1px solid #526888;border-radius:10px;color:#f3f7ff;
      font-size:16px;overflow:hidden;min-width:0;min-height:0}
    .ndd-title{font-size:.86em;color:#a9c0e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:none}
    .ndd-box.ndd-compact{gap:1px;padding:3px 5px}
    .ndd-compact .ndd-title{font-size:.67em;line-height:1}
    .ndd-compact .ndd-primary{gap:0}
    .ndd-compact .ndd-cell{padding:1px 4px}
    .ndd-compact .ndd-cell .label{font-size:.55em;line-height:1}
    .ndd-compact .ndd-cell .reading{line-height:1}
    .ndd-primary{display:grid;grid-template-rows:repeat(var(--rows),minmax(0,1fr));gap:.35em;min-height:0;flex:var(--primary-share,2)}
    .ndd-secondary{display:grid;grid-template-rows:repeat(var(--secondary-rows),minmax(0,1fr));gap:var(--secondary-gap,6px);min-height:0;flex:var(--secondary-share,1)}
    .ndd-secondary-row{display:grid;grid-template-columns:repeat(var(--row-cols),minmax(0,1fr));gap:var(--secondary-gap,6px);min-width:0;min-height:0}
    .ndd-cell{min-width:0;min-height:0;display:flex;flex-direction:column;justify-content:center;overflow:hidden;
      background:#223149;border-radius:.35em;padding:.35em .55em;box-sizing:border-box}
    .ndd-cell.secondary{background:#1b2a3d;padding:var(--secondary-pad-y,6px) var(--secondary-pad-x,9px)}
    .ndd-cell .label{font-size:.7em;color:#afc3dd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .ndd-cell .reading{font-size:var(--primary-size,2.1em);line-height:1.1;white-space:nowrap;
      overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
    .ndd-cell.secondary .reading{font-size:var(--secondary-size,1.12em)}
    .ndd-unit:empty{display:none}
    .ndd-unit{font-size:.43em;color:#b9c9df;margin-left:.15em}
    .ndd-empty{display:grid;place-items:center;flex:1;color:#a9bad3;text-align:center}
  `;
  document.head.appendChild(style);

  const DESIGN={width:400,height:240,showUnits:true,primaryLayout:"single",primaryScale:1,
    secondaryScale:1,cellWidth:120,spacing:1,secondaryRows:1,secondaryShare:null};
  function fresh(){return {v:1,kind:"numeric-display",name:"",title:"Numeric display",design:{...DESIGN},items:[]};}
  function reading(mid,key){
    const d=OBS_LIVE_RTDB.AL[mid],v=d?.dv_local?d.value:undefined;
    return v!==null&&typeof v==="object"?v[key]:key==="value"?v:undefined;
  }
  function unit(mid,key){
    const d=OBS_LIVE_RTDB.AL[mid];
    return typeof reading(mid,key)==="boolean"?"":d?.units?.[key]||d?.unit||"";
  }
  function keys(mid){
    const d=OBS_LIVE_RTDB.AL[mid],v=d?.value;
    if(!d?.dv_local||['series','mission'].includes(v?.form))return [];
    if(v!==null&&typeof v==="object")return Object.keys(v).filter(k=>Number.isFinite(v[k])||typeof v[k]==="boolean"||v[k]===null);
    return Number.isFinite(v)||typeof v==="boolean"||v===null?["value"]:[];
  }
  function label(mid,key){return key==="value"?mid:mid+"."+key;}
  // The selector uses the very same live RTDB as Operations. The serialized
  // pair is an option identifier, not a dot-split string (BV names may contain dots).
  function bindings(){
    return Object.keys(OBS_LIVE_RTDB.AL).sort().flatMap(mid=>keys(mid).map(key=>({
      mid,key,id:JSON.stringify([mid,key]),label:label(mid,key)
    })));
  }
  function formatted(mid,key,precision=2){
    const value=reading(mid,key);
    if(typeof value==="boolean")return value?"true":"false";
    if(!Number.isFinite(value))return "—";
    // Only format the display; the underlying RTDB value is unchanged.
    if(precision===null)return value.toLocaleString(undefined,{maximumFractionDigits:6});
    const digits=Number.isInteger(precision)&&precision>=0&&precision<=10?precision:2;
    return value.toLocaleString(undefined,{minimumFractionDigits:digits,maximumFractionDigits:digits});
  }
  function defaultPanel(mid,key){
    const d=fresh();d.title=label(mid,key);d.design.width=200;d.design.height=90;
    d.items=[{mid,key,role:"primary",precision:2}];return d;
  }
  function validate(doc,save=true){
    if(doc?.kind!=="numeric-display"||!Array.isArray(doc.items))throw Error("Expected a numeric display descriptor.");
    const d=doc.design={...DESIGN,...doc.design};
    for(const [k,min,max] of [["width",140,10000],["height",65,10000],["primaryScale",.8,3],["secondaryScale",.7,2.5],["cellWidth",70,300],["spacing",0,3]])
      if(!Number.isFinite(d[k])||d[k]<min||d[k]>max)throw Error("Invalid "+k+" ("+min+"–"+max+").");
    if(d.secondaryShare!=null&&(!Number.isFinite(d.secondaryShare)||d.secondaryShare<15||d.secondaryShare>80))throw Error("Invalid secondary height.");
    if(!Number.isInteger(d.secondaryRows)||d.secondaryRows<1)throw Error("Invalid secondary rows.");
    if(save&&(!doc.items.length||doc.items.some(i=>typeof i.mid!=="string"||!i.mid||typeof i.key!=="string"||!i.key||!["primary","secondary"].includes(i.role))))throw Error("Choose a BV and property for each reading.");
    if(doc.items.some(i=>i.precision!=null&&(!Number.isInteger(i.precision)||i.precision<0||i.precision>10)))throw Error("Decimal precision must be Auto or 0–10.");
    if(new Set(doc.items.map(i=>JSON.stringify([i.mid,i.key]))).size!==doc.items.length)throw Error("A field is selected more than once.");
    return doc;
  }
  function create({element,descriptor}) {
    if(!element)throw Error("NDD engine needs an element");
    element.classList.add("ndd-box");
    let desc=descriptor||{title:"",items:[],design:{}};
    let alive=true;
    const metric=event=>inst.refresh(event?.mid);
    const reset=()=>inst.refresh();
    const inst={
      element,
      update(next){if(!alive)return;desc=next;this.render();},
      applyDesign(design=desc.design||{}) {
        if(!alive)return;
        const rows=Number(design.secondaryRows)||1;
        const automatic=Math.round(100*rows/(rows+2));
        const share=design.secondaryShare==null?automatic:Math.max(15,Math.min(80,Number(design.secondaryShare)||automatic));
        element.style.setProperty("--primary-share",String(100-share));
        element.style.setProperty("--secondary-share",String(share));
        element.style.setProperty("--primary-size",(2.1*(Number(design.primaryScale)||1))+"em");
        element.style.setProperty("--secondary-size",(1.12*(Number(design.secondaryScale)||1))+"em");
        const spacing=Number.isFinite(Number(design.spacing))?Number(design.spacing):1;
        element.style.setProperty("--secondary-gap",(6*spacing)+"px");
        element.style.setProperty("--secondary-pad-y",(6*spacing)+"px");
        element.style.setProperty("--secondary-pad-x",(9*spacing)+"px");
      },
      refresh(mid) {
        if(!alive)return;
        element.querySelectorAll("[data-ndd-reading]").forEach(node=>{
          const field=desc.items?.[Number(node.dataset.nddReading)];
          if(field&&(!mid||field.mid===mid)){
            node.textContent=formatted(field.mid,field.key,field.precision);
            const u=node.nextElementSibling;
            if(u)u.textContent=desc.design?.showUnits===false?"":unit(field.mid,field.key);
          }
        });
      },
      render() {
        if(!alive)return;
        const items=Array.isArray(desc.items)?desc.items:[];
        const prim=items.map((item,n)=>({...item,n})).filter(item=>item.role==="primary");
        const sec=items.map((item,n)=>({...item,n})).filter(item=>item.role!=="primary");
        element.classList.toggle("ndd-compact",prim.length===1&&sec.length===0&&desc.design?.primaryLayout!=="multi");
        const rows=Math.min(Math.max(1,Number(desc.design?.secondaryRows)||1),Math.max(1,sec.length));
        const groups=Array.from({length:sec.length?rows:0},(_,row)=>{
          const start=row*Math.floor(sec.length/rows)+Math.min(row,sec.length%rows);
          const count=Math.floor(sec.length/rows)+(row<sec.length%rows?1:0);
          return sec.slice(start,start+count);
        });
        this.applyDesign({...desc.design,secondaryRows:rows});
        const cell=(item,secondary)=>{
          const units=desc.design?.showUnits===false?"":unit(item.mid,item.key);
          return '<div class="ndd-cell'+(secondary?' secondary':'')+'">'+(items.length===1&&desc.title===label(item.mid,item.key)?'':'<div class="label">'+esc(label(item.mid,item.key))+'</div>')+
            '<div class="reading"><span data-ndd-reading="'+item.n+'"></span>'+
            '<span class="ndd-unit">'+esc(units)+'</span>'+'</div></div>';
        };
        element.innerHTML='<div class="ndd-title">'+esc(desc.title||"")+'</div>'+
          (prim.length?'<div class="ndd-primary" style="--rows:'+prim.length+'">'+prim.map(item=>cell(item,false)).join("")+'</div>':'')+
          (sec.length?'<div class="ndd-secondary" style="--secondary-rows:'+rows+'">'+groups.map(group=>
            '<div class="ndd-secondary-row" style="--row-cols:'+group.length+'">'+group.map(item=>cell(item,true)).join("")+'</div>').join("")+'</div>':'')+
          (!items.length?'<div class="ndd-empty">Select fields to build the numeric display.</div>':'');
        this.refresh();
      },
      resize() {
        if(!alive)return;
        const width=element.clientWidth,height=element.clientHeight;
        const compact=element.classList.contains("ndd-compact");
        if(width&&height)element.style.fontSize=Math.max(10,Math.min(42,16*Math.min(width/(compact?200:400),height/(compact?100:240))))+"px";
      },
      destroy(){
        if(!alive)return;
        alive=false;
        observer.disconnect();
        IRIS_EE.off("obs.live.metric",metric);
        IRIS_EE.off("obs.live.reset",reset);
      }
    };
    const observer=new ResizeObserver(()=>inst.resize());
    observer.observe(element);
    IRIS_EE.on("obs.live.metric",metric);
    IRIS_EE.on("obs.live.reset",reset);
    try {inst.render();inst.resize();}
    catch(error){inst.destroy();throw error;}
    return inst;
  }
  NX.NDD={create,fresh,defaultPanel,validate,keys,bindings,reading,unit,formatted,label,prefix:"/frb/ndd/"};
})();

