// A property tree over the OBS RTDB. Only visible metric data follows drdy.
(function () {
  const host = devcon.querySelector('.dc-rtdb');
  host.innerHTML = `
    <div class="dc-rtdb-heading"><h3>RTDB</h3><button class="dc-rtdb-redraw" type="button" title="Rebuild the tree from the current OBS RTDB">Clear / redraw</button></div>
    <p class="dc-rtdb-scope">OBS live RTDB · current metric values only</p>
    <div class="dc-rtdb-scroll" role="tree" aria-label="RTDB properties"></div>
    <style>
      .dc-rtdb-heading { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:8px; }
      .dc-rtdb-heading h3 { margin:0; }
      .dc-rtdb-redraw { background:var(--acc); color:#fff; cursor:pointer; }
      .dc-rtdb-redraw:hover { background:var(--acc2); }
      .dc-rtdb-scope { margin:0 0 8px; color:var(--text); font-size:.85em; }
      .dc-rtdb-scroll { flex:1; min-height:0; overflow:auto; background:var(--bg);
        border:1px solid var(--border); border-radius:7px; padding:6px;
        font:var(--fs_mono) ui-monospace,Consolas,monospace; }
      .dc-rtdb-scroll details { margin:0; min-width:0; }
      .dc-rtdb-doc { position:relative; min-width:0; }
      .dc-rtdb-scroll summary { cursor:pointer; white-space:nowrap; }
      .dc-rtdb-scroll summary:hover { color:#ffae72; }
      .dc-rtdb-children { border-left:1px solid var(--border); margin-left:5px; padding-left:3px; }
      .dc-rtdb-leaf, .dc-rtdb-doc.semantic.profile { display:grid;
        grid-template-columns:13px minmax(max-content,1fr) auto max-content; column-gap:6px;
        align-items:center; white-space:nowrap; min-width:0; margin:0; }
      .dc-rtdb-doc.semantic.profile { grid-template-columns:13px minmax(max-content,1fr) max-content; }
      .dc-rtdb-key { color:#ffae72; }
      .dc-rtdb-value { color:var(--text); font-variant-numeric:tabular-nums; text-align:right; }
      .dc-rtdb-value[data-panel]{cursor:pointer;border-radius:3px}
      .dc-rtdb-value[data-panel]:hover,.dc-rtdb-value[data-panel]:focus-visible{color:#ffae72;outline:1px solid var(--acc)}
      .dc-rtdb-value[data-panel="open"]{background:var(--acc);color:white}
      .dc-rtdb-unit { color:var(--text); }
      .dc-rtdb-empty { color:var(--text); }
      .dc-rtdb-check-slot { display:flex; align-items:center; width:13px; }
      .devcon .dc-rtdb-series-check { width:13px; height:13px; margin:0; padding:0;
        vertical-align:middle; accent-color:var(--acc3); }
    </style>
  `;
  const list = host.querySelector('.dc-rtdb-scroll');
  const documents = new Map();
  const groupOpen=new Map();
  const branchOpen=new Map();
  const groupRows=new Map();
  let copies=new Map();
  const selected=new Set();
  globalThis.OBS_CHART_SELECTION=selected;
  function isProfile(mid){
    const v=OBS_LIVE_RTDB.AL[mid]?.value;
    return ['series','mission'].includes(v?.form)||!!v&&typeof v==='object'&&Number.isFinite(v.start_ts)&&Number.isFinite(v.interval)&&Number.isInteger(v.count)&&v.count>0&&Object.hasOwn(v,'P00');
  }
  const plottable=v=>Number.isFinite(v)||typeof v==="boolean";
  function numericKeys(mid){
    if(['series','mission'].includes(OBS_LIVE_RTDB.AL[mid]?.value?.form))return ['series'];
    if(isProfile(mid))return [];
    const value=OBS_LIVE_RTDB.AL[mid]?.value;
    return value!==null&&typeof value==='object'?Object.keys(value).filter(k=>plottable(value[k])):plottable(value)?['value']:[];
  }
  function selectedKeys(mid){
    const doc=OBS_LIVE_RTDB.AL[mid];
    return doc?.view_chart_keys instanceof Set?doc.view_chart_keys:new Set();
  }
  function updateSelection(mid,keys){
    const doc=OBS_LIVE_RTDB.AL[mid];if(!doc)return;
    doc.view_chart_keys=new Set(keys);
    if(keys.length)selected.add(mid);else selected.delete(mid);
    for(const entry of entries(mid)){
      if(entry?.series)entry.check.checked=keys.includes('series');
      else if(entry?.semantic)refreshChecks(entry.node);
    }
    IRIS_EE.emit('obs.chart.selection');
  }
  // Every selectable leaf owns one checkbox. Compound BV headings are
  // disclosure controls only, never chart-selection controls.
  function leafCheck(node,mid,key,keys,chosen){
    const enabled=keys.includes(key),checked=chosen.has(key);
    if(!node.chartCheck){
      const check=document.createElement('input');check.type='checkbox';check.className='dc-rtdb-series-check';
      check.setAttribute('aria-label','Plot '+mid+(key==='value'?'':'.'+key));
      check.onclick=e=>e.stopPropagation();
      check.onchange=()=>{
        const next=new Set(selectedKeys(mid));
        if(check.checked)next.add(key);else next.delete(key);
        updateSelection(mid,[...next]);
      };
      node.slot.append(check);node.chartCheck=check;
    }
    node.chartCheck.checked=checked;
    node.chartCheck.disabled=!enabled&&!checked;
    const panels=globalThis.OBS_NUMBER_PANELS;
    if(panels){
      const open=panels.has(mid,key),can=enabled||open;
      if(can){
        node.text.dataset.panel=open?"open":"closed";
        node.text.tabIndex=0;node.text.setAttribute("role","button");
        node.text.setAttribute("aria-pressed",String(open));node.text.title="Toggle live number panel";
        node.text.onclick=()=>panels.toggle(mid,key);
        node.text.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();panels.toggle(mid,key);}};
      }else{
        delete node.text.dataset.panel;node.text.removeAttribute("tabindex");node.text.removeAttribute("role");
        node.text.removeAttribute("aria-pressed");node.text.removeAttribute("title");node.text.onclick=node.text.onkeydown=null;
      }
    }
  }
  function refreshChecks(node){
    const mid=node.owner.mid,keys=numericKeys(mid),chosen=selectedKeys(mid);
    if(isProfile(mid)&&selected.has(mid)){
      selected.delete(mid);delete OBS_LIVE_RTDB.AL[mid].view_chart_keys;
      IRIS_EE.emit('obs.chart.selection');
    }
    if(!node.branch){leafCheck(node,mid,'value',keys,chosen);return;}
    for(const [key,child] of node.items){
      if(!child.branch)leafCheck(child,mid,key,keys,chosen);
    }
  }
  const isBranch = value => value !== null && typeof value === 'object';
  const keysOf = value => Array.isArray(value) ?
    Array.from({ length:value.length }, (_, index) => String(index)) : Object.keys(value);
  const visibleKeys = node => keysOf(node.read());
  const valueText = (value, node) => {
    if (value === undefined) return 'undefined';
    if (typeof value === 'number' && !Number.isFinite(value)) return String(value);
    let raw;
    try { raw = JSON.stringify(value); } catch (_) { raw = String(value); }
    return raw;
  };
  const unitText = (value, node) => {
    const doc = node.owner;
    return typeof value==='number'?(doc?.units?.[node.key]||doc?.unit||''):'';
  };

  function makeNode(key, read, owner = null) {
    const value = read();
    const branch = isBranch(value);
    const node = { key, read, branch, owner, items:new Map() };
    if (branch) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      const label = document.createElement('span');
      label.className = 'dc-rtdb-key';
      label.textContent = key;
      const size = document.createElement('span');
      size.className = 'dc-rtdb-empty';
      const children = document.createElement('div');
      children.className = 'dc-rtdb-children';
      summary.append(label, size);
      details.append(summary, children);
      node.el = details;
      node.size = size;
      node.children = children;
      details.addEventListener('toggle', () => {
        if (details.open) refreshOpen(node);
        else { children.replaceChildren(); node.items.clear(); }
      });
      setSize(node, value);
    } else {
      const line = document.createElement('div');
      line.className = 'dc-rtdb-leaf';
      const label = document.createElement('span');
      label.className = 'dc-rtdb-key';
      label.textContent = key + ': ';
      const text = document.createElement('span');
      text.className = 'dc-rtdb-value';
      text.textContent = valueText(value, node);
      const unit = document.createElement('span');
      unit.className = 'dc-rtdb-unit';
      unit.textContent = unitText(value, node);
      const slot=document.createElement('span');slot.className='dc-rtdb-check-slot';
      line.append(slot, label, text, unit);
      node.slot=slot;
      node.el = line;
      node.text = text;
      node.unit = unit;
    }
    return node;
  }

  function setSize(node, value) {
    node.size.textContent = ' ' + (Array.isArray(value) ? '[' + value.length + ']' :
      '(' + visibleKeys(node).length + ')');
  }

  // Reconcile only descendants that are already visible. A closed branch
  // has no rendered children and reads the current JSON when next opened.
  function refreshOpen(node) {
    if (!node.el.open) return;
    const value = node.read();
    if (!isBranch(value)) return;
    setSize(node, value);
    const keys = visibleKeys(node);
    const wanted = new Set(keys);
    for (const [key, child] of node.items) {
      if (!wanted.has(key)) { child.el.remove(); node.items.delete(key); }
    }
    for (const key of keys) {
      const read = () => node.read()?.[key];
      const current = read();
      let child = node.items.get(key);
      if (child && child.branch !== isBranch(current)) {
        child.el.remove(); node.items.delete(key); child = null;
      }
      if (!child) {
        child = makeNode(key, read, node.owner);
        node.items.set(key, child);
      } else if (child.branch) {
        if (child.el.open) refreshOpen(child);
      } else {
        const next = valueText(current, child);
        if (child.text.textContent !== next) child.text.textContent = next;
        const unit = unitText(current, child);
        if (child.unit.textContent !== unit) child.unit.textContent = unit;
      }
      if (child.el.parentNode !== node.children) node.children.appendChild(child.el);
    }
    if(node.root)refreshChecks(node);
  }

  function updateSeriesRow(entry,doc){
    const v=doc.value;
    entry.summary.textContent=' '+(doc.value?.form==='mission'?'MissionBV':'SeriesBV')+' ['+v.count+'] '+doc.unit;
    entry.row.title=doc.value?.form==='mission'?'Start: '+new Date(v.start_ts).toLocaleString()+' · interval: '+v.interval+' s':'Ordered sequence · '+v.count+' values';
  }
  function addDocument(mid, parent=list, registry=documents) {
    if (registry.has(mid)) return;
    const doc = OBS_LIVE_RTDB.AL[mid];
    if(!doc?.dv_local)return;
    const row=document.createElement('div');row.className='dc-rtdb-doc semantic';
    if(['series','mission'].includes(doc.value?.form)){
      row.classList.add('profile');
      const label=document.createElement('span');label.className='dc-rtdb-key';label.textContent=mid;
      const summary=document.createElement('span');summary.className='dc-rtdb-value';
      const check=document.createElement('input');check.type='checkbox';check.className='dc-rtdb-series-check';
      check.setAttribute('aria-label','Plot '+mid+' profile');check.checked=selectedKeys(mid).has('series');
      check.onchange=()=>updateSelection(mid,check.checked?['series']:[]);
      row.append(check,label,summary);parent.append(row);
      const entry={series:true,row,summary,check};registry.set(mid,entry);updateSeriesRow(entry,doc);
      list.querySelector('.dc-rtdb-empty-message')?.remove();return;
    }
    const read=()=>OBS_LIVE_RTDB.AL[mid]?.value;
    const owner={get units(){return OBS_LIVE_RTDB.AL[mid]?.units;},get unit(){return OBS_RTDB_CONTEXT.unitFor(mid,OBS_LIVE_RTDB.AL[mid]?.unit);},semantic:true,mid};
    const node=makeNode(mid,read,owner);node.root=true;
    if(node.branch){
      node.el.open=branchOpen.get(mid)??false;
      node.el.addEventListener('toggle',()=>branchOpen.set(mid,node.el.open));
      if(node.el.open)refreshOpen(node);
    }
    row.append(node.el);parent.append(row);
    registry.set(mid,{semantic:true,node,row});refreshChecks(node);list.querySelector('.dc-rtdb-empty-message')?.remove();return;
  }
  function entries(mid){
    return [documents.get(mid),...([...copies.values()].map(m=>m.get(mid)))].filter(Boolean);
  }
  function visibleMember(mid){
    const doc=OBS_LIVE_RTDB.AL[mid];
    return !!doc?.dv_local;
  }
  function grouped(mid){
    return Object.values(OBS_LIVE_RTDB.groups).some(g=>g.members.includes(mid));
  }
  function renderGroup(group){
    const row=document.createElement('details');row.className='dc-rtdb-doc semantic dc-rtdb-group';
    const title=document.createElement('summary'),label=document.createElement('span'),count=document.createElement('span');
    label.className='dc-rtdb-key';label.textContent=group.mid;
    count.className='dc-rtdb-empty';count.textContent=' ('+group.members.length+')';
    title.append(label,count);row.append(title);
    const children=document.createElement('div');children.className='dc-rtdb-children';row.append(children);
    const registry=new Map();copies.set(group.mid,registry);groupRows.set(group.mid,{row,children,registry});
    row.open=groupOpen.get(group.mid)??false;
    row.addEventListener('toggle',()=>{groupOpen.set(group.mid,row.open);});
    list.append(row);
    for(const mid of group.members)if(visibleMember(mid))addDocument(mid,children,registry);
  }
  function redrawTree() {
    list.replaceChildren();
    documents.clear();groupRows.clear();copies=new Map();
    for(const group of Object.values(OBS_LIVE_RTDB.groups))renderGroup(group);
    for (const mid of Object.keys(OBS_LIVE_RTDB.AL))if(!grouped(mid))addDocument(mid);
    if (!documents.size&&!groupRows.size) {
      const empty = document.createElement('div');
      empty.className = 'dc-rtdb-empty dc-rtdb-empty-message';
      empty.textContent = 'Waiting for BV metrics';
      list.appendChild(empty);
    }
  }
  function collapseAndRedraw(){groupOpen.clear();branchOpen.clear();redrawTree();}
  host.querySelector('.dc-rtdb-redraw').addEventListener('click', collapseAndRedraw);
  redrawTree();

  IRIS_EE.on('obs.live.reset',()=>{selected.clear();collapseAndRedraw();IRIS_EE.emit('obs.chart.selection');});
  IRIS_EE.on('obs.live.groups',redrawTree);
  IRIS_EE.on('obs.panel.selection',({mid})=>{for(const entry of entries(mid))if(entry.semantic)refreshChecks(entry.node);});
  IRIS_EE.on('obs.live.metric',metric=>{
    const mid=metric.mid;
    if(!OBS_LIVE_RTDB.AL[mid]?.dv_local)return;
    if(grouped(mid)){
      for(const group of Object.values(OBS_LIVE_RTDB.groups))if(group.members.includes(mid)&&visibleMember(mid)){
        if(!groupRows.has(group.mid)){redrawTree();return;}
        const g=groupRows.get(group.mid);if(!g.registry.has(mid))addDocument(mid,g.children,g.registry);
      }
    }else if(!documents.has(mid)){addDocument(mid);return;}
    const doc=OBS_LIVE_RTDB.AL[mid];
    for(const node of entries(mid)){
    if(Boolean(node.series)!==(['series','mission'].includes(doc.value?.form))){selected.delete(mid);delete doc.view_chart_keys;redrawTree();IRIS_EE.emit('obs.chart.selection');return;}
    if(node.series){updateSeriesRow(node,doc);continue;}
    if(node.semantic){
      const n=node.node,v=n.read();
      if(n.branch!==isBranch(v)){branchOpen.delete(mid);redrawTree();return;}
      if(n.branch){setSize(n,v);if(n.el.open)refreshOpen(n);}
      else{n.text.textContent=valueText(v,n);n.unit.textContent=unitText(v,n);}
      refreshChecks(n);
      continue;
    }
    }
  });
})();

