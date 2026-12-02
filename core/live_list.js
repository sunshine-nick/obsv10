/* Portable CORE: identical source in Node, QuickJS and OBS. No transport or RTDB dependencies. */
(function (root) {
  'use strict';
  const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
  const validCID = cid => typeof cid === 'string' && /^[0-9A-HJKMNP-TV-Z]{6}$/.test(cid);
  const validMAC = mac => typeof mac === 'string' && /^(?:[0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac);
  function identityFromMAC(mac, override = 0) {
    const hex = String(mac).replace(/[:-]/g, '').toUpperCase();
    if (!/^[0-9A-F]{12}$/.test(hex) || !Number.isInteger(override) || override < 0 || override >= 0x40000000)
      throw Error('Invalid controller identity');
    let value = override || parseInt(hex, 16) % 0x40000000, cid = '';
    for (let i = 0; i < 6; i++) { cid = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'[value % 32] + cid; value = Math.floor(value / 32); }
    return {cid, mac:hex.match(/../g).join(':')};
  }
  function bytes(text) {
    let size = 0;
    for (const ch of text) { const c = ch.codePointAt(0); size += c < 128 ? 1 : c < 2048 ? 2 : c < 65536 ? 3 : 4; }
    return size;
  }
  // Common health schema. Units: uptime milliseconds, RSSI dBm, memory bytes,
  // temperature degrees Celsius. Missing measurements are not invented.
  const healthKeys = ['uptime_ms','rssi','ram_free','psram_free','ws_clients','ws_errors','temperature','time_valid'];
  function copyHealth(target, source, partial = false) {
    for (const key of healthKeys) {
      if (partial && !own(source,key)) continue;
      const value = source[key];
      if (key === 'time_valid' ? typeof value === 'boolean' : typeof value === 'number' && Number.isFinite(value))
        target[key] = value;
      else target[key] = undefined;
    }
  }
  function createHeartbeat({identity, enabled = () => true}) {
    let released = false, offered = false, ip = '', seqnr = 0;
    function network(address) {
      if (address && address !== ip) { ip = address; released = false; offered = false; seqnr = 0; return true; }
      return false;
    }
    function next({timeValid, ts, ip:address, status = 0, health}) {
      network(address);
      if (!enabled() || !timeValid || !Number.isFinite(ts) || ts <= 0 || !address) return null;
      const base = {event:'heartbeat',cid:identity.cid};
      if (!released) {
        offered = true;
        Object.assign(base, {mac:identity.mac,type:identity.type,name:identity.name,ip,seqnr:0,ts});
        // Only the human label is shortened if a configured name exceeds the wire budget.
        const name = Array.from(String(base.name));
        while (bytes(JSON.stringify(base)) > 200 && name.length) base.name = name.slice(0, name.length - 1).join(''), name.pop();
      } else Object.assign(base, {seqnr:++seqnr,ts,status});
      // Keep mandatory legacy fields unchanged. Optional health travels on
      // normal heartbeats, within the established 200-byte wire limit.
      if (released && health) for (const key of healthKeys) {
        const value = health[key];
        if (!(key === 'time_valid' ? typeof value === 'boolean' : typeof value === 'number' && Number.isFinite(value))) continue;
        base[key] = value;
        if (bytes(JSON.stringify(base)) > 200) delete base[key];
      }
      if (bytes(JSON.stringify(base)) > 200) throw Error('Heartbeat exceeds 200 bytes');
      return base;
    }
    function release(cid) {
      if (!enabled() || !offered || cid !== identity.cid) return false;
      released = true;
      return true;
    }
    return {next, network, release, blocked:() => enabled() && !released,
      state:() => ({released,offered,ip,seqnr})};
  }
  function createLiveList({now = Date.now, monotonic = now, admit = () => true,
      observer = false, startupMs = 5000, normalMs = 60000, maxDevices = 256,
      identity = null, server = true,
      onChange = () => {}} = {}) {
    const rows = new Map(), seen = new Map(), duplicates = new Map();
    if (!Number.isSafeInteger(maxDevices) || maxDevices < 0)
      throw new RangeError('LL remote capacity must be a nonnegative integer');
    const capacity = server ? maxDevices : 0;
    // Reserve all remote records at startup. CID lookup aliases these
    // records; there is no second copy of the health data.
    function resetSlot(row) {
      Object.assign(row, {cid:'',mac:'',type:'',name:'',ip:'',seqnr:0,ts:0,status:0,
        first_discovery:0,last_discovery:0,last_ts:0,last_seen:0,
        phase:'discovery',health:'lost',verification:'',reboots:0,ip_changes:0,gaps:0});
      for (const key of healthKeys) row[key] = undefined;
      return row;
    }
    const slots = new Array(capacity);
    for (let i = 0; i < capacity; i++) slots[i] = resetSlot({});
    const LL = Object.create(null);
    LL[0] = {cid:'',mac:'',type:'',name:'',ip:'',seqnr:0,ts:0,status:0,time_valid:false,...identity};
    function updateLocal(measurements) {
      const row = LL[0];
      copyHealth(row, measurements, true);
      if (typeof measurements.ip === 'string') row.ip = measurements.ip;
      if (Number.isFinite(measurements.ts)) row.ts = measurements.ts;
      if (Number.isSafeInteger(measurements.status)) row.status = measurements.status;
      return row;
    }
    const heartbeat = createHeartbeat({identity:LL[0]});
    function nextHeartbeat() {
      const row = LL[0];
      const message = heartbeat.next({timeValid:row.time_valid,ts:row.ts,ip:row.ip,status:row.status,health:row});
      if (message) row.seqnr = message.seqnr;
      return message;
    }
    function notify(row, reason) { onChange({...row}, reason); }
    function observe(message, context) {
      if (!server) return {verification:'node mode',release:false};
      const discovery = !!message && own(message, 'mac');
      const cid = message && message.cid;
      if (!message || message.event !== 'heartbeat' || !validCID(cid) ||
          !Number.isSafeInteger(message.seqnr) || message.seqnr < 0 ||
          !Number.isFinite(message.ts) || message.ts <= 0 ||
          (discovery ? message.seqnr !== 0 : message.seqnr === 0))
        return {verification:'invalid heartbeat',release:false};
      if (cid === LL[0].cid) return {verification:'local CID',release:false};
      let row = rows.get(cid);
      const previous = row && {phase:row.phase,health:row.health,verification:row.verification};
      if (discovery) {
        const mac = String(message.mac).toUpperCase();
        if (!validMAC(mac) || typeof message.ip !== 'string' || !message.ip ||
            typeof message.name !== 'string' || typeof message.type !== 'string')
          return {verification:'invalid identity',release:false};
        if (row && row.mac !== mac) {
          duplicates.set(cid, {cid,macs:[row.mac,mac],first_detected:duplicates.get(cid)?.first_detected || message.ts});
          row.verification = 'duplicate CID'; notify(row, 'duplicate');
          return {verification:'duplicate CID',cid,mac,release:false};
        }
        if (row && message.ts < row.last_ts) return {verification:'old heartbeat',release:false};
        if (!row) {
          if (rows.size >= capacity) return {verification:'live list full',release:false};
          row = slots[rows.size];
          resetSlot(row);
          Object.assign(row,{cid,mac,type:message.type,name:message.name,ip:message.ip,
            first_discovery:message.ts,last_discovery:message.ts,health:'present'});
          rows.set(cid, row);
          LL[cid] = row;
        } else if (row.phase === 'active') {
          if (message.ts <= row.last_ts) return {verification:'old heartbeat',release:false};
          if (message.ip !== row.ip) row.ip_changes++; else row.reboots++;
          row.phase = 'discovery'; row.last_discovery = message.ts;
        }
        const admitted = !duplicates.has(cid) && admit(message, context);
        Object.assign(row, {ip:message.ip,type:message.type,name:message.name,seqnr:0,
          last_ts:message.ts,last_seen:now(),health:'present',
          verification:admitted ? 'active' : 'pending acceptance'});
        row.ts = message.ts;
        copyHealth(row, message);
        seen.set(cid, monotonic());
        const changed = !previous || previous.phase === 'active' || previous.health !== 'present' || previous.verification !== row.verification;
        notify(row, changed ? 'discovery' : 'heartbeat');
        return {verification:row.verification,cid,mac,discovery:true,release:admitted};
      }
      if (!row) return {verification:'unknown CID',cid,release:false};
      if (row.verification === 'duplicate CID') return {verification:row.verification,cid,release:false};
      if (!Number.isSafeInteger(message.status) || message.status < 0 || message.status > 0xffffffff)
        return {verification:'invalid status',cid,release:false};
      if (message.ts < row.last_ts || (row.phase === 'active' && message.seqnr <= row.seqnr))
        return {verification:'old heartbeat',cid,release:false};
      if (row.phase !== 'active' && row.phase !== 'release_pending' && !observer)
        return {verification:'release not sent',cid,release:false};
      if (row.phase === 'active') row.gaps += Math.max(0, message.seqnr - row.seqnr - 1);
      const wasActive = row.phase === 'active';
      Object.assign(row, {seqnr:message.seqnr,last_ts:message.ts,last_seen:now(),status:message.status,
        phase:'active',health:'present',verification:'active'});
      row.ts = message.ts;
      copyHealth(row, message);
      seen.set(cid, monotonic()); notify(row, !wasActive ? 'release acknowledged' : previous.health !== 'present' ? 'present' : 'heartbeat');
      return {verification:'active',cid,mac:row.mac,discovery:false,release:false,acked:true};
    }
    function releaseSent(cid) {
      const row = rows.get(cid);
      if (!row || row.phase === 'active' || row.phase === 'release_pending') return;
      row.phase = 'release_pending'; notify(row, 'release pending');
    }
    function tick() {
      for (const row of rows.values()) {
        const period = row.phase === 'active' ? normalMs : startupMs;
        const age = seen.has(row.cid) ? monotonic() - seen.get(row.cid) : Infinity;
        const health = age >= 3 * period ? 'lost' : age >= 2 * period ? 'overdue' : 'present';
        if (health !== row.health) { row.health = health; notify(row, health); }
      }
    }
    function restore(entries, conflicts = []) {
      if (!server) return;
      for (const issue of conflicts.slice(0, capacity)) if (validCID(issue.cid) && Array.isArray(issue.macs) && issue.macs.length === 2)
        duplicates.set(issue.cid, {...issue});
      for (const value of entries || []) {
        if (value.cid === LL[0].cid || !validCID(value.cid) || !validMAC(value.mac) || rows.size >= capacity && !rows.has(value.cid)) continue;
        const row = rows.get(value.cid) || slots[rows.size];
        resetSlot(row);
        Object.assign(row,{first_discovery:value.first_discovery || 0,
          last_discovery:value.first_discovery || 0,phase:'active',verification:'active'},value);
        row.health = 'lost';
        rows.set(value.cid,row);
        LL[value.cid] = row;
        seen.delete(value.cid);
      }
    }
    function seed(value) {
      if (!server || !value || value.cid === LL[0].cid || !validCID(value.cid) || !validMAC(value.mac)) return;
      const existing = rows.get(value.cid);
      if (existing && value.first_discovery > 0) existing.first_discovery = Math.min(existing.first_discovery || value.first_discovery, value.first_discovery);
      if (existing && existing.last_ts >= value.last_ts && seen.has(value.cid)) return;
      restore([{...value,first_discovery:existing?.first_discovery || value.first_discovery}]);
      if (!rows.has(value.cid)) return;
      seen.set(value.cid, monotonic() - Math.max(0, now() - value.last_seen));
      rows.get(value.cid).health = value.health || 'present';
    }
    return {LL,capacity,used:() => rows.size,updateLocal,nextHeartbeat,heartbeat,observe,releaseSent,tick,restore,seed,get:cid => own(LL,cid) ? {...LL[cid]} : null,
      snapshot:() => Array.from(rows.values(), row => ({...row})),
      duplicates:() => Array.from(duplicates.values(), value => ({...value})),
      clear:() => {for (const cid of rows.keys()) {resetSlot(rows.get(cid)); delete LL[cid];} rows.clear();seen.clear();duplicates.clear();}};
  }
  const api = {createHeartbeat,createLiveList,identityFromMAC};
  root.NEXUS_LL = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
