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
    .ndd-cell{position:relative}
    .ndd-controls{display:flex;align-items:center;gap:4px;flex-wrap:wrap;font-size:.8em;margin-top:3px}
    .ndd-controls.ndd-bounds{display:grid;grid-template-columns: auto minmax(0,1fr) auto minmax(0,1fr);gap:4px}
    .ndd-box .ndd-controls.ndd-bounds{font-size:14px;flex:none;align-items:center}
    .ndd-box .ndd-controls.ndd-bounds input{width:100%;min-width:0;box-sizing:border-box;padding:4px 5px}
    .ndd-box .ndd-controls.ndd-bounds button{padding:5px 6px;font-size:inherit}
    .ndd-cell:has(.ndd-bounds:not([hidden])) .reading{flex:none;line-height:1.15;font-size:min(var(--primary-size,2.1em),1.8em)}
    .ndd-box .ndd-bounds .ndd-command-status{font-size:12px;line-height:1.25}
    .ndd-bounds button,.ndd-bounds .ndd-command-status{grid-column:span 2}
    .ndd-bounds .ndd-command-status{grid-column:1/-1}
    .ndd-controls[hidden]{display:none}
    .ndd-controls input,.ndd-controls select,.ndd-controls button{font:inherit;color:#f3f7ff;background:#172335;border:1px solid #526888;border-radius:4px;padding:3px;min-width:0}
    .ndd-controls input,.ndd-controls select{flex:1;width:60px}
    .ndd-controls input::-webkit-inner-spin-button{opacity:1}
    .ndd-controls button{cursor:pointer;white-space:nowrap}
    .ndd-controls button:disabled,.ndd-controls input:disabled,.ndd-controls select:disabled{opacity:.55;cursor:default}
    .ndd-controls .ndd-bool-switch{display:inline-flex;align-items:center;gap:8px;justify-content:center}
    .ndd-bool-switch[data-switch="true"]::before{content:"";display:inline-block;width:30px;height:16px;border-radius:12px;background:radial-gradient(circle at 8px center,#fff 5px,transparent 6px) #555;flex:none}
    .ndd-bool-switch[data-switch="true"][data-state="true"]::before{background:radial-gradient(circle at 22px center,#fff 5px,transparent 6px) #c060ff}
    .ndd-controls button[data-active="true"]{border-color:#ff8c00;color:#ff8c00}
    .ndd-command-status{flex-basis:100%;font-size:.77em;line-height:1.15;white-space:normal;overflow-wrap:anywhere}
    .ndd-command-status:empty{display:none}
    .ndd-cell [data-type="s"],.ndd-cell [data-type="o"]{color:#c060ff}
    .ndd-cell [data-type="a"]{color:#ff8c00}
    .ndd-cell [data-type="b"]{color:#00ff40}
    .ndd-cell [data-type="x"],.ndd-cell [data-type="e"]{color:#ff3030}
    .ndd-cell .reading{font-size:var(--primary-size,2.1em);line-height:1.1;white-space:nowrap;
      overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}
    .ndd-cell.secondary .reading{font-size:var(--secondary-size,1.12em)}
    .ndd-box .ndd-reading-input{box-sizing:border-box;font:inherit;line-height:inherit;color:#c060ff;background:transparent;
      border:1px solid transparent;border-radius:4px;padding:0;max-width:76%;min-width:0;vertical-align:baseline;appearance:auto;color-scheme:dark;font-variant-numeric:tabular-nums}
    .ndd-box .ndd-reading-input:focus,.ndd-box .ndd-reading-input[data-draft="true"]{outline:none;border-bottom-color:#c060ff}
    .ndd-box .ndd-reading-input[data-draft="true"]{color:#fff}
    .ndd-box .ndd-reading-input::-webkit-inner-spin-button{opacity:1}
    .ndd-box .ndd-reading-input[hidden]{display:none}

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
    const d=fresh();d.title=label(mid,key);d.design.width=controlMode(mid,key)==="bounds"?300:200;d.design.height=controlMode(mid,key)==="bounds"?185:controlMode(mid,key)?120:90;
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
    if(doc.items.some(i=>i.type!=null&&!["display","editable"].includes(i.type)))throw Error("Reading type must be Display or Editable.");
    if(doc.items.some(i=>i.precision!=null&&(!Number.isInteger(i.precision)||i.precision<0||i.precision>10)))throw Error("Decimal precision must be Auto or 0–10.");
    if(new Set(doc.items.map(i=>JSON.stringify([i.mid,i.key]))).size!==doc.items.length)throw Error("A field is selected more than once.");
    return doc;
  }
  const TYPE_NAMES={d:"Display",s:"Settable",o:"Override available",a:"Override active",b:"In bounds",x:"Out of bounds",e:"Error"};
  function propertyType(mid,key){const t=OBS_LIVE_RTDB.AL[mid]?.types?.[key];return Object.hasOwn(TYPE_NAMES,t)?t:"d";}
  function controlMode(mid,key){const t=propertyType(mid,key);return t==="s"?"set":t==="o"||t==="a"?"override":t==="b"||t==="x"?"bounds":null;}
  function editRequest(field,value,active=true){
    const action=controlMode(field?.mid,field?.key);
    if(!action||action==="bounds")throw Error("Reading is not editable as a value.");
    const current=reading(field.mid,field.key);
    if(action==="override"&&!active){
      if(propertyType(field.mid,field.key)!=="a")throw Error("Override not active");
      return {mid:field.mid,key:field.key,action,active:false};
    }
    if(typeof current==="boolean"?typeof value!=="boolean":!Number.isFinite(current)||!Number.isFinite(value))throw Error("Invalid or unavailable live value.");
    return {mid:field.mid,key:field.key,action,value,...(action==="override"?{active:true}:{})};
  }
  function create({element,descriptor,onEdit,enabled=()=>true,showControls=()=>true}) {
    if(!element)throw Error("NDD engine needs an element");
    element.classList.add("ndd-box");
    let desc=descriptor||{title:"",items:[],design:{}};
    let alive=true;
    const controls=new Map();
    function refreshBounds(host,field,index,current){
      let c=controls.get(index);
      if(!c||c.mode!=="bounds"){
        host.replaceChildren();
        const min=document.createElement("input"),max=document.createElement("input"),lo=document.createElement("span"),hi=document.createElement("span");
        const read=document.createElement("button"),apply=document.createElement("button"),status=document.createElement("span");
        lo.textContent="Min";hi.textContent="Max";
        for(const [input,name] of [[min,"Minimum"],[max,"Maximum"]]){
          input.type="number";input.step="any";input.setAttribute("aria-label",name+" "+label(field.mid,field.key));
        }
        read.type=apply.type="button";read.textContent="Read bounds";apply.textContent="Set bounds";
        status.className="ndd-command-status";status.setAttribute("role","status");
        host.append(lo,min,hi,max,read,apply,status);
        c={mode:"bounds",min,max,read,apply,status,busy:false,loaded:false,attempted:false};
        controls.set(index,c);
        const send=async(set)=>{
          if(c.busy||!showControls(field)||!enabled()||typeof onEdit!=="function")return;
          const request={mid:field.mid,key:field.key,action:set?"set_bounds":"get_bounds"};
          if(set){
            request.min=Number(min.value);request.max=Number(max.value);
            if(!c.loaded||!min.value.trim()||!max.value.trim()||!Number.isFinite(request.min)||!Number.isFinite(request.max)||request.min>request.max){
              status.textContent="Enter ordered finite limits";return;
            }
          }
          c.busy=true;c.attempted=true;status.textContent=set?"Waiting for ACK":"Reading bounds…";inst.refresh(field.mid);
          try{
            const b=await onEdit(request);
            if(!alive||controls.get(index)!==c)return;
            if(!Number.isFinite(b?.min)||!Number.isFinite(b?.max)||b.min>b.max)throw Error("Invalid driver bounds");
            min.value=String(b.min);max.value=String(b.max);c.loaded=true;status.textContent="Confirmed";
          }catch(e){if(alive&&controls.get(index)===c){c.loaded=false;status.textContent=e.message||String(e);}}
          finally{c.busy=false;if(alive&&controls.get(index)===c)inst.refresh(field.mid);}
        };
        c.send=send;read.onclick=()=>void send(false);apply.onclick=()=>void send(true);
      }
      const allowed=typeof onEdit==="function"&&enabled()&&Number.isFinite(current)&&!c.busy;
      c.read.disabled=!allowed;c.apply.disabled=c.min.disabled=c.max.disabled=!allowed||!c.loaded;
      if(allowed&&!c.attempted){Promise.resolve().then(()=>{if(alive&&controls.get(index)===c&&showControls(field)&&!c.attempted)void c.send(false);});}
    }
    function refreshBoolean(host,field,index,mode,current,active){
      let c=controls.get(index);
      if(!c||c.mode!==mode||!c.boolean){
        host.replaceChildren();
        const apply=document.createElement("button"),status=document.createElement("span");
        apply.type="button";apply.className="ndd-bool-switch";status.className="ndd-command-status";status.setAttribute("role","status");
        host.append(apply,status);
        c={mode,boolean:true,apply,status,busy:false};controls.set(index,c);
        apply.onclick=async()=>{
          if(c.busy||!showControls(field)||!enabled()||typeof onEdit!=="function")return;
          const value=reading(field.mid,field.key),release=propertyType(field.mid,field.key)==="a";
          if(typeof value!=="boolean")return;
          try{
            const request=editRequest(field,!value,!release);
            c.busy=true;status.textContent="Waiting for ACK";inst.refresh(field.mid);
            await onEdit(request);
            if(!alive||controls.get(index)!==c)return;
            status.textContent="Confirmed";
          }catch(e){if(alive&&controls.get(index)===c)status.textContent=e.message||String(e);}
          finally{c.busy=false;if(alive&&controls.get(index)===c)inst.refresh(field.mid);}
        };
      }
      c.apply.disabled=typeof onEdit!=="function"||!enabled()||c.busy;
      c.apply.textContent=active?"Release":mode==="set"?"Toggle":"Override";
      c.apply.dataset.active=String(active);c.apply.dataset.switch=String(!active);c.apply.dataset.state=String(current);
      c.apply.setAttribute("role",active?"button":"switch");
      if(active)c.apply.removeAttribute("aria-checked");else c.apply.setAttribute("aria-checked",String(current));
      c.apply.setAttribute("aria-label",(active?"Release override on ":mode==="set"?"Toggle ":"Override ")+label(field.mid,field.key));
    }
    function refreshControl(host,field,index){
      const mode=controlMode(field.mid,field.key),current=reading(field.mid,field.key),boolean=typeof current==="boolean";
      const available=boolean||Number.isFinite(current),active=propertyType(field.mid,field.key)==="a";
      let c=controls.get(index);
      const inline=mode==="set"&&!boolean;
      const main=[...element.querySelectorAll("[data-ndd-reading]")].find(n=>Number(n.dataset.nddReading)===index);
      const mainInput=[...element.querySelectorAll("[data-ndd-input]")].find(n=>Number(n.dataset.nddInput)===index);
      const shown=!!mode&&showControls(field);
      if(!inline||!shown){if(main)main.hidden=false;if(mainInput){mainInput.hidden=true;mainInput.disabled=true;}}
      host.hidden=!shown;host.dataset.interactive=String(!!mode);
      host.classList.toggle("ndd-bounds",mode==="bounds");
      host.classList.toggle("ndd-boolean-controls",!!mode&&mode!=="bounds"&&boolean);
      if(!mode){host.replaceChildren();controls.delete(index);return;}
      if(!shown){
        // Hiding the UI is local only; it must never change the driver's state.
        // Discard unsent drafts, but retain the control and any pending ACK.
        if(c?.mode===mode){
          if(c.input)c.input.disabled=true;
          if(c.apply)c.apply.disabled=true;
          if(c.mode==="bounds"){
            c.read.disabled=c.min.disabled=c.max.disabled=true;
            if(!c.busy){c.loaded=false;c.attempted=false;}
          }else if(!c.busy&&c.dirty){c.dirty=false;c.status.textContent="";}
        }
        return;
      }
      if(mode==="bounds"){refreshBounds(host,field,index,current);return;}
      if(boolean){refreshBoolean(host,field,index,mode,current,active);return;}
      if(!c||c.mode!==mode||c.boolean!==boolean){
        host.replaceChildren();
        const input=inline?mainInput:document.createElement("input");
        if(!input)return;
        input.type="number";input.step=field.precision===null?"any":String(10**-(field.precision??2));
        input.setAttribute("aria-label","Requested "+label(field.mid,field.key));
        const apply=document.createElement("button"),status=document.createElement("span");
        apply.type="button";status.className="ndd-command-status";status.setAttribute("role","status");
        if(inline)host.append(apply,status);else host.append(input,apply,status);
        c={mode,boolean,input,apply,status,busy:false,dirty:false};
        controls.set(index,c);
        const size=()=>{if(inline)input.style.width=Math.max(4,Math.min(20,input.value.length+2))+"ch";};
        input.oninput=()=>{c.dirty=true;c.status.textContent=inline?"Draft":"";if(inline)input.dataset.draft="true";size();};
        const send=async(enableOverride)=>{
          if(c.busy||!showControls(field)||!enabled()||typeof onEdit!=="function")return;
          if(enableOverride&&(!input.value.trim()||!Number.isFinite(Number(input.value)))){status.textContent="Enter a valid number";return;}
          try{
            const request=editRequest(field,inline&&!c.dirty?reading(field.mid,field.key):Number(input.value),enableOverride);
            c.busy=true;status.textContent="Waiting for ACK";inst.refresh(field.mid);
            await onEdit(request);
            if(!alive||controls.get(index)!==c)return;
            c.dirty=false;status.textContent="Confirmed";
          }catch(e){if(alive&&controls.get(index)===c){if(inline)c.dirty=false;status.textContent=e.message||String(e);}}
          finally{c.busy=false;if(alive&&controls.get(index)===c)inst.refresh(field.mid);}
        };
        apply.onclick=()=>void send(propertyType(field.mid,field.key)!=="a");
        input.onkeydown=e=>{
          if(e.key==="Enter"&&!input.disabled){e.preventDefault();void send(true);}
          else if(inline&&e.key==="Escape"&&!input.disabled){e.preventDefault();c.dirty=false;status.textContent="";inst.refresh(field.mid);}
        };
      }
      if(active){c.dirty=false;c.input.value=available?String(current):"";}
      else if(!c.dirty&&!c.busy&&(inline||document.activeElement!==c.input)){
        const value=available?(inline&&field.precision!==null?current.toFixed(field.precision??2):String(current)):"";
        if(c.input.value!==value)c.input.value=value;
      }
      const allowed=typeof onEdit==="function"&&enabled()&&!c.busy;
      c.input.disabled=!allowed||!available||active;
      if(inline){
        c.input.hidden=c.input.disabled; if(main)main.hidden=!c.input.hidden;
        c.input.dataset.draft=String(c.dirty);c.input.style.width=Math.max(4,Math.min(20,c.input.value.length+2))+"ch";
      }
      c.apply.disabled=!allowed||(!available&&!active);
      c.apply.textContent=mode==="set"?"Set":active?"Release":"Override";
      c.apply.dataset.active=String(active);
    }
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
            node.dataset.type=propertyType(field.mid,field.key);node.title=TYPE_NAMES[node.dataset.type];
            const u=node.nextElementSibling;
            if(u)u.textContent=desc.design?.showUnits===false?"":unit(field.mid,field.key);
          }
        });
        element.querySelectorAll("[data-ndd-control]").forEach(host=>{
          const index=Number(host.dataset.nddControl),field=desc.items?.[index];
          if(field&&(!mid||field.mid===mid))refreshControl(host,field,index);
        });
      },
      render() {
        if(!alive)return;
        controls.clear();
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
            '<input class="ndd-reading-input" type="number" data-ndd-input="'+item.n+'" hidden disabled>'+
            '<span class="ndd-unit">'+esc(units)+'</span>'+'</div>'+
            '<div class="ndd-controls" data-ndd-control="'+item.n+'" hidden></div>'+'</div>';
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
        alive=false;controls.clear();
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
  NX.NDD={create,fresh,defaultPanel,validate,keys,bindings,reading,unit,formatted,label,editRequest,propertyType,controlMode,typeName:(mid,key)=>TYPE_NAMES[propertyType(mid,key)],prefix:"/frb/ndd/"};
})();


