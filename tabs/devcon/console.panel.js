(function () {
  const host = devcon.querySelector('.dc-console');
  host.innerHTML = `
    <h3>Console</h3>
    <div class="dc-console-mode" role="group" aria-label="Console path">
      <label><input type="radio" name="dc-console-path" value="usb"> USB</label>
      <label><input type="radio" name="dc-console-path" value="ws" checked> WS</label>
      <span class="dc-console-status" role="status">WS disconnected</span>
    </div>
    <div class="dc-console-ws">
      <label>Device <select class="dc-console-target" aria-label="Console target device"></select></label>
      <input class="dc-console-url" aria-label="Console WebSocket URL" placeholder="ws://device:80/ws">
      <button class="dc-console-ws-connect" type="button">Connect</button>
      <button class="dc-console-ws-disconnect" type="button">Disconnect</button>
    </div>
    <div class="dc-console-usb">
      <label>Baud <select class="dc-console-baud">
        <option>115200</option><option>230400</option><option>460800</option><option>921600</option>
      </select></label>
      <button class="dc-console-connect" type="button">Select USB port</button>
      <button class="dc-console-disconnect" type="button" disabled>Disconnect USB</button>
    </div>
    <p class="dc-console-hint">Release the port in IDF before connecting here.</p>
    <div class="dc-console-tools"><button class="dc-console-clear" type="button">Clear</button></div>
    <div class="dc-console-terminal" role="region" aria-label="Interactive terminal" tabindex="0">
      <pre class="dc-console-output" aria-label="Terminal transcript" role="log" aria-live="off"></pre>
      <div class="dc-console-prompt">
        <span class="dc-console-prompt-mark" aria-hidden="true">&gt;</span><span
          class="dc-console-input" role="textbox" aria-label="Terminal command"
          contenteditable="true" spellcheck="false"></span>
      </div>
    </div>
    <style>
      .dc-console-mode,.dc-console-ws,.dc-console-usb,.dc-console-tools {
        display:flex; align-items:center; gap:8px; flex-wrap:wrap; }
      .dc-console-mode label { display:flex; align-items:center; gap:4px; cursor:pointer; }
      .devcon .dc-console-mode input { padding:0; margin:0; accent-color:var(--acc3); }
      .dc-console-status { color:#ffae72; margin-left:auto; }
      .dc-console-ws,.dc-console-usb { margin-top:10px; }
      .dc-console-url { flex:1 1 180px; min-width:120px; }
      .dc-console-target { min-width:150px; }
      .dc-console-usb[hidden],.dc-console-ws[hidden] { display:none; }
      .dc-console-hint { color:#b8c3d7; margin:8px 0; }
      .dc-console-tools { justify-content:flex-end; margin-bottom:5px; }
      .dc-console-terminal {flex:1; min-height:0; display:block;
        overflow:auto; border:1px solid var(--border); border-radius:7px;
        padding:8px 10px; background:var(--bg); color:var(--text); cursor:text;
        font:var(--fs_mono) ui-monospace,Consolas,monospace; }
      .dc-console-terminal:focus-within {border-color:var(--acc3);}
      .dc-console-output {overflow:visible; margin:0; padding:0; background:transparent;
        color:inherit; white-space:pre-wrap; overflow-wrap:anywhere; font:inherit;}
      .dc-console-prompt {display:flex; align-items:baseline; gap:7px; min-height:1.5em;
        white-space:pre-wrap; overflow-wrap:anywhere; font:inherit;}
      .dc-console-prompt-mark {color:var(--acc3); font-weight:700;}
      .dc-console-input {display:inline-block; flex:1; min-width:0;
        background:none; color:inherit; font:inherit; border:0; outline:0;
        white-space:pre-wrap; overflow-wrap:anywhere; caret-color:var(--text);}
      .dc-console-input:focus {outline:0;}
    </style>
  `;
  const $ = selector => host.querySelector(selector);
  const output = $('.dc-console-output');
  const status = $('.dc-console-status');
  const input = $('.dc-console-input');
  const hint = $('.dc-console-hint');
  let mode = 'ws', port = null, reader = null, writer = null, readTask = null;
  let usbGeneration = 0;
  let consoleSocket = null, consoleState = 'disconnected', consoleTarget = '', consoleGeneration = 0;
  const consoleDevices = new Map();
  const targetSelect = $('.dc-console-target'), targetURL = $('.dc-console-url');
  let serialState = 'disconnected';
  const encoder = new TextEncoder(), decoder = new TextDecoder();

  const terminal = $('.dc-console-terminal');
  function scrollTerminal() { terminal.scrollTop = terminal.scrollHeight; }
  function append(value) {
    const nearBottom = terminal.scrollHeight - terminal.scrollTop - terminal.clientHeight < 32;
    output.textContent += value;
    if (output.textContent.length > 100000) output.textContent = output.textContent.slice(-80000);
    if (nearBottom) scrollTerminal();
  }
  function commandText() { return input.textContent || ''; }
  function setCommandText(text) {
    input.textContent = text;
    input.focus();
    const range = document.createRange();
    range.selectNodeContents(input);
    range.collapse(false);
    const selection = window.getSelection();
    selection.removeAllRanges(); selection.addRange(range);
    scrollTerminal();
  }
  function showState() {
    status.textContent = mode === 'usb' ? `USB ${serialState}` :
      `WS ${consoleTarget || 'no target'} · ${consoleState}`;
    $('.dc-console-ws').hidden = mode !== 'ws';
    $('.dc-console-ws-connect').disabled = true;
    $('.dc-console-ws-disconnect').disabled = !consoleSocket;
    $('.dc-console-connect').disabled = mode !== 'usb' || !!port || !navigator.serial;
    $('.dc-console-disconnect').disabled = !port;
    hint.textContent = mode === 'usb' ?
      'Release the port in IDF before connecting here.' :
      'WS console awaits V10 shared connection service policy. USB remains available.';
    $('.dc-console-usb').hidden = mode !== 'usb';

  }
  // OpenWrt/Hermes forwards external TCP 8082 to Janus XEK2X8 port 80.
  // Only advertise confirmed forwards: the device's HaLow IP is not reachable
  // directly from an OBS browser on the upstream network.
  const consoleForwards = new Map();
  function masterConsoleHost() {
    const master = OBS_WS.state().url;
    const fallback = $('.dc-url')?.value || '';
    try {
      const endpoint = new URL(master || fallback);
      return endpoint.protocol === 'wss:' || endpoint.protocol === 'ws:'
        ? endpoint : null;
    } catch (_) { return null; }
  }
  function refreshConsoleDevices() {
    const rows = new Map();
    for(const row of CORE_CONNECTION.expected())if(row.cid)rows.set(row.cid,row);
    for(const row of CORE_CONNECTION.rows())if(row.cid)rows.set(row.cid,{...rows.get(row.cid),...row});
    const master = masterConsoleHost();
    consoleDevices.clear();
    if (master) for (const row of rows.values()) {
      if (row.enabled === false || !consoleForwards.has(row.cid)) continue;
      const port = consoleForwards.get(row.cid);
      const url = master.protocol + '//' + master.hostname + ':' + port + '/ws';
      consoleDevices.set(row.cid, {...row, url});
    }
    const selected = targetSelect.value;
    targetSelect.replaceChildren();
    const empty = document.createElement('option');
    empty.value=''; empty.textContent='Select device'; targetSelect.appendChild(empty);
    for (const row of [...consoleDevices.values()].sort((a,b) =>
      String(a.name||a.id||a.cid).localeCompare(String(b.name||b.id||b.cid)))) {
      const option=document.createElement('option');
      option.value=row.cid;
      option.textContent=(row.name||row.id||row.type||'Janus')+' · '+row.cid+' · '+row.url;
      targetSelect.appendChild(option);
    }
    targetSelect.value=consoleDevices.has(selected) ? selected : '';
    if (targetSelect.value && consoleState === 'disconnected')
      targetURL.value=consoleDevices.get(selected).url;
  }
  function disconnectConsoleWS() {
    ++consoleGeneration;
    const old=consoleSocket;
    consoleSocket=null;
    if (old) {
      old.onopen=old.onmessage=old.onerror=old.onclose=null;
      old.close();
    }
    consoleState='disconnected'; showState();
  }
  function connectConsoleWS() {
    return; // No independent console WS in V10 until service policy agreed.
    let url;
    try { url=new URL(targetURL.value.trim()).href; }
    catch(error) { append('[Invalid console URL: '+(error.message||error)+']\n'); return; }
    disconnectConsoleWS();
    const row=consoleDevices.get(targetSelect.value);
    consoleTarget=row?.name||row?.id||url;
    consoleState='connecting';showState();
    const generation=consoleGeneration;
    try {
      const socket=new WebSocket(url,'nexus-protocol');
      consoleSocket=socket;
      socket.onopen=()=>{
        if (generation!==consoleGeneration) return;
        consoleState='connected';showState();
        append('[Console WS connected: '+url+']\n');
        if (mode === 'ws') input.focus();
      };
      socket.onmessage=event=>{
        if (generation!==consoleGeneration || mode!=='ws') return;
        let message;
        try { message=JSON.parse(event.data); }
        catch(_) { append(String(event.data)); return; } // Plain ASCII terminal output.
        if (message?.event!=='console') return;
        const data=message.text??message.data?.text??message.data;
        if (data!==undefined) append(String(data));
      };
      socket.onerror=()=>{
        if (generation===consoleGeneration) append('[Console WS error]\n');
      };
      socket.onclose=()=>{
        if (generation!==consoleGeneration) return;
        consoleSocket=null;consoleState='disconnected';showState();
        append('[Console WS disconnected]\n');
      };
    } catch(error) {
      consoleState='disconnected';showState();
      append('[Console WS error: '+(error.message||error)+']\n');
    }
  }
  targetSelect.addEventListener('change',()=>{
    disconnectConsoleWS();
    consoleTarget='';
    targetURL.value=consoleDevices.get(targetSelect.value)?.url||'';
    showState();
  });
  targetURL.addEventListener('input',()=>{
    if (consoleSocket) disconnectConsoleWS();
    targetSelect.value='';consoleTarget='';showState();
  });
  $('.dc-console-ws-connect').addEventListener('click',connectConsoleWS);
  $('.dc-console-ws-disconnect').addEventListener('click',disconnectConsoleWS);
  OBS_WS.subscribe(event => { if (event.kind === 'state') refreshConsoleDevices(); });
  CORE_CONNECTION.subscribe(refreshConsoleDevices);
  refreshConsoleDevices();

  async function closeUSB() {
    ++usbGeneration;
    const old = port;
    port = null;
    if (reader) { try { await reader.cancel(); } catch (_) {} }
    if (readTask) { try { await readTask; } catch (_) {} }
    if (writer) { try { writer.releaseLock(); } catch (_) {} writer = null; }
    if (old) { try { await old.close(); } catch (_) {} }
    serialState = 'disconnected'; showState();
  }
  async function readUSB(current) {
    const activeReader = current.readable.getReader();
    reader = activeReader;
    try {
      while (port === current) {
        const { value, done } = await activeReader.read();
        if (done) break;
        if (value) IRIS_EE.emit('obs.console.chunk', { source:'usb', text:decoder.decode(value, { stream:true }) });
      }
    } catch (error) {
      if (port === current) IRIS_EE.emit('obs.console.status', { text:`USB read error: ${error.message || error}` });
    } finally {
      activeReader.releaseLock();
      if (reader === activeReader) reader = null;
      if (port === current) {
        // Leave cleanup outside this read task so it cannot await itself.
        setTimeout(() => { if (port === current) void closeUSB(); }, 0);
      }
    }
  }
  async function openUSB(selected, baud) {
    await closeUSB();
    const token = ++usbGeneration;
    try {
      port = selected;
      serialState = 'connecting'; showState();
      await selected.open({ baudRate:baud });
      if (token !== usbGeneration || port !== selected) {
        try { await selected.close(); } catch (_) {}
        return;
      }
      writer = selected.writable.getWriter();
      serialState = `connected at ${baud}`; showState();
      if (mode === 'usb') input.focus();
      readTask = readUSB(selected);
    } catch (error) {
      if (token === usbGeneration) {
        IRIS_EE.emit('obs.console.status', { text:`USB open error: ${error.message || error}` });
        await closeUSB();
      }
    }
  }
  async function sendCommand(text) {
    if (mode === 'usb') {
      if (!writer) { append('[USB disconnected]\n'); return; }
      try { await writer.write(encoder.encode(text + '\n')); append(`> ${text}\n`); }
      catch (error) { append(`[USB send error: ${error.message || error}]\n`); }
    } else if (consoleSocket && consoleSocket.readyState === WebSocket.OPEN) {
      consoleSocket.send(text + '\n');
      append(`> ${text}\n`);
    } else append('[Console WS disconnected]\n');
  }

  // requestPort must run in the click gesture; opening the selected port can use EE.
  $('.dc-console-connect').addEventListener('click', async () => {
    try {
      const selected = await navigator.serial.requestPort();
      IRIS_EE.emit('obs.console.command', { action:'open', port:selected,
        baud:Number($('.dc-console-baud').value) });
    } catch (error) {
      if (error.name !== 'NotFoundError') IRIS_EE.emit('obs.console.status',
        { text:`USB selection error: ${error.message || error}` });
    }
  });
  $('.dc-console-disconnect').addEventListener('click', () =>
    IRIS_EE.emit('obs.console.command', { action:'disconnect' }));
  host.querySelectorAll('input[name="dc-console-path"]').forEach(radio =>
    radio.addEventListener('change', () => IRIS_EE.emit('obs.console.command',
      { action:'mode', mode:radio.value })));
  $('.dc-console-clear').addEventListener('click', () => IRIS_EE.emit('obs.console.command', { action:'clear' }));
  // The command input is visually part of the terminal, not a separate Send form.
  // Browser input editing provides Left/Right/Home/End/Delete/Backspace.
  const commandHistory = [];
  let historyIndex = 0, savedDraft = '';
  $('.dc-console-terminal').addEventListener('click', event => {
    if (event.target !== input && !window.getSelection()?.toString()) input.focus();
  });
  input.addEventListener('paste', event => {
    event.preventDefault();
    const text = (event.clipboardData?.getData('text/plain') || '').replace(/[\r\n]+/g, ' ');
    const selection = window.getSelection();
    if (selection?.rangeCount) {
      selection.deleteFromDocument();
      const range = selection.getRangeAt(0);
      const node = document.createTextNode(text);
      range.insertNode(node);
      range.setStartAfter(node); range.collapse(true);
      selection.removeAllRanges(); selection.addRange(range);
    }
  });
  input.addEventListener('input', () => scrollTerminal());
  input.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Enter' || event.key === 'ArrowUp' || event.key === 'ArrowDown') event.preventDefault();
    if (event.key === 'Enter') {
      event.preventDefault();
      const command = commandText().trim();
      input.textContent = '';
      historyIndex = commandHistory.length;
      savedDraft = '';
      if (!command) return;
      if (commandHistory[commandHistory.length-1] !== command) commandHistory.push(command);
      if (commandHistory.length > 100) commandHistory.shift();
      historyIndex = commandHistory.length;
      IRIS_EE.emit('obs.console.command', { action:'send', text:command });
    } else if (event.key === 'ArrowUp') {
      if (!commandHistory.length) return;
      event.preventDefault();
      if (historyIndex === commandHistory.length) savedDraft = commandText();
      historyIndex = Math.max(0, historyIndex - 1);
      setCommandText(commandHistory[historyIndex]);
    } else if (event.key === 'ArrowDown') {
      if (historyIndex === commandHistory.length) return;
      event.preventDefault();
      historyIndex = Math.min(commandHistory.length, historyIndex + 1);
      setCommandText(historyIndex === commandHistory.length
        ? savedDraft : commandHistory[historyIndex]);
    } else if (event.key.toLowerCase() === 'l' && event.ctrlKey) {
      event.preventDefault();
      IRIS_EE.emit('obs.console.command', { action:'clear' });
    }
  });

  IRIS_EE.on('obs.console.command', command => {
    if (command.action === 'open') void openUSB(command.port, command.baud);
    if (command.action === 'disconnect') void closeUSB();
    if (command.action === 'mode') {
      mode = command.mode;
      if (mode === 'ws' && port) void closeUSB();
      showState();
    }
    if (command.action === 'clear') { output.textContent = ''; input.focus(); }
    if (command.action === 'send') void sendCommand(command.text);
  });
  IRIS_EE.on('obs.console.chunk', item => { if (mode === item.source) append(item.text); });
  IRIS_EE.on('obs.console.status', item => append(`[${item.text}]\n`));
  showState();
  window.addEventListener('pagehide', () => { disconnectConsoleWS(); void closeUSB(); }, { once:true });
})();
