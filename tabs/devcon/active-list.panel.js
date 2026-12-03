// Operations: expected configuration and observed live health are distinct views.
// Expected edits use the existing HIRS managed DB record, not OBS local storage.
(function () {
  const host = devcon.querySelector('.dc-active-list');
  const EXPECTED_ID = '/CORE/LL/expected';
  const inventory = new Map(), live = new Map();
  let duplicates = new Set(), busy = false, editing = false, selected = '';
  let message = '';

  host.innerHTML = `
    <div class="dc-al-heading"><h3>Devices</h3></div>
    <div class="dc-al-section-head">
      <strong>Expected</strong><span class="dc-al-expected-count"></span>
      <button class="dc-al-add" type="button">Add</button>
    </div>
    <div class="dc-al-editor" hidden>
      <div class="dc-al-fields">
        <label>Name <input class="dc-al-id" placeholder="Janus1" maxlength="60"></label>
        <label>IP address <input class="dc-al-address" placeholder="192.168.2.194"></label>
        <label>CID <input class="dc-al-cid-input" placeholder="XEK2X8" maxlength="6"></label>
        <label>MAC <input class="dc-al-mac" placeholder="F4:12:FA:E9:8B:A8"></label>
        <label>Type <input class="dc-al-type" placeholder="JANUS" maxlength="30"></label>
        <label class="dc-al-check"><input class="dc-al-enabled" type="checkbox" checked> Enabled</label>
        <label class="dc-al-check"><input class="dc-al-accepted" type="checkbox" checked> Accepted</label>
      </div>
      <div class="dc-al-editor-actions">
        <button class="dc-al-save" type="button">Save</button>
        <button class="dc-al-cancel" type="button">Cancel</button>
      </div>
    </div>
    <div class="dc-al-expected dc-al-scroll" aria-label="Expected devices"></div>
    <div class="dc-al-section-head"><strong>Live</strong><span class="dc-al-live-count"></span></div>
    <div class="dc-al-live dc-al-scroll" aria-label="Live devices"></div>
    <p class="dc-al-message" role="status" aria-live="polite"></p>
    <style>
      .dc-al-heading {display:flex;align-items:center;margin-bottom:8px;}
      .dc-al-heading h3 {margin:0;}
      .dc-al-section-head {display:flex;align-items:center;gap:8px;margin:8px 0 5px;}
      .dc-al-section-head span {color:#ffae72;margin-left:auto;}
      .dc-al-scroll {min-height:65px;max-height:32vh;overflow:auto;background:var(--bg);
        border:1px solid var(--border);border-radius:7px;padding:6px;
        font:var(--fs_mono) ui-monospace,Consolas,monospace;}
      .dc-al-expected {flex:1;min-height:85px;}
      .dc-al-live {flex:1;min-height:85px;}
      .dc-al-device {margin-bottom:4px;}
      .dc-al-device summary {cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
      .dc-al-device summary:hover {color:#ffae72;}
      .dc-al-cid {color:#ffae72;}
      .dc-al-state {margin-left:8px;color:#b8c3d7;}
      .dc-al-state.active {color:var(--text);}
      .dc-al-state.error {color:#ffae72;}
      .dc-al-hb,.dc-al-next {color:#b8c3d7;font-variant-numeric:tabular-nums;}
      .dc-al-live {overflow-x:auto;}
      .dc-al-live .dc-al-device summary {display:grid;
        grid-template-columns:7ch minmax(12ch,1fr) 9ch 9ch 12ch;
        align-items:center;gap:8px;min-width:440px;padding-left:12px;
        position:relative;list-style:none;text-overflow:clip;}
      .dc-al-live .dc-al-device summary::-webkit-details-marker {display:none;}
      .dc-al-live .dc-al-device summary::before {content:'▸';position:absolute;left:0;color:var(--text2);}
      .dc-al-live .dc-al-device[open] summary::before {content:'▾';}
      .dc-al-live .dc-al-device summary > span {min-width:0;overflow:hidden;text-overflow:ellipsis;}
      .dc-al-live .dc-al-state {margin-left:0;}
      .dc-al-live .dc-al-hb {text-align:right;}
      .dc-al-live .dc-al-next {text-align:right;}
      .dc-al-children {border-left:1px solid var(--border);margin-left:5px;padding-left:10px;}
      .dc-al-leaf {display:grid;grid-template-columns:minmax(10ch,auto) minmax(0,1fr);
        column-gap:8px;padding:2px 0;}
      .dc-al-key {color:#ffae72;}
      .dc-al-value {overflow-wrap:anywhere;}
      .dc-al-empty {color:#b8c3d7;padding:4px;}
      .dc-al-editor {border:1px solid var(--border);border-radius:7px;padding:9px;background:var(--bg);margin:5px 0;}
      .dc-al-fields {display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;}
      .dc-al-fields label {font-size:.8em;display:flex;flex-direction:column;gap:3px;}
      .dc-al-fields input {box-sizing:border-box;width:100%;min-width:0;padding:5px;}
      .dc-al-fields .dc-al-check {flex-direction:row;align-items:center;}
      .dc-al-fields .dc-al-check input {width:auto;}
      .dc-al-editor-actions {display:flex;gap:6px;margin-top:9px;}
      .dc-al-delete {margin:7px 0;padding:5px 9px;}
      .dc-al-message {color:#b8c3d7;font-size:.8em;margin:6px 0 0;min-height:1em;overflow-wrap:anywhere;}
      .dc-active-list [hidden] {display:none;}
    </style>`;

  const expectedHost=host.querySelector('.dc-al-expected');
  const liveHost=host.querySelector('.dc-al-live');
  const editor=host.querySelector('.dc-al-editor');
  const add=host.querySelector('.dc-al-add');
  const save=host.querySelector('.dc-al-save');
  const status=host.querySelector('.dc-al-message');
  const fields={
    id:host.querySelector('.dc-al-id'),address:host.querySelector('.dc-al-address'),
    cid:host.querySelector('.dc-al-cid-input'),mac:host.querySelector('.dc-al-mac'),
    type:host.querySelector('.dc-al-type'),enabled:host.querySelector('.dc-al-enabled'),
    accepted:host.querySelector('.dc-al-accepted')
  };
  const countExpected=host.querySelector('.dc-al-expected-count');
  const countLive=host.querySelector('.dc-al-live-count');

  function note(value) {message=value;status.textContent=value;}
  function leaf(parent,key,value) {
    const row=document.createElement('div');row.className='dc-al-leaf';
    const name=document.createElement('span');name.className='dc-al-key';name.textContent=key;
    const data=document.createElement('span');data.className='dc-al-value';
    data.textContent=value==null||value===''?'—':String(value);
    row.append(name,data);parent.appendChild(row);
  }
  function detailsFor(parent,key,title,state,data,deleteAction,showHeartbeat=false) {
    const el=document.createElement('details');el.className='dc-al-device';el.dataset.key=key;
    const head=document.createElement('summary');
    const cid=document.createElement('span');cid.className='dc-al-cid';cid.textContent=data.cid||'(unassigned)';
    const name=document.createElement('span');name.textContent=showHeartbeat?title:' · '+title;
    head.append(cid,name);
    if(state) {
      const stateNode=document.createElement('span');stateNode.className='dc-al-state '+state.cls;
      stateNode.textContent=showHeartbeat?state.text:' · '+state.text;head.append(stateNode);
    }
    if(showHeartbeat) {
      const hb=document.createElement('span');hb.className='dc-al-hb';
      const next=document.createElement('span');next.className='dc-al-next';
      const seen=Number(data.last_seen);
      hb.textContent=Number.isSafeInteger(data.seqnr)?`HB ${data.seqnr}`:'HB —';
      if(Number.isFinite(seen) && seen>0) {
        const age=Math.max(0,Date.now()-seen);
        next.textContent=age<=60000?`next ${Math.max(0,Math.ceil((60000-age)/1000))}s`:
          `late ${Math.floor((age-60000)/1000)}s`;
      } else next.textContent='awaiting HB';
      head.append(hb,next);
    }
    const children=document.createElement('div');children.className='dc-al-children';
    for(const [k,v] of Object.entries(data))leaf(children,k,v);
    if(deleteAction) {
      const button=document.createElement('button');button.type='button';
      button.className='dc-al-delete';button.textContent='Delete';
      button.disabled=busy;button.addEventListener('click',()=>deleteAction(data));
      children.appendChild(button);
    }
    el.append(head,children);parent.appendChild(el);
    return el;
  }
  function stateFor(row) {
    if(duplicates.has(row.cid)||/duplicate|invalid|mismatch/i.test(row.verification||''))
      return {cls:'error',text:row.verification||'duplicate'};
    if(row.health==='lost'||row.health==='overdue')
      return {cls:'error',text:row.health};
    if(row.phase==='active')return {cls:'active',text:'active'};
    return {cls:'',text:row.phase||'discovery'};
  }
  function render() {
    const openExpected=new Set([...expectedHost.querySelectorAll('details[open]')].map(el=>el.dataset.key));
    const openLive=new Set([...liveHost.querySelectorAll('details[open]')].map(el=>el.dataset.key));
    expectedHost.replaceChildren();liveHost.replaceChildren();
    const expected=[...inventory.values()].sort((a,b)=>String(a.id).localeCompare(String(b.id)));
    const observed=[...live.values()].sort((a,b)=>String(a.cid).localeCompare(String(b.cid)));
    countExpected.textContent=String(expected.length);
    countLive.textContent=String(observed.length);
    add.disabled=true;
    if(!expected.length) {
      const empty=document.createElement('div');empty.className='dc-al-empty';
      empty.textContent='No expected entries advertised by the primary server.';
      expectedHost.appendChild(empty);
    }
    for(const entry of expected) {
      const row=detailsFor(expectedHost,entry.cid||entry.id,entry.id||entry.type||'device',
        {cls:entry.enabled?'active':'',text:entry.enabled?'enabled':'disabled'},entry,null);
      row.open=openExpected.has(row.dataset.key);
    }
    if(!observed.length) {
      const empty=document.createElement('div');empty.className='dc-al-empty';
      empty.textContent='No live heartbeats received';liveHost.appendChild(empty);
    }
    for(const entry of observed) {
      const row=detailsFor(liveHost,entry.cid||entry.id,entry.name||entry.id||entry.type||'device',
        stateFor(entry),entry,null,true);
      row.open=openLive.has(row.dataset.key);
    }
    status.textContent='Read-only until V10 orchestration is implemented.';
  }
  function refresh(){
    inventory.clear();for(const row of CORE_CONNECTION.expected())inventory.set(row.cid||row.id,row);
    live.clear();for(const row of CORE_CONNECTION.rows())live.set(row.cid||row.id,row);
    render();
  }
  CORE_CONNECTION.subscribe(refresh);
  IRIS_EE.every('obs.operations.ll.refresh',1000,render,null);
  refresh();
})();
