
const NET = (() => {
  const BROKERS = [
    'wss://broker.emqx.io:8084/mqtt',
    'wss://broker.hivemq.com:8884/mqtt',
  ];
  const PREFIX = 'cinderwatch_df_v2';
  const myId = 'cw_' + Math.random().toString(36).slice(2, 9) + '_' + (Date.now() & 0xffff).toString(36);

  let ws = null, bc = null, brokerIdx = 0, connected = false, pingTimer = null, pubTimer = null, pid = 1;
  const lobbies = new Map(); // code -> { code, name, hostName, hostAvatar, biome, isPrivate, hasPass, count, max, ts, started }
  let room = null; // { code, hostId, isHost, isPrivate, password, name, biome, slots: [4], started, seed }
  const listeners = { status: [], lobbies: [], room: [], start: [], action: [] };

  function emit(ev, data) { for (const fn of listeners[ev]) try { fn(data); } catch (e) { console.error('[NET emit]', ev, e); } }
  function on(ev, fn) { if (listeners[ev]) listeners[ev].push(fn); }

  // Minimal MQTT 3.1.1 binary packet encoder/decoder over WebSocket
  function encLen(n) {
    const out = [];
    do { let b = n & 127; n >>= 7; if (n > 0) b |= 128; out.push(b); } while (n > 0);
    return out;
  }
  function encStr(s) {
    const b = new TextEncoder().encode(s);
    return [(b.length >> 8) & 255, b.length & 255, ...b];
  }
  function pktConnect(cid) {
    const vh = [...encStr('MQTT'), 4, 0x02, 0, 30];
    const pl = encStr(cid);
    return new Uint8Array([0x10, ...encLen(vh.length + pl.length), ...vh, ...pl]);
  }
  function pktSubscribe(topic) {
    const id = (pid = (pid % 65000) + 1);
    const vh = [(id >> 8) & 255, id & 255];
    const pl = [...encStr(topic), 0];
    return new Uint8Array([0x82, ...encLen(vh.length + pl.length), ...vh, ...pl]);
  }
  function pktPublish(topic, payload, retain) {
    const tb = encStr(topic);
    const pb = new TextEncoder().encode(payload || '');
    const flags = retain ? 0x31 : 0x30;
    return new Uint8Array([flags, ...encLen(tb.length + pb.length), ...tb, ...pb]);
  }
  function pktPing() { return new Uint8Array([0xC0, 0x00]); }

  let rxBuf = new Uint8Array(0);
  function onWsBytes(arr) {
    const next = new Uint8Array(rxBuf.length + arr.length);
    next.set(rxBuf, 0); next.set(arr, rxBuf.length); rxBuf = next;
    while (rxBuf.length >= 2) {
      const type = rxBuf[0] >> 4;
      let mul = 1, val = 0, pos = 1, ok = false;
      while (pos < rxBuf.length && pos <= 4) {
        const b = rxBuf[pos++]; val += (b & 127) * mul; mul *= 128;
        if ((b & 128) === 0) { ok = true; break; }
      }
      if (!ok || rxBuf.length < pos + val) break;
      const body = rxBuf.subarray(pos, pos + val);
      const header = rxBuf[0];
      rxBuf = rxBuf.subarray(pos + val);
      if (type === 2) {
        connected = true;
        emit('status', 'online');
        sendRaw(pktSubscribe(PREFIX + '/lobbies/+'));
        if (room) sendRaw(pktSubscribe(PREFIX + '/room/' + room.code));
      } else if (type === 3) {
        const tlen = (body[0] << 8) | body[1];
        const topic = new TextDecoder().decode(body.subarray(2, 2 + tlen));
        const qos = (header >> 1) & 3;
        const pOff = 2 + tlen + (qos > 0 ? 2 : 0);
        const text = new TextDecoder().decode(body.subarray(pOff));
        handleTopic(topic, text);
      }
    }
  }

  function sendRaw(u8) { if (ws && ws.readyState === 1) try { ws.send(u8); } catch (e) {} }

  function publish(topic, obj, retain) {
    const str = obj === null ? '' : JSON.stringify(obj);
    if (connected) sendRaw(pktPublish(topic, str, !!retain));
    if (bc) try { bc.postMessage({ topic, str }); } catch (e) {}
  }

  function handleTopic(topic, text) {
    const lobPfx = PREFIX + '/lobbies/';
    if (topic.startsWith(lobPfx)) {
      const code = topic.slice(lobPfx.length);
      if (!text) { lobbies.delete(code); emit('lobbies', listLobbies()); return; }
      try {
        const d = JSON.parse(text);
        if (!d || d.removed) lobbies.delete(code);
        else lobbies.set(code, d);
        emit('lobbies', listLobbies());
      } catch (e) {}
      return;
    }
    const rmPfx = PREFIX + '/room/';
    if (topic.startsWith(rmPfx) && room && topic.slice(rmPfx.length) === room.code) {
      if (!text) return;
      try { handleRoomMsg(JSON.parse(text)); } catch (e) {}
    }
  }

  function listLobbies() {
    const now = Date.now(), out = [];
    for (const [code, d] of lobbies) {
      if (now - (d.ts || 0) > 45000) { lobbies.delete(code); continue; }
      if (d.started) continue;
      out.push(d);
    }
    out.sort((a, b) => (b.ts || 0) - (a.ts || 0));
    return out;
  }

  function makeCode() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = ''; for (let i = 0; i < 4; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  function broadcastRoomState() {
    if (!room || !room.isHost) return;
    const humans = room.slots.filter(s => s.type === 'human').length;
    const active = room.slots.filter(s => s.type !== 'closed').length;
    const summary = {
      code: room.code, name: room.name, hostName: room.slots[0].name, hostAvatar: room.slots[0].avatar,
      biome: room.biome, diff: room.diff || 'normal', isPrivate: !!room.isPrivate, hasPass: !!room.password,
      humans, active, max: 4, started: !!room.started, ts: Date.now(),
    };
    lobbies.set(room.code, summary);
    publish(PREFIX + '/lobbies/' + room.code, summary, true);
    publish(PREFIX + '/room/' + room.code, { t: 'state', from: myId, room: sanitizeRoom(room) }, false);
    emit('lobbies', listLobbies());
    emit('room', room);
  }

  function sanitizeRoom(r) {
    return {
      code: r.code, hostId: r.hostId, isPrivate: r.isPrivate, hasPass: !!r.password,
      name: r.name, biome: r.biome, diff: r.diff || 'normal', started: r.started, seed: r.seed,
      slots: r.slots.map(s => Object.assign({}, s)),
    };
  }

  function handleRoomMsg(msg) {
    if (!room || !msg) return;
    if (msg.from === myId) return;
    if (msg.t === 'join' && room.isHost) {
      if (room.started) return;
      if (room.isPrivate && room.password && msg.password !== room.password) {
        publish(PREFIX + '/room/' + room.code, { t: 'reject', to: msg.from, reason: 'Неверный пароль комнаты' }, false);
        return;
      }
      let idx = room.slots.findIndex(s => s.id === msg.from);
      if (idx < 0) idx = room.slots.findIndex(s => s.type === 'closed' || s.type === 'bot');
      if (idx < 0) {
        publish(PREFIX + '/room/' + room.code, { t: 'reject', to: msg.from, reason: 'Комната заполнена (4/4)' }, false);
        return;
      }
      room.slots[idx] = {
        slot: idx, type: 'human', id: msg.from, name: msg.name || 'Странник',
        avatar: msg.avatar || 'avatar_2', faction: msg.faction || 'blood', ready: false,
      };
      broadcastRoomState();
    } else if (msg.t === 'updatePlayer' && room.isHost) {
      const s = room.slots.find(x => x.id === msg.from);
      if (s) {
        if (msg.name) s.name = msg.name;
        if (msg.avatar) s.avatar = msg.avatar;
        if (msg.faction) s.faction = msg.faction;
        if (msg.ready !== undefined) s.ready = !!msg.ready;
        broadcastRoomState();
      }
    } else if (msg.t === 'leave' && room.isHost) {
      const idx = room.slots.findIndex(x => x.id === msg.from);
      if (idx > 0) {
        room.slots[idx] = { slot: idx, type: 'closed', id: '', name: 'Туман войны', avatar: 'avatar_' + (idx + 1), faction: FACTION_LIST[idx % 3], ready: false };
        broadcastRoomState();
      }
    } else if (msg.t === 'state' && !room.isHost) {
      const r = msg.room;
      if (r && r.code === room.code) {
        room.hostId = r.hostId; room.name = r.name; room.biome = r.biome; room.diff = r.diff || 'normal'; room.isPrivate = r.isPrivate;
        room.slots = r.slots; room.started = r.started; room.seed = r.seed;
        emit('room', room);
      }
    } else if (msg.t === 'reject' && msg.to === myId) {
      leaveRoom();
      emit('room', { error: msg.reason });
    } else if (msg.t === 'start') {
      room.started = true; room.seed = msg.seed; room.biome = msg.biome; room.diff = msg.diff || room.diff || 'normal'; room.slots = msg.slots;
      emit('start', room);
    } else if (msg.t === 'act') {
      emit('action', msg.data);
    }
  }

  function connect() {
    if (typeof BroadcastChannel !== 'undefined' && !bc) {
      try {
        bc = new BroadcastChannel(PREFIX);
        bc.onmessage = e => { if (e.data && e.data.topic) handleTopic(e.data.topic, e.data.str); };
      } catch (e) {}
    }
    tryBroker();
    if (!pubTimer) {
      pubTimer = setInterval(() => {
        if (room && room.isHost && !room.started) broadcastRoomState();
        emit('lobbies', listLobbies());
      }, 10000);
    }
  }

  function tryBroker() {
    if (ws) { try { ws.close(); } catch (e) {} ws = null; }
    connected = false;
    emit('status', 'connecting');
    const url = BROKERS[brokerIdx % BROKERS.length];
    try {
      ws = new WebSocket(url, 'mqtt');
      ws.binaryType = 'arraybuffer';
      ws.onopen = () => {
        rxBuf = new Uint8Array(0);
        sendRaw(pktConnect(myId));
        if (pingTimer) clearInterval(pingTimer);
        pingTimer = setInterval(() => sendRaw(pktPing()), 20000);
      };
      ws.onmessage = e => {
        if (e.data instanceof ArrayBuffer) onWsBytes(new Uint8Array(e.data));
      };
      ws.onerror = () => {};
      ws.onclose = () => {
        connected = false;
        if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
        emit('status', 'local');
        brokerIdx++;
        setTimeout(() => { if (!connected) tryBroker(); }, 5000);
      };
    } catch (e) {
      emit('status', 'local');
    }
  }

  function createRoom(opts) {
    leaveRoom();
    const code = makeCode();
    const me = { slot: 0, type: 'human', id: myId, name: opts.playerName || 'Командир', avatar: opts.avatar || 'avatar_1', faction: opts.faction || 'ash', ready: true };
    const botNames = ['Тень Севера', 'Рыцарь Пепла', 'Вестник Луны'];
    const slots = [me];
    for (let i = 1; i < 4; i++) {
      const t = (opts.fillBots && i < (opts.botCount || 2) + 1) ? 'bot' : 'closed';
      slots.push({
        slot: i, type: t, id: t === 'bot' ? ('bot_' + i) : '',
        name: t === 'bot' ? botNames[i - 1] : 'Туман войны',
        avatar: 'avatar_' + ((i + 1) % AVATARS.length + 1),
        faction: FACTION_LIST[i % FACTION_LIST.length],
        ready: t === 'bot',
      });
    }
    room = {
      code, hostId: myId, isHost: true, isPrivate: !!opts.isPrivate, password: opts.password || '',
      name: opts.roomName || ('Осада ' + me.name), biome: opts.biome === undefined ? 0 : opts.biome,
      diff: opts.diff || 'normal',
      slots, started: false, seed: 100 + Math.floor(Math.random() * 8900),
    };
    if (connected) sendRaw(pktSubscribe(PREFIX + '/room/' + code));
    broadcastRoomState();
    return room;
  }

  function joinRoom(code, opts) {
    leaveRoom();
    code = String(code || '').trim().toUpperCase();
    if (!code) return null;
    room = {
      code, hostId: '', isHost: false, isPrivate: false, password: opts.password || '',
      name: 'Комната ' + code, biome: 0, diff: 'normal', started: false, seed: 1,
      slots: [0, 1, 2, 3].map(i => ({ slot: i, type: 'closed', id: '', name: 'Ожидание...', avatar: 'avatar_' + (i + 1), faction: FACTION_LIST[i % 3], ready: false })),
    };
    if (connected) sendRaw(pktSubscribe(PREFIX + '/room/' + code));
    const sendJoin = () => publish(PREFIX + '/room/' + code, {
      t: 'join', from: myId, name: opts.playerName || 'Странник', avatar: opts.avatar || 'avatar_2',
      faction: opts.faction || 'blood', password: opts.password || '',
    }, false);
    sendJoin();
    setTimeout(sendJoin, 900);
    emit('room', room);
    return room;
  }

  function leaveRoom() {
    if (!room) return;
    if (room.isHost) {
      publish(PREFIX + '/lobbies/' + room.code, { code: room.code, removed: true }, true);
      lobbies.delete(room.code);
    } else {
      publish(PREFIX + '/room/' + room.code, { t: 'leave', from: myId }, false);
    }
    room = null;
    emit('lobbies', listLobbies());
    emit('room', null);
  }

  function updateMyProfile(patch) {
    if (!room) return;
    if (room.isHost) {
      Object.assign(room.slots[0], patch);
      broadcastRoomState();
    } else {
      publish(PREFIX + '/room/' + room.code, Object.assign({ t: 'updatePlayer', from: myId }, patch), false);
    }
  }

  function hostSetSlot(idx, type, faction) {
    if (!room || !room.isHost || idx === 0) return;
    const s = room.slots[idx];
    if (type !== undefined) {
      s.type = type;
      if (type === 'bot') {
        const bn = ['Тень Севера', 'Рыцарь Пепла', 'Вестник Луны'];
        s.id = 'bot_' + idx; s.name = bn[idx - 1] || ('Бот ' + idx); s.ready = true;
      } else if (type === 'closed') {
        s.id = ''; s.name = 'Туман войны'; s.ready = false;
      }
    }
    if (faction !== undefined) s.faction = faction;
    broadcastRoomState();
  }

  function hostSetRoom(patch) {
    if (!room || !room.isHost) return;
    Object.assign(room, patch);
    broadcastRoomState();
  }

  function startRoomMatch() {
    if (!room || !room.isHost) return;
    room.started = true;
    room.seed = 100 + Math.floor(Math.random() * 8900);
    publish(PREFIX + '/lobbies/' + room.code, { code: room.code, removed: true }, true);
    publish(PREFIX + '/room/' + room.code, { t: 'start', from: myId, seed: room.seed, biome: room.biome, diff: room.diff || 'normal', slots: room.slots }, false);
    emit('start', room);
  }

  function sendAction(data) {
    if (!room) return;
    publish(PREFIX + '/room/' + room.code, { t: 'act', from: myId, data }, false);
  }

  function mySlotIndex() {
    if (!room) return 0;
    const i = room.slots.findIndex(s => s.id === myId);
    return i >= 0 ? i : 0;
  }

  return {
    myId, connect, on, listLobbies, createRoom, joinRoom, leaveRoom,
    updateMyProfile, hostSetSlot, hostSetRoom, startRoomMatch, sendAction, mySlotIndex,
    get room() { return room; },
    get connected() { return connected; },
  };
})();
