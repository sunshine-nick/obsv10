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
      .dc-grid.console-closed .dc-console { display:none; }
    }
  </style>
  <div class="devcon">
    <div class="dc-grid console-closed">
      <section class="dc-panel dc-log" aria-label="Event log"></section>
      <div class="dc-center">
        <section class="dc-panel dc-chart"><div style="display:flex;align-items:center;justify-content:space-between"><h3>Chart</h3><label class="dc-console-control"><input class="dc-console-toggle" type="checkbox" aria-controls="dc-console" aria-expanded="false"> Console</label></div><div class="dc-chart-content" style="flex:1;min-height:0"></div></section>
        <section class="dc-panel dc-console" id="dc-console"></section>
      </div>
      <section class="dc-panel dc-rtdb" aria-label="RTDB tree"></section>
    </div>
  </div>
`;
const dcGrid = devcon.querySelector('.dc-grid');
const dcToggle = devcon.querySelector('.dc-console-toggle');
dcToggle.addEventListener('change', () => {
  dcGrid.classList.toggle('console-closed', !dcToggle.checked);
  dcToggle.setAttribute('aria-expanded', String(dcToggle.checked));
});
