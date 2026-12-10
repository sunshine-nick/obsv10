// ChartGen3 editor: RTDB bindings and a self-contained chart descriptor.
;(function () {
  const NX = (window.NX = window.NX || {});
  const V10=NX.chartV10, AL=V10.AL, EE=V10.EE, DB1=V10.db;
  NX.panels = NX.panels || {};
  const PREFIX = "/chartgen3/descriptors/";
  const COLORS = ["#ff7f0e","#17becf","#2ebd59","#e377c2","#bcbd22"];
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g,
    c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const num = (v, fallback) => v === "" || v == null ? fallback : (Number.isFinite(Number(v)) ? Number(v) : fallback);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const slug = name => String(name || "").trim().replace(/\s+/g,"_").replace(/[^a-zA-Z0-9_.-]/g,"_").slice(0,80);

  NX.panels.chartgen3_midp = {
    init(root) {
      let name = "", title = "", savedId = "";
      let series = [];
      let layout = {
        width:null, height:410, margin:{l:45,r:45,t:45,b:45}, rangeBar:"bottom",
        title:{show:true,x:0.2,y:1.05,xanchor:"left",yanchor:"top"},
        legend:{show:true,x:0.6,y:1.1,xanchor:"left",yanchor:"top"}
      };
      let appliedJson = null, timer = null;
      root.innerHTML =
        '<div class="cg3-hdr"><strong>ChartGen3</strong><div>' +
        '<button class="cg3-btn" id="cg3_save">Save chart</button></div></div>' +
        '<div class="cg3-muted" id="cg3_status" role="status" style="min-height:20px;margin:4px 0"></div>' +
        '<div style="height:calc(100% - 34px);overflow:auto;padding-right:6px">' +
        '<div class="cg3-card"><h4>Chart</h4><div id="cg3_identity"></div></div>' +
        '<div style="height:10px"></div>' +
        '<div class="cg3-card"><h4>Series and axes</h4><div class="cg3-muted">Select metrics on the left. Each series starts with its own axis.</div><div id="cg3_series"></div></div>' +
        '<div style="height:10px"></div><div class="cg3-card"><h4>Layout</h4><div id="cg3_layout"></div></div>' +
        '<div style="height:10px"></div><button class="cg3-btn" id="cg3_edit_toggle">Edit descriptor (advanced)</button>' +
        '<div id="cg3_editor" style="display:none"><div style="height:10px"></div><div class="cg3-card"><h4>Saved ChartGen3 descriptor</h4>' +
        '<div class="cg3-muted">This is the one saved descriptor. Data, layout and config are Plotly settings; bindings connect RTDB metrics to traces in data. Changing a visual control regenerates the JSON.</div>' +
        '<textarea id="cg3_json" spellcheck="false" style="width:100%;height:220px;box-sizing:border-box;background:#0b0f17;color:#e6eefb;font:12px monospace"></textarea>' +
        '<button class="cg3-btn" id="cg3_apply">Apply edits to preview</button></div></div></div>';
      const q = selector => root.querySelector(selector);
      const status = msg => { q("#cg3_status").textContent = msg; };
      let jsonDirty = false;
      const select = (id, values, chosen) =>
        '<select class="cg3-btn" id="' + id + '" style="width:100%">' +
        values.map(v => '<option value="' + esc(v) + '"' + (String(v) === String(chosen) ? " selected" : "") +
          '>' + esc(v) + '</option>').join("") + '</select>';
      const number = (id, value, step, min, max) =>
        '<input class="cg3-btn" type="number" id="' + id + '" value="' + esc(value == null ? "" : value) +
        '" step="' + step + '" min="' + min + '" max="' + max + '" style="width:100%;box-sizing:border-box">';
      const input = (id, value, type) =>
        '<input class="cg3-btn" id="' + id + '" type="' + (type || "text") +
        '" value="' + esc(value) + '" style="width:100%;box-sizing:border-box">';
      const cell = (label, control) =>
        '<label style="display:block;min-width:0"><span class="cg3-muted" style="display:block;margin-bottom:4px">' +
        label + '</span>' + control + '</label>';
      const row = (heading, controls) =>
        '<div style="overflow-x:auto;border-top:1px solid #263448;padding:8px 0">' +
        '<div style="display:grid;grid-template-columns:90px repeat(4,minmax(0,1fr));gap:8px;align-items:end;min-width:700px">' +
        '<strong style="align-self:center">' + heading + '</strong>' + controls.join("") + '</div></div>';

      function renderSeries() {
        const host = q("#cg3_series");
        host.innerHTML = series.map((s,i) => {
          const p = "cg3_s" + i + "_";
          const share = '<option value="own">Own axis</option>' +
            series.slice(0,i).map((previous,j) => '<option value="' + j + '"' +
              (s.share === j ? " selected" : "") + '>Share ' + esc(previous.name || previous.key) + '</option>').join("");
          return '<div style="border-top:1px solid #263448;padding:10px 0"><strong>' +
            esc(s.mid) + ' / ' + esc(s.key) + '</strong>' +
            row("Series",[
              cell("Name",input(p+"name",s.name)),
              cell("Color",input(p+"color",s.color,"color")),
              cell("Auto range",select(p+"auto",["yes","no"],s.autoRange ? "yes":"no"))
            ]) +
            row("Scale",[
              cell("Show",select(p+"visible",["yes","no"],s.visible ? "yes":"no")),
              cell("Axis",'<select class="cg3-btn" id="' + p + 'share" style="width:100%">' + share + '</select>'),
              cell("Side",select(p+"side",["left","right"],s.side))
            ]) +
            (s.autoRange
              ? '<div class="cg3-muted" style="margin:6px 0 0 90px">Range: Auto. Choose “no” above to set Min, Max, Position and Offset.</div>'
              : row("Range",[
                  cell("Min",number(p+"min",s.min,"any",-1000000,1000000)),
                  cell("Max",number(p+"max",s.max,"any",-1000000,1000000)),
                  cell("Position",number(p+"position",s.position,0.01,0,1)),
                  cell("Offset (px)",number(p+"shift",s.shift,1,-300,300))
                ])) + '</div>';
        }).join("") || '<div class="cg3-muted">Select RTDB metrics to begin.</div>';
        host.querySelectorAll("input,select").forEach(el =>
          el.addEventListener(el.type === "text" || el.type === "number" ? "input" : "change", () => {
            const autoChanged = el.id.endsWith("_auto");
            sync();
            if (autoChanged) renderSeries();
            changed();
          }));
      }

      function renderIdentity() {
        q("#cg3_identity").innerHTML = row("Chart",[
          cell("Descriptor name",input("cg3_name",name)),
          cell("Chart title",input("cg3_title",title))
        ]);
        q("#cg3_identity").querySelectorAll("input").forEach(el =>
          el.addEventListener("input", () => { sync(); changed(); }));
      }

      function renderLayout() {
        const t = layout.title, g = layout.legend, m = layout.margin;
        q("#cg3_layout").innerHTML =
          row("Size",[
            cell("Width (blank = auto)",number("cg3_width",layout.width,1,240,2000)),
            cell("Height (px)",number("cg3_height",layout.height,1,200,1200)),
            cell("Range buttons",select("cg3_rangebar",["top","bottom"],layout.rangeBar))
          ]) +
          row("Border",[
            cell("Top",number("cg3_mt",m.t,1,0,300)),
            cell("Left",number("cg3_ml",m.l,1,0,300)),
            cell("Bottom",number("cg3_mb",m.b,1,0,300)),
            cell("Right",number("cg3_mr",m.r,1,0,300))
          ]) +
          row("Title",[
            cell("Show",select("cg3_tshow",["yes","no"],t.show?"yes":"no")),
            cell("X",number("cg3_tx",t.x,0.01,-2,3)),
            cell("Y",number("cg3_ty",t.y,0.01,-2,3))
          ]) +
          row("Title anchor",[
            cell("X anchor",select("cg3_txa",["left","center","right"],t.xanchor)),
            cell("Y anchor",select("cg3_tya",["top","middle","bottom"],t.yanchor))
          ]) +
          row("Legend",[
            cell("Show",select("cg3_lshow",["yes","no"],g.show?"yes":"no")),
            cell("X",number("cg3_lx",g.x,0.01,-2,3)),
            cell("Y",number("cg3_ly",g.y,0.01,-2,3))
          ]) +
          row("Legend anchor",[
            cell("X anchor",select("cg3_lxa",["left","center","right"],g.xanchor)),
            cell("Y anchor",select("cg3_lya",["top","middle","bottom"],g.yanchor))
          ]);
        q("#cg3_layout").querySelectorAll("input,select").forEach(el =>
          el.addEventListener(el.type === "text" || el.type === "number" ? "input" : "change", () => {
            sync(); changed();
          }));
      }

      function sync() {
        const value = id => q("#" + id).value;
        name = value("cg3_name"); title = value("cg3_title");
        layout.width = value("cg3_width") === "" ? null : clamp(num(value("cg3_width"),700),240,2000);
        layout.height = clamp(num(value("cg3_height"),410),200,1200);
        layout.rangeBar = value("cg3_rangebar");
        for (const edge of ["l","r","t","b"])
          layout.margin[edge] = clamp(num(value("cg3_m"+edge),45),0,300);
        layout.title = {show:value("cg3_tshow")==="yes", x:num(value("cg3_tx"),0.2),
          y:num(value("cg3_ty"),1.05), xanchor:value("cg3_txa"), yanchor:value("cg3_tya")};
        layout.legend = {show:value("cg3_lshow")==="yes", x:num(value("cg3_lx"),0.6),
          y:num(value("cg3_ly"),1.1), xanchor:value("cg3_lxa"), yanchor:value("cg3_lya")};
        series.forEach((s,i) => {
          const p = "cg3_s" + i + "_";
          s.name = value(p+"name"); s.color = value(p+"color");
          s.autoRange = value(p+"auto")==="yes";
          s.share = value(p+"share")==="own" ? null : Number(value(p+"share"));
          s.side = value(p+"side"); s.visible = value(p+"visible")==="yes";
          if (q("#"+p+"min")) s.min = value(p+"min");
          if (q("#"+p+"max")) s.max = value(p+"max");
          if (q("#"+p+"position")) s.position = clamp(num(value(p+"position"),s.side==="right"?1:0),0,1);
          if (q("#"+p+"shift")) s.shift = clamp(num(value(p+"shift"),0),-300,300);
        });
      }

      function descriptor() {
        const axes = {};
        const plotted = series.map((s,i) => {
          let owner = s.share != null && s.share < i ? s.share : i;
          while (series[owner].share != null && series[owner].share < owner)
            owner = series[owner].share;
          const y = owner === 0 ? "y" : "y" + (owner+1);
          if (owner === i) {
            const axis = {side:s.side, anchor:"free", overlaying:i?"y":undefined,
              position:s.position, shift:s.shift, visible:s.visible,
              tickfont:{color:s.color}, title:{text:s.name || s.key,font:{color:s.color}},
              showgrid:i===0, gridcolor:"#263448", linecolor:s.color, tickcolor:s.color};
            const lo = num(s.min,null), hi = num(s.max,null);
            if (!s.autoRange && lo != null && hi != null && hi > lo) { axis.range=[lo,hi]; axis.autorange=false; }
            else axis.autorange=true;
            axes[y==="y"?"yaxis":"yaxis"+y.slice(1)] = axis;
          }
          return {mid:s.mid,key:s.key,y,plotly:{type:"scatter",mode:"lines",name:s.name || s.key,
            line:{color:s.color,width:2.5}}};
        });
        const plotlyLayout = {
          paper_bgcolor:"#101623",plot_bgcolor:"#0c1220",font:{color:"#e6eefb"},
          autosize:layout.width==null, height:layout.height, margin:{...layout.margin},
          xaxis:{type:"date",showgrid:true,gridcolor:"#263448",ticks:"outside"},
          title:{text:layout.title.show ? title : "",x:layout.title.x,y:layout.title.y,
            xanchor:layout.title.xanchor,yanchor:layout.title.yanchor,
            font:{size:16,color:"#e6eefb"}},
          showlegend:layout.legend.show,
          legend:{orientation:"h",x:layout.legend.x,y:layout.legend.y,xanchor:layout.legend.xanchor,
            yanchor:layout.legend.yanchor,font:{size:12,color:"#9fb3d8"}},
          ...axes
        };
        if (layout.width != null) plotlyLayout.width=layout.width;
        return NX.ChartGen3.composeDescriptor({kind:"timeseries",name,title,layout:plotlyLayout,
          toolbar:{position:layout.rangeBar},series:plotted});
      }

      function current() { return appliedJson || descriptor(); }
      function validate(doc) {
        if (!doc || doc.v !== 4 || !Array.isArray(doc.data) || !doc.layout || !Array.isArray(doc.bindings))
          throw Error("Expected a ChartGen descriptor with data, layout and bindings");
        return doc;
      }
      function changed() {
        appliedJson = null;
        jsonDirty = false;
        status("Unsaved changes — preview updates automatically");
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!series.length) return;
          const desc = descriptor();
          q("#cg3_json").value = JSON.stringify(desc,null,2);
          EE.emit("nx_chartgen3_generate",{desc,ts:Date.now()});
        },350);
      }
      function render() {
        renderIdentity(); renderSeries(); renderLayout();
        q("#cg3_json").value = JSON.stringify(current(),null,2);
        jsonDirty = false;
        status(savedId ? " Saved: " + savedId : "");
      }

      EE.on("nx_chartgen3_design", event => {
        const items = (event && event.items) || [];
        name=items.length ? items[0].mid + "-" + String(Date.now()).slice(-4) : "";
        title=items.length && items.every(item => item.mid === items[0].mid) ? items[0].mid : "";
        savedId=""; appliedJson=null;
        series = items.map((item,i) => ({
          mid:item.mid,key:item.key,name:item.key,color:COLORS[i%COLORS.length],
          side:i%2?"right":"left",visible:true,share:null,autoRange:true,min:0,max:100,
          position:i%2?1:0,shift:i<2?0:(i%2?50:-50)
        }));
        render(); changed();
      });
      EE.on("nx_chartgen3_recall", async event => {
        if (!event || !event.id || !event.id.startsWith(PREFIX)) return;
        let doc;try{doc=await DB1.get(event.id);}catch(e){status('Recall failed: '+e.message);return;}
        if (!doc || doc.v !== 4) return;
        try { validate(doc); } catch { return; }
        savedId=doc._id; name=doc.name || ""; title=doc.title || "";
        appliedJson=JSON.parse(JSON.stringify(doc));
        const pl=doc.layout || {};
        const pt=pl.title || {}, lg=pl.legend || {};
        layout={
          width:pl.width == null ? null : pl.width,
          height:pl.height || 410,
          rangeBar:doc.toolbar && doc.toolbar.position === "top" ? "top" : "bottom",
          margin:Object.assign({l:45,r:45,t:45,b:45},pl.margin || {}),
          title:{show:!!pt.text,x:pt.x == null ? 0.2 : pt.x,y:pt.y == null ? 1.05 : pt.y,
            xanchor:pt.xanchor || "left",yanchor:pt.yanchor || "top"},
          legend:{show:pl.showlegend !== false,x:lg.x == null ? 0.6 : lg.x,
            y:lg.y == null ? 1.1 : lg.y,xanchor:lg.xanchor || "left",yanchor:lg.yanchor || "top"}
        };
        const bound=(doc.bindings || []).map(b => ({...b,plotly:doc.data[b.trace] || {}}));
        series = bound.map((s,i) => ({
          mid:s.mid,key:s.key,name:s.plotly.name || s.key,
          color:s.plotly.line && s.plotly.line.color || COLORS[i%COLORS.length],
          side:(pl[s.plotly.yaxis === "y" ? "yaxis" : "yaxis" + String(s.plotly.yaxis || "y").slice(1)] || {}).side || "left",
          visible:(pl[s.plotly.yaxis === "y" ? "yaxis" : "yaxis" + String(s.plotly.yaxis || "y").slice(1)] || {}).visible !== false,
          share:bound.findIndex((other,j) => j < i && other.plotly.yaxis === s.plotly.yaxis),
          autoRange:true,min:0,max:100,position:0,shift:0
        }));
        series.forEach((s,i) => {
          if (s.share < 0) s.share=null;
          const y=bound[i].plotly.yaxis || "y";
          const prop=y === "y" ? "yaxis" : "yaxis" + String(y).slice(1);
          const axis=pl[prop] || {};
          s.autoRange=axis.autorange !== false;
          s.min=Array.isArray(axis.range) ? axis.range[0] : "";
          s.max=Array.isArray(axis.range) ? axis.range[1] : "";
          s.position=axis.position == null ? (s.side === "right" ? 1 : 0) : axis.position;
          s.shift=axis.shift || 0;
        });
        render();
        EE.emit("nx_chartgen3_generate",{desc:doc,ts:Date.now()});
      });
      q("#cg3_apply").onclick = () => {
        clearTimeout(timer);
        try {
          const doc = JSON.parse(q("#cg3_json").value);
          appliedJson=validate(doc);
          jsonDirty=false;
          status("Descriptor edits applied to preview; Save chart to store them");
          EE.emit("nx_chartgen3_generate",{desc:doc,ts:Date.now()});
        } catch (e) { status(" " + e.message); }
      };
      q("#cg3_edit_toggle").onclick = () => {
        const editor=q("#cg3_editor");
        const opening=editor.style.display==="none";
        editor.style.display=opening ? "block" : "none";
        q("#cg3_edit_toggle").textContent=opening ? "Close descriptor" : "Edit descriptor";
      };
      q("#cg3_json").oninput = () => {
        clearTimeout(timer);
        jsonDirty=true;
        status("Descriptor JSON changed — Save chart to store these edits");
      };
      q("#cg3_save").onclick = async () => {
        clearTimeout(timer);
        if (!series.length) { status("Select RTDB metrics first"); return; }
        if (!DB1) { status("Database unavailable"); return; }
        sync();
        let doc;
        try {
          doc=jsonDirty ? JSON.parse(q("#cg3_json").value) : JSON.parse(JSON.stringify(current()));
          validate(doc);
        } catch (e) { status("Descriptor JSON error: " + e.message); return; }
        const file=slug(doc.name || name || prompt("Descriptor name:",""));
        if (!file) { status("Enter a descriptor name before saving"); return; }
        doc.name=doc.name || name || file;
        doc._id=PREFIX+file; doc.ts=Date.now();
        const button=q("#cg3_save");
        button.disabled=true;
        status("Saving " + doc._id + " …");
        try {
          const stored=await DB1.put(doc._id,doc);
          savedId=doc._id;
          appliedJson=stored;
          jsonDirty=false;
          q("#cg3_json").value=JSON.stringify(stored,null,2);
          status(" Saved: " + savedId);
          EE.emit("nx_chartgen3_saved",{id:savedId,name:doc.name});
          EE.emit("db.tab.command",{action:"refresh"});
        } catch (e) { status(" Save failed: " + e.message); }
        finally { button.disabled=false; }
      };
      render();
    }
  };
})();
