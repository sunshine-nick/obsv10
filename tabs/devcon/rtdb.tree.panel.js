// A property tree over the OBS RTDB. Only visible metric data follows drdy.
(function () {
  const host = devcon.querySelector('.dc-rtdb');
  host.innerHTML = `
    <div class="dc-rtdb-heading"><h3>RTDB</h3><select class="dc-rtdb-view"><option value="mid">MID tree</option><option value="bv" selected>BV tree</option></select><button class="dc-rtdb-redraw" type="button" title="Rebuild the tree from the current OBS RTDB">Clear / redraw</button></div>
    <label class="dc-rtdb-filter" style="display:flex;align-items:center;gap:8px;margin-bottom:8px">Device <select class="dc-rtdb-device" aria-label="Filter BV metrics by device"><option value="">All devices</option></select></label>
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
      .dc-rtdb-scroll details { margin-left:12px; min-width:0; }
      .dc-rtdb-doc { position:relative; min-width:0; }
      .dc-rtdb-doc > details { margin-left:0; }
      .dc-rtdb-doc > details > summary { padding-right:116px; overflow:hidden;
        text-overflow:ellipsis; }
      .dc-rtdb-flags { position:absolute; right:2px; top:0; display:flex; gap:5px;
        align-items:center; white-space:nowrap; }
      .dc-rtdb-flag { display:flex; gap:2px; align-items:center; cursor:pointer; }
      .devcon .dc-rtdb-flag input { padding:0; margin:0; width:14px; height:14px;
        accent-color:var(--acc3); }
      .dc-rtdb-scroll summary { cursor:pointer; white-space:nowrap; }
      .dc-rtdb-scroll summary:hover { color:#ffae72; }
      .dc-rtdb-children { border-left:1px solid var(--border); margin-left:5px;
        padding-left:3px; }
      .dc-rtdb-children.live { display:grid;
        grid-template-columns:minmax(7ch,1fr) 14ch 7ch; column-gap:5px; }
      .dc-rtdb-children.live > .dc-rtdb-leaf { display:contents; }
      .dc-rtdb-children.live > .dc-rtdb-leaf > .dc-rtdb-key { padding-left:12px; }
      .dc-rtdb-children.live > .dc-rtdb-leaf > .dc-rtdb-value { text-align:right; }
      .dc-rtdb-leaf { margin-left:17px; white-space:nowrap; }
      .dc-rtdb-key { color:#ffae72; }
      .dc-rtdb-value { color:var(--text); font-variant-numeric:tabular-nums; }
      .dc-rtdb-unit { color:var(--text); margin-left:5px; }
      .dc-rtdb-children.live .dc-rtdb-unit { margin-left:0; }
      .dc-rtdb-empty { color:var(--text); }
      .dc-rtdb-doc.semantic > details > summary { padding-right:0; }
      .dc-rtdb-doc.semantic > .dc-rtdb-leaf,
      .dc-rtdb-doc.semantic.profile { padding-left:1.1em; }
      .dc-rtdb-doc.semantic.profile { display:flex;align-items:center;gap:5px;white-space:nowrap; }
      .dc-rtdb-doc.semantic.profile > .dc-rtdb-series-check { margin:3px 6px 3px 4px;flex-shrink:0; }
      .dc-rtdb-doc.semantic .dc-rtdb-children.live { grid-template-columns:minmax(5ch,1fr) minmax(8ch,auto) 5ch; }
      .dc-rtdb-doc.semantic .dc-rtdb-key { overflow:hidden; text-overflow:ellipsis; }
      .dc-rtdb-group { margin-left:0 !important; }
      .dc-rtdb-group > .dc-rtdb-children { margin-left:5px; padding-left:3px; }
      .dc-rtdb-group > .dc-rtdb-children > .dc-rtdb-doc.semantic > .dc-rtdb-leaf,
      .dc-rtdb-group > .dc-rtdb-children > .dc-rtdb-doc.semantic.profile { padding-left:0; }
      .dc-rtdb-doc.semantic.profile { display:grid; grid-template-columns:13px minmax(max-content,1fr) max-content; column-gap:6px; }
      .dc-rtdb-doc.semantic.profile > .dc-rtdb-series-check { margin:0; }
      .dc-rtdb-doc.semantic.profile > .dc-rtdb-key { overflow:visible; text-overflow:clip; }
      .dc-rtdb-doc.semantic > .dc-rtdb-leaf { grid-template-columns:13px minmax(max-content,1fr) auto max-content !important; column-gap:6px !important; }
      .dc-rtdb-doc.semantic > .dc-rtdb-leaf > input { margin:0 !important; width:13px; height:13px; align-self:center; }
      .dc-rtdb-doc.semantic > .dc-rtdb-leaf > .dc-rtdb-unit { margin-left:0; }
      .devcon .dc-rtdb-series-check { width:13px;height:13px;margin:0 6px 0 0;padding:0;vertical-align:middle;accent-color:var(--acc3); }
    </style>
  `;
  const list = host.querySelector('.dc-rtdb-scroll');
  const documents = new Map();
  const groupOpen=new Map();
  const groupRows=new Map();
  let copies=new Map();
  let view='bv';
  const filter=host.querySelector('.dc-rtdb-device');
  const filterLabel=host.querySelector('.dc-rtdb-filter');
  let device='';
  function updateDevices(){
    const names=new Map();
    for(const d of [...CORE_CONNECTION.expected(),...CORE_CONNECTION.rows()])if(d.cid)names.set(d.cid,d.name||d.id||d.cid);
    const ids=[...new Set(Object.values(OBS_LIVE_RTDB.AL).filter(d=>d.kind==='bv').map(d=>d.cid))].sort((a,b)=>(names.get(a)||a).localeCompare(names.get(b)||b));
    if(device&&!ids.includes(device))device='';
    const options=[['','All devices'],...ids.map(cid=>[cid,(names.get(cid)||cid)+' ('+cid+')'])];
    if(JSON.stringify(options)!==filter.dataset.options){filter.replaceChildren(...options.map(([value,label])=>new Option(label,value)));filter.dataset.options=JSON.stringify(options);}
    filter.value=device;
    filterLabel.style.display=view==='bv'?'flex':'none';
  }
  filter.onchange=()=>{device=filter.value;redrawTree();};
  const selected=new Set();
  globalThis.OBS_CHART_SELECTION=selected;
  function isProfile(mid){
    const v=OBS_LIVE_RTDB.AL[mid]?.value;
    return ['series','mission'].includes(v?.form)||!!v&&typeof v==='object'&&Number.isFinite(v.start_ts)&&Number.isFinite(v.interval)&&Number.isInteger(v.count)&&v.count>0&&Object.hasOwn(v,'P00');
  }
  function numericKeys(mid){
    if(['series','mission'].includes(OBS_LIVE_RTDB.AL[mid]?.form))return ['series'];
    if(isProfile(mid))return [];
    const value=OBS_LIVE_RTDB.AL[mid]?.value;
    return value!==null&&typeof value==='object'?Object.keys(value).filter(k=>Number.isFinite(value[k])):Number.isFinite(value)?['value']:[];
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
  function refreshChecks(node){
    const mid=node.owner.mid,keys=numericKeys(mid),chosen=selectedKeys(mid);
    const count=keys.filter(k=>chosen.has(k)).length;
    if(node.chartCheck){
      node.chartCheck.checked=keys.length>0&&count===keys.length;
      node.chartCheck.indeterminate=count>0&&count<keys.length;
      node.chartCheck.disabled=!keys.length;
      node.chartCheck.hidden=isProfile(mid);
    }
    if(isProfile(mid)&&selected.has(mid)){
      selected.delete(mid);delete OBS_LIVE_RTDB.AL[mid].view_chart_keys;
      IRIS_EE.emit('obs.chart.selection');
    }
    if(!node.branch)return;
    for(const [key,child] of node.items){
      if(child.branch)continue;
      if(keys.includes(key)){
        if(!child.chartCheck){
          const check=document.createElement('input');check.type='checkbox';check.className='dc-rtdb-series-check';
          check.setAttribute('aria-label','Plot '+mid+'.'+key);
          check.onclick=e=>e.stopPropagation();
          check.onchange=()=>{
            const next=new Set(selectedKeys(mid));
            if(check.checked)next.add(key);else next.delete(key);
            updateSelection(mid,[...next]);
          };
          child.el.querySelector('.dc-rtdb-key').prepend(check);child.chartCheck=check;
        }
        child.chartCheck.checked=chosen.has(key);
      }else if(child.chartCheck){child.chartCheck.remove();child.chartCheck=null;}
    }
  }
  host.querySelector('.dc-rtdb-view').onchange=e=>{view=e.target.value;redrawTree();};
  const isBranch = value => value !== null && typeof value === 'object';
  const keysOf = value => Array.isArray(value) ?
    Array.from({ length:value.length }, (_, index) => String(index)) : Object.keys(value);
  // Unit names moved from the V8 lookup previously retained in index.js.
  const units = Object.freeze({
    temp:'deg C', temp1:'deg C', temp2:'deg C', DP:'deg C', latemp:'deg C',
    lmxtemp:'deg C', lmntemp:'deg C', datemp:'deg C', dmxtemp:'deg C',
    dmntemp:'deg C', lmxtdif:'deg C', dmntdif:'deg C', tref:'deg C',
    mae:'deg C', rms:'deg C', acorr:'deg C', bcorr:'deg C', ctdiff:'deg C',
    tdiff:'deg C', mv1:'mV', mv2:'mV', gr1ch1:'ohm', gr2ch1:'ohm', gr3ch1:'ohm',
    gr1ch2:'ohm', gr2ch2:'ohm', gr3ch2:'ohm', rdiff:'ohm', aoff:'ohm', boff:'ohm',
    res1:'ohm', res2:'ohm', rvcalc:'%', larv:'%', darv:'%', lmxrv:'%',
    dmxrv:'%', lmnrv:'%', dmnrv:'%', href:'%', humi:'%', rh:'%', co2:'ppm',
    press:'hPa', apres:'hPa', ts:'ms', vpd:'kPa', svpd:'kPa', svpw:'kPa', lavpd:'kPa',
    davpd:'kPa', lmxvpd:'kPa', dmxvpd:'kPa', lmnvpd:'kPa', dmnvpd:'kPa',
    vref:'kPa', vp:'kPa', ah:'g/m3', vpd2:'g/m3', lstart:'dec hr', dstart:'dec hr'
  });
  const visibleKeys = node => {
    const value = node.read();
    if (node.document && value.view_live_only) {
      return [...new Set(['bindex', ...(Array.isArray(value.keys) ? value.keys : []), 'ts'])]
        .filter(key => Object.hasOwn(value, key));
    }
    return keysOf(value);
  };
  const valueText = (value, node) => {
    if (value === undefined) return 'undefined';
    if (typeof value === 'number' && !Number.isFinite(value)) return String(value);
    let raw;
    try { raw = JSON.stringify(value); } catch (_) { raw = String(value); }
    return raw;
  };
  const unitText = (value, node) => {
    const doc = node.owner;
    if(doc?.semantic)return typeof value==='number'?doc.unit:'';
    const metric = node.key === 'ts' || doc?.keys?.includes(node.key);
    return doc?.view_units && metric && typeof value === 'number' ?
      units[node.key] || '' : '';
  };

  function makeNode(key, read, owner = null, isDocument = false) {
    const value = read();
    const branch = isBranch(value);
    const node = { key, read, branch, owner, document:isDocument, items:new Map() };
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
      line.append(label, text, unit);
      node.el = line;
      node.text = text;
      node.unit = unit;
    }
    return node;
  }

  function setSize(node, value) {
    node.size.textContent = ' ' + (Array.isArray(value) ? '[' + value.length + ']' :
      '{' + visibleKeys(node).length + '}');
  }

  // Reconcile only descendants that are already visible. A closed branch
  // has no rendered children and reads the current JSON when next opened.
  function refreshOpen(node) {
    if (!node.el.open) return;
    const value = node.read();
    if (!isBranch(value)) return;
    if (node.document) node.children.classList.toggle('live', !!value.view_live_only);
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
    if(node.owner?.semantic&&node.chartCheck)refreshChecks(node);
  }

  function updateDocumentLabel(node,mid) {
    const doc=OBS_LIVE_RTDB.AL[mid];
    const label=node.el.querySelector('.dc-rtdb-key');
    label.textContent=mid;
    node.el.querySelector('summary').title=label.textContent;
  }
  function updateSeriesRow(entry,doc){
    const v=doc.value;
    entry.summary.textContent=' '+(doc.form==='mission'?'MissionBV':'SeriesBV')+' ['+v.count+'] '+doc.unit;
    entry.row.title=doc.form==='mission'?'Start: '+new Date(v.start_ts).toLocaleString()+' · interval: '+v.interval+' s':'Ordered sequence · '+v.count+' values';
  }
  function addDocument(mid, parent=list, registry=documents) {
    if (registry.has(mid)) return;
    const doc = OBS_LIVE_RTDB.AL[mid];
    if(!doc||doc.kind!==view||(view==='bv'&&device&&doc.cid!==device))return;
    if(view==='bv'){
      const row=document.createElement('div');row.className='dc-rtdb-doc semantic';
      if(['series','mission'].includes(doc.form)){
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
      const check=document.createElement('input');check.type='checkbox';
      check.setAttribute('aria-label','Plot all '+mid+' series');
      check.onchange=()=>updateSelection(mid,check.checked?numericKeys(mid):[]);
      const read=()=>OBS_LIVE_RTDB.AL[mid]?.value;
      const owner={get unit(){return OBS_LIVE_RTDB.AL[mid]?.unit||units[mid.replace(/-\d+$/,'')]||'';},view_units:true,semantic:true,mid};
      const node=makeNode(mid,read,owner);
      node.chartCheck=check;
      const header=node.branch?node.el.querySelector('summary'):node.el;
      header.prepend(check);check.style.marginRight='6px';
      check.onclick=e=>e.stopPropagation();
      if(node.branch){node.children.classList.add('live');node.el.open=!isProfile(mid);refreshOpen(node);}
      else{node.el.style.marginLeft='0';node.el.style.display='grid';node.el.style.gridTemplateColumns='auto minmax(7ch,1fr) auto 5ch';node.el.style.gap='5px';}
      row.append(node.el);parent.append(row);
      registry.set(mid,{semantic:true,node,row});refreshChecks(node);list.querySelector('.dc-rtdb-empty-message')?.remove();return;
    }
    if (typeof doc.view_live_only !== 'boolean') doc.view_live_only = true;
    if (typeof doc.view_units !== 'boolean') doc.view_units = true;
    const node = makeNode(mid, () => OBS_LIVE_RTDB.AL[mid], doc, true);
    updateDocumentLabel(node,mid);
    const row = document.createElement('div');
    row.className = 'dc-rtdb-doc';
    row.appendChild(node.el);
    const flags = document.createElement('span');
    flags.className = 'dc-rtdb-flags';
    for (const [field, title] of [['view_live_only', 'Live'], ['view_units', 'Units']]) {
      const control = document.createElement('label');
      control.className = 'dc-rtdb-flag';
      control.title = field === 'view_live_only' ? 'Show only current metric data' :
        'Annotate metric values with units';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!doc[field];
      input.addEventListener('change', () => {
        doc[field] = input.checked;
        if (node.el.open) refreshOpen(node);
        else setSize(node, doc);
      });
      control.append(input, document.createTextNode(title));
      flags.appendChild(control);
    }
    row.appendChild(flags);
    registry.set(mid, node);
    parent.appendChild(row);
    list.querySelector('.dc-rtdb-empty-message')?.remove();
    node.el.open = true;
    refreshOpen(node);
  }
  function refreshMetricField(node, key) {
    let child = node.items.get(key);
    const read = () => node.read()?.[key];
    const value = read();
    if (!child || child.branch !== isBranch(value)) {
      child?.el.remove();
      child = makeNode(key, read, node.owner);
      node.items.set(key, child);
      node.children.appendChild(child.el);
    } else if (child.branch) {
      if (child.el.open) refreshOpen(child);
    } else {
      const next = valueText(value, child);
      if (child.text.textContent !== next) child.text.textContent = next;
      const unit = unitText(value, child);
      if (child.unit.textContent !== unit) child.unit.textContent = unit;
    }
  }
  function entries(mid){
    return [documents.get(mid),...([...copies.values()].map(m=>m.get(mid)))].filter(Boolean);
  }
  function visibleMember(mid){
    const doc=OBS_LIVE_RTDB.AL[mid];
    return doc?.kind==='bv'&&(!device||doc.cid===device);
  }
  function grouped(mid){
    return view==='bv'&&Object.values(OBS_LIVE_RTDB.groups).some(g=>g.members.includes(mid));
  }
  function renderGroup(group){
    if(device&&!group.members.some(visibleMember)&&group.cid!==device)return;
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
    updateDevices();
    list.replaceChildren();
    documents.clear();groupRows.clear();copies=new Map();
    if(view==='bv')for(const group of Object.values(OBS_LIVE_RTDB.groups))renderGroup(group);
    for (const mid of Object.keys(OBS_LIVE_RTDB.AL))if(!grouped(mid))addDocument(mid);
    if (!documents.size&&!groupRows.size) {
      const empty = document.createElement('div');
      empty.className = 'dc-rtdb-empty dc-rtdb-empty-message';
      empty.textContent = view==='bv'?'Waiting for BV metrics':'Waiting for MID metrics';
      list.appendChild(empty);
    }
  }
  host.querySelector('.dc-rtdb-redraw').addEventListener('click', redrawTree);
  redrawTree();

  IRIS_EE.on('obs.live.reset',()=>{selected.clear();device='';redrawTree();IRIS_EE.emit('obs.chart.selection');});
  IRIS_EE.on('obs.live.groups',redrawTree);
  IRIS_EE.on('obs.live.metric',metric=>{
    const mid=metric.mid;
    if(metric.kind==='bv')updateDevices();
    if(grouped(mid)){
      for(const group of Object.values(OBS_LIVE_RTDB.groups))if(group.members.includes(mid)&&visibleMember(mid)){
        if(!groupRows.has(group.mid)){redrawTree();return;}
        const g=groupRows.get(group.mid);if(!g.registry.has(mid))addDocument(mid,g.children,g.registry);
      }
    }else if(!documents.has(mid)){addDocument(mid);return;}
    const doc=OBS_LIVE_RTDB.AL[mid];
    for(const node of entries(mid)){
    if(view==='bv'&&Boolean(node.series)!==(['series','mission'].includes(doc.form))){selected.delete(mid);delete doc.view_chart_keys;redrawTree();IRIS_EE.emit('obs.chart.selection');return;}
    if(node.series){updateSeriesRow(node,doc);continue;}
    if(node.semantic){
      const n=node.node,v=n.read();
      if(n.branch!==isBranch(v)){redrawTree();return;}
      if(n.branch){setSize(n,v);if(n.el.open)refreshOpen(n);}
      else{n.text.textContent=valueText(v,n);n.unit.textContent=unitText(v,n);}
      refreshChecks(n);
      continue;
    }
    updateDocumentLabel(node,mid);
    if(node.el.open)refreshOpen(node);
    }
  });
})();
