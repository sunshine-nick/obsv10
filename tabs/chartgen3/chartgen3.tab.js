// tabs/chartgen3.tab.js
// ChartGen3 tab host
// - loads the chart engine and panels before initializing them
// - ChartGen3 is template-driven (DB /chartgen3/*)

;(function () {
  const NX = (window.NX = window.NX || {});
  NX.panels = NX.panels || {};

  if (typeof inittab !== "function") {
    console.error("[CHARTGEN3] inittab() missing");
    return;
  }

  // ------------------------------------------------------------
  // EDIT THESE 3 PATHS to match your current folder/file names
  // ------------------------------------------------------------
  const PATH_LHP  = "./tabs/chartgen3/chartgen3.lhp.js";
  const PATH_MIDP = "./tabs/chartgen3/chartgen3.midp.js";
  const PATH_RHP  = "./tabs/chartgen3/chartgen3.rhp.js";
  const PATH_ENGINE = "./tabs/chartgen3/chartgen3.engine.js";
  // ------------------------------------------------------------

  const root = inittab("chartgen3", "Chart Generator");

  try { root.style.height = "100%"; root.style.minHeight = "0"; } catch {}

  root.innerHTML = `
    <style>
      .cg3-wrap{display:grid;grid-template-columns:minmax(180px,12em) minmax(365px,33%) minmax(0,1fr);gap:12px;height:100%;min-height:0}
      .cg3-l,.cg3-m,.cg3-r{
        background:var(--bg2);border:1px solid var(--border);border-radius:10px;
        padding:12px;min-width:0;min-height:0;height:100%;display:flex;flex-direction:column
      }
      .cg3-hdr{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px}
      .cg3-title,.cg3-hdr>strong,.cg3-hdr>div.cg3-muted{font-weight:700;color:#fff;font-size:1.25em}
      .cg3-btn{background:var(--acc);border:1px solid var(--border);color:var(--text);border-radius:8px;padding:6px 10px;cursor:pointer}
      .cg3-wrap button,.cg3-wrap input,.cg3-wrap select{font:inherit;color:var(--text)}.cg3-btn:hover{filter:brightness(1.07)}
      .cg3-btn:disabled{opacity:.5;cursor:default}
      .cg3-list{flex:1;min-height:0;overflow:auto;padding-right:6px}
      .cg3-midname{margin:10px 0 6px 0;padding-top:10px;border-top:1px solid var(--border);color:#ffae72;font-weight:700;font-size:1.1em}
      .cg3-row{display:flex;align-items:center;gap:8px;padding:5px 0}
      .cg3-row label{cursor:pointer}
      .cg3-k{color:#ffae72}
      .cg3-muted{color:#fff}
      .cg3-card{border:1px solid var(--border);border-radius:10px;padding:12px;background:var(--bg)}
      .cg3-card h4{margin:0 0 12px 0;color:#fff;font-size:1.2em;font-weight:700}
      .cg3-pre{
        font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono","Courier New",monospace;
        font-size:var(--fs_mono);white-space:pre;max-height:520px;overflow:auto;
        background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:8px
      }
    </style>

    <div class="cg3-wrap">
      <div class="cg3-l" id="cg3_lhp"></div>
      <div class="cg3-m" id="cg3_midp"></div>
      <div class="cg3-r" id="cg3_rhp"></div>
    </div>
  `;

  const elL = root.querySelector("#cg3_lhp");
  const elM = root.querySelector("#cg3_midp");
  const elR = root.querySelector("#cg3_rhp");

  async function boot() {
    if (typeof require !== "function") {
      console.error("[CHARTGEN3] require() missing (cannot self-load panels)");
      return;
    }

    await require("./tabs/chartgen3/chartgen3.v10.js");
    try { await require("./vendor/plotly.min.js"); } catch (e) { console.warn("Local Plotly vendor file missing", e); }
    await require(PATH_ENGINE);
    await require(PATH_LHP);
    await require(PATH_MIDP);
    await require(PATH_RHP);

    const LHP  = NX.panels.chartgen3_lhp;
    const MIDP = NX.panels.chartgen3_midp;
    const RHP  = NX.panels.chartgen3_rhp;

    if (!LHP || typeof LHP.init !== "function") {
      console.error("[CHARTGEN3] NX.panels.chartgen3_lhp missing/invalid");
      console.log("[CHARTGEN3] keys:", Object.keys(NX.panels || {}));
      return;
    }
    if (!MIDP || typeof MIDP.init !== "function") {
      console.error("[CHARTGEN3] NX.panels.chartgen3_midp missing/invalid");
      console.log("[CHARTGEN3] keys:", Object.keys(NX.panels || {}));
      return;
    }
    if (!RHP || typeof RHP.init !== "function") {
      console.error("[CHARTGEN3] NX.panels.chartgen3_rhp missing/invalid");
      console.log("[CHARTGEN3] keys:", Object.keys(NX.panels || {}));
      return;
    }

    LHP.init(elL,()=>root.classList.contains("active"));
    MIDP.init(elM);
    RHP.init(elR);

    console.log("[CHARTGEN3] boot ok");
  }

  let bootJob=null,ready=false;
  root.onactivate=()=>{
    if(ready){NX.panels.chartgen3_lhp.refresh();return;}
    if(!bootJob)bootJob=boot().then(()=>{ready=true;}).catch(e=>{bootJob=null;console.error("[CHARTGEN3] boot error:",e);});
  };
})();
