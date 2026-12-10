// ChartGen3 right panel: the shared engine owns composition, plotting, history and live updates.
;(function () {
  const NX = (window.NX = window.NX || {});
  const V10=NX.chartV10, AL=V10.AL, EE=V10.EE, DB1=V10.db;
  NX.panels = NX.panels || {};

  let engineChart = null;
  function killEngineChart() {
    if (engineChart && typeof engineChart.destroy === "function") engineChart.destroy();
    engineChart = null;
  }

  // ---- panel ----
  NX.panels.chartgen3_rhp = {
    async init(root) {
      root.innerHTML = `
        <style>
          .cg3-panel-layout {
            display: flex;
            flex-direction: column;
            height: 92vh; 
            width: 100%;
            box-sizing: border-box;
            overflow: hidden;
          }
          /* FIXED: Cleared inner scroll rule to stop double layout scrollbars from overlapping the RHP */
          .cg3-scrollable-content {
            flex: 1;
            overflow: auto;
            padding-right: 4px;
          }
        </style>

        <div class="cg3-panel-layout">
          <div class="cg3-hdr">
            <div class="cg3-muted">ChartGen3 RHP</div>
            <button class="cg3-btn" id="cg3_clear">Clear</button>
          </div>

          <div class="cg3-scrollable-content">
            <div class="cg3-card">
              <h4>Plot</h4>
              <div id="cg3_plot" style="width:100%;height:410px;overflow:auto"></div>
              <div id="cg3_timebar_host"></div>
              <div class="cg3-muted" id="cg3_plot_status" role="status"></div>
            </div>
          </div>
        </div>
      `;

      const plotHost  = root.querySelector("#cg3_plot");
      let plotDiv = null;
      const timeHost  = root.querySelector("#cg3_timebar_host");
      const plotStatus = root.querySelector("#cg3_plot_status");
      const btnClear  = root.querySelector("#cg3_clear");

      btnClear.onclick = () => {
        killEngineChart();
        plotHost.replaceChildren();
        plotDiv = null;
        timeHost.innerHTML = "";
        plotStatus.textContent = "";
      };

      EE.on("nx_chartgen3_generate", (payload) => {
        const desc = payload && payload.desc;
        if (!desc) return;
        if (desc.v !== 4) {
          plotStatus.textContent = "Expected a ChartGen3 descriptor (v4)";
          return;
        }

        const series = Array.isArray(desc.bindings) ? desc.bindings : [];
        const missing = [...new Set(series.map(s => s && s.mid).filter(mid => !mid || !AL || !AL[mid]))];
        if (missing.length) {
          const reason = "Inactive RTDB MID: " + missing.map(String).join(", ");
          plotStatus.textContent = reason;
          console.error("[CHARTGEN3]", reason);
          return;
        }

        if (!NX.ChartGen3 || typeof NX.ChartGen3.create !== "function") {
          plotStatus.textContent = "ChartGen3 engine is not loaded";
          console.log("[CHARTGEN3] engine missing");
          return;
        }

        killEngineChart();
        if (desc.toolbar && desc.toolbar.position === "top")
          plotHost.before(timeHost);
        else plotHost.after(timeHost);
        const layout = desc.layout || {};
        const width = Number(layout.width);
        const height = Number(layout.height);
        plotHost.style.height = Number.isFinite(height) && height >= 200 ? Math.min(height, 1200) + "px" : "410px";
        plotDiv = document.createElement("div");
        plotDiv.style.width = layout.width != null && Number.isFinite(width) && width >= 240
          ? Math.min(width, 2000) + "px" : "100%";
        plotDiv.style.height = "100%";
        plotHost.replaceChildren(plotDiv);
        timeHost.innerHTML = "";
        plotStatus.textContent = "";

        engineChart = NX.ChartGen3.create({
          div: plotDiv,
          barDiv: timeHost,
          desc,
          onlog: (...args) => {
            console.log(...args);
            if (args[0]) plotStatus.textContent = String(args[0]);
          }
        });
      });
    }
  };
})();
