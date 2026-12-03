(function () {
  const host = devcon.querySelector('.dc-log');
  host.innerHTML = `
    <div class="dc-log-head"><h3>Event log</h3>
      <div class="dc-log-actions">
        <button class="dc-view" type="button">View: Header</button>
        <label><input class="dc-pause" type="checkbox"> Pause</label>
        <button class="dc-clear" type="button">Clear</button>
        <span class="dc-count">0/200</span>
      </div>
    </div>
    <div class="dc-log-scroll" role="log" aria-label="Target events"></div>
    <style>
      .dc-log-head { display:flex; gap:4px; flex-direction:column; margin-bottom:8px; }
      .dc-log-head h3 { margin:0; }
      .dc-log-actions { display:flex; gap:6px; align-items:center; flex-wrap:wrap; }
      .dc-count { white-space:nowrap; }
      .dc-log-scroll { overflow:auto; flex:1; min-height:0; background:var(--bg);
        border:1px solid var(--border); border-radius:7px; padding:6px;
        font:var(--fs_mono) ui-monospace,Consolas,monospace; }
      .dc-entry { padding:6px 8px; margin-bottom:6px; background:var(--muted);
        border:1px solid var(--border); border-radius:8px; overflow-wrap:anywhere; }
      .dc-entry.error { background:rgba(255,60,60,.18); }
      .dc-summary { line-height:1.4; }
      .dc-summary-main { display:flex; flex-wrap:wrap; gap:0 8px; }
      .dc-summary-ids { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:#ffae72; }
      .dc-summary-route { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
      .dc-grid.console-closed .dc-summary { display:flex; align-items:baseline;
        gap:8px; min-width:0; overflow:hidden; white-space:nowrap; }
      .dc-grid.console-closed .dc-summary-main,
      .dc-grid.console-closed .dc-summary-ids { flex:none; white-space:nowrap; }
      .dc-grid.console-closed .dc-summary-route { min-width:0; }
      @media (max-width:1100px) {
        .dc-grid.console-closed .dc-summary { display:block; white-space:normal; }
      }
      .dc-full { display:none; white-space:pre-wrap; margin:7px 0 0; }
      .dc-log-scroll.expanded .dc-full { display:block; }
    </style>
  `;
  const area = host.querySelector('.dc-log-scroll');
  const count = host.querySelector('.dc-count');
  const pause = host.querySelector('.dc-pause');
  const view = host.querySelector('.dc-view');
  const MAX_ENTRIES = 200;
  let entries = 0;
  view.addEventListener('click', () => {
    const expanded = area.classList.toggle('expanded');
    view.textContent = expanded ? 'View: Expanded' : 'View: Header';
  });
  host.querySelector('.dc-clear').addEventListener('click', () => {
    area.replaceChildren(); entries = 0; count.textContent = `0/${MAX_ENTRIES}`;
  });

  function header(obj, at) {
    const nested = obj.metrics && typeof obj.metrics === 'object' ? obj.metrics :
      obj.data && typeof obj.data === 'object' ? obj.data : {};
    const first = (...values) => values.find(v => v !== undefined && v !== null && v !== '') ?? '—';
    const cid = first(obj.cid, nested.cid);
    const mid = first(obj.mid, nested.mid, obj.did);
    const type = first(obj.event, obj.evt, obj.name);
    const src = first(obj.src, nested.src);
    const dest = first(obj.dest, obj.dst, nested.dest, nested.dst);
    return { main:`${new Date(at).toLocaleTimeString()}  ${type}`,
      ids:`cid:${cid}  mid:${mid}`,
      route:src !== '—' || dest !== '—' ? `${src} → ${dest}` : '' };
  }
  function append(summary, full, level = '') {
    if (pause.checked) return;
    const atBottom = area.scrollHeight - area.scrollTop - area.clientHeight < 40;
    const row = document.createElement('div'); row.className = `dc-entry ${level}`;
    const short = document.createElement('div'); short.className = 'dc-summary';
    const data = typeof summary === 'string' ? { main:summary } : summary;
    for (const [value, className] of [[data.main, 'dc-summary-main'],
      [data.ids, 'dc-summary-ids'], [data.route, 'dc-summary-route']]) {
      if (!value) continue;
      const line = document.createElement('div'); line.className = className;
      line.textContent = value; short.appendChild(line);
    }
    row.appendChild(short);
    if (full) {
      const detail = document.createElement('pre'); detail.className = 'dc-full';
      detail.textContent = full; row.appendChild(detail);
    }
    area.appendChild(row);
    if (area.childElementCount > MAX_ENTRIES) area.firstElementChild.remove();
    entries = area.childElementCount;
    count.textContent = `${entries}/${MAX_ENTRIES}`;
    if (atBottom) area.scrollTop = area.scrollHeight;
  }
  function log(event) {
    const stamp = new Date(event.time).toLocaleTimeString();
    if (event.kind === 'message' && event.message && typeof event.message === 'object') {
      const obj = event.message;
      const summary = header(obj, event.time);
      summary.main = `◀ ${summary.main}`;
      append(summary, JSON.stringify(obj, null, 2).slice(0,16000));
    } else if (event.kind === 'message') {
      append(`◀ ${stamp}  ${event.raw}`, event.raw);
    } else if (event.kind === 'sent') {
      { let obj; try{obj=JSON.parse(event.raw);}catch(_){} if(obj){const summary=header(obj,event.time);summary.main='▶ '+summary.main;append(summary,JSON.stringify(obj,null,2).slice(0,16000));}else append(`▶ ${stamp}  ${String(event.raw).slice(0,200)}`,String(event.raw).slice(0,16000)); }
    } else {
      append(`${stamp}  [${event.target || 'WS'}] ${event.kind}: ${event.detail || event.state || event.code || ''}`,
        '', event.kind === 'error' ? 'error' : '');
    }
  }
  OBS_WS.subscribe(log);

  // Local OBS components can log a structured Nexus event through the scheduler.
  IRIS_EE.on('obs.devcon.log', value => {
    const at = Date.now();
    if (value && typeof value === 'object')
      append(header(value, at), JSON.stringify(value, null, 2));
    else append(`${new Date(at).toLocaleTimeString()}  ${String(value)}`, '');
  });
})();
