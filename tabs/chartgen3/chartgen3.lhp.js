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

  let tree=null;
  function renderMetrics(host) {
    tree=OBS_RTDB_TREE.create({host,context:OBS_LIVE_RTDB,keysFor:mid=>OBS_RTDB_TREE.numericKeys(AL,mid),selectionLabel:"Plot",
      selected:(mid,key)=>selected.has(pair(mid,key)),
      onSelect(mid,key,checked){const id=pair(mid,key);if(checked)selected.add(id);else selected.delete(id);}
    });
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
    if(tree){tree.destroy();tree=null;}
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
    root.querySelector("#cg3_clear").onclick = () => { selected.clear(); tree.refreshSelection(); };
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
      EE.on("obs.live.metric",metric=>{if(tree)tree.metric(metric);});
      EE.on("obs.live.groups",()=>{if(tree)tree.redraw();});
      EE.on("obs.live.reset",()=>{selected.clear();if(tree)tree.reset();});
      EE.on("nx_chartgen3_saved", () => { if (mode === "saved") render(); });
      render();
    }
  };
})();

