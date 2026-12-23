
const UI = (() => {
  const U = {
    ctx: null, s: 3, insetTop: 0, goldShown: 0, hurt: 0, coins: [], msg: null, hover: null, menu: null, armed: null, idle: 99, mx: -1, my: -1, inside: false,
    btns: [], hotBtn: null, press: null, gp: { sel: -1, t: 0, prev: [] , active: false }, goldBump: 0, deny: 0, hintT: 0, titleT: 0, rangeMesh: null, padMesh: null, soundRect: null, cmdRect: null, manual: false, moved: 99, focus: 0, slainBump: 0, lastSlain: 0,
    touch: false, ptrs: new Map(), gest: null, lastTap: { t: -9, x: 0, y: 0 }, waveRect: null, followRect: null, menuRect: null, wake: null, panning: false,
    hud: [], tips: [], tip: null, keys: new Set(), sndArmed: false, vvT: 0, vvN: 0,
  };
  const COLR = { bg: 'rgba(9,11,17,0.86)', bg2: 'rgba(24,27,38,0.94)', bd: '#5d4c35', bdHi: '#e8b04a', tx: '#efe4cd', dim: '#a79e8a', amber: '#e8b04a', ember: '#ff8a3c', cold: '#8fc7ff', red: '#e5553c', dark: '#0b0d14', ok: '#9fd08a' };
  const _pv = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
  function proj(x, y, z) { _pv.set(x, y, z).project(R.cam); return { x: (_pv.x * .5 + .5) * R.dw, y: (1 - (_pv.y * .5 + .5)) * R.dh }; }
  U.proj = proj;
  U.playerActive = () => U.manual;
  U.setManual = on => { U.manual = !!on; if (!on) { U.menu = null; U.armed = null; } };
  U.banner = (text, dur, big) => { U.msg = { text, t: 0, dur, big }; };
  U.ping = (x, y, z, byPlayer) => { fxTimed(4, x, y + .12, z, 5, 5, byPlayer ? 1.0 : 1.5, byPlayer ? 1.4 : 1.1, byPlayer ? 1.8 : .5, .7, .55, { ground: true }); };
  U.closeMenu = () => { U.menu = null; U.armed = null; };
  U.coinFrom = (x, y, z, value) => {
    if (U.coins.length > 70) { U.goldShown += value; return; }
    const p = proj(x, y, z); U.coins.push({ sx: p.x, sy: p.y, t: 0, T: rr(.55, .8), value, cx: p.x + rr(-60, 60) * U.s, cy: p.y - rr(30, 70) * U.s });
  };

  function plate(x, y, w, h, o = {}) {
    const c = U.ctx, s = U.s; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    c.fillStyle = o.bd || COLR.bd; c.fillRect(x + s, y, w - 2 * s, h); c.fillRect(x, y + s, w, h - 2 * s);
    c.fillStyle = o.bg || COLR.bg; c.fillRect(x + 2 * s, y + s, w - 4 * s, h - 2 * s); c.fillRect(x + s, y + 2 * s, w - 2 * s, h - 4 * s);
    if (o.hi) { c.fillStyle = o.hi; c.fillRect(x + 2 * s, y + s, w - 4 * s, s); }
  }
  function text(str, x, y, col, o) { return PX.text(U.ctx, str, x, y, U.s, col || COLR.tx, o); }
  const tw = str => PX.measure(str) * U.s;

  const AV_IMGS = {};
  function preloadAvatars() {
    if (typeof AVATARS === 'undefined') return;
    for (const a of AVATARS) {
      if (AV_IMGS[a.id]) continue;
      const im = new Image(); im.src = a.img; AV_IMGS[a.id] = im;
    }
  }
  function drawPixelShield(c, cx, cy, s, borderHex, avatarId, dim) {
    const sw = 16 * s, sh = 18 * s, x0 = Math.round(cx - sw / 2), y0 = Math.round(cy - sh / 2);
    // Stepped dark fantasy pixel shield outline + colored border + clipped faceless avatar
    const rows = [
      [1, 14], [0, 16], [0, 16], [0, 16], [0, 16], [0, 16],
      [0, 16], [0, 16], [0, 16], [0, 16], [0, 16], [1, 14],
      [1, 14], [2, 12], [3, 10], [4, 8], [5, 6], [6, 4],
    ];
    c.save();
    if (dim) c.globalAlpha *= 0.62;
    // Outer black outline (1 pixel step)
    c.fillStyle = COLR.dark;
    for (let r = 0; r < rows.length; r++) c.fillRect(x0 + (rows[r][0] - 1) * s, y0 + r * s, (rows[r][1] + 2) * s, s);
    c.fillRect(x0 + 1 * s, y0 - s, 14 * s, s);
    c.fillRect(x0 + 6 * s, y0 + rows.length * s, 4 * s, s);
    // Colored shield rim
    c.fillStyle = borderHex;
    for (let r = 0; r < rows.length; r++) c.fillRect(x0 + rows[r][0] * s, y0 + r * s, rows[r][1] * s, s);
    // Clip to inner shield cavity and draw pixelated faceless avatar
    c.beginPath();
    c.moveTo(x0 + 2 * s, y0 + 2 * s);
    c.lineTo(x0 + 14 * s, y0 + 2 * s);
    c.lineTo(x0 + 14 * s, y0 + 11 * s);
    c.lineTo(x0 + 8 * s, y0 + 16 * s);
    c.lineTo(x0 + 2 * s, y0 + 11 * s);
    c.closePath();
    c.clip();
    c.fillStyle = '#090b11';
    c.fillRect(x0 + 2 * s, y0 + 2 * s, 12 * s, 14 * s);
    const im = AV_IMGS[avatarId];
    if (im && im.complete && im.naturalWidth > 0) {
      c.imageSmoothingEnabled = false;
      c.drawImage(im, x0 + 2 * s, y0 + 2 * s, 12 * s, 14 * s);
    }
    c.restore();
    return y0 + sh;
  }

  function initUI() {
    preloadAvatars();
    const cv = document.getElementById('hud'); U.ctx = cv.getContext('2d'); U.ctx.imageSmoothingEnabled = false;
    const mk = (seg, col) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1) * 6), 3)); const idx = [];
      for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 6; m.seg = seg; R.scene.add(m); return m;
    };
    U.rangeMesh = mk(96, new THREE.Color(1.5, 1.15, .6)); U.padMesh = mk(40, new THREE.Color(2.2, 1.7, .9));
    U.touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const D = () => R.dpr || 1, pos = e => [e.clientX * D(), e.clientY * D()];
    window.addEventListener('pointerdown', e => {
      if (typeof LOBBY !== 'undefined' && LOBBY.isOpen) return;
      if (e.target && e.target !== R.canvas && e.target.id !== 'hud') return;
      const [x, y] = pos(e); U.touch = e.pointerType !== 'mouse'; U.mx = x; U.my = y; U.inside = true; U.gp.active = false; U.moved = 0;
      U.ptrs.set(e.pointerId, { x, y, x0: x, y0: y });
      audioGesture();
      CAM.za = null;
      if (U.ptrs.size === 1) { const b = btnAt(x, y); U.gest = { mode: 'tap', hud: !!b || hudAt(x, y), btn: b }; U.press = b ? b.id : null; }
      else if (U.ptrs.size === 2) { const [a, b] = [...U.ptrs.values()]; U.gest = { mode: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; U.press = null; }
      e.preventDefault();
    }, { passive: false });
    window.addEventListener('pointermove', e => {
      const [x, y] = pos(e), p = U.ptrs.get(e.pointerId);
      if (e.pointerType === 'mouse' || p) { U.mx = x; U.my = y; U.inside = true; U.moved = 0; U.gp.active = false; }
      if (!p) return;
      const g = U.gest;
      if (g && g.mode === 'pinch' && U.ptrs.size >= 2) {
        p.x = x; p.y = y; const [a, b] = [...U.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        camPan(cx - g.cx, cy - g.cy); camZoomAt(d / g.d, cx, cy); g.d = d; g.cx = cx; g.cy = cy; return;
      }
      if (g && g.mode === 'tap' && !g.hud && Math.hypot(x - p.x0, y - p.y0) > (U.touch ? 10 : 6) * D()) { g.mode = 'pan'; U.press = null; }
      if (g && g.mode === 'pan') camPan(x - p.x, y - p.y);
      p.x = x; p.y = y;
    });
    const up = e => {
      const p = U.ptrs.get(e.pointerId); if (!p) return; U.ptrs.delete(e.pointerId); audioGesture(); U.keepAwake();
      const g = U.gest;
      if (U.ptrs.size === 0) { if (g && g.mode === 'tap' && e.type === 'pointerup') onTap(p.x, p.y, g.btn); U.gest = null; U.press = null; if (U.touch) U.inside = false; }
      else if (g && g.mode === 'pinch') U.gest = { mode: 'pan' };
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    window.addEventListener('pointerleave', () => { if (!U.ptrs.size) U.inside = false; });
    document.addEventListener('mouseleave', () => { if (!U.ptrs.size) U.inside = false; });
    window.addEventListener('wheel', e => { if (typeof LOBBY !== 'undefined' && LOBBY.isOpen) return; const [x, y] = pos(e), d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; camZoomTo(camZoomNow() * Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .012 : .0024)), x, y, 16); e.preventDefault(); }, { passive: false });
    const stop = e => { if (typeof LOBBY !== 'undefined' && LOBBY.isOpen) return; if (e.cancelable) e.preventDefault(); };
    for (const ev of ['touchmove', 'touchcancel', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, stop, { passive: false });
    document.addEventListener('touchstart', e => {
      stop(e); const n = e.touches.length;
      if (n < U.ptrs.size) { const keys = [...U.ptrs.keys()]; for (let i = 0; i < keys.length - n; i++) U.ptrs.delete(keys[i]); if (U.ptrs.size <= 1) { const p = [...U.ptrs.values()][0]; U.gest = p ? { mode: 'tap', hud: !!btnAt(p.x, p.y) || hudAt(p.x, p.y) } : null; } }
    }, { passive: false });
    document.addEventListener('touchend', e => { audioGesture(); stop(e); if (!e.touches.length && U.ptrs.size) setTimeout(() => { if (U.ptrs.size) U.dropTouches(); }, 80); }, { passive: false });
    if (window.visualViewport) for (const ev of ['resize', 'scroll']) window.visualViewport.addEventListener(ev, fixPageZoom);
    try { if (localStorage.getItem('cinderwatch.muted') === '1') AU.muted = true; G.best = +localStorage.getItem('cinderwatch.best') || 0; } catch (e) {}
    window.addEventListener('keyup', e => { U.keys.delete(e.code); });
    window.addEventListener('blur', () => U.keys.clear());
    window.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (typeof LOBBY !== 'undefined' && LOBBY.isOpen) return;
      if (PAN[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { U.keys.add(e.code); e.preventDefault(); }
      if (e.repeat) return; audioGesture(); U.keepAwake(); U.touch = false;
      const k = e.key;
      if (k >= '1' && k <= '4') { pickKind(TOWER_KINDS[+k - 1]); e.preventDefault(); }
      else if (k === ' ' || k === 'Enter') { callWave(); e.preventDefault(); }
      else if (k === 'Escape') { U.closeMenu(); }
      else if (k === 'u' || k === 'U') { const t = (U.menu && U.menu.tower) || (U.hover && U.hover.tower); if (t) { touchInput(); doUpgrade(t); } }
      else if (k === 'x' || k === 'X' || k === 'Delete' || k === 'Backspace') { const t = U.menu && U.menu.tower; if (t) { touchInput(); if (U.menu.sellArm) doSell(t); else { U.menu.sellArm = true; sfx('uiHover', t.x, t.z, .8); } } }
      else if (k === 'p' || k === 'P') { togglePause(); }
      else if (k === 'Tab') { cycleSpeed(); e.preventDefault(); }
      else if (k === '0') { camReset(); }
      else if (k === 'm' || k === 'M') { setMute(!AU.muted); }
      else if (k === '+' || k === '=') { camZoomBy(1.4); }
      else if (k === '-' || k === '_') { camZoomBy(1 / 1.4); }
      else if (k === 'c' || k === 'C') { toggleCommand(); }
      else if (k === 'f' || k === 'F' || k === 'Home') { camReset(); }
    });
  }
  const PAN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [1, 0], KeyD: [-1, 0], KeyW: [0, 1], KeyS: [0, -1] };
  function isMultiHuman() { return G.mode === 'coop' && G.players && G.players.filter(p => p.type === 'human').length > 1; }
  function togglePause() { if (isMultiHuman()) return; G.paused = !G.paused; sfx('uiClick', CAM.x, CAM.z, .6); }
  function cycleSpeed() { if (G.mode === 'coop') { G.speed = 1; return; } G.speed = G.speed % 3 + 1; if (G.paused) G.paused = false; sfx('uiClick', CAM.x, CAM.z, .6); }
  function soundTap() { if (AU.ready && U.sndArmed) setMute(!AU.muted); }
  U.sawMonster = type => { if (G.seen[type]) return; G.seen[type] = 1; if (MON[type].tip && U.tips.length < 4) U.tips.push(type); };
  U.keepAwake = () => { try { if (navigator.wakeLock && !document.hidden && (!U.wake || U.wake.released)) navigator.wakeLock.request('screen').then(w => { U.wake = w; }, () => {}); } catch (e) {} };
  U.dropTouches = () => { U.ptrs.clear(); U.gest = null; U.press = null; if (U.touch) U.inside = false; };
  function fixPageZoom() {
    const vv = window.visualViewport, m = document.getElementById('vp'); if (!vv || !m || Math.abs(vv.scale - 1) < .02) { U.vvN = 0; return; }
    const now = performance.now(); if (now - U.vvT < 250 || U.vvN > 12) return; U.vvT = now; U.vvN++;
    const c = 'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
    m.setAttribute('content', c + ',shrink-to-fit=no'); setTimeout(() => { m.setAttribute('content', c); try { window.scrollTo(0, 0); } catch (e) {} resizeRenderer(); }, 40);
  }
  function setMute(b) { AU.setMuted(b); try { localStorage.setItem('cinderwatch.muted', b ? '1' : '0'); } catch (e) {} }
  function fullscreenOK() { const d = document; return !!(d.fullscreenEnabled || d.webkitFullscreenEnabled) && !(window.navigator.standalone); }
  function isFull() { const d = document; return !!(d.fullscreenElement || d.webkitFullscreenElement); }
  function toggleFull() {
    const d = document, el = d.documentElement;
    try { if (isFull()) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else { const r = (el.requestFullscreen || el.webkitRequestFullscreen).call(el, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } } catch (e) {}
  }
  function buzz(p) { if (U.touch && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
  function inRect(r, x, y, min = 0) {
    if (!r) return false; const m = min * (R.dpr || 1), mw = Math.max(0, m - r.w) / 2, mh = Math.max(0, m - r.h) / 2;
    return x >= r.x - mw && x <= r.x + r.w + mw && y >= r.y - mh && y <= r.y + r.h + mh;
  }
  function btnAt(x, y) { const m = U.touch ? 44 : 0; for (const b of U.btns) if (inRect(b, x, y, m)) return b; for (const b of U.hud) if (inRect(b, x, y, m)) return b; return null; }
  function hudAt(x, y) { return inRect(U.menuRect, x, y, 0); }
  function callWave() { touchInput(); if (callWaveEarly()) { sfx('uiClick', CAM.x, CAM.z, .8); buzz(10); } else sfx('uiDeny', CAM.x, CAM.z, .5); }
  function audioGesture() { if (!AU.ready) AU.unlock(); }
  function touchInput() { U.idle = 0; U.manual = true; }
  function toggleCommand() { U.setManual(!U.manual); U.idle = 0; sfx('uiClick', CAM.x, CAM.z, .8); }
  function deny() { U.deny = 1; sfx('uiDeny', CAM.x, CAM.z, .6); buzz([18, 40, 18]); }
  function doBuild(pad, kind) { touchInput(); if (buildTower(pad, kind, true)) { sfx('uiClick', pad.x, pad.z, .8); buzz(12); U.menu = null; U.armed = null; return true; } deny(); return false; }
  function doUpgrade(t) { if (upgradeTower(t, true)) { sfx('uiClick', t.x, t.z, .8); buzz(12); U.menu = null; return true; } deny(); return false; }
  function doSell(t) { if (sellTower(t)) { U.menu = null; return true; } return false; }
  function pickKind(kind) {
    touchInput();
    if (U.menu && U.menu.pad && !U.menu.pad.tower) { doBuild(U.menu.pad, kind); return; }
    if (U.hover && !U.hover.tower) { doBuild(U.hover.pad, kind); return; }
    if (U.gp.active && U.gp.sel >= 0 && !G.B.pads[U.gp.sel].tower) { doBuild(G.B.pads[U.gp.sel], kind); return; }
    U.armed = U.armed === kind ? null : kind; U.menu = null; sfx('uiHover', CAM.x, CAM.z, .7);
  }
  function pickPad(mx, my) {
    if (!G.B || G.phase !== 'play') return null;
    const cam = R.cam; _o.set(mx / R.dw * 2 - 1, 1 - my / R.dh * 2, -1).unproject(cam); cam.getWorldDirection(_d);
    let best = null, bd = 1e9; const slop = U.touch ? clamp(24 * (R.viewW || 40) / (R.cssW || 800), 1.55, 2.3) : 1.55;
    for (const pad of G.B.pads) {
      if (pad.locked) continue;
      const top = pad.tower ? Math.min(3.4, pad.tower.mounts ? pad.tower.mounts.top : 2) : .1;
      for (let h = 0; h <= top; h += .6) {
        const t = (pad.y + h - _o.y) / _d.y, x = _o.x + _d.x * t, z = _o.z + _d.z * t, d = Math.hypot(x - pad.x, z - pad.z), r = h === 0 ? slop : slop - .55;
        if (d < r && d + h * .01 < bd) { bd = d; best = pad; }
      }
    }
    return best ? { pad: best, tower: best.tower } : null;
  }
  function onTap(x, y, held) {
    const now = performance.now();
    const b = held && inRect(held, x, y, U.touch ? 44 : 8) ? held : btnAt(x, y); if (b) { if (!b.hud) touchInput(); b.fn(); return; }
    if (inRect(U.menuRect, x, y, 0)) return;
    const h = pickPad(x, y);
    if (h) {
      touchInput(); U.lastTap.t = -9;
      if (!h.tower && U.armed) { doBuild(h.pad, U.armed); return; }
      if (U.menu && U.menu.pad === h.pad) { U.menu = null; return; }
      U.menu = { pad: h.pad, tower: h.tower, t: 0, focus: 0, sel: null, sellArm: false }; U.armed = null; sfx('uiHover', h.pad.x, h.pad.z, .9); buzz(6); return;
    }
    if (U.menu || U.armed) { U.menu = null; U.armed = null; U.lastTap.t = -9; return; }
    if (now - U.lastTap.t < 330 && Math.hypot(x - U.lastTap.x, y - U.lastTap.y) < 40 * (R.dpr || 1)) { U.lastTap.t = -9; if (CAM.man && CAM.mzoom > 1.3) camReset(); else camZoomTo(Math.max(1.9, (CAM.man ? CAM.mzoom : CAM.zoom) * 1.6), x, y); }
    else { U.lastTap.t = now; U.lastTap.x = x; U.lastTap.y = y; }
  }
  function setRing(mesh, cx, cz, radius, width) {
    const P = mesh.geometry.attributes.position, a = P.array, H = G.B.heightAt, n = mesh.seg;
    for (let i = 0; i <= n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t); for (let k = 0; k < 2; k++) { const r = radius + (k ? width : 0), x = cx + c * r, z = cz + s * r, o = (i * 2 + k) * 3; a[o] = x; a[o + 1] = H(x, z) + .1; a[o + 2] = z; } }
    P.needsUpdate = true; mesh.visible = true;
  }
  function pollGamepad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null; for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp || !G.B || G.phase !== 'play') return;
    const st = U.gp, b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = i => !!st.prev[i], hit = i => b(i) && !was(i);
    let ax = (Math.abs(gp.axes[0]) > .5 ? Math.sign(gp.axes[0]) : 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), ay = (Math.abs(gp.axes[1]) > .5 ? Math.sign(gp.axes[1]) : 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    st.t -= dt;
    if ((ax || ay) && st.t <= 0) {
      st.t = .22; st.active = true; touchInput(); audioGesture();
      if (U.menu) { const n = U.btns.length || 1; U.menu.focus = ((U.menu.focus + (ax || ay)) % n + n) % n; sfx('uiHover', CAM.x, CAM.z, .6); }
      else {
        const P = G.B.pads; if (st.sel < 0) st.sel = 0; const cur = proj(P[st.sel].x, P[st.sel].y, P[st.sel].z); let best = -1, bs = 1e9;
        P.forEach((p, i) => { if (i === st.sel) return; const q = proj(p.x, p.y, p.z), dx = q.x - cur.x, dy = q.y - cur.y, along = dx * ax + dy * ay; if (along <= 4) return; const off = Math.abs(-dx * ay + dy * ax), sc = along + off * 2.2; if (sc < bs) { bs = sc; best = i; } });
        if (best >= 0) { st.sel = best; sfx('uiHover', CAM.x, CAM.z, .6); }
      }
    }
    if (!ax && !ay) st.t = 0;
    if (hit(0)) { touchInput(); audioGesture(); st.active = true; if (st.sel < 0) st.sel = 0; if (U.menu) { const bt = U.btns[U.menu.focus]; if (bt) bt.fn(); } else { const pad = G.B.pads[st.sel]; U.menu = { pad, tower: pad.tower, t: 0, focus: 0, sel: null, sellArm: false }; sfx('uiHover', pad.x, pad.z, .9); } }
    if (hit(1)) { U.closeMenu(); touchInput(); }
    if (hit(2)) { const pad = st.sel >= 0 ? G.B.pads[st.sel] : null; if (pad && pad.tower) { touchInput(); doUpgrade(pad.tower); } }
    if (hit(3) || hit(9)) callWave();
    for (let i = 0; i < 16; i++) st.prev[i] = b(i);
  }

  function update(dt) {
    U.idle += dt; U.moved += dt; U.hurt = Math.max(0, U.hurt - dt * 1.6); U.goldBump = Math.max(0, U.goldBump - dt * 5); U.deny = Math.max(0, U.deny - dt * 3); U.titleT += dt; U.slainBump = Math.max(0, U.slainBump - dt * 4);
    if (G.slain !== U.lastSlain) { U.lastSlain = G.slain; U.slainBump = 1; }
    { const dpr = R.dpr || 1, iw = n => PX.iconSize(n)[0], m3 = PX.measure('000'); let sc = Math.max(2, Math.round(clamp(Math.min(R.cssH / 430, R.cssW / 225), 1.6, 4) * dpr));
      let st = 4; for (const [ic, v] of [['flame', G.lives], ['coin', Math.floor(U.goldShown)], ['skull', G.slain]]) st += iw(ic) + 8 + Math.max(PX.measure('' + v), m3);
      const cm = Math.max(iw('helm') + 3 + PX.measure('AI-командир'), PX.measure(U.touch ? 'Нажми на площадку' : 'Кликни площадку для игры')) + 12, minS = Math.max(2, Math.ceil(1.3 * dpr));
      while (sc > minS && (st + cm + 13) * sc + R.safe[0] + R.safe[2] > R.dw) sc--;
      U.s = sc; }
    U.panning = !!(U.gest && U.gest.mode === 'pan');
    if (AU.ready && !U.ptrs.size) U.sndArmed = true;
    if (U.keys.size) { let kx = 0, ky = 0; for (const k of U.keys) { kx += PAN[k][0]; ky += PAN[k][1]; } if (kx || ky) { CAM.za = null; camPan(kx * R.dh * .9 * dt, ky * R.dh * .9 * dt); } }
    if (U.tip) { U.tip.t += dt; if (U.tip.t > 5.2) U.tip = null; } else if (U.tips.length && U.titleT > 7.5) U.tip = { type: U.tips.shift(), t: 0 };
    if (window.visualViewport && Math.abs(window.visualViewport.scale - 1) > .02) fixPageZoom();
    pollGamepad(dt);
    if (U.menu) { U.menu.t += dt; if ((U.menu.tower && !U.menu.tower.alive) || G.phase !== 'play') U.menu = null; else if (U.menu.pad.tower !== U.menu.tower) U.menu.tower = U.menu.pad.tower; }
    if (G.phase !== 'play') { U.armed = null; U.hover = null; }
    else U.hover = (U.inside && !U.touch && !U.hotBtn && !U.panning) ? pickPad(U.mx, U.my) : null;
    if (U.goldShown > G.gold) U.goldShown = G.gold;
    if (!U.coins.length && U.goldShown < G.gold) U.goldShown = Math.min(G.gold, U.goldShown + Math.max(1, (G.gold - U.goldShown) * 6 * dt));
    const tgt = U.menu ? U.menu : (U.gp.active && U.gp.sel >= 0 && G.phase === 'play' ? { pad: G.B.pads[U.gp.sel], tower: G.B.pads[U.gp.sel].tower } : U.hover);
    if (tgt && G.B && G.phase === 'play') {
      const pad = tgt.pad, pulse = .5 + .5 * Math.sin(G.t * 5), myS = G.mySlot || 0;
      const ownCol = (G.mode === 'coop' && pad.owner >= 0 && SLOT_COLORS[pad.owner]) ? SLOT_COLORS[pad.owner].three : 0xffd278;
      const isMine = G.mode !== 'coop' || pad.owner === myS;
      U.padMesh.material.color.setHex(ownCol);
      U.rangeMesh.material.color.setHex(isMine ? 0xffc86a : ownCol);
      setRing(U.padMesh, pad.x, pad.z, 1.5, .1); U.padMesh.material.opacity = isMine ? (.52 + .28 * pulse) : .35;
      let range = 0; if (tgt.tower) range = tgt.tower.range; else { const kind = (U.menu && (U.menu.sel || (U.hotBtn && U.hotBtn.kind))) || U.armed || (U.menu && U.btns[U.menu.focus] && U.gp.active && U.btns[U.menu.focus].kind) || 'archer'; range = getTowerDefForSlot(kind, pad.owner >= 0 ? pad.owner : myS).range[0] * getFactionRangeMul(); }
      setRing(U.rangeMesh, pad.x, pad.z, range, .07); U.rangeMesh.material.opacity = isMine ? .38 : .22;
    } else { U.padMesh.visible = false; U.rangeMesh.visible = false; }
    R.canvas.style.cursor = U.panning ? 'grabbing' : (U.hotBtn || U.hover || U.hudHot) ? 'pointer' : 'default';
  }

  function draw() {
    const c = U.ctx, s = U.s, W = R.dw, H = R.dh, pad = 5 * s, LH = PX.LINE * s;
    c.clearRect(0, 0, W, H); U.btns.length = 0; let hot = null;
    const pix = Math.max(2, Math.round(R.dh / Math.min(R.ih, 480)));
    for (const b of G.hbars) {
      const p = proj(b.x, b.y, b.z), w = (b.boss ? 34 : b.man ? 8 : 9) * pix, h = (b.boss ? 2 : 1) * pix, x = Math.round(p.x - w / 2), y = Math.round(p.y);
      if (x < -w || x > W || y < 0 || y > H) continue;
      c.globalAlpha = b.f >= .999 ? .4 : .95;
      c.fillStyle = COLR.dark; c.fillRect(x - pix, y - pix, w + 2 * pix, h + 2 * pix);
      c.fillStyle = b.man ? '#7fb6ea' : (b.f > .5 ? '#d9a13c' : b.f > .25 ? '#e0762c' : '#e04a32'); c.fillRect(x, y, Math.max(pix, Math.round(w * b.f)), h);
      c.globalAlpha = 1;
      if (b.boss) text(b.name, p.x, y - LH - 2 * pix, COLR.tx, { align: 'c', outline: COLR.dark });
    }
    // Co-op world markers: hover-only pad/tower ownership tooltip + Spawn-portal avatar shields
    if (G.mode === 'coop' && G.B && G.B.isCoop && (G.phase === 'play' || G.phase === 'defeat') && !(typeof LOBBY !== 'undefined' && LOBBY.isOpen)) {
      const myS = G.mySlot || 0, ms = Math.max(2, s - 1), mLH = PX.LINE * ms;
      // 1) Minimalist Faceless Avatar (18px, thin colored rim) + tiny outlined Nickname (zero backing plate!)
      const dprM = R.dpr || 1, avSzM = Math.round(18 * dprM), rim = Math.max(1, Math.round(dprM)), tSM = Math.max(1, Math.round(dprM));
      for (const lane of G.B.lanes) {
        if (!lane.cave) continue;
        const pl = G.players[lane.id], sc = SLOT_COLORS[lane.id] || SLOT_COLORS[0];
        const p = proj(lane.cave.x, (lane.cave.y || 0) + 3.6, lane.cave.z);
        if (p.x < -80 || p.x > W + 80 || p.y < -80 || p.y > H + 80) continue;
        const closed = !lane.active || !pl || pl.type === 'closed';
        const isMe = !closed && lane.id === myS;
        const ax = Math.round(p.x - avSzM / 2), ay = Math.round(p.y - avSzM - 2 * rim);
        c.save();
        c.globalAlpha = closed ? .52 : .94;
        // 1px dark outer outline + 1px player-colored border + crisp pixelated avatar
        c.fillStyle = COLR.dark;
        c.fillRect(ax - 2 * rim, ay - 2 * rim, avSzM + 4 * rim, avSzM + 4 * rim);
        c.fillStyle = closed ? '#4a433a' : (isMe ? COLR.amber : sc.hex);
        c.fillRect(ax - rim, ay - rim, avSzM + 2 * rim, avSzM + 2 * rim);
        c.fillStyle = '#090b11';
        c.fillRect(ax, ay, avSzM, avSzM);
        const im = AV_IMGS[pl ? pl.avatar : 'avatar_1'];
        if (im && im.complete && im.naturalWidth > 0) {
          c.imageSmoothingEnabled = false;
          c.drawImage(im, ax, ay, avSzM, avSzM);
        }
        const lbl = closed ? 'Туман' : (pl.name + (isMe ? ' (Вы)' : pl.type === 'bot' ? ' [Б]' : ''));
        PX.text(c, lbl, Math.round(p.x), ay + avSzM + 3 * rim, tSM, closed ? COLR.dim : (isMe ? COLR.amber : sc.hex), { align: 'c', outline: COLR.dark });
        c.restore();
      }
      // 2) Hover-only explicit ownership tooltip on hovered pad or tower (clean uncluttered map!)
      if (U.hover && !U.menu && G.phase === 'play') {
        const pad = U.hover.pad, twr = U.hover.tower;
        const ownerIdx = twr ? twr.owner : pad.owner;
        const isMe = ownerIdx === myS, pl = G.players[ownerIdx], sc = SLOT_COLORS[ownerIdx] || SLOT_COLORS[0];
        const p = proj(pad.x, pad.y + (twr ? 2.6 : 1.25), pad.z);
        let lbl = '';
        if (twr) {
          lbl = isMe ? ('Ваша · ' + twr.def.name) : ('Башня: ' + (pl ? pl.name : 'союзник'));
        } else {
          lbl = isMe
            ? (pad.sharedZone ? 'Ваш слот · Общая дорога' : 'Ваш слот для постройки')
            : (pad.sharedZone ? ('Общая дорога · ' + (pl ? pl.name : 'союзник')) : ('Сектор: ' + (pl ? pl.name : 'союзник')));
        }
        const tw2 = PX.measure(lbl) * ms + (isMe && twr ? 8 * ms : 0), pw2 = tw2 + 8 * ms, ph2 = mLH + 5 * ms;
        const px2 = clamp(Math.round(p.x - pw2 / 2), 4 * s, W - pw2 - 4 * s), py2 = clamp(Math.round(p.y - ph2 - 3 * ms), 4 * s, H - ph2 - 4 * s);
        plate(px2, py2, pw2, ph2, { bd: isMe ? COLR.bdHi : sc.hex, bg: COLR.bg2 });
        if (isMe && twr) {
          PX.icon(c, 'star', px2 + 4 * ms, py2 + 3 * ms, ms);
          PX.text(c, lbl, px2 + 11 * ms, py2 + 3 * ms, ms, COLR.amber);
        } else {
          PX.text(c, lbl, px2 + pw2 / 2, py2 + 3 * ms, ms, isMe ? COLR.amber : sc.hex, { align: 'c' });
        }
      }
    }
    const [iL, iT, iR, iB] = R.safe, Wr = W - iR, Hb = H - iB, tch = U.touch, mouse = U.inside && !tch && !U.panning;
    const over = (x, y, w, h) => mouse && U.mx >= x && U.mx <= x + w && U.my >= y && U.my <= y + h;
    const stats = [['flame', '' + G.lives, U.hurt > 0 ? COLR.red : COLR.tx], ['coin', '' + Math.floor(U.goldShown), U.deny > 0 ? COLR.red : (U.goldBump > 0 ? '#ffe2a0' : COLR.tx)], ['skull', '' + G.slain, U.slainBump > .5 ? '#ffffff' : COLR.tx]];
    let wS = pad; for (const st of stats) wS += PX.iconSize(st[0])[0] * s + 2 * s + Math.max(tw(st[1]), tw('000')) + 6 * s; wS += pad - 6 * s;
    const hS = 10 * s + pad * 2 - 2 * s, x0 = 5 * s + iL, y0 = 5 * s + iT + U.insetTop;
    plate(x0, y0, wS, hS, U.hurt > 0 ? { bd: COLR.red } : {});
    let x = x0 + pad; const goldPos = { x: 0, y: 0 };
    for (const st of stats) {
      const [iw, ih] = PX.iconSize(st[0]); const iy = y0 + Math.round((hS - ih * s) / 2);
      PX.icon(c, st[0], x, iy, s, st[0] === 'flame' ? .55 + .45 * (G.lives / G.maxLives) : 1); if (st[0] === 'coin') { goldPos.x = x + iw * s / 2; goldPos.y = iy + ih * s / 2; }
      x += iw * s + 2 * s; text(st[1], x, y0 + Math.round((hS - LH) / 2) + s, st[2]); x += Math.max(tw(st[1]), tw('000')) + 6 * s;
    }
    const wn = 'Волна ' + Math.max(1, waveNumber()), callable = G.phase === 'play' && !G.spawning && !G.bossWave && G.nextIn > .4;
    let sub, frac = -1;
    if (G.phase === 'play') { if (!G.spawning && !G.bossWave && G.nextIn > 0) { sub = callable && (tch || over(U.waveRect ? U.waveRect.x : -1, U.waveRect ? U.waveRect.y : -1, U.waveRect ? U.waveRect.w : 0, U.waveRect ? U.waveRect.h : 0)) ? (tch ? 'Вызвать · +' : 'Вызвать · +') + Math.round(G.nextIn * 3) : 'Волна через ' + Math.ceil(G.nextIn); frac = 1 - G.nextIn / 6.5; } else { const n = G.mons.length + G.queue.length; sub = 'Врагов: ' + n; } }
    else sub = G.phase === 'defeat' ? 'Маяк погас' : G.phase === 'clear' ? 'Босс повержен' : 'Новые земли';
    const bw = PX.iconSize('banner')[0] * s, wW = Math.max(bw + 3 * s + tw(wn), tw(sub), tw('Волна через 0'), tw('Вызвать · +00')) + pad * 2 + 4 * s, hW = LH * 2 + pad * 2 + s;
    const you = U.playerActive(), ct = you ? 'Вы у руля' : 'AI-командир', cs = tch ? (you ? 'Нажми для AI' : 'Нажми на площадку') : (you ? 'Передать AI (C)' : 'Кликни площадку');
    const ic = you ? 'hand' : 'helm', icw = PX.iconSize(ic)[0] * s, cW = Math.max(icw + 3 * s + tw(ct), tw(cs)) + pad * 2 + 2 * s, g3 = 3 * s;
    const mIcW = PX.iconSize('menu')[0] * s, mW = mIcW + 3 * s + tw('Меню') + pad * 2, xm = Wr - mW - 5 * s;
    const xc = xm - cW - g3;
    const xw = Math.round(W / 2 - wW / 2);
    let yc = y0, yw = y0;
    if (xc < x0 + wS + g3) yc = y0 + hS + g3;
    if (xw < x0 + wS + g3 || (yc === y0 && xw + wW > xc - g3) || yc !== y0) yw = Math.max(y0 + hS, yc + (yc === y0 || xw + wW > xc - g3 ? hW : 0)) + g3;
    const topH = Math.max(y0 + hS, yc + hW, yw + hW) - y0; R.hudTop = y0 + topH;
    U.hud.length = 0; U.hudHot = false;
    const hotW = callable && over(xw, yw, wW, hW); U.waveRect = callable ? { id: 'wave', x: xw, y: yw, w: wW, h: hW, hot: hotW, fn: callWave, hud: true } : null; if (callable) U.hud.push(U.waveRect); if (hotW) U.hudHot = true;
    plate(xw, yw, wW, hW, hotW ? { bd: COLR.bdHi, bg: COLR.bg2 } : callable && tch ? { bd: '#8a6a3a' } : {});
    const tx0 = Math.round(W / 2 - (bw + 3 * s + tw(wn)) / 2);
    PX.icon(c, 'banner', tx0, yw + pad - s, s); text(wn, tx0 + bw + 3 * s, yw + pad, COLR.amber);
    text(sub, W / 2, yw + pad + LH + s, callable && (tch || hotW) ? COLR.tx : COLR.dim, { align: 'c' });
    if (frac >= 0) { c.fillStyle = '#2a2620'; c.fillRect(xw + 3 * s, yw + hW - 3 * s, wW - 6 * s, s); c.fillStyle = COLR.amber; c.fillRect(xw + 3 * s, yw + hW - 3 * s, Math.round((wW - 6 * s) * sat(frac)), s); }
    const hotC = over(xc, yc, cW, hW); U.cmdRect = { id: 'cmd', x: xc, y: yc, w: cW, h: hW, hot: hotC, fn: toggleCommand, hud: true }; U.hud.push(U.cmdRect); if (hotC) U.hudHot = true;
    plate(xc, yc, cW, hW, hotC ? { bd: COLR.bdHi, bg: COLR.bg2 } : you ? { bd: COLR.bdHi } : {});
    PX.icon(c, ic, xc + pad, yc + pad - s, s); text(ct, xc + pad + icw + 3 * s, yc + pad, you ? COLR.amber : COLR.tx); text(cs, xc + pad, yc + pad + LH + s, COLR.dim);
    // Native canvas "Меню" button right next to Commander plate (1:1 exact plate() style!)
    const hotM = over(xm, y0, mW, hS);
    U.hud.push({ id: 'menuBtn', x: xm, y: y0, w: mW, h: hS, hot: hotM, fn: () => { if (typeof LOBBY !== 'undefined') LOBBY.show(); }, hud: true });
    if (hotM) U.hudHot = true;
    plate(xm, y0, mW, hS, hotM ? { bd: COLR.bdHi, bg: COLR.bg2, hi: 'rgba(232,176,74,0.18)' } : {});
    PX.icon(c, 'menu', xm + pad, y0 + Math.round((hS - PX.iconSize('menu')[1] * s) / 2), s);
    text('Меню', xm + pad + mIcW + 3 * s, y0 + Math.round((hS - LH) / 2) + s, hotM ? COLR.amber : COLR.tx);
    // Compact native canvas Co-op Team Strip tucked cleanly under top-left stats plate
    if (G.mode === 'coop' && G.players && G.players.length && !(typeof LOBBY !== 'undefined' && LOBBY.isOpen)) {
      const ps = Math.max(2, s - 1), pLH = PX.LINE * ps, avSz = 10 * ps, rowH = avSz + 4 * ps, pPad = 3 * ps;
      let py = y0 + hS + g3;
      const myS = G.mySlot || 0;
      for (let i = 0; i < G.players.length; i++) {
        const pl = G.players[i];
        if (pl.type === 'closed') continue;
        const sc = SLOT_COLORS[i] || SLOT_COLORS[0], isMe = i === myS;
        const nm = pl.name + (isMe ? '' : pl.type === 'bot' ? ' [Б]' : '');
        const gTxt = '' + Math.floor(pl.gold);
        const rw = pPad * 2 + avSz + 3 * ps + PX.measure(nm) * ps + 4 * ps + PX.iconSize('coin')[0] * ps + 2 * ps + Math.max(PX.measure(gTxt), PX.measure('000')) * ps;
        plate(x0, py, rw, rowH, { bd: isMe ? COLR.bdHi : sc.hex, bg: COLR.bg });
        const im = AV_IMGS[pl.avatar];
        c.fillStyle = COLR.dark; c.fillRect(x0 + pPad - ps, py + 2 * ps - ps, avSz + 2 * ps, avSz + 2 * ps);
        if (im && im.complete && im.naturalWidth > 0) { c.imageSmoothingEnabled = false; c.drawImage(im, x0 + pPad, py + 2 * ps, avSz, avSz); }
        let rx = x0 + pPad + avSz + 3 * ps;
        const ty2 = py + Math.round((rowH - pLH) / 2) + Math.round(ps * .5);
        PX.text(c, nm, rx, ty2, ps, isMe ? COLR.amber : sc.hex);
        rx += PX.measure(nm) * ps + 4 * ps;
        PX.icon(c, 'coin', rx, py + Math.round((rowH - PX.iconSize('coin')[1] * ps) / 2), ps);
        rx += PX.iconSize('coin')[0] * ps + 2 * ps;
        PX.text(c, gTxt, rx, ty2, ps, COLR.tx);
        py += rowH + 2 * ps;
      }
    }
    // Sleek compact native Crisis Omen / Event pill right under the Wave plate (expands desc on hover!)
    const curEv = (typeof EV !== 'undefined') && (EV.active || EV.omen);
    if (curEv && !(typeof LOBBY !== 'undefined' && LOBBY.isOpen)) {
      const isAct = !!EV.active, es = Math.max(2, s - 1), eLH = PX.LINE * es, ePad = 4 * es;
      const eHead = (isAct ? 'Бедствие: ' : 'Знамение (5 волна): ') + curEv.name;
      const eW = PX.measure(eHead) * es + ePad * 2 + PX.iconSize('skull')[0] * es + 3 * es, eH = eLH + ePad * 2 - es;
      const ex = Math.round(W / 2 - eW / 2), ey = yw + hW + g3;
      const hotE = over(ex, ey, eW, eH);
      plate(ex, ey, eW, eH, { bd: isAct ? COLR.ember : '#8a6a3a', bg: hotE ? COLR.bg2 : COLR.bg });
      PX.icon(c, 'skull', ex + ePad, ey + Math.round((eH - PX.iconSize('skull')[1] * es) / 2), es);
      PX.text(c, eHead, ex + ePad + PX.iconSize('skull')[0] * es + 3 * es, ey + ePad, es, isAct ? COLR.ember : COLR.amber);
      if (hotE) {
        const dw = PX.measure(curEv.desc) * es + ePad * 2, dh = eLH + ePad * 2 - es;
        const dx = clamp(Math.round(W / 2 - dw / 2), 4 * s, W - dw - 4 * s), dy = ey + eH + 2 * es;
        plate(dx, dy, dw, dh, { bd: isAct ? COLR.ember : COLR.bdHi, bg: COLR.bg2 });
        PX.text(c, curEv.desc, dx + dw / 2, dy + ePad, es, COLR.tx, { align: 'c' });
      }
    }
    const dpr = R.dpr || 1, hB = LH + pad * 2 - s, zb = tch ? Math.max(22 * s, Math.round(40 * dpr)) : hB, yB = Hb - zb - 5 * s; let tipB = null;
    const sq = (id, x, w, fn, tip, icon, on) => {
      const r = { id, x, y: yB, w, h: zb, fn, hud: true }, hot = over(x, yB, w, zb), down = U.press === id, dy = down ? s : 0; U.hud.push(r); if (hot) { U.hudHot = true; tipB = { x: x + w / 2, tip }; }
      plate(x, yB + dy, w, zb, hot || down ? { bd: COLR.bdHi, bg: COLR.bg2 } : on ? { bd: '#8a6a3a' } : {}); icon(x, yB + dy, hot || down); return r;
    };
    const glyph = (g, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 10)); PX.text(c, g, x + zb / 2, y + Math.round(zb / 2 - 3.5 * k), k, col, { align: 'c' }); };
    const label = (t, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 15)); PX.text(c, t, x + zb / 2, y + Math.round((zb - PX.LINE * k) / 2) + k, k, col, { align: 'c' }); };
    const bars = (x, y) => { const u = zb / 18; c.fillStyle = COLR.tx; if (G.paused) { for (let i = 0; i < 4; i++) c.fillRect(Math.round(x + (6.5 + i * 1.5) * u), Math.round(y + (5 + i) * u), Math.ceil(1.5 * u), Math.round((8 - 2 * i) * u)); } else { c.fillRect(Math.round(x + 6 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); c.fillRect(Math.round(x + 9.8 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); } };
    const corners = (x, y) => { const u = Math.round(zb / 9), q = Math.round(zb / 5), f = isFull(); c.fillStyle = COLR.tx; for (const [ax, ay] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const cx = x + (ax ? zb - q - u : q), cy = y + (ay ? zb - q - u : q), ix = f ? (ax ? -1 : 1) : (ax ? 1 : -1), iy = f ? (ay ? -1 : 1) : (ay ? 1 : -1); c.fillRect(cx, cy, u, u); c.fillRect(cx - ix * u, cy, u, u); c.fillRect(cx, cy - iy * u, u, u); } };
    const play = G.phase === 'play' || G.phase === 'defeat', nR = (fullscreenOK() && tch ? 3 : 2), rightW = nR * zb + (nR - 1) * g3;
    let xl = 5 * s + iL;
    if (!isMultiHuman()) { sq('pause', xl, zb, togglePause, G.paused ? 'Продолжить (P)' : 'Пауза (P)', bars, G.paused); xl += zb + g3; }
    if (G.mode !== 'coop') { sq('speed', xl, zb, cycleSpeed, 'Скорость (Tab)', label(G.speed + 'x', G.speed > 1 ? COLR.amber : COLR.tx), G.speed > 1); xl += zb + g3; }
    { const on = AU.ready && !AU.muted, icn = on ? 'sound' : 'mute', k = Math.max(s, Math.floor(zb / 14)), [iw2, ih2] = PX.iconSize(icn), lbl = tch ? 'Вкл. звук' : 'Звук', wl = iw2 * s + 3 * s + tw(lbl) + pad * 2;
      const wide = !AU.ready && xl + wl + g3 + rightW + 5 * s + iR <= W;
      U.soundRect = sq('sound', xl, wide ? wl : zb, soundTap, AU.ready ? (AU.muted ? 'Звук выкл (M)' : 'Звук вкл (M)') : 'Вкл. звук', (x, y) => { if (wide) { PX.icon(c, icn, x + pad, y + Math.round((zb - ih2 * s) / 2), s, .85); text(lbl, x + pad + iw2 * s + 3 * s, y + Math.round((zb - LH) / 2) + s, COLR.tx); } else PX.icon(c, icn, x + Math.round((zb - iw2 * k) / 2), y + Math.round((zb - ih2 * k) / 2), k, AU.ready ? 1 : .8); }, !AU.ready);
      xl += (wide ? wl : zb) + g3; }
    { const ambOn = !AU.musicMuted, aIcn = ambOn ? 'amb' : 'ambMute', k = Math.max(s, Math.floor(zb / 14)), [iw3, ih3] = PX.iconSize(aIcn);
      sq('music', xl, zb, () => { AU.unlock(); AU.setMusicMuted(!AU.musicMuted); if (!AU.musicMuted) AU.setMusicMode('battle'); }, ambOn ? 'Эмбиент вкл' : 'Эмбиент выкл', (x, y) => { PX.icon(c, aIcn, x + Math.round((zb - iw3 * k) / 2), y + Math.round((zb - ih3 * k) / 2), k, ambOn ? 1 : .85); }, ambOn);
      xl += zb + g3; }
    sq('gfx', xl, zb, () => { setGraphicsMode(!R.hd); sfx('uiClick', CAM.x, CAM.z, .6); }, R.hd ? 'Графика: HD (нажми для Пиксель)' : 'Графика: Пиксель (нажми для HD)', label(R.hd ? 'HD' : 'PI', R.hd ? COLR.amber : COLR.tx), R.hd); xl += zb + g3;
    let xr = Wr - 5 * s - zb; const cur = camZoomNow();
    if (nR === 3) { sq('full', xr, zb, toggleFull, 'Полный экран', corners, false); xr -= zb + g3; }
    sq('zin', xr, zb, () => camZoomBy(1.5), 'Приблизить (+)', glyph('+', cur < 2.99 ? COLR.tx : '#5a5448'), false); xr -= zb + g3;
    sq('zout', xr, zb, () => camZoomBy(1 / 1.5), 'Отдалить (-)', glyph('-', cur > camZoomMin() + .01 ? COLR.tx : '#5a5448'), false);
    let yUp = yB - g3;
    if (CAM.man && play) {
      const lbl = 'Автокамера', w = tw(lbl) + pad * 2, fits = xr - g3 - w >= xl, xf2 = fits ? xr - g3 - w : Wr - w - 5 * s, yf = fits ? yB + Math.round((zb - hB) / 2) : yB - g3 - hB, hotF = over(xf2, yf, w, hB);
      plate(xf2, yf, w, hB, hotF ? { bd: COLR.bdHi, bg: COLR.bg2 } : { bd: '#8a6a3a' }); text(lbl, xf2 + pad, yf + pad - s, COLR.tx);
      U.followRect = { id: 'follow', x: xf2, y: yf, w, h: hB, hot: hotF, fn: () => { camReset(); sfx('uiClick', CAM.x, CAM.z, .6); }, hud: true }; U.hud.push(U.followRect); if (hotF) U.hudHot = true; if (!fits) yUp = yf - g3;
    } else U.followRect = null;
    if (tipB && !tch) { const w = tw(tipB.tip) + pad * 2, x = clamp(Math.round(tipB.x - w / 2), 4 * s + iL, Wr - w - 4 * s); plate(x, yB - g3 - hB, w, hB, { bd: COLR.bdHi }); text(tipB.tip, x + pad, yB - g3 - hB + pad - s, COLR.tx); yUp = Math.min(yUp, yB - g3 - hB - g3); }
    const wrap = (str, maxW) => { const out = []; let cur2 = ''; for (const wd of str.split(' ')) { const t = cur2 ? cur2 + ' ' + wd : wd; if (cur2 && tw(t) > maxW) { out.push(cur2); cur2 = wd; } else cur2 = t; } if (cur2) out.push(cur2); return out; };
    const boxW = Wr - iL - 10 * s;
    if (G.paused) { const k = s + 1, t1 = 'Пауза', w = PX.measure(t1) * k + pad * 4, h = PX.LINE * k + pad * 2; plate(Math.round(W / 2 - w / 2), yUp - h, w, h, { bd: COLR.bdHi }); PX.text(c, t1, W / 2, yUp - h + pad, k, COLR.amber, { align: 'c' }); yUp -= h + g3; }
    if (U.tip && !U.menu) {
      const d = MON[U.tip.type], a = sat(Math.min(U.tip.t * 4, (5.2 - U.tip.t) * 2)), head = (d.boss ? 'Босс: ' : 'Новый враг: ') + d.name, lines = wrap(d.tip, Math.min(boxW - pad * 2, 46 * 6 * s));
      let w = tw(head); for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * (lines.length + 1) + pad * 2 - s, x = Math.round((iL + Wr - w) / 2), y = yUp - h;
      c.globalAlpha = a; plate(x, y, w, h, { bd: d.boss ? COLR.ember : '#8a6a3a' }); text(head, x + w / 2, y + pad - s, COLR.amber, { align: 'c' }); lines.forEach((l, k) => text(l, x + w / 2, y + pad - s + (k + 1) * LH, COLR.tx, { align: 'c' })); c.globalAlpha = 1; yUp = y - g3;
    } else {
      const first = U.titleT < 16, a = tch ? sat(Math.min(U.titleT - 7.2, first ? 1 : 3 - U.moved, U.manual && !first ? 0 : 1, 62 - U.titleT)) : sat(Math.min(U.titleT - 7.2, 3 - Math.min(U.moved, U.idle > 20 ? U.moved : 0) + (U.titleT < 18 ? 8 : 0)));
      if (a > .02 && !U.menu && !G.paused) {
        const parts = tch ? ['Тап по площадке — постройка', 'Свайп — обзор', 'Щипок — зум'] : ['Клик по площадке — постройка', '1-4 выбор башни', 'Пробел — вызвать волну', 'Колесо — зум'];
        let lines = [parts.join(' · ')]; if (tw(lines[0]) + pad * 2 > boxW) { lines = parts.length > 3 ? [parts.slice(0, 2).join(' · '), parts.slice(2).join(' · ')] : parts; if (lines.some(l => tw(l) + pad * 2 > boxW)) lines = parts; }
        let w = 0; for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * lines.length + pad * 2 - s, hx = Math.round((iL + Wr - w) / 2), hy = yUp - h;
        if (w <= boxW) { c.globalAlpha = a; plate(hx, hy, w, h); lines.forEach((l, k) => text(l, hx + w / 2, hy + pad - s + k * LH, COLR.dim, { align: 'c' })); c.globalAlpha = 1; }
      }
    }
    for (let i = U.coins.length - 1; i >= 0; i--) {
      const q = U.coins[i]; q.t += R.frameDt; const u = sat(q.t / q.T), e = u * u * (3 - 2 * u), a = 1 - e;
      const px = a * a * q.sx + 2 * a * e * q.cx + e * e * goldPos.x, py = a * a * q.sy + 2 * a * e * q.cy + e * e * goldPos.y;
      PX.icon(c, 'coin', Math.round(px - 4 * s * .75), Math.round(py - 4 * s * .75), Math.max(2, s - 1), 1);
      if (u >= 1) { U.goldShown = Math.min(G.gold, U.goldShown + q.value); U.goldBump = 1; sfx('coin', CAM.x, CAM.z, .35, rnd()); U.coins.splice(i, 1); }
    }
    if (U.msg) {
      const m = U.msg; m.t += R.frameDt; const a = sat(Math.min(m.t * 3, (m.dur - m.t) * 2));
      if (m.t >= m.dur) U.msg = null; else { let sc = s + (m.big ? 2 : 1); while (sc > 2 && PX.measure(m.text) * sc + pad * 4 > Wr - iL - 6 * s) sc--; const w = PX.measure(m.text) * sc + pad * 4, h = PX.LINE * sc + pad * 2; c.globalAlpha = a; const yb = Math.max(Math.round(H * .2), y0 + topH + 4 * s); plate(Math.round(W / 2 - w / 2), yb, w, h, { bd: m.big ? COLR.ember : COLR.bdHi }); PX.text(c, m.text, W / 2, yb + pad, sc, m.big ? '#ffd9a8' : COLR.tx, { align: 'c' }); c.globalAlpha = 1; }
    }
    U.menuRect = null;
    if (U.menu && G.phase === 'play') {
      const m = U.menu, p = proj(m.pad.x, m.pad.y + (m.tower ? Math.min(3.6, m.tower.mounts.top) : 1.2), m.pad.z), a = sat(m.t * 8), mp = 6 * s;
      const button = (bx, by, bw2, bh2, id, enabled, fn, kind, on) => {
        const ov = over(bx, by, bw2, bh2) && !U.gp.active, focused = U.gp.active && U.btns.length === m.focus;
        const b = { id, fn, kind, x: bx, y: by, w: bw2, h: bh2 }; U.btns.push(b); if (ov) hot = b; const down = U.press === id, lit = ov || focused || on || down;
        plate(bx, by + (down ? s : 0), bw2, bh2, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : (enabled ? COLR.bd : '#3a342c'), hi: lit ? 'rgba(232,176,74,0.18)' : null });
        return { lit, dy: down ? s : 0 };
      };
      const place = (wP, hP) => { const below = p.y - hP - 7 * s < y0 + topH + 2 * s && p.y + 26 * s + hP < Hb - 4 * s; return [clamp(Math.round(p.x - wP / 2), 4 * s + iL, Wr - wP - 4 * s), below ? Math.round(p.y + 26 * s) : clamp(Math.round(p.y - hP - 7 * s), Math.min(y0 + topH + 4 * s, Hb - hP - 4 * s), Hb - hP - 4 * s)]; };
      c.globalAlpha = a;
      if (!m.tower) {
        const myS = G.mySlot || 0, allowed = canPlayerBuildPad(m.pad, myS);
        const bwid = 31 * s, bh = 35 * s, gapb = 3 * s, rowW = 4 * bwid + 3 * gapb;
        let lit = null; const fk = U.gp.active ? TOWER_KINDS[m.focus % 4] : null;
        const tDef = k => getTowerDefForSlot(k, myS);
        const lines = k => k ? [tDef(k).name].concat(tDef(k).desc) : (!allowed ? ['Чужой сектор', 'Этой веткой владеет союзник.', 'Стройте у себя или у Цитадели.'] : (tch ? ['Выберите башню', 'Нажмите для описания,', 'затем ещё раз для постройки.'] : ['Выберите башню', 'Наведите или нажмите 1–4,', 'чтобы увидеть свойства.']));
        let textW = tw('Нажмите ещё раз для постройки'); for (const k of [null].concat(TOWER_KINDS)) for (const l of lines(k)) textW = Math.max(textW, tw(l));
        const wP = Math.max(rowW, textW) + mp * 2, hP = mp * 2 + LH + 3 * s + bh + 4 * s + LH * 3 + 2 * s + (tch ? LH + s : 0), [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        const hdr = !allowed
          ? ('Чужой слот · ' + (G.players[m.pad.owner] ? G.players[m.pad.owner].name : ('Сектор ' + (m.pad.owner + 1))))
          : (m.pad.sharedZone ? 'Ваш слот на общей дороге' : ('Ваш сектор · ' + getFactionForSlot(myS).name));
        plate(px, py, wP, hP); text(hdr, px + mp, py + mp - s, allowed ? COLR.amber : COLR.red);
        const bx0 = px + Math.round((wP - rowW) / 2), by = py + mp + LH + 3 * s;
        TOWER_KINDS.forEach((kind, i) => {
          const d = tDef(kind), cost0 = getTowerCostForSlot(kind, 0, myS), can = allowed && G.gold >= cost0, bx = bx0 + i * (bwid + gapb);
          const r = button(bx, by, bwid, bh, 'b' + kind, can, () => { if (!allowed) { deny(); return; } if (U.touch && m.sel !== kind) { m.sel = kind; sfx('uiHover', m.pad.x, m.pad.z, .8); } else doBuild(m.pad, kind); }, kind, m.sel === kind);
          const [iw, ih] = PX.iconSize(d.icon); PX.icon(c, d.icon, bx + Math.round((bwid - iw * s) / 2), by + 6 * s + r.dy, s, can ? 1 : .45);
          if (!tch) text('' + (i + 1), bx + 3 * s, by + 2 * s + r.dy, COLR.dim);
          const cw2 = 8 * s + 2 * s + tw('' + cost0), cx0 = bx + Math.round((bwid - cw2) / 2);
          PX.icon(c, 'coin', cx0, by + bh - LH - 3 * s + r.dy, s, can ? 1 : .5); text('' + cost0, cx0 + 10 * s, by + bh - LH - 3 * s + r.dy, can ? COLR.amber : COLR.red);
          if (r.lit) lit = kind;
        });
        const ls = lines(lit || fk), ty = by + bh + 4 * s;
        text(ls[0], px + mp, ty, lit || fk ? COLR.tx : COLR.dim); text(ls[1], px + mp, ty + LH + s, COLR.dim); if (ls[2]) text(ls[2], px + mp, ty + LH * 2 + s, COLR.dim);
        if (tch && m.sel) { const c0 = getTowerCostForSlot(m.sel, 0, myS), can = allowed && G.gold >= c0; text(can ? 'Нажмите ещё раз для постройки' : 'Недостаточно золота', px + mp, ty + LH * 3 + 2 * s, can ? COLR.amber : COLR.red); }
      } else {
        const t = m.tower, d = t.def, myS = G.mySlot || 0, isMine = G.mode !== 'coop' || t.owner === myS;
        const maxed = t.lvl >= 2, upc = maxed ? 0 : getTowerCostForSlot(t.kind, t.lvl + 1, t.owner), can = isMine && !maxed && G.gold >= upc && t.state === 'active', refund = Math.round(t.spent * .6), L1 = t.lvl + 1;
        const tOwner = G.players[t.owner];
        const ul = !isMine ? ('Башня: ' + (tOwner ? tOwner.name.split(' ')[0] : 'союзник')) : (maxed ? 'Макс. уровень' : 'Улучшить ' + upc), sl = m.sellArm ? 'Точно +' + refund : 'Продать +' + refund, iw9 = 9 * s, bw3 = Math.max(tw(ul), tw(sl), tw('Точно +' + refund)) + iw9 + 11 * s, bh = (tch ? 24 : 15) * s, by0 = Math.round((bh - LH) / 2);
        const st = t.starved ? 'ГОЛОД: башня не работает!' : (t.kind === 'guard' ? d.n[t.lvl] + ' воинов · ' + Math.round(d.hp[t.lvl] * (t.fac ? t.fac.guardHpMul : 1)) + ' ХП' : 'Дальн. ' + t.range.toFixed(1) + ' · Урон ' + Math.round(d.dmg[t.lvl] * getFactionDmgMul(t.owner)));
        const nx = maxed ? 'Убито врагов: ' + t.kills : (t.kind === 'guard' ? 'Далее: ' + d.n[L1] + ' воин. · ' + Math.round(d.hp[L1] * (t.fac ? t.fac.guardHpMul : 1)) + ' ХП' : 'Далее: дальн. ' + (d.range[L1] * getFactionRangeMul()).toFixed(1) + ' · урон ' + Math.round(d.dmg[L1] * getFactionDmgMul(t.owner)));
        const wP = Math.max(bw3 * 2 + 3 * s, tw(d.name) + 26 * s, tw(st), tw(nx)) + mp * 2, hP = mp * 2 + LH * 3 + 6 * s + bh, [px, py] = place(wP, hP);
        U.menuRect = { x: px, y: py, w: wP, h: hP };
        plate(px, py, wP, hP); text(d.name, px + mp, py + mp - s, t.starved ? COLR.red : COLR.amber);
        for (let i = 0; i < 3; i++) PX.icon(c, i <= t.lvl ? 'star' : 'starEmpty', px + wP - mp - (3 - i) * 6 * s, py + mp, s);
        text(st, px + mp, py + mp + LH + s, t.starved ? COLR.ember : COLR.tx); text(nx, px + mp, py + mp + LH * 2 + 2 * s, maxed ? COLR.dim : COLR.ok);
        const by = py + mp + LH * 3 + 6 * s, bwf = Math.floor((wP - mp * 2 - 3 * s) / 2);
        let r = button(px + mp, by, bwf, bh, 'up', can, () => doUpgrade(t), null, false);
        PX.icon(c, 'upgrade', px + mp + 4 * s, by + by0 + r.dy, s, can ? 1 : .4); text(ul, px + mp + 4 * s + iw9 + 3 * s, by + by0 + r.dy, can ? COLR.tx : (maxed || !isMine ? COLR.dim : COLR.red));
        r = button(px + mp + bwf + 3 * s, by, bwf, bh, 'sell', isMine, () => { if (!isMine) { deny(); return; } if (!m.sellArm) { m.sellArm = true; sfx('uiHover', t.x, t.z, .8); } else { buzz(16); doSell(t); } }, null, m.sellArm);
        PX.icon(c, 'sell', px + mp + bwf + 7 * s, by + by0 + r.dy, s, isMine ? 1 : .4); text(sl, px + mp + bwf + 7 * s + iw9 + 3 * s, by + by0 + r.dy, !isMine ? COLR.dim : (m.sellArm ? COLR.ember : COLR.tx));
      }
      c.globalAlpha = 1;
    }
    if (hot !== U.hotBtn && hot) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hotBtn = hot;
    if (U.armed && mouse && G.phase === 'play') { const l = getTowerDefForSlot(U.armed, G.mySlot || 0).name + ': кликните площадку', w = tw(l) + pad * 2; const xx = clamp(U.mx + 10 * s, 2 * s, W - w - 2 * s), yy = clamp(U.my + 10 * s, 2 * s, H - LH - pad * 2); plate(xx, yy, w, LH + pad * 2 - s, { bd: COLR.bdHi }); text(l, xx + pad, yy + pad - s, COLR.tx); }
    if (U.titleT < 7 && !U.menu && !(typeof LOBBY !== 'undefined' && LOBBY.isOpen)) {
      const a = sat(Math.min((U.titleT - .4) * 1.5, (6.6 - U.titleT) * 1.2));
      if (a > 0) {
        const sc = s * 2, t1 = 'ASHENWARD', df = getDiff(), full = G.B.bio.name + ' · ' + df.name + ' (' + df.short + ') · Кликни площадку для игры.', t2 = tw(full) + pad * 4 > Wr - iL - 6 * s ? [G.B.bio.name + ' · ' + df.name, 'Кликните площадку,', 'чтобы принять командование.'] : [full]; if (G.best > 5) t2.push('Рекорд: волна ' + G.best);
        let w = PX.measure(t1) * sc; for (const l of t2) w = Math.max(w, tw(l)); w += pad * 4; const h = PX.LINE * sc + LH * t2.length + pad * 2 + 2 * s, yy = Hb - h - 12 * s - zb;
        c.globalAlpha = a; plate(Math.round(W / 2 - w / 2), yy, w, h); PX.text(c, t1, W / 2, yy + pad, sc, '#ffd9a8', { align: 'c' }); t2.forEach((l, k) => text(l, W / 2, yy + pad + PX.LINE * sc + s + k * LH, k === 0 && t2.length > 1 ? COLR.tx : COLR.dim, { align: 'c' })); c.globalAlpha = 1;
      }
    }
    if (G.phase === 'defeat' && G.phaseT > 1.4 && !(typeof LOBBY !== 'undefined' && LOBBY.isOpen)) {
      const dA = sat((G.phaseT - 1.4) * 1.8), scT = s + 1, titleD = 'ЦИТАДЕЛЬ ПАЛА', dfD = getDiff();
      const subD = dfD.name + ' · Волна ' + waveNumber() + ' · Убито: ' + G.slain + (G.best > 1 ? (' · Рекорд: ' + G.best) : '');
      const b1 = 'Начать заново', b2 = 'В главное меню';
      const bwD = Math.max(tw(b1), tw(b2)) + pad * 4, bhD = LH + pad * 2;
      const wD = Math.max(PX.measure(titleD) * scT, tw(subD), bwD * 2 + 4 * s) + pad * 4;
      const hD = PX.LINE * scT + LH + bhD + pad * 5;
      const xD = Math.round(W / 2 - wD / 2), yD = Math.round(H / 2 - hD / 2);
      c.globalAlpha = dA;
      plate(xD, yD, wD, hD, { bd: COLR.red, bg: 'rgba(9,11,17,0.94)', hi: 'rgba(229,85,60,0.22)' });
      PX.text(c, titleD, W / 2, yD + pad * 1.4, scT, '#ffb4a0', { align: 'c', shadow: COLR.dark });
      text(subD, W / 2, yD + pad * 2 + PX.LINE * scT, COLR.dim, { align: 'c' });
      const byD = yD + hD - pad * 1.5 - bhD, bx1 = Math.round(W / 2 - bwD - 2 * s), bx2 = Math.round(W / 2 + 2 * s);
      const h1 = over(bx1, byD, bwD, bhD), h2 = over(bx2, byD, bwD, bhD);
      U.hud.push({ id: 'retry', x: bx1, y: byD, w: bwD, h: bhD, hot: h1, fn: () => {
        if (G.mode === 'coop' && NET.room) startGameMode({ mode: 'coop', room: NET.room, mySlot: G.mySlot, diff: G.diff });
        else startGameMode({ mode: 'solo', faction: G.soloFaction, biome: BIOME.start, diff: G.diff });
      }, hud: true });
      U.hud.push({ id: 'toMenu', x: bx2, y: byD, w: bwD, h: bhD, hot: h2, fn: () => { if (typeof LOBBY !== 'undefined') LOBBY.show(); }, hud: true });
      if (h1 || h2) U.hudHot = true;
      const tByD = byD + Math.round((bhD - LH) / 2) + Math.round(s * .5);
      plate(bx1, byD, bwD, bhD, h1 ? { bd: COLR.bdHi, bg: COLR.bg2, hi: 'rgba(232,176,74,0.18)' } : { bd: '#8a6a3a', bg: 'rgba(16,18,27,0.96)' });
      text(b1, bx1 + bwD / 2, tByD, h1 ? COLR.amber : COLR.tx, { align: 'c' });
      plate(bx2, byD, bwD, bhD, h2 ? { bd: COLR.bdHi, bg: COLR.bg2, hi: 'rgba(232,176,74,0.18)' } : { bd: COLR.bd, bg: 'rgba(16,18,27,0.96)' });
      text(b2, bx2 + bwD / 2, tByD, h2 ? COLR.amber : COLR.tx, { align: 'c' });
      c.globalAlpha = 1;
    }
    if (HASH.fps) { text(R.fpsText || '', 6 * s + iL, Hb - 30 * s, COLR.ok, { outline: COLR.dark }); }
  }
  U.init = initUI; U.update = update; U.draw = draw;
  return U;
})();
