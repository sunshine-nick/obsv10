// ChartGen3 starts with RTDB metric selection; saved charts are CG3 only.
;(function () {
  const NX = (window.NX = window.NX || {});
  const V10=NX.chartV10, AL=V10.AL, EE=V10.EE, DB1=V10.db;
  NX.panels = NX.panels || {};
  const PREFIX = "/chartgen3/descriptors/";
  let root, visible=()=>true, mode = "metrics";
  const selected = new Set();
  const esc = v => String(v == null ? "" : v).replace(/[&<>"']/g,
    c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const pair = (mid, key) => JSON.stringify([mid, key]);

  async function savedIds() {
    if (!DB1) return [];
    try {
      if (typeof DB1.alldocs === "function") {
        const r = await DB1.alldocs({startkey:PREFIX, endkey:PREFIX + "\uffff"});
        return ((r && (r.rows || r)) || []).map(x => x && (x.id || x._id))
          .filter(id => id && id.startsWith(PREFIX));
      }
      if (typeof DB1.list === "function")
        return (await DB1.list(PREFIX)).filter(id => id.startsWith(PREFIX));
    } catch (e) { console.error("[ChartGen3] list", e); }
    return [];
  }

  function renderMetrics(host) {
    const mids = Object.keys(AL || {}).filter(mid => V10.keys(mid).length).sort();
    let html = "";
    mids.forEach((mid, mi) => {
      html += '<div class="cg3-midname">' + esc(AL[mid].name || mid) + ' <small style="font-weight:normal;color:var(--text)">' + esc(V10.bvType(mid)) + '</small></div>';
      V10.keys(mid).forEach((key, ki) => {
        const id = "cg3_metric_" + mi + "_" + ki;
        html += '<div class="cg3-row"><input type="checkbox" id="' + id +
          '" data-mid="' + esc(mid) + '" data-key="' + esc(key) + '"' +
          (selected.has(pair(mid,key)) ? " checked" : "") + '><label class="cg3-k" for="' +
          id + '">' + esc(key==='series'?(AL[mid]?.value?.form==='mission'?'MissionBV':'SeriesBV'):key) + '</label></div>';
      });
    });
    host.innerHTML = html || '<div class="cg3-muted">Waiting for RTDB metrics</div>';
    host.onchange = e => {
      const input = e.target;
      if (input.type !== "checkbox") return;
      const value = pair(input.dataset.mid, input.dataset.key);
      if (input.checked) selected.add(value); else selected.delete(value);
    };
  }

  async function renderSaved(host) {
    const ids = [];
    for (const id of await savedIds()) {
      try {
        const doc = await DB1.get(id);
        if (doc && doc.v === 4) ids.push(id);
      } catch {}
    }
    if (mode !== "saved"||!visible()) return;
    host.innerHTML = ids.map(id =>
      '<button class="cg3-btn" style="display:block;width:100%;text-align:left;margin:4px 0" data-id="' +
      esc(id) + '">' + esc(id.slice(PREFIX.length)) + '</button>').join("") ||
      '<div class="cg3-muted">No ChartGen3 charts saved yet.</div>';
    host.onclick = e => {
      const id = e.target.dataset.id;
      if (id) EE.emit("nx_chartgen3_recall", {id});
    };
  }

  function render() {
    if (!root||!visible()) return;
    root.innerHTML =
      '<div class="cg3-hdr"><div class="cg3-title">ChartGen3</div><button class="cg3-btn" id="cg3_mode">' +
      (mode === "metrics" ? "Saved CG3" : "Select metrics") + '</button></div>' +
      '<div class="cg3-muted" style="margin:4px 0 8px">' +
      (mode === "metrics" ? "Select RTDB metrics for a new chart" : "Reopen a ChartGen3 descriptor") +
      '</div><div class="cg3-list" id="cg3_list"></div>' +
      (mode === "metrics" ? '<div style="display:flex;gap:6px;margin-top:10px"><button class="cg3-btn" id="cg3_design">Design chart</button><button class="cg3-btn" id="cg3_clear">Clear</button></div>' : "");
    root.querySelector("#cg3_mode").onclick = () => { mode = mode === "metrics" ? "saved" : "metrics"; render(); };
    const list = root.querySelector("#cg3_list");
    if (mode === "saved") { renderSaved(list); return; }
    renderMetrics(list);
    root.querySelector("#cg3_clear").onclick = () => { selected.clear(); render(); };
    root.querySelector("#cg3_design").onclick = () => {
      const items = [...selected].map(value => {
        const [mid, key] = JSON.parse(value);
        return {mid, key,timebase:window.NX.chartV10.timebase(mid)};
      });
      if(!V10.chartMode(items.map(s=>s.timebase))){alert("Indexed and absolute-time series cannot share an X-axis.");return;}
      if (items.length) EE.emit("nx_chartgen3_design", {items});
    };
  }

  NX.panels.chartgen3_lhp = {
    refresh:render,
    init(el,isVisible) {
      root = el;visible=isVisible||(()=>true);
      let signature="";
      EE.on("obs.live.metric", () => {const next=JSON.stringify(Object.keys(AL).sort().map(mid=>[mid,V10.keys(mid),V10.bvType(mid)]));if(next!==signature){signature=next;if(mode==="metrics")render();}});
      EE.on("obs.live.reset",()=>{selected.clear();signature="";render();});
      EE.on("nx_chartgen3_saved", () => { if (mode === "saved") render(); });
      render();
    }
  };
})();
