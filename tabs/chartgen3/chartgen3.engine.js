// chartgen3.engine.js — Nexus ChartGen3 plotting engine (instanced)
// Purpose: render a ChartGen3 descriptor anywhere with full runtime behavior.

;(function(){
  const NX = (window.NX = window.NX || {});
  const shared=NX.ChartGen3||{registry:{},_nextId:1};
  NX.createChartEngine=function(V10){
  const AL=V10.AL, EE=V10.EE;
  const api={registry:shared.registry};


  const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);
  const isNum = (x) => Number.isFinite(Number(x));
  const clone = (o) => { try { return o ? JSON.parse(JSON.stringify(o)) : o; } catch { return o; } };
  const merge = (a,b) => {
    const out = isObj(a) ? clone(a) : {};
    if (!isObj(b)) return out;
    for (const k in b) out[k] = b[k];
    return out;
  };

  function mkRange(spanMs, endMs){
    return [endMs - spanMs, endMs];
  }

  function addTimeBar(host, inst, hideExtra){
    const bar = document.createElement("div");
    bar.style.display = "flex";
    bar.style.gap = "4px";
    bar.style.flexWrap = "wrap";
    
    let html = 
      '<button class="cg3-btn" data-min="60">1h</button>'+
      '<button class="cg3-btn" data-min="360">6h</button>'+
      '<button class="cg3-btn" data-min="720">12h</button>'+
      '<button class="cg3-btn" data-min="1440">24h</button>'+
      '<button class="cg3-btn" data-min="4320">3d</button>'+
      '<button class="cg3-btn" data-min="10080">7d</button>'+
      '<button class="cg3-btn" data-min="43200">30d</button>'+
      '<button class="cg3-btn" data-min="0">All</button>';

    if (!hideExtra) {
      html += 
        '<button class="cg3-btn" data-act="export">Export</button>'+
        '<button class="cg3-btn" data-act="image">Image</button>';
    }
    
    bar.innerHTML = html;
    if(inst.chartKind!=="timeseries")for(const b of bar.querySelectorAll("[data-min]"))b.remove();

    bar.onclick = (e) => {
      const b = e.target;
      if (!b || b.tagName !== "BUTTON") return;

      if (b.dataset.min) {
        const mins = Number(b.dataset.min);
        if (mins >= 0) inst.rescale(mins);
        return;
      }

      if (b.dataset.act === "export" || b.dataset.act === "image") {
        inst.export_png();
        return;
      }

    };

    if(bar.childElementCount)host.appendChild(bar);
    return bar;
  }

  function autoscale_barfix_axis(inst, mid){
    if (!inst || !inst.bf || !inst.bf[mid]) return;

    let maxv = 0;
    let yid = null;

    const km = inst.bf[mid];
    for (const key in km) {
      const v = V10.value(mid,key);
      if (Number.isFinite(v) && v > maxv) maxv = v;

      if (!yid) {
        const idx = km[key].idx;
        const tr = inst.data[idx];
        yid = tr && tr.yaxis ? String(tr.yaxis) : "y";
      }
    }

    if (!yid || maxv <= 0) return;

    let top = Math.ceil(maxv * 1.15);
    if (top < 10) top = 10;

    inst._bf_ylim = inst._bf_ylim || {};
    const prev = inst._bf_ylim[yid] || 0;
    if (prev && Math.abs(top - prev) / prev < 0.05) return;
    inst._bf_ylim[yid] = top;

    const prop = (yid === "y") ? "yaxis" : ("yaxis" + yid.slice(1));
    const o = {};
    o[prop] = Object.assign({}, inst.layout[prop] || {}, { range:[0, top], autorange:false });

    try { Plotly.relayout(inst.div, o); } catch {}
  }

  function mk_bar(inst, mid, key){
    const b = inst.bf && inst.bf[mid] ? inst.bf[mid][key] : null;
    if (!b) return;

    const v = V10.value(mid,key);
    if (!Number.isFinite(v)) return;

    const endMs = inst.endMs || Date.now();
    inst.endMs = endMs;

    const spanMs = inst.viewMins > 0 ? inst.viewMins : 60 * 60 * 1000;
    const startMs = endMs - spanMs;

    const cfg = b.cfg || {};
    const step_pct = Number(cfg.step_pct || 10);
    const gap_pct  = Number(cfg.gap_pct  || 1);
    const off_pct  = Number(cfg.offset_pct || 5);

    const gap  = spanMs * (gap_pct  / 100);
    const step = spanMs * (step_pct / 100);
    const base = spanMs * (off_pct  / 100);

    const sn = Number(b.sn || 1);
    const offs = base + (sn - 1) * (step + gap);
    const x0 = Math.floor(endMs - offs);

    try {
      const tr = inst.data[b.idx];
      tr.line = tr.line || {};
      if (b.color) tr.line.color = b.color;
      if (isNum(b.width)) tr.line.width = Number(b.width);

      const label = tr.name || key;
      Plotly.restyle(inst.div, {
        x: [[x0, x0]],
        y: [[0, v]],
        text: [[label, ""]],
        mode: "lines+text",
        textposition: "top center"
      }, [b.idx]);

      Plotly.relayout(inst.div, { xaxis: Object.assign({}, inst.layout.xaxis || {}, { type:"date", range:[startMs, endMs], autorange:false, showline:true, ticks:"outside" }) });
    } catch {}
  }

  function redraw_barfix_all(inst){
    if (!inst || !inst.bf) return;
    if (!inst.endMs) inst.endMs = Date.now();

    for (const mid in inst.bf) {
      const km = inst.bf[mid];
      for (const key in km) mk_bar(inst, mid, key);
      autoscale_barfix_axis(inst, mid);
    }
  }

  function applyView(inst){
    if (!inst || inst.chartKind!=='timeseries') return;
    const endMs = inst.endMs || Date.now();
    const first=Math.min(...Object.values(inst.first).flatMap(rows=>Object.values(rows)));
    const r = inst.viewMins===0?[Number.isFinite(first)&&first<endMs?first:endMs-60000,endMs]:mkRange(inst.viewMins,endMs);
    try {
      Plotly.relayout(inst.div, { xaxis: Object.assign({}, inst.layout.xaxis || {}, { type:"date", range:r, autorange:false, showline:true, ticks:"outside" }) });
    } catch {}
  }

  // Keep the digital lane at the baseline and cap its height in CSS pixels.
  // The full div height bounds the plot area, so margins only shorten a blip.
  // This is a rendering rule; samples remain unmodified Boolean-derived 0/1 data.
  function sizeBooleanBlips(inst,render){
    const axes=new Set();
    for(const trace of inst.data||[]){
      if(trace.type==="bar"&&trace.meta?.booleanBlip===true)
        axes.add("yaxis"+(trace.yaxis||"y").slice(1));
    }
    if(!axes.size)return false;
    const height=inst.div.clientHeight||768,top=Math.max(1.08,height/32);
    const updates={};
    for(const key of axes){
      const axis=inst.layout[key];
      if(!axis||axis.range?.[1]===top)continue;
      axis.range=[0,top];axis.autorange=false;
      updates[key+".range"]=axis.range.slice();
      updates[key+".autorange"]=false;
    }
    if(render&&Object.keys(updates).length){
      try{Promise.resolve(Plotly.relayout(inst.div,updates)).catch(console.error);}catch(error){console.error(error);}
    }
    return true;
  }

  // One descriptor: standard Plotly groups and OBS bindings at the top level.
  api.composeDescriptor = function(desc) {
    const data = (Array.isArray(desc.series) ? desc.series : []).map(s => {
      const trace = clone(s.plotly) || {};
      trace.type = trace.type || "scatter";
      if(trace.type==="scatter")trace.mode = trace.mode || "lines";
      trace.name = trace.name || s.key;
      trace.yaxis = s.y || "y";
      trace.x = [];
      trace.y = [];
      return trace;
    });
    return {
      v:4, kind:(()=>{const mode=V10.chartMode((desc.series||[]).map(s=>V10.timebase(s.mid,s.timebase)));return mode==="history"?"timeseries":mode;})(), name:desc.name, title:desc.title,
      data,layout:clone(desc.layout) || {},
      config:{displayModeBar:false,responsive:true},
      bindings:(desc.series || []).map((s,trace) => ({mid:s.mid,key:s.key,trace,timebase:V10.timebase(s.mid,s.timebase)})),
      toolbar:clone(desc.toolbar) || {position:"bottom"}
    };
  };

  // L→R profiles retain their absolute timestamps; labels use browser local time.
  function profileX(p){return p.x.slice();}
  function profileAxis(inst){
    let start=Infinity,end=-Infinity;
    for(const mid of Object.keys(inst.profiles)){
      const p=V10.seriesData(mid);
      if(!p?.x?.length)continue;
      const interval=p.interval;
      start=Math.min(start,p.x[0]);
      end=Math.max(end,p.x[p.x.length-1]+interval);
    }
    const valid=Number.isFinite(start)&&Number.isFinite(end)&&end>start;
    const axis={...inst.layout.xaxis,type:inst.chartKind==='series'?'linear':'date',autorange:!valid};
    for(const k of ['tickvals','ticktext','tickmode','dtick','tick0','range','tickformatstops'])delete axis[k];
    if(inst.chartKind==='series'){
      axis.autorange=true;axis.tickmode='auto';axis.title={text:'Index'};return axis;
    }
    if(valid){
      const hours=(end-start)/3600000,step=(hours>48?24:hours>12?4:hours>4?1:hours>1?.5:.25)*3600000;
      const ticks=[];for(let t=start;t<=end;t+=step)ticks.push(t);
      if(ticks[ticks.length-1]!==end)ticks.push(end);
      const fmt=new Intl.DateTimeFormat(undefined,{hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
      const date=new Intl.DateTimeFormat(undefined,{day:'2-digit',month:'short',year:'numeric'});
      axis.range=[start,end];axis.tickmode='array';axis.tickvals=ticks;
      axis.ticktext=ticks.map((t,i)=>fmt.format(t)+((i===0||i===ticks.length-1)?'<br>'+date.format(t):''));
    }
    return axis;
  }

  function buildPlot4(inst, desc) {
    if (!Array.isArray(desc.data) || !isObj(desc.layout)) return false;
    inst.data = clone(desc.data);
    inst.layout = clone(desc.layout);
    inst.config = merge({displayModeBar:false,responsive:true}, desc.config);
    inst.map = Object.create(null);
    inst.last = Object.create(null);
    inst.first = Object.create(null);
    inst.clock = Object.create(null);
    inst.historyHead = Object.create(null);
    inst.mids = Object.create(null);
    inst.bf = Object.create(null);
    inst.profiles = Object.create(null);
    const bindings=Array.isArray(desc.bindings)?desc.bindings:[];
    const modes=new Set(bindings.map(b=>{
      return V10.timebase(b.mid,b.timebase);
    }));
    const mode=V10.chartMode(modes);if(!mode)return false;
    inst.chartKind=mode==='history'?'timeseries':mode;
    for (const binding of bindings) {
      if (!binding || !binding.mid || !binding.key ||
          !Number.isInteger(binding.trace) || binding.trace < 0 || binding.trace >= inst.data.length)
        continue;
      const mid = String(binding.mid), key = String(binding.key);
      if(V10.timebase(mid,binding.timebase)!=='history'){
        inst.profiles[mid]=inst.profiles[mid]||[];inst.profiles[mid].push(binding.trace);inst.mids[mid]=1;
        const p=V10.seriesData(mid);if(p){inst.data[binding.trace].x=profileX(p);inst.data[binding.trace].y=p.y;}
        continue;
      }
      inst.map[mid] = inst.map[mid] || Object.create(null);
      inst.last[mid] = inst.last[mid] || Object.create(null);
      inst.first[mid] = inst.first[mid] || Object.create(null);
      inst.map[mid][key] = binding.trace;
      if(inst.data[binding.trace].type==="scatter"||inst.data[binding.trace].type==="scattergl")inst.data[binding.trace].connectgaps=false;
      inst.last[mid][key] = 0;
      inst.mids[mid] = 1;
    }
    if(inst.chartKind!=='timeseries')inst.layout.xaxis=profileAxis(inst);
    return inst.data.length > 0;
  }

  function buildPlot(inst, desc){
    return !!(desc && desc.v === 4 && buildPlot4(inst, desc));
  }

  function requestHistory(inst, mid){
    if (!inst.alive || inst._loading[mid]!=="waiting" || !AL[mid]?.dv_local) return;
    // A FAST-only MID has no history response yet. Display its current
    // value immediately rather than waiting forever for a non-existent pull.
    const doc=AL[mid];
    if(doc.blast===0&&!doc.history_nl?.older?.blast){
      delete inst._loading[mid];onDrdy(inst,mid);return;
    }
    inst._loading[mid]="requested";
    if(EE.emit(mid+".ghist")===false)inst._loading[mid]="waiting";
  }

  function bindMidOnce(inst, mid){
    if (inst._bound[mid]) return;
    const registered = [];
    const bind = (name, reaction) => {
      EE.on(name, reaction);
      registered.push([name, reaction]);
    };
    bind(mid+".drdy",()=>{
      if(!inst.alive)return;
      if(inst._loading[mid]==="waiting")requestHistory(inst,mid);
      else if(!inst._loading[mid])onDrdy(inst,mid);
    });
    bind(mid+".d1rdy",()=>requestHistory(inst,mid));
    bind(mid+".ghrdy",payload=>{
      if(!inst.alive||inst._loading[mid]!=="requested")return;
      const doc=AL[mid];
      inst.historyHead[mid]=doc?.bhead;
      inst.clock[mid]={period:V10.historyCadence(payload,mid),last:0,deltas:[]};
      onGhrdy(inst,mid,V10.historyRows(payload,Object.keys(inst.map[mid]),mid));
      delete inst._loading[mid];onDrdy(inst,mid);
    });
    bind("obs.live.reset",()=>{if(inst.alive)inst.destroy();});
    inst._bound[mid] = 1;
    inst._unsub.push(() => {
      for (const [name, reaction] of registered) EE.off(name, reaction);
    });
  }

  function onGhrdy(inst, mid, payload){
    // A pull replaces the trace, never appends overlapping B/A samples.
    const rows = Array.isArray(payload) ? payload : null;
    if (!rows || !inst.map[mid]) return;

    const idxs = [];
    const xs = [];
    const ys = [];
    let endMs = 0;

    for (let i=0; i<rows.length; i++){
      const t = rows[i];
      if (!t) continue;
      const key = t.name;
      if (!key) continue;
      const idx = inst.map[mid][key];
      if (idx === undefined) continue;
      if (!Array.isArray(t.x) || !Array.isArray(t.y)) continue;

      const times = t.x;
      const lx = times.length ? times[times.length - 1] : 0;
      inst.last[mid][key]=0;
      if(times.length)inst.first[mid][key]=times[0];else delete inst.first[mid][key];
      if (Number.isFinite(lx) && lx > 0) {
        inst.last[mid][key] = Math.floor(lx);
        inst.clock[mid].last=Math.max(inst.clock[mid].last,lx);
        if (lx > endMs) endMs = lx;
      }

      if (inst.bf[mid] && inst.bf[mid][key]) {
        const x0 = Date.now();
        idxs.push(idx);
        xs.push([x0, x0]);
        ys.push([0, 0]);
      } else {
        idxs.push(idx);
        xs.push(times);
        ys.push(t.y);
      }
    }

    if (!idxs.length) return;

    try { Plotly.restyle(inst.div, { x: xs, y: ys }, idxs); } catch {}

    if (endMs > inst.endMs) inst.endMs = endMs;
    applyView(inst);
    redraw_barfix_all(inst);
  }

  function onDrdy(inst, mid){
    if(!inst)return;
    if(inst.profiles[mid]){
      const p=V10.seriesData(mid)||{x:[],y:[]};
      const indices=inst.profiles[mid];
      const x=profileX(p);
      for(const i of indices){inst.data[i].x=x.slice();inst.data[i].y=p.y.slice();}
      if(inst.chartKind!=='timeseries'){
        const axis=profileAxis(inst);
        if(JSON.stringify(axis)!==JSON.stringify(inst.layout.xaxis)){inst.layout.xaxis=axis;try{Plotly.relayout(inst.div,{xaxis:axis});}catch(e){console.error(e);}}
      }
      try{Promise.resolve(Plotly.restyle(inst.div,{x:indices.map(()=>x),y:indices.map(()=>p.y)},indices)).catch(console.error);}catch(e){console.error(e);}
    }
    if (!inst.map[mid]) return;

    const doc=AL[mid];
    if(!doc)return;
    // Once a ring is full its head moves on every stored normal sample.
    // Re-pull the LOCAL CORE history so fine samples age into the coarse
    // view instead of accumulating forever as live Plotly points.
    if(doc.bwrap&&inst.historyHead[mid]!==doc.bhead){
      inst._loading[mid]="waiting";requestHistory(inst,mid);return;
    }
    const keys = Object.keys(inst.map[mid]);

    const idxs = [];
    const xs = [];
    const ys = [];

    const nowMs=V10.timeMs(doc.last_ts);
    if(!Number.isFinite(nowMs))return;
    const clock=inst.clock[mid]||(inst.clock[mid]={period:0,last:0,deltas:[]});
    const delta=clock.last?nowMs-clock.last:0;
    const gap=delta>0&&clock.period>0&&delta>clock.period*1.75;
    if(delta>0){
      clock.deltas.push(delta);if(clock.deltas.length>8)clock.deltas.shift();
      const observed=V10.cadence(clock.deltas);if(observed)clock.period=observed;
      clock.last=nowMs;
    }else if(!clock.last)clock.last=nowMs;
    
    if (!inst.endMs || nowMs > inst.endMs) inst.endMs = nowMs;

    for (let i=0; i<keys.length; i++){
      const key = keys[i];
      if (inst.map[mid][key] === undefined) continue;
      const idx = inst.map[mid][key];

      if (inst.bf[mid] && inst.bf[mid][key]) continue;

      const raw=V10.value(mid,key);
      const v=Number.isFinite(raw)?raw:null;

      const lastTs = inst.last[mid] && inst.last[mid][key];
      if (Number.isFinite(lastTs) && nowMs <= lastTs) continue;

      inst.last[mid][key] = nowMs;
      if(!Number.isFinite(inst.first[mid][key]))inst.first[mid][key]=nowMs;

      idxs.push(idx);
      const trace=inst.data[idx],line=trace.type==="scatter"||trace.type==="scattergl";
      if(gap&&line&&lastTs>0&&v!==null){
        xs.push([lastTs+(nowMs-lastTs)/2,nowMs]);ys.push([null,v]);
      }else{xs.push([nowMs]);ys.push([v]);}
    }

    if (!idxs.length && !inst._liveSkipped) {
      console.info("[ChartGen3] live event has no plot samples", mid,
        { keys, mapped: Object.keys(inst.map[mid]), ts: AL[mid].last_ts });
      inst._liveSkipped = true;
    }

    if (idxs.length) {
      if (!inst._liveSeen) inst._liveSeen = Object.create(null);
      if (!inst._liveSeen[mid]) {
        console.info("[ChartGen3] first live sample", mid,
          { keys: idxs.map(index => inst.data[index].name), ts: nowMs, values: ys.map(row => row[0]) });
        inst._liveSeen[mid] = true;
      }
      try {
        Promise.resolve(Plotly.extendTraces(inst.div, { x: xs, y: ys }, idxs))
          .catch(error => console.error("[ChartGen3] live trace update failed", mid, error));
      } catch (error) {
        console.error("[ChartGen3] live trace update failed", mid, error);
      }
    }

    applyView(inst);

    if (inst.bf && inst.bf[mid]) {
      for (const key in inst.bf[mid]) mk_bar(inst, mid, key);
      autoscale_barfix_axis(inst, mid);
    }
  }

  api.create = function(opt){
    opt = opt || {};
    const div = opt.div;
    const barDiv = opt.barDiv || null;
    const desc = opt.desc;
    const hideExtra = opt.hideExtraButtons || false;
    const log = opt.onlog || function(){};

    const inst = {
      alive: true,
      div,
      barDiv,
      desc,
      viewMins: 60 * 60 * 1000, 
      endMs: 0,
      data: null,
      layout: null,
      map: null,
      last: null,
      mids: null,
      bf: null,
      _bound: Object.create(null),
      _loading: Object.create(null),
      _unsub: [],
      _bf_ylim: Object.create(null),
      _barEl: null,
      id: "cg3_" + (shared._nextId++),
      title: (desc && desc.title) ? String(desc.title) : "",
      _register: function(){
        shared.registry[this.id] = {
          id: this.id,
          title: this.title || this.id,
          desc_id: (this.desc && this.desc._id) ? this.desc._id : "",
          export_image: () => this.export_png()
        };
      },
      _unregister: function(){
        if (shared.registry[this.id]) delete shared.registry[this.id];
      },
      rescale: function(mins){
        if (!this.alive||this.chartKind!=='timeseries') return;
        this.viewMins = Number(mins ?? 60) * 60 * 1000;
        applyView(this);
        redraw_barfix_all(this);
      },
      export_png: function(){
        if (!this.alive) return;
        try { Plotly.downloadImage(this.div, { format:"png", filename:"chart" }); } catch {}
      },
      destroy: function(){
        this.alive = false;
        for (const unsubscribe of this._unsub) unsubscribe();
        this._unsub.length = 0;
        this._blipObserver?.disconnect();
        this._unregister();
        try { if (this._barEl && this._barEl.parentNode) this._barEl.parentNode.removeChild(this._barEl); } catch {}
        try { Plotly.purge(this.div); } catch {}
      }
    };

    if (!inst.title) inst.title = inst.id;

    if (!div || !window.Plotly) {
      log("[ChartGen3] missing div or Plotly");
      inst.alive = false;
      return inst;
    }

    (async function(){
      const ok = await buildPlot(inst, desc || {});
      if (!inst.alive) return;
      if (!ok) {
        div.innerHTML = '<div style="color:#9fb3d8;padding:10px">No series in descriptor</div>';
        return;
      }

      const hasBlips=sizeBooleanBlips(inst,false);
      const config = inst.config || { displayModeBar:false, responsive:true };
      if (typeof opt.oncomposed === "function") {
        try {
          opt.oncomposed({
            data: clone(inst.data),
            layout: clone(inst.layout),
            config: clone(config)
          });
        } catch (e) {
          log("[ChartGen3] composed-output callback error", e);
        }
      }
      try {
        await Plotly.react(div, inst.data, inst.layout, config);
        if (!inst.alive) return;
        try { Plotly.Plots.resize(div); } catch {}
      } catch (e) {
        log("[ChartGen3] Plotly.react error", e);
        return;
      }

      if(hasBlips&&typeof ResizeObserver==="function"){
        inst._blipObserver=new ResizeObserver(()=>{if(inst.alive)sizeBooleanBlips(inst,true);});
        inst._blipObserver.observe(div);
      }

      inst._register();

      if (barDiv && Object.keys(inst.mids).length) {
        barDiv.innerHTML = "";
        inst._barEl = addTimeBar(barDiv, inst, hideExtra);
      }

      try {
        for (const mid in inst.mids) bindMidOnce(inst, mid);
      } catch (error) {
        inst.destroy();
        log("CORE chart registration failed", error);
        return;
      }
      for (const mid in inst.mids) {
        if(inst.profiles[mid])onDrdy(inst,mid);
        if(!inst.map[mid])continue;
        inst._loading[mid]="waiting";
        requestHistory(inst,mid);
      }

    })();

    return inst;
  };

  return api;
  };
  NX.ChartGen3=NX.createChartEngine(NX.chartV10);
  Object.defineProperty(NX.ChartGen3,"_nextId",{get:()=>shared._nextId,set:v=>{shared._nextId=v;}});
})();

