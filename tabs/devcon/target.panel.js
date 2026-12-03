(function () {
  let host=null, select=null, input=null, unsubscribe=null;
  let autoConnect=false, profileURL='', selectedCID='';
  const targets=new Map();
  function renderState() {
    if(!host)return;
    const state=OBS_WS.state();
    host.querySelector('.dc-state').textContent=`${state.state}${state.url ? ' · '+state.url : ''}`;
    const toggle=host.querySelector('.dc-auto');
    toggle.textContent='Auto connect: '+(autoConnect ? 'on' : 'off');
    toggle.setAttribute('aria-pressed',String(autoConnect));
  }
  function connect() {
    let address;
    try {address=new URL(input ? input.value : profileURL).href; if(!/^wss?:/.test(address))throw Error('WebSocket URL required');}
    catch(error) {if(host)host.querySelector('.dc-state').textContent=error.message;return;}
    const current=OBS_WS.state();
    if(current.wanted && current.url===address)return;
    const row=targets.get(selectedCID);
    CORE_CONNECTION.connect(address);
  }
  function refreshTargets() {
    targets.clear();
    for(const row of CORE_CONNECTION.servers())targets.set(row.cid,row);
    if(!select)return;
    select.replaceChildren();
    const empty=document.createElement('option');empty.value='';empty.textContent='Select a device';select.appendChild(empty);
    for(const row of [...targets.values()].sort((a,b)=>String(a.name || a.id || a.cid).localeCompare(String(b.name || b.id || b.cid)))) {
      const option=document.createElement('option');option.value=row.cid;
      option.textContent=(row.name || row.id || row.type || 'Device')+' · '+row.cid;
      select.appendChild(option);
    }
    if(!targets.has(selectedCID))selectedCID='';
    if(!selectedCID)selectedCID=[...targets.values()].find(row=>row.url===(input.value || profileURL))?.cid || '';
    select.value=selectedCID;
    if(selectedCID)input.value=targets.get(selectedCID).url;

  }
  function attach() {
    const candidate=typeof devcon!=='undefined' ? devcon.querySelector('.dc-target') : null;
    if(!candidate || candidate===host)return;
    unsubscribe?.();host=candidate;
    host.innerHTML=`
      <div class="dc-target-row">
        <strong>Primary server</strong>
        <select class="dc-select" aria-label="Master WebSocket target"></select>
        <input class="dc-url" aria-label="Master WebSocket URL" placeholder="ws://host:port">
        <span class="dc-state" role="status">Disconnected</span>
        <button class="dc-auto" type="button" aria-pressed="false">Auto connect: off</button>
        <button class="dc-connect" type="button">Connect</button>
        <button class="dc-disconnect" type="button">Disconnect</button>
      </div>
      <style>
        .dc-target-row {display:flex;align-items:center;gap:8px;flex-wrap:wrap;}
        .dc-target-row strong,.dc-state {color:#ffae72;}
        .dc-url {flex:1 1 240px;min-width:180px;}
      </style>`;
    select=host.querySelector('.dc-select');input=host.querySelector('.dc-url');input.value=OBS_WS.state().url||profileURL;
    select.addEventListener('change',()=>{
      selectedCID=select.value;
      if(selectedCID)input.value=targets.get(selectedCID).url;

    });
    input.addEventListener('input',()=>{selectedCID='';select.value='';});
    host.querySelector('.dc-connect').addEventListener('click',connect);
    host.querySelector('.dc-disconnect').addEventListener('click',()=>{
      autoConnect=false;
      CORE_CONNECTION.disconnect();renderState();
    });
    host.querySelector('.dc-auto').addEventListener('click',()=>{
      autoConnect=!autoConnect;
      IRIS_EE.emit('obs.ws.command',{action:'autoConnect',enabled:autoConnect});
      renderState();if(autoConnect)connect();
    });
    unsubscribe=OBS_WS.subscribe(event=>{if(event.kind==='state'){autoConnect=OBS_WS.state().wanted&&OBS_WS.state().reconnect!==false;input.value=event.url||input.value;renderState();}});
    refreshTargets();renderState();
  }
  CORE_CONNECTION.subscribe(refreshTargets);
  window.OBS_ATTACH_DEVCON_CONNECTION=attach;
  window.OBS_APPLY_PROFILE_CONNECTION=function(settings) {
    // Operations starts with automatic connection off even for older auto-on profiles.
    // Keep the profile URL as a manual bootstrap when discovery has not populated LL.
    profileURL=settings.deviceURL || settings.remoteDBURL || '';
    if(input)input.value=profileURL;
    refreshTargets();renderState();
  };
  attach();
  window.addEventListener('pagehide',()=>{unsubscribe?.();},{once:true});
})();
