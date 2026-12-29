// HIRS connection stays visible above the independent Operations panels.
globalThis.devcon = inittab('operations', 'Operations');
const devcon = globalThis.devcon;
devcon.innerHTML = `
  <style>
    .devcon { height:100%; min-height:0; padding:12px; display:grid;
      grid-template-rows:minmax(0,1fr); gap:10px; font-size:var(--fs_panel); }
    .dc-top { display:flex; gap:10px; min-width:0; }
    .dc-top .dc-target { flex:1; }
    .dc-target,.dc-panel { border:1px solid var(--border); border-radius:10px;
      background:var(--bg2); padding:12px; min-width:0; }
    .dc-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,2fr) minmax(0,1fr); gap:10px; min-height:0; }
    .dc-center {display:grid;grid-template-rows:minmax(0,1fr) minmax(0,1fr);gap:10px;min-height:0;min-width:0;} .dc-grid.console-closed .dc-center {grid-template-rows:minmax(0,1fr);}
    .dc-grid.console-closed .dc-console { display:none; }
    .dc-grid.console-closed .dc-center.has-numbers {grid-template-rows:minmax(0,3fr) minmax(0,2fr)}
    .dc-numbers{min-height:0;min-width:0;overflow:auto;display:flex;flex-wrap:wrap;gap:8px;align-content:flex-start;align-items:flex-start}
    .dc-numbers[hidden]{display:none}
    .dc-number-card{position:relative;width:200px;height:90px;flex:none}
    .dc-number-card .ndd-box{width:100%;height:100%}
    .dc-number-card:has(.ndd-controls:not([hidden])){width:270px;height:130px}
    .dc-number-card:has(.ndd-boolean-controls:not([hidden])){width:200px;height:120px}
    .dc-number-card:has(.ndd-bounds:not([hidden])){width:300px;height:185px}
    .devcon .dc-number-card>button{position:absolute;top:3px;right:3px;padding:0 6px;font-size:12px;line-height:20px;z-index:1}
    .dc-number-card > .dc-edit-toggle{display:none;position:absolute;top:29px;right:6px;width:14px;height:14px;padding:0;margin:0;accent-color:var(--acc3);cursor:pointer;z-index:1}
    .dc-number-card:has(.ndd-controls[data-interactive="true"]) > .dc-edit-toggle{display:block}
    .dc-number-card:has(.ndd-controls[data-interactive="true"]) .ndd-cell{padding-right:26px}
    .dc-number-card .ndd-title{padding-right:22px}
    .dc-panel { display:flex; flex-direction:column; min-height:0; }
    .dc-panel h3 { margin:0 0 8px; }
    .dc-placeholder { color:var(--text); }
    .dc-console { overflow:auto; }
    .dc-console-control { flex:none; display:flex; align-items:center; gap:6px;
      padding:0 4px; white-space:nowrap; font-size:.9em; color:var(--text2); cursor:pointer; }
    .devcon .dc-console-control input { width:16px; height:16px; padding:0; margin:0;
      accent-color:var(--acc3); }
    .devcon button { background:var(--acc); border:1px solid var(--border);
      color:var(--text); border-radius:7px; padding:6px 10px; cursor:pointer; }
    .devcon button:hover { background:var(--acc2); }
    .devcon button:disabled { opacity:.5; cursor:default; }
    .devcon input,.devcon select { background:var(--bg); color:var(--text);
      border:1px solid var(--border); border-radius:7px; padding:7px; }
    @media(max-width:1100px) {
      .dc-grid, .dc-grid.console-closed { display:flex; flex-direction:column; overflow:auto; }
      .dc-panel { min-height:220px; }
      .dc-center.has-numbers { flex:none; height:max(520px,85vh); }
      .dc-grid.console-closed .dc-console { display:none; }
    }
  </style>
  <div class="devcon">
    <div class="dc-grid console-closed">
      <section class="dc-panel dc-log" aria-label="Event log"></section>
      <div class="dc-center">
        <section class="dc-panel dc-chart"><div style="display:flex;align-items:center;justify-content:space-between"><h3>Chart</h3></div><div class="dc-chart-content" style="flex:1;min-height:0"></div></section>
        <section class="dc-numbers" aria-label="Live number panels" hidden></section>
      </div>
      <section class="dc-panel dc-rtdb" aria-label="RTDB tree"></section>
    </div>
  </div>
`;


