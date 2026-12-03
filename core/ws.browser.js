// OBS browser transport. Incoming network callbacks enter IRIS through EE.emit().
(function () {
  'use strict';
  let socket = null, retry = null, timeout = null, generation = 0;
  let reconnect = true;
  let wanted = false, url = '', target = '', state = 'disconnected';
  let events = null;
  const listeners = new Set();

  function publish(kind, fields = {}) {
    events.emit('obs.ws.event', { kind, target, url, time:Date.now(), ...fields });
  }
  function clearTimers() {
    clearTimeout(retry); clearTimeout(timeout);
    retry = timeout = null;
  }
  function closeSocket() {
    if (!socket) return;
    const old = socket; socket = null;
    old.onopen = old.onmessage = old.onerror = old.onclose = null;
    old.close();
  }
  function setState(next, detail = '') {
    state = next;
    publish('state', { state:next, detail });
  }
  function scheduleRetry(token) {
    if (!wanted || !reconnect || token !== generation) return;
    retry = setTimeout(() => events.emit('obs.ws.retry', {token}), 5000);
    setState('retrying', 'Retry in 5 seconds');
  }
  function open(token) {
    if (!wanted || token !== generation) return;
    setState('connecting');
    try { socket = new WebSocket(url, 'nexus-protocol'); }
    catch (error) {
      publish('error', { detail:String(error.message || error) });
      if (reconnect) scheduleRetry(token); else { wanted = false; setState('disconnected'); } return;
    }
    const current = socket;
    current.binaryType = 'arraybuffer';
    timeout = setTimeout(() => events.emit('obs.ws.timeout', {token,current}), 20000);
    current.onopen = () => events.emit('obs.ws.native', {kind:'open',token,current});
    current.onmessage = event => events.emit('obs.ws.native', {kind:'message',token,current,data:event.data});
    current.onerror = () => events.emit('obs.ws.native', {kind:'error',token,current});
    current.onclose = event => events.emit('obs.ws.native',
      {kind:'close',token,current,code:event.code,reason:event.reason || ''});
  }
  function connect(next) {
    const selected = String(next.url || '').trim();
    if (!/^wss?:\/\/[^\s/]+/i.test(selected)) {
      publish('error', { detail:'Enter a ws:// or wss:// target URL' });
      return;
    }
    ++generation; clearTimers(); closeSocket();
    target = String(next.target || selected); url = selected; wanted = true;
    reconnect = next.reconnect !== false;
    open(generation);
  }
  function disconnect() {
    ++generation; wanted = false; clearTimers(); closeSocket();
    setState('disconnected');
  }
  function send(text) {
    if (!socket || socket.readyState !== WebSocket.OPEN) return false;
    socket.send(text);
    publish('sent', { raw:text });
    return true;
  }

  window.OBS_WS = Object.freeze({
    configure(engine) {
      if (events) throw new Error('OBS WS already configured');
      events = engine;
      events.on('obs.ws.command', command => {
        if (command.action === 'connect') connect(command);
        if (command.action === 'disconnect') disconnect();
        if (command.action === 'send') send(command.text);
        if (command.action === 'autoConnect') {
          reconnect = command.enabled === true;
          if (!reconnect && retry) {
            clearTimeout(retry); retry = null; wanted = false;
            setState('disconnected');
          }
        }
      });
      events.on('obs.ws.retry', ({token}) => {
        if(token !== generation || !wanted) return;
        retry = null;open(token);
      });
      events.on('obs.ws.timeout', ({token,current}) => {
        if(token === generation && socket === current) current.close();
      });
      events.on('obs.ws.native', event => {
        if(event.token !== generation || event.current !== socket) return;
        if(event.kind === 'open') {
          clearTimeout(timeout);timeout=null;setState('connected');
        } else if(event.kind === 'message') {
          const raw=typeof event.data==='string'?event.data:'[binary message]';
          let message=null;try {message=JSON.parse(raw);}catch (_) {}
          publish('message',{raw,message,data:event.data});
          if(message?.event==='heartbeat')events.emit('heartbeat',message);
        } else if(event.kind === 'error') {
          publish('error',{detail:'WebSocket error'});
        } else if(event.kind === 'close') {
          clearTimeout(timeout);timeout=null;
          socket=null;
          publish('close',{code:event.code,detail:event.reason});
          if(wanted && reconnect)scheduleRetry(event.token);
          else {wanted=false;setState('disconnected');}
        }
      });
      events.on('obs.ws.event', event => {
        for (const listener of listeners) listener(event);
      });
    },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    state() { return { target, url, state, wanted }; },
    send(text) { return send(text); }
  });
  window.addEventListener('pagehide', () => events?.emit('obs.ws.command',{action:'disconnect'}), { once:true });
})();

