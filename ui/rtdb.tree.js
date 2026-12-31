// Shared RTDB BV tree. Selection and RTDB context are injected by the consumer.
(function () {
  function create({host,context=OBS_LIVE_RTDB,keysFor,selected=()=>false,onSelect=()=>{},onValue,valueSelected=()=>false,selectionLabel="Select",heading=true}){
  const AL=context.AL,groups=context.groups||{};
  host.classList.add("obs-rtdb-tree");
  host.innerHTML = `
    ${heading?'<div class="dc-rtdb-heading"><h3>RTDB</h3><button class="dc-rtdb-redraw" type="button" title="Rebuild the tree from the current RTDB">Clear / redraw</button></div><p class="dc-rtdb-scope">Live RTDB · current metric values only</p>':''}
    <div class="dc-rtdb-scroll" role="tree" aria-label="RTDB properties"></div>
    <style>
      .obs-rtdb-tree { display:flex;flex-direction:column;min-height:0;min-width:0; }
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
        grid-template-columns:13px 4ch minmax(max-content,1fr) auto max-content; column-gap:6px;
        align-items:center; white-space:nowrap; min-width:0; margin:0; }
      .dc-rtdb-doc.semantic.profile { grid-template-columns:13px 4ch minmax(max-content,1fr) max-content; }
      .dc-rtdb-key { color:#ffae72; }
      .dc-rtdb-flag { display:inline-block; width:4ch; min-width:4ch; color:var(--text); white-space:pre; }
      .dc-rtdb-scroll summary > .dc-rtdb-flag { margin-right:6px; }
      .dc-rtdb-value { color:var(--text); font-variant-numeric:tabular-nums; text-align:right; }
      .dc-rtdb-value[data-panel]{cursor:pointer}
      .dc-rtdb-value[data-panel]:focus-visible{text-decoration:underline;outline:none}
      .dc-rtdb-value[data-type="s"],.dc-rtdb-value[data-type="o"],.dc-rtdb-value[data-type="b"]{color:#c060ff}
      .dc-rtdb-value[data-type="a"]{color:#ff8c00}
      .dc-rtdb-value[data-type="x"],.dc-rtdb-value[data-type="e"]{color:#ff3030}
      .dc-rtdb-unit { color:var(--text); }
      .dc-rtdb-empty { color:var(--text); }
      .dc-rtdb-check-slot { display:flex; align-items:center; width:13px; }
      .obs-rtdb-tree .dc-rtdb-series-check { width:13px; height:13px; margin:0; padding:0;
        vertical-align:middle; accent-color:var(--acc3); }
    </style>
  `;
  const list = host.querySelector('.dc-rtdb-scroll');
  const documents = new Map();
  const groupOpen=new Map();
  const branchOpen=new Map();
  const groupRows=new Map();
  let copies=new Map();
  const available=mid=>keysFor?keysFor(mid):numericKeys(AL,mid);
  // Every selectable leaf owns one checkbox. Compound BV headings are
  // disclosure controls only, never chart-selection controls.
  function leafCheck(node,mid,key,keys){
    const enabled=keys.includes(key),checked=selected(mid,key);
    if(!node.chartCheck){
      const check=document.createElement('input');check.type='checkbox';check.className='dc-rtdb-series-check';
      check.setAttribute('aria-label',selectionLabel+' '+mid+(key==='value'?'':'.'+key));
      check.onclick=e=>e.stopPropagation();
      check.onchange=()=>{onSelect(mid,key,check.checked);refreshSelection(mid);};
      node.slot.append(check);node.chartCheck=check;
    }
    node.text.dataset.type=AL[mid]?.types?.[key]||"d";
    node.chartCheck.checked=checked;
    node.chartCheck.disabled=!enabled&&!checked;
    if(onValue){
      const open=valueSelected(mid,key),can=enabled||open;
      if(can){
        node.text.dataset.panel=open?"open":"closed";
        node.text.tabIndex=0;node.text.setAttribute("role","button");
        node.text.setAttribute("aria-pressed",String(open));node.text.title="Toggle live number panel";
        node.text.onclick=()=>onValue(mid,key);
        node.text.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onValue(mid,key);}};
      }else{
        delete node.text.dataset.panel;node.text.removeAttribute("tabindex");node.text.removeAttribute("role");
        node.text.removeAttribute("aria-pressed");node.text.removeAttribute("title");node.text.onclick=node.text.onkeydown=null;
      }
    }
  }
  function refreshChecks(node){
    const mid=node.owner.mid,keys=available(mid);
    if(!node.branch){leafCheck(node,mid,'value',keys);return;}
    for(const [key,child] of node.items)if(!child.branch)leafCheck(child,mid,key,keys);
  }
  function refreshSelection(mid){
    const all=mid===undefined?[...documents.values(),...[...copies.values()].flatMap(m=>[...m.values()])]:entries(mid);
    for(const entry of all){
      if(entry.series){entry.check.checked=selected(entry.mid,"series");entry.check.disabled=!available(entry.mid).includes("series")&&!entry.check.checked;}
      else if(entry.semantic)refreshChecks(entry.node);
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

  const aggregationNames={a:"Average",l:"Last",s:"Sum",n:"Omit from older history"};
  const directionNames={i:"Input",o:"Output","-":"No assigned direction"};
  const operationalNames={d:"Display only",s:"Settable",o:"Override available",a:"Override active",b:"Bounded",x:"Out of bounds",e:"Error"};
  // The buffer mode is taken from the actual ring, not the most recent
  // FAST packet. Each other position describes the current property metadata.
  function setFlag(flag,mid,property){
    const doc=AL[mid];
    const nonlinear=!!doc?.history_nl,known=Number.isInteger(doc?.bsize)&&doc.bsize>0;
    const mode=known?(nonlinear?"N":"L"):" ";
    let label=known?(nonlinear?"Non-linear: A "+doc.bsize+" · B "+doc.history_nl.older.bsize+" · interval "+doc.history_nl.interval_ms/1000+" s":"Linear: "+doc.bsize+" samples"):"Buffer unavailable";
    let code=mode+"   ";
    if(property!==null){
      const value=doc?.value,compound=doc?.native_bv&&value!==null&&typeof value==="object"&&!Array.isArray(value);
      const keys=compound?Object.keys(value):["value"];
      const key=keys.includes(property)?property:"value";
      const v=compound&&keys.includes(property)?value[property]:value;
      const codes=typeof doc?.aggregation==="string"?doc.aggregation.split(","):[];
      const specified=codes.length===keys.length?codes[keys.indexOf(key)]:codes.length===1?codes[0]:undefined;
      const accumulator=doc?.history_nl?.accumulator?.[key];
      const a=aggregationNames[specified]?specified:(v==null?(accumulator?.[0]==="l"?"l":"a"):typeof v==="number"?"a":"l");
      const t=doc?.types?.[key]||"d";
      const direction=doc?.directions?.[key]||"i";
      code=mode+a+t+direction;
      label+=" · "+aggregationNames[a]+(known&&!nonlinear?" (linear history unchanged)":"")+" · "+(operationalNames[t]||t)+" · "+(directionNames[direction]||direction);
    }
    if(flag.textContent!==code)flag.textContent=code;
    if(flag.title!==label)flag.title=label;
  }
  function makeFlag(mid,property){
    const flag=document.createElement("span");flag.className="dc-rtdb-flag";
    setFlag(flag,mid,property);
    return flag;
  }

  function makeNode(key, read, owner = null, property=null) {
    const value = read();
    const branch = isBranch(value);
    const node = { key, read, branch, owner, property, items:new Map() };
    node.flag=makeFlag(owner?.mid,branch?property:property??"value");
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
      summary.append(node.flag, label, size);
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
      line.append(slot, node.flag, label, text, unit);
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
    setFlag(node.flag,node.owner?.mid,node.property);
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
        child = makeNode(key, read, node.owner,node.property??key);
        node.items.set(key, child);
      } else if (child.branch) {
        if (child.el.open) refreshOpen(child);
      } else {
        const next = valueText(current, child);
        if (child.text.textContent !== next) child.text.textContent = next;
        const unit = unitText(current, child);
        if (child.unit.textContent !== unit) child.unit.textContent = unit;
      }
      setFlag(child.flag,node.owner?.mid,child.property);
      if (child.el.parentNode !== node.children) node.children.appendChild(child.el);
    }
    if(node.root)refreshChecks(node);
  }

  function updateSeriesRow(entry,doc){
    const v=doc.value;
    setFlag(entry.flag,entry.mid,"value");
    entry.summary.textContent=' '+(doc.value?.form==='mission'?'MissionBV':'SeriesBV')+' ['+v.count+'] '+doc.unit;
    entry.row.title=doc.value?.form==='mission'?'Start: '+new Date(v.start_ts).toLocaleString()+' · interval: '+v.interval+' s':'Ordered sequence · '+v.count+' values';
  }
  function addDocument(mid, parent=list, registry=documents) {
    if (registry.has(mid)) return;
    const doc = AL[mid];
    if(!doc?.dv_local)return;
    const row=document.createElement('div');row.className='dc-rtdb-doc semantic';
    if(['series','mission'].includes(doc.value?.form)){
      row.classList.add('profile');
      const label=document.createElement('span');label.className='dc-rtdb-key';label.textContent=mid;
      const summary=document.createElement('span');summary.className='dc-rtdb-value';
      const check=document.createElement('input');check.type='checkbox';check.className='dc-rtdb-series-check';
      check.setAttribute('aria-label',selectionLabel+' '+mid+' profile');check.checked=selected(mid,'series');check.disabled=!available(mid).includes('series')&&!check.checked;
      check.onchange=()=>{onSelect(mid,'series',check.checked);refreshSelection(mid);};
      const flag=makeFlag(mid,"value");
      row.append(check,flag,label,summary);parent.append(row);
      const entry={series:true,row,summary,check,mid,flag};registry.set(mid,entry);updateSeriesRow(entry,doc);
      list.querySelector('.dc-rtdb-empty-message')?.remove();return;
    }
    const read=()=>AL[mid]?.value;
    const owner={get units(){return AL[mid]?.units;},get unit(){return OBS_RTDB_CONTEXT.unitFor(mid,AL[mid]?.unit);},semantic:true,mid};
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
    const doc=AL[mid];
    return !!doc?.dv_local;
  }
  function grouped(mid){
    return Object.values(groups).some(g=>g.members.includes(mid));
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
    for(const group of Object.values(groups))renderGroup(group);
    for (const mid of Object.keys(AL))if(!grouped(mid))addDocument(mid);
    if (!documents.size&&!groupRows.size) {
      const empty = document.createElement('div');
      empty.className = 'dc-rtdb-empty dc-rtdb-empty-message';
      empty.textContent = 'Waiting for BV metrics';
      list.appendChild(empty);
    }
  }
  function collapseAndRedraw(){groupOpen.clear();branchOpen.clear();redrawTree();}
  host.querySelector('.dc-rtdb-redraw')?.addEventListener('click', collapseAndRedraw);
  redrawTree();

  function metric(metric){
    const mid=metric.mid;
    if(!AL[mid]?.dv_local)return;
    if(grouped(mid)){
      for(const group of Object.values(groups))if(group.members.includes(mid)&&visibleMember(mid)){
        if(!groupRows.has(group.mid)){redrawTree();return;}
        const g=groupRows.get(group.mid);if(!g.registry.has(mid))addDocument(mid,g.children,g.registry);
      }
    }else if(!documents.has(mid)){addDocument(mid);return;}
    const doc=AL[mid];
    for(const node of entries(mid)){
    if(Boolean(node.series)!==(['series','mission'].includes(doc.value?.form))){redrawTree();return;}
    if(node.series){updateSeriesRow(node,doc);refreshSelection(mid);continue;}
    if(node.semantic){
      const n=node.node,v=n.read();
      if(n.branch!==isBranch(v)){branchOpen.delete(mid);redrawTree();return;}
      setFlag(n.flag,mid,n.branch?null:"value");
      if(n.branch){setSize(n,v);if(n.el.open)refreshOpen(n);}
      else{n.text.textContent=valueText(v,n);n.unit.textContent=unitText(v,n);}
      refreshChecks(n);
      continue;
    }
    }
  }
  return {metric,redraw:redrawTree,reset:collapseAndRedraw,refreshSelection,destroy(){host.replaceChildren();}};
  }
  function isProfile(AL,mid){
    const v=AL[mid]?.value;
    return ['series','mission'].includes(v?.form)||!!v&&typeof v==='object'&&Number.isFinite(v.start_ts)&&Number.isFinite(v.interval)&&Number.isInteger(v.count)&&v.count>0&&Object.hasOwn(v,'P00');
  }
  const plottable=v=>Number.isFinite(v)||typeof v==="boolean";
  function numericKeys(AL,mid){
    if(!AL[mid]?.dv_local)return [];
    if(['series','mission'].includes(AL[mid]?.value?.form))return ['series'];
    if(isProfile(AL,mid))return [];
    const value=AL[mid]?.value;
    return value!==null&&typeof value==='object'?Object.keys(value).filter(k=>plottable(value[k])):plottable(value)?['value']:[];
  }
  globalThis.OBS_RTDB_TREE=Object.freeze({create,numericKeys});
})();

