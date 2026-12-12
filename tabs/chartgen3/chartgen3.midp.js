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
      let popupKind="", presetEpoch=0, presetBusy=false;
      const PRESETS="/OBS/ChartGen3/";
      const copy=v=>JSON.parse(JSON.stringify(v));
      const kinds=["series","yaxis","layout"];
      const presets={series:[],yaxis:[],layout:[]};let layoutPreset="",popupIndex=0,loaded=false;
      root.innerHTML =
        '<div class="cg3-hdr"><strong>ChartGen3</strong><div>' +
        '<button class="cg3-btn" id="cg3_save">Save chart</button></div></div>' +
        '<div class="cg3-muted" id="cg3_status" role="status" style="min-height:20px;margin:4px 0"></div>' +
        '<div style="height:calc(100% - 34px);overflow:auto;padding-right:6px">' +
        '<style>.cg3-section{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:8px 0}.cg3-section select{flex:1;min-width:max(100px,7em)}.cg3-edit-popup{position:absolute;z-index:20;left:195px;top:15px;width:min(560px,calc(100% - 210px));max-height:calc(100% - 30px);overflow:auto;background:var(--bg2);color:#fff;border:1px solid var(--border);border-radius:10px;padding:14px;box-shadow:0 12px 35px #0009;box-sizing:border-box}.cg3-edit-popup[hidden],.cg3-editor-body[hidden]{display:none!important}.cg3-edit-popup input,.cg3-edit-popup select{min-width:0}.cg3-preset-name{flex:1;min-width:max(100px,7em)}</style>' +
        '<div class="cg3-card"><h4>Chart</h4><div id="cg3_identity"></div></div>' +
        '<style>.cg3-mid-list{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr) 2em minmax(0,1fr) 2em;column-gap:5px;row-gap:8px;align-items:center;font-size:1em}.cg3-mid-list select,.cg3-compact select,.cg3-compact input{width:100%;min-width:0;background:var(--bg);color:#fff;border:1px solid var(--border);border-radius:4px;padding:5px 6px;font:inherit}.cg3-mid-list button,.cg3-compact button{background:var(--active);color:#fff;border:1px solid var(--border);border-radius:4px;padding:5px 4px;cursor:pointer}.cg3-mid-list .metric{color:#ffae72;min-width:0;overflow-wrap:anywhere;line-height:1.35}.cg3-mid-list .head{color:#fff;font-size:1em;font-weight:700;padding-bottom:4px}.cg3-compact .cg3-btn{background:var(--active);border-color:var(--border);color:#fff;padding:4px 7px}.cg3-compact .cg3-btn:hover,.cg3-mid-list button:hover{border-color:#e87932}</style>' +
        '<div style="height:10px"></div><div class="cg3-card"><h4>Series</h4><div class="cg3-mid-list" id="cg3_rows"></div></div>' +
        '<div style="height:10px"></div><div class="cg3-card"><h4>Layout</h4><div style="display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:center"><select id="cg3_pick_layout" aria-label="Layout definition"></select><button data-edit="layout">Edit</button></div><div class="cg3-muted" id="cg3_summary_layout" style="margin-top:8px"></div></div>' +
        '<div style="height:10px"></div><button class="cg3-btn" id="cg3_edit_toggle">Edit descriptor (advanced)</button>' +
        '<div id="cg3_editor" style="display:none"><div style="height:10px"></div><div class="cg3-card"><h4>Saved ChartGen3 descriptor</h4>' +
        '<div class="cg3-muted">The saved v4 descriptor remains self-contained. Editing visual controls regenerates the JSON.</div>' +
        '<textarea id="cg3_json" spellcheck="false" style="width:100%;height:220px;box-sizing:border-box;background:var(--bg);color:#fff;font:var(--fs_mono) monospace"></textarea>' +
        '<button class="cg3-btn" id="cg3_apply">Apply edits to preview</button></div></div></div>' +
        '<div class="cg3-edit-popup" id="cg3_popup" hidden><div class="cg3-hdr"><strong id="cg3_popup_title"></strong><button class="cg3-btn" id="cg3_popup_close">Close</button></div>' +
        '<div class="cg3-section"><label for="cg3_target">Target</label><select class="cg3-btn" id="cg3_target"></select></div>' +
        '<div class="cg3-section"><input class="cg3-btn cg3-preset-name" id="cg3_preset_name" placeholder="Metric type — description"><button class="cg3-btn" id="cg3_preset_save">Save definition</button></div>' +
        '<div class="cg3-muted" id="cg3_preset_status" role="status"></div>' +
        '<div class="cg3-editor-body" id="cg3_series"></div><div class="cg3-editor-body" id="cg3_axes"></div><div class="cg3-editor-body" id="cg3_layout"></div></div>';
      const q = selector => root.querySelector(selector);
      root.classList.add("cg3-compact");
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
        '<div style="overflow-x:auto;border-top:1px solid var(--border);padding:8px 0">' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(115px,1fr));gap:8px;align-items:end;min-width:0">' +
        '<strong style="align-self:center">' + heading + '</strong>' + controls.join("") + '</div></div>';

      function axisOwner(i) {
        while(series[i] && series[i].share!=null && series[i].share<i) i=series[i].share;
        return i;
      }
      function renderSeries() {
        const host=q("#cg3_series"), axes=q("#cg3_axes");
        const axisRow=(heading,controls,extra="")=>
          '<div class="cg3-axis-row"><strong>'+heading+'</strong><div class="cg3-axis-fields">'+controls.join("")+extra+'</div></div>';
        host.innerHTML=series.map((s,i)=>{
          const p="cg3_s"+i+"_";
          const share='<option value="own">Own axis</option>'+series.slice(0,i).map((previous,j)=>'<option value="'+j+'"'+(s.share===j?" selected":"")+'>Share '+esc(previous.name||previous.key)+'</option>').join("");
          return '<div data-mid="'+esc(s.mid)+'" data-series-index="'+i+'" style="padding:4px 0">'+
            axisRow("Series",[
              cell("Name",input(p+"name",s.name)),
              cell("Colour",input(p+"color",s.color,"color"))
            ])+
            axisRow("Line",[
              cell("Width",number(p+"lineWidth",s.lineWidth??2.5,0.5,0,20)),
              cell("Style",select(p+"dash",["solid","dot","dash","longdash","dashdot","longdashdot"],s.dash||"solid"))
            ])+
            axisRow("Fill",[
              cell("Style",select(p+"fill",["none","tozeroy","tonexty"],s.fill||"none")),
              cell("Fill colour",input(p+"fillColor",s.fillColor||"")),
              cell("Opacity",number(p+"opacity",s.opacity??1,0.05,0,1))
            ])+
            axisRow("Axis",[
              cell("Preferred side",select(p+"preferredSide",["left","right"],s.preferredSide||s.side)),
              cell("Axis",'<select class="cg3-btn" id="'+p+'share" style="width:100%">'+share+'</select>')
            ])+'</div>';
        }).join("")||'<div class="cg3-muted">Select RTDB metrics to begin.</div>';
        axes.innerHTML='<style>.cg3-axis-row{display:grid;grid-template-columns:minmax(104px,7em) minmax(0,1fr);gap:10px;align-items:start;padding:9px 0;border-top:1px solid var(--border)}.cg3-axis-row>strong{color:#fff;font-size:1.1em;padding-top:21px;white-space:nowrap}.cg3-axis-fields,.cg3-axis-range{display:flex;flex-wrap:wrap;gap:6px;align-items:end;min-width:0}.cg3-axis-fields>label,.cg3-axis-range>label{flex:0 0 auto;width:max-content;max-width:100%;min-width:0;font-size:.85em}.cg3-axis-fields>label:has(input[id$="_axisTitle"]),.cg3-axis-fields>label:has(input[id$="_name"]){width:max(120px,8em)}.cg3-axis-fields>label:has(input[id$="_fillColor"]){width:max(100px,7em)}.cg3-axis-fields>label:has(select[id$="_dash"]),.cg3-axis-fields>label:has(select[id$="_fill"]),.cg3-axis-fields>label:has(select[id$="_preferredSide"]){width:max(100px,7em)}.cg3-axis-fields>label:has(select[id$="_share"]){width:max(145px,10em)}.cg3-axis-fields>label:has(input[type=color]){width:64px}.cg3-axis-fields>label:has(select){width:max(72px,5em)}.cg3-axis-fields>label:has(select[id$="_dash"]),.cg3-axis-fields>label:has(select[id$="_fill"]),.cg3-axis-fields>label:has(select[id$="_preferredSide"]){width:max(100px,7em)}.cg3-axis-fields>label:has(select[id$="_share"]){width:max(145px,10em)}.cg3-axis-fields>label:has(select[id$="_auto"]){width:max(76px,5.5em)}.cg3-axis-fields>label:has(input[type=number]),.cg3-axis-range>label:has(input[type=number]){width:max(76px,5.5em)}.cg3-axis-fields label span{color:#fff;font-size:1em;white-space:normal}.cg3-axis-fields input,.cg3-axis-fields select{min-height:28px;height:auto;padding:3px 5px;font-size:1em;box-sizing:border-box;max-width:100%}.cg3-axis-fields input[type=color]{padding:3px}.cg3-axis-range{flex:0 1 auto}.cg3-axis-range[hidden]{display:none!important}.cg3-axis-range>label{flex:0 0 max(76px,5.5em);max-width:100%}</style>'+ (series.map((s,i)=>{
          const p="cg3_s"+i+"_";
          return '<div data-axis="'+i+'" style="padding:4px 0">'+
            axisRow("Axis",[
              cell("Title",input(p+"axisTitle",s.axisTitle??s.name)),
              cell("Colour",input(p+"axisColor",s.axisColor||s.color,"color")),
              cell("Show",select(p+"visible",["yes","no"],s.visible?"yes":"no"))
            ])+
            axisRow("Axis side",[
              cell("Side",select(p+"side",["left","right"],s.side))
            ])+
            axisRow("Axis position",[
              cell("Position",number(p+"position",s.position,0.01,0,1)),
              cell("Offset (px)",number(p+"shift",s.shift,1,-300,300))
            ])+
            axisRow("Scale",[
              cell("Auto range",select(p+"auto",["yes","no"],s.autoRange?"yes":"no"))
            ],'<div class="cg3-axis-range" id="'+p+'range_fields"'+(s.autoRange?' hidden':'')+'>'+
              cell("Min",number(p+"min",s.min,"any",-1e12,1e12))+
              cell("Max",number(p+"max",s.max,"any",-1e12,1e12))+
              cell("Tick interval",number(p+"dtick",s.dtick??"","any",0,1e12))+'</div>')+
            axisRow("Style",[
              cell("Grid",select(p+"grid",["yes","no"],(s.grid??i===0)?"yes":"no")),
              cell("Grid colour",input(p+"gridColor",s.gridColor||"#263448","color")),
              cell("Axis line",select(p+"showline",["yes","no"],s.showline===false?"no":"yes")),
              cell("Line width",number(p+"axisWidth",s.axisWidth??1,1,1,10))
            ])+'</div>';
        }).join("")||'<div class="cg3-muted">Select RTDB metrics to begin.</div>');
        [host,axes].forEach(el=>el.querySelectorAll("input,select").forEach(control=>
          control.addEventListener(control.type==="text"||control.type==="number"?"input":"change",()=>{
            const i=Number(control.id.match(/^cg3_s(\d+)_/)?.[1]);
            if(control.id.endsWith("_side")&&Number.isInteger(i)){
              q("#cg3_s"+i+"_position").value=control.value==="right"?1:0;
            }
            if(control.id.endsWith("_auto")&&Number.isInteger(i)){
              q("#cg3_s"+i+"_range_fields").hidden=control.value==="yes";
            }
            sync();
            if(control.id.endsWith("_share")){series[i].axisPreset="";refreshTargets();}
            if(popupKind==="yaxis"){const owner=axisOwner(i);series.forEach((v,j)=>{if(j!==owner&&axisOwner(j)===owner)Object.assign(v,properties(series[owner],fieldsAxis));});}
            changed();
          })));
        refreshTargets();
      }

      function renderIdentity() {
        q("#cg3_identity").innerHTML = '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">'+cell("Name",input("cg3_name",name))+cell("Title",input("cg3_title",title))+'</div>';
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
          s.lineWidth=clamp(num(value(p+"lineWidth"),2.5),0,20);
          s.dash=value(p+"dash");s.fill=value(p+"fill");s.fillColor=value(p+"fillColor");
          s.opacity=clamp(num(value(p+"opacity"),1),0,1);
          s.preferredSide=value(p+"preferredSide");
          s.axisTitle=value(p+"axisTitle");s.axisColor=value(p+"axisColor");
          s.dtick=num(value(p+"dtick"),null);s.grid=value(p+"grid")==="yes";
          s.gridColor=value(p+"gridColor");s.showline=value(p+"showline")==="yes";
          s.axisWidth=clamp(num(value(p+"axisWidth"),1),1,10);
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
          const owners=[...new Set(series.map((_,j)=>axisOwner(j)))],axisIndex=owners.indexOf(owner);
          const y = axisIndex === 0 ? "y" : "y" + (axisIndex+1);
          if (owner === i) {
            const axis = {side:s.side, anchor:"free", overlaying:i?"y":undefined,
              position:s.position, shift:s.shift, visible:s.visible,
              tickfont:{color:s.axisColor||s.color}, title:{text:s.axisTitle??(s.name||s.key),font:{color:s.axisColor||s.color}},
              showgrid:s.grid??i===0, gridcolor:s.gridColor||"#263448", linecolor:s.axisColor||s.color, tickcolor:s.axisColor||s.color,
              showline:s.showline!==false,linewidth:s.axisWidth??1};
            if(s.dtick>0)axis.dtick=s.dtick;
            const lo = num(s.min,null), hi = num(s.max,null);
            if (!s.autoRange && lo != null && hi != null && hi > lo) { axis.range=[lo,hi]; axis.autorange=false; }
            else axis.autorange=true;
            axes[y==="y"?"yaxis":"yaxis"+y.slice(1)] = axis;
          }
          return {mid:s.mid,key:s.key,timebase:V10.timebase(s.mid,s.timebase),y,plotly:{type:"scatter",mode:"lines",name:s.name || s.key,
            line:{color:s.color,width:s.lineWidth??2.5,dash:s.dash||"solid"},
            fill:s.fill||"none",...(s.fillColor?{fillcolor:s.fillColor}:{}),opacity:s.opacity??1}};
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
        const doc=NX.ChartGen3.composeDescriptor({kind:series[0]?.timebase==="history"||!series[0]?.timebase?"timeseries":series[0].timebase,name,title,layout:plotlyLayout,
          toolbar:{position:layout.rangeBar},series:plotted});
        doc.editor={preferredSides:series.map(s=>s.preferredSide||s.side),seriesPresets:series.map(s=>s.seriesPreset||""),axisPresets:series.map(s=>s.axisPreset||""),layoutPreset};
        return doc;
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
        summaries();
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
        renderIdentity(); renderSeries(); renderLayout(); summaries();
        q("#cg3_json").value = JSON.stringify(current(),null,2);
        jsonDirty = false;
        status(savedId ? " Saved: " + savedId : "");
      }

      function presetOptions(kind,id){
        const entries=presets[kind].slice();
        if(id&&!entries.some(([v])=>v===id))entries.push([id,id.split("/").pop()]);
        return '<option value="">Custom</option>'+entries.map(([v,label])=>'<option value="'+esc(v)+'"'+(id===v?' selected':'')+'>'+esc(label)+'</option>').join("");
      }
      function renderRows(){
        const host=q("#cg3_rows");
        host.innerHTML=series.length?'<span class="head">Metric</span><span class="head">Series</span><span></span><span class="head">Y-axis</span><span></span>'+series.map((s,i)=>{
          const label=V10.timebase(s.mid,s.timebase)==='history'?s.mid+'.'+s.key:s.mid;
          return '<span class="metric" title="'+esc(label)+'">'+esc(label)+'<small style="display:block;color:var(--text);font-size:.8em">'+esc(V10.bvType(s.mid)||'Inactive BV')+'</small></span>'+
          '<select data-kind="series" data-index="'+i+'" title="Series definition: '+esc(label)+'">'+presetOptions("series",s.seriesPreset)+'</select>'+
          '<button data-kind="series" data-index="'+i+'" title="Edit series: '+esc(label)+'" aria-label="Edit series">✎</button>'+
          '<select data-kind="yaxis" data-index="'+i+'" title="Y-axis definition: '+esc(label)+'">'+presetOptions("yaxis",s.axisPreset)+'</select>'+
          '<button data-kind="yaxis" data-index="'+i+'" title="Edit Y-axis: '+esc(label)+'" aria-label="Edit Y-axis">✎</button>';
        }).join(""):'<span style="grid-column:1/-1" class="cg3-muted">Select RTDB metrics to begin.</span>';
        host.querySelectorAll("select").forEach(el=>el.onchange=()=>void recallPreset(el.dataset.kind,el.value,Number(el.dataset.index)));
        host.querySelectorAll("button").forEach(el=>el.onclick=()=>openPopup(el.dataset.kind,Number(el.dataset.index)));
        const pick=q("#cg3_pick_layout");pick.innerHTML=presetOptions("layout",layoutPreset);pick.value=layoutPreset;
      }
      function summaries(){
        q("#cg3_summary_layout").textContent=(layout.width==null?"Auto width":layout.width+" px")+" × "+layout.height+" px · controls "+layout.rangeBar;
        renderRows();
      }
      function refreshTargets(){
        const target=q("#cg3_target");
        target.replaceChildren(...series.map((s,i)=>new Option(s.mid+"."+s.key,String(i))));
        target.value=String(popupIndex);
        target.parentElement.style.display="none";
        filterTargets();
      }
      function filterTargets(){
        const owner=axisOwner(popupIndex);
        q("#cg3_series").querySelectorAll("[data-series-index]").forEach(el=>el.hidden=Number(el.dataset.seriesIndex)!==popupIndex);
        q("#cg3_axes").querySelectorAll("[data-axis]").forEach(el=>el.hidden=Number(el.dataset.axis)!==owner);
      }
      function closePopup(){popupKind="";presetEpoch++;q("#cg3_popup").hidden=true;}
      function selectedPreset(kind,i){return kind==="layout"?layoutPreset:kind==="series"?series[i]?.seriesPreset||"":series[i]?.axisPreset||"";}
      function openPopup(kind,i=0){
        if(kind!=="layout"&&!series[i])return;
        popupKind=kind;popupIndex=i;presetEpoch++;
        q("#cg3_popup").hidden=false;
        const heading=q("#cg3_popup_title");
        heading.textContent=({series:"Series editor",yaxis:"Y-axis editor",layout:"Layout editor"}[kind]);
        if(kind!=="layout"){
          const metric=document.createElement("span");
          metric.style.color="#ffae72";
          metric.textContent=series[i].mid+"."+series[i].key;
          heading.append(" — ",metric);
        }
        q("#cg3_series").hidden=kind!=="series";q("#cg3_axes").hidden=kind!=="yaxis";q("#cg3_layout").hidden=kind!=="layout";
        q("#cg3_preset_status").textContent="";
        const id=selectedPreset(kind,i);
        q("#cg3_preset_name").value=presets[kind].find(([v])=>v===id)?.[1]||id.split("/").pop()||"";
        refreshTargets();
        void refreshPresets(kind);
      }
      const fieldsSeries=["name","color","lineWidth","dash","fill","fillColor","opacity","preferredSide"];
      const fieldsAxis=["axisTitle","axisColor","visible","side","autoRange","min","max","dtick","position","shift","grid","gridColor","showline","axisWidth"];
      function properties(obj,fields){return Object.fromEntries(fields.filter(k=>obj[k]!==undefined).map(k=>[k,obj[k]]));}
      function presetPayload(kind){
        sync();
        if(kind==="layout")return copy(layout);
        if(!series[popupIndex])throw Error("Select a series first");
        if(kind==="series")return properties(series[popupIndex],fieldsSeries);
        return properties(series[axisOwner(popupIndex)],fieldsAxis);
      }
      async function refreshPresets(kind){
        try{
          const ids=await DB1.list(PRESETS+kind+"/");
          const rows=await Promise.all(ids.map(async id=>{try{const d=await DB1.get(id);return d.kind===kind?[id,d.name||id.split("/").pop()]:null;}catch{return null;}}));
          presets[kind]=rows.filter(Boolean);renderRows();
        }catch(e){if(popupKind===kind)q("#cg3_preset_status").textContent="Definition list unavailable: "+e.message;}
      }
      function detachAxis(i){
        const owner=axisOwner(i), group=series.map((_,j)=>j).filter(j=>axisOwner(j)===owner&&j!==i);
        const props=properties(series[owner],fieldsAxis);
        if(group.length){const next=group[0];Object.assign(series[next],props);series[next].share=null;group.slice(1).forEach(j=>series[j].share=next);}
        Object.assign(series[i],props);series[i].share=null;
      }
      function assignAxis(i,id,p){
        detachAxis(i);series[i].axisPreset=id;
        if(p)Object.assign(series[i],properties(p,fieldsAxis));
        if(!id)return;
        const group=series.map((v,j)=>v.axisPreset===id?j:-1).filter(j=>j>=0);
        const owner=group[0];
        if(p)Object.assign(series[owner],properties(p,fieldsAxis));
        group.forEach(j=>{if(j!==owner){Object.assign(series[j],properties(series[owner],fieldsAxis));series[j].share=owner;}else series[j].share=null;});
      }
      function applyPreset(kind,id,i,p){
        if(kind==="layout"){if(p)layout=copy(p);layoutPreset=id;return;}
        if(!series[i])throw Error("Series no longer exists");
        if(kind==="yaxis"){assignAxis(i,id,p);return;}
        if(p){
          const src=Array.isArray(p.series)?p.series.find(v=>v.key===series[i].key)||(p.series.length===1?p.series[0]:null):p;
          if(!src)throw Error("No matching series in this definition");
          const props=properties(src,fieldsSeries);
          // Keep the series label specific to the selected metric when reusing visual styling.
          delete props.name;Object.assign(series[i],props);
        }
        series[i].seriesPreset=id;
      }
      let requestEpoch=0;
      async function recallPreset(kind,id,i=0){
        const token=++requestEpoch, original=series;
        try{
          const doc=id?await DB1.get(id):null;
          if(token!==requestEpoch||original!==series)return;
          if(doc&&(doc.kind!==kind||!doc.properties))throw Error("Invalid definition");
          applyPreset(kind,id,i,doc?.properties);
          renderSeries();renderLayout();changed();
        }catch(e){status("Definition recall failed: "+e.message);renderRows();}
      }
      q("#cg3_popup_close").onclick=closePopup;
      root.querySelectorAll("[data-edit]").forEach(b=>b.onclick=()=>openPopup(b.dataset.edit));
      q("#cg3_pick_layout").onchange=e=>void recallPreset("layout",e.target.value);
      q("#cg3_preset_save").onclick=async()=>{
        const kind=popupKind,epoch=presetEpoch,i=popupIndex,label=q("#cg3_preset_name").value.trim();
        if(!kind||presetBusy)return;
        const key=slug(label);
        if(!key){q("#cg3_preset_status").textContent="Enter a definition name";return;}
        const id=PRESETS+kind+"/"+key;
        let payload;
        try{payload=presetPayload(kind);}catch(e){q("#cg3_preset_status").textContent=e.message;return;}
        if(presets[kind].some(([v])=>v===id)&&!confirm("Replace saved definition "+label+"?"))return;
        const original=series;
        presetBusy=true;q("#cg3_preset_save").disabled=true;
        try{
          await DB1.put(id,{_id:id,kind,name:label,v:1,meta:{mtype:"chartgen3-"+kind,title:label},properties:payload,ts:Date.now()});
          if(original===series){
            applyPreset(kind,id,i,payload);
            if(kind==="series")series.forEach((v,j)=>{if(j!==i&&v.seriesPreset===id){const props=properties(payload,fieldsSeries);delete props.name;Object.assign(v,props);}});
            renderSeries();renderLayout();changed();
          }
          await refreshPresets(kind);
          if(epoch===presetEpoch)q("#cg3_preset_status").textContent="Saved "+label;
          EE.emit("db.tab.command",{action:"refresh"});
        }catch(e){if(epoch===presetEpoch)q("#cg3_preset_status").textContent="Save failed: "+e.message;}
        finally{presetBusy=false;q("#cg3_preset_save").disabled=false;}
      };
      kinds.forEach(k=>void refreshPresets(k));
      EE.on("obs.live.reset",()=>{closePopup();requestEpoch++;loaded=false;kinds.forEach(k=>presets[k]=[]);renderRows();});
      EE.on("obs.live.metric",()=>{if(!loaded){loaded=true;kinds.forEach(k=>void refreshPresets(k));}});
      EE.on("nx_chartgen3_design", event => {
        const items = (event && event.items) || [];
        name=items.length ? items[0].mid + "-" + String(Date.now()).slice(-4) : "";
        title=items.length && items.every(item => item.mid === items[0].mid) ? items[0].mid : "";
        savedId=""; appliedJson=null;closePopup();
        layoutPreset="";
        series=items.map((item,i)=>{
          const mission=items.some(v=>V10.timebase(v.mid,v.timebase)==='mission');
          const group=v=>mission&&AL[v.mid]?.unit?AL[v.mid].unit:v.mid;
          const groups=[...new Set(items.map(group))],g=groups.indexOf(group(item)),owner=items.findIndex(v=>group(v)===group(item));
          const side=g%2?"right":"left",timebase=V10.timebase(item.mid,item.timebase);
          return {mid:item.mid,key:item.key,timebase,name:item.key==="value"||timebase!=='history'?item.mid:item.mid+"."+item.key,color:COLORS[i%COLORS.length],
            side,preferredSide:side,visible:true,share:owner===i?null:owner,...V10.axisDefaults(item.mid),
            position:side==="right"?1:0,shift:g<2?0:(side==="right"?50:-50),
            axisTitle:item.mid+(AL[item.mid]?.unit?" ("+AL[item.mid].unit+")":""),axisColor:COLORS[owner%COLORS.length],grid:g===0,seriesPreset:"",axisPreset:""};
        });
        kinds.forEach(k=>void refreshPresets(k));
        render(); changed();
      });
      EE.on("nx_chartgen3_recall", async event => {
        if (!event || !event.id || !event.id.startsWith(PREFIX)) return;
        let doc;try{doc=await DB1.get(event.id);}catch(e){status('Recall failed: '+e.message);return;}
        if (!doc || doc.v !== 4) return;
        try { validate(doc); } catch { return; }
        closePopup();savedId=doc._id; name=doc.name || ""; title=doc.title || "";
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
          mid:s.mid,key:s.key,timebase:V10.timebase(s.mid,s.timebase),name:s.plotly.name || s.key,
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
          const tr=bound[i].plotly;
          s.lineWidth=tr.line?.width??2.5;s.dash=tr.line?.dash||"solid";
          s.fill=tr.fill||"none";s.fillColor=tr.fillcolor||"";s.opacity=tr.opacity??1;
          s.preferredSide=doc.editor?.preferredSides?.[i]||s.side;
          s.axisTitle=typeof axis.title==="string"?axis.title:axis.title?.text??s.name;
          s.axisColor=axis.tickfont?.color||axis.linecolor||s.color;
          s.dtick=axis.dtick??null;s.grid=axis.showgrid??i===0;s.gridColor=axis.gridcolor||"#263448";
          s.showline=axis.showline!==false;s.axisWidth=axis.linewidth??1;
          s.seriesPreset=doc.editor?.seriesPresets?.[i]||"";s.axisPreset=doc.editor?.axisPresets?.[i]||"";
        });
        layoutPreset=doc.editor?.layoutPreset||"";kinds.forEach(k=>void refreshPresets(k));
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
