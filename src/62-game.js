
Object.assign(G, {
  press: 1, bountyMul: 1, dmgMul: 1, diff: 'normal', waveKills: 0, waveLeaks: 0, leaks: 0, leakTypes: {}, slowmo: 0, bossDown: false,
  queue: [], waveT: 0, nextIn: 0, spawning: false, bossWave: false, bossAlive: false, k: 0, phaseT: 0, banner: null, started: false, timeScale: 1, trickle: 0, clearT: 0, paused: false, speed: 1, best: 0, seen: {},
});

function waveNumber() { return G.level * 5 + (G.phase === 'rise' ? 1 : Math.max(1, G.k)); }
const ROSTER = {
  skel: [4, 3, 6, .5, 1, 5], rat: [1.7, 5, 9, .2, 2, 3], bat: [4.2, 3, 5, .35, 2, 1.3], ghoul: [5.5, 2, 4, .4, 2, 2],
  slime: [9.5, 1, 3, .9, 3, 2], spider: [3, 3, 6, .25, 3, 2], scarab: [1.9, 5, 8, .18, 2, 0], knight: [12.5, 1, 3, .5, 4, 2], wolf: [5.5, 2, 4, .35, 4, 1.6], bomber: [6, 1, 2, .8, 4, 1.2],
  wraith: [9, 1, 3, .7, 5, 1.4], toad: [8, 1, 3, .7, 5, .7], wisp: [2.6, 4, 7, .22, 5, .8], drummer: [13, 1, 1, 1, 6, .9], gargoyle: [11, 1, 3, .6, 6, .9],
  necro: [18, 1, 1, 1.2, 7, .9], mummy: [15, 1, 2, .9, 7, .9], brute: [32, 1, 1, 2, 8, .7], golem: [40, 1, 1, 2, 8, .7], brood: [30, 1, 1, 2, 9, .6],
};
function waveMenu(k, level) {
  const diff = getDiff(), w = level * 5 + k + (diff.eliteShift || 0), bio = G.B.bio, menu = [];
  for (const ty in ROSTER) {
    const r = ROSTER[ty], mul = bio.mobs[ty] === undefined ? 1 : bio.mobs[ty], un = Math.min(r[4], bio.early[ty] || 99), wt = r[5] ? r[5] * mul : (bio.mobs[ty] || 0);
    if (w >= un && wt > 0) menu.push([ty, wt * (w === un && w > 1 ? 2.2 : 1)]);
  }
  return menu;
}
function bossType() { const b = G.B.bio.boss; return b[Math.floor(G.level / BIOMES.length) % b.length]; }
function activeLaneIds() {
  if (!G.B || !G.B.lanes) return [0];
  const ids = [];
  for (const l of G.B.lanes) if (l.active) ids.push(l.id);
  return ids.length ? ids : [0];
}
function buildWave(k, level) {
  const q = [], boss = k === 5, lv = 1 + .25 * level, diff = getDiff();
  const lanes = activeLaneIds(), nAct = lanes.length;
  const coopMul = G.mode === 'coop' ? (1 + (nAct - 1) * 0.62) : 1;
  let budget = (34 + 25 * (k - 1)) * lv * G.press * coopMul * diff.budgetMul * (boss ? .72 : 1), heavy = 0, air = budget * .42;
  const hpMul = (1 + .13 * (k - 1)) * (1 + .27 * level) * (.85 + .15 * G.press) * diff.hpMul * (G.mode === 'coop' ? (1 + (nAct - 1) * 0.14) : 1);
  const menu = waveMenu(k, level), tot = menu.reduce((a, b) => a + b[1], 0);
  let t = .6, laneCursor = 0;
  if (boss) q.push({ t: 2.2, type: bossType(), laneIdx: lanes[level % nAct], hpMul: (1 + .4 * level) * Math.pow(G.press, .4) * diff.bossHpMul * (G.mode === 'coop' ? (1 + (nAct - 1) * 0.35) : 1) });
  while (budget > 0) {
    let r = rnd() * tot, type = 'skel'; for (const [ty, w] of menu) { r -= w; if (r <= 0) { type = ty; break; } }
    let R = ROSTER[type];
    if (R[0] > budget + 5 || (R[0] >= 30 && heavy >= 1 + (level >> 1)) || (MON[type].fly && air <= 0)) { type = 'skel'; R = ROSTER.skel; }
    if (R[0] >= 30) heavy++;
    const li = lanes[(laneCursor++) % nAct];
    const n = Math.floor(rr(R[1], R[2] + .999)), gap = R[3];
    for (let i = 0; i < n && budget > 0; i++) { q.push({ t, type, laneIdx: li, hpMul }); t += gap * rr(.8, 1.25); budget -= R[0]; if (MON[type].fly) air -= R[0]; }
    t += rr(1.1, 2.3) * (boss ? 1.5 : 1) / (G.mode === 'coop' ? Math.sqrt(nAct) : 1);
  }
  q.sort((a, b) => a.t - b.t);
  return q;
}
function startWave() {
  G.k = G.k % 5 + 1; G.queue = buildWave(G.k, G.level); if (waveNumber() > G.best) { G.best = waveNumber(); try { localStorage.setItem('cinderwatch.best', '' + G.best); } catch (e) {} } G.waveT = 0; G.spawning = true; G.bossWave = G.k === 5; G.waveKills = 0; G.waveLeaks = 0; G.bossDown = false; G.trickle = 6; G.trickleN = 0;
  sfx(G.bossWave ? 'hornBoss' : 'horn', G.B.cave.x, G.B.cave.z, 1.1);
  const diff = getDiff(), wn = waveNumber(), cEvery = diff.crisisEvery || 5;
  const isCrisisWave = (wn % cEvery === 0);
  const isOmenWave = ((wn + 1) % cEvery === 0);
  if (EV.active && !isCrisisWave) EV.clear();
  if (isOmenWave) EV.prepareOmen(Math.floor(wn / cEvery), G.matchSeed || G.boardSeed);
  if (isCrisisWave) EV.activate(Math.floor(wn / cEvery) - 1, G.matchSeed || G.boardSeed);
  if (G.bossWave) {
    const evTitle = EV.active ? ' · ' + EV.active.name : '';
    UI.banner('Волна ' + wn + ' · ' + MON[bossType()].name + evTitle, 4.0, true);
  } else if (isCrisisWave && EV.active) {
    UI.banner('Волна ' + wn + ' · Бедствие: ' + EV.active.name, 3.6, true);
  } else {
    UI.banner('Волна ' + wn, 2.2, false);
  }
}
function endWave() {
  const l = G.waveLeaks;
  if (l === 0) G.press *= 1.17; else if (l >= 6) G.press *= .8; else if (l >= 3) G.press *= .9;
  if (G.lives <= 6) G.press *= .9;
  G.press = clamp(G.press, .6, 2.2);
  G.totalWaves = (G.totalWaves || 0) + 1;
  const baseGold = 24 + 9 * G.k + 10 * G.level;
  if (G.mode === 'coop' && G.players.length) {
    for (const p of G.players) {
      if (p.type === 'closed') continue;
      const f = getFaction(p.faction);
      p.gold += baseGold + (f.waveGoldBonus || 0);
    }
    if (G.players[G.mySlot || 0]) G.gold = G.players[G.mySlot || 0].gold;
  } else {
    const f = getFaction(G.soloFaction || 'ash');
    G.gold += baseGold + (f.waveGoldBonus || 0);
    if (G.players[0]) G.players[0].gold = G.gold;
  }
  if (typeof LOBBY !== 'undefined' && LOBBY.syncHud) LOBBY.syncHud();
}
function updateWaves(dt) {
  if (G.phase !== 'play') return;
  const B = G.B;
  if (G.spawning) {
    G.waveT += dt;
    while (G.queue.length && G.queue[0].t <= G.waveT) {
      if (G.mons.length > 96) break;
      const e = G.queue.shift(); spawnMonster(e.type, { laneIdx: e.laneIdx || 0, hpMul: e.hpMul });
    }
    if (!G.queue.length) {
      G.bossAlive = G.mons.some(m => m.def.boss && !m.dead);
      if (G.bossWave && G.bossAlive) {
        G.trickle -= dt;
        if (G.trickle <= 0 && G.trickleN < 9) { G.trickleN++; G.trickle = rr(3.2, 4.6); const lanes = activeLaneIds(), li = lanes[G.trickleN % lanes.length]; const tm = waveMenu(5, G.level).filter(e => ROSTER[e[0]][0] < 13), ty = tm[Math.floor(rnd() * tm.length)][0], n = Math.max(1, Math.min(5, Math.round(8 / ROSTER[ty][0]))), hpMul = (1 + .5) * (1 + .22 * G.level); for (let i = 0; i < n; i++) G.queue.push({ t: G.waveT + i * .4, type: ty, laneIdx: li, hpMul }); }
      } else { G.spawning = false; endWave(); G.nextIn = G.bossWave ? -1 : 6.5; G.clearT = 0; }
    }
  } else if (G.bossWave) {
    G.clearT += dt;
    if (!G.mons.some(m => !m.dead) || G.clearT > 40) { setPhase('clear'); }
  } else {
    G.nextIn -= dt;
    if (G.nextIn <= 0) startWave();
  }
  if (G.lives <= 0 && G.phase === 'play') setPhase('defeat');
}
function callWaveEarly(fromNet) {
  if (G.phase === 'play' && !G.spawning && !G.bossWave && G.nextIn > .4) {
    const bonus = Math.round(G.nextIn * 3);
    if (G.mode === 'coop' && G.players.length) {
      for (const p of G.players) if (p.type !== 'closed') p.gold += bonus;
      if (G.players[G.mySlot || 0]) G.gold = G.players[G.mySlot || 0].gold;
    } else {
      G.gold += bonus;
    }
    G.nextIn = .05;
    if (!fromNet && G.mode === 'coop' && typeof NET !== 'undefined') NET.sendAction({ act: 'wave' });
    return true;
  }
  return false;
}

function padCoverage(pad, range, air) {
  const B = G.B, l = (B.lanes && B.lanes[pad.laneIdx || 0]) || B; let c = 0; const r2 = range * range;
  for (let i = 0; i < l.n; i += 2) if (dist2(pad.x, pad.z, l.px[i], l.pz[i]) < r2) c += PATH_STEP * 2;
  return c;
}
function canPlayerBuildPad(pad, slotIdx) {
  if (!pad || pad.locked) return false;
  if (G.mode !== 'coop') return true;
  return pad.owner === slotIdx;
}
function playerGold(slotIdx) {
  if (G.mode === 'coop' && G.players[slotIdx]) return G.players[slotIdx].gold;
  return G.gold;
}
function spendPlayerGold(slotIdx, amt) {
  if (G.mode === 'coop' && G.players[slotIdx]) {
    G.players[slotIdx].gold -= amt;
    if (slotIdx === (G.mySlot || 0)) { G.gold = G.players[slotIdx].gold; UI.goldShown = Math.min(UI.goldShown, G.gold); }
  } else {
    G.gold -= amt;
    if (G.players[0]) G.players[0].gold = G.gold;
    UI.goldShown = Math.min(UI.goldShown, G.gold);
  }
}
function buildTower(pad, kind, byPlayer, slotIdx, fromNet) {
  const sIdx = slotIdx === undefined ? (G.mySlot || 0) : slotIdx;
  if (!pad || pad.tower || G.phase !== 'play' || !canPlayerBuildPad(pad, sIdx)) return null;
  const cost = getTowerCostForSlot(kind, 0, sIdx);
  if (playerGold(sIdx) < cost) return null;
  spendPlayerGold(sIdx, cost);
  const t = new Tower(pad, kind, G.B.pads.indexOf(pad), sIdx);
  G.towers.push(t); UI.ping(pad.x, pad.y, pad.z, byPlayer);
  if (byPlayer && !fromNet && G.mode === 'coop' && typeof NET !== 'undefined') NET.sendAction({ act: 'build', pad: G.B.pads.indexOf(pad), kind, slot: sIdx });
  return t;
}
function upgradeTower(t, byPlayer, slotIdx, fromNet) {
  const sIdx = slotIdx === undefined ? (G.mySlot || 0) : slotIdx;
  if (!t || t.lvl >= 2 || t.state !== 'active' || G.phase !== 'play') return false;
  if (G.mode === 'coop' && t.owner !== sIdx) return false;
  const c = getTowerCostForSlot(t.kind, t.lvl + 1, sIdx);
  if (playerGold(sIdx) < c) return false;
  spendPlayerGold(sIdx, c);
  t.upgrade(c); UI.ping(t.x, t.y, t.z, byPlayer);
  if (byPlayer && !fromNet && G.mode === 'coop' && typeof NET !== 'undefined') NET.sendAction({ act: 'up', pad: G.B.pads.indexOf(t.pad), slot: sIdx });
  return true;
}
function sellTower(t, slotIdx, fromNet) {
  const sIdx = slotIdx === undefined ? (G.mySlot || 0) : slotIdx;
  if (!t || !t.alive || G.phase !== 'play') return false;
  if (G.mode === 'coop' && t.owner !== sIdx) return false;
  const refund = Math.round(t.spent * .6);
  const padIdx = G.B.pads.indexOf(t.pad);
  if (G.mode === 'coop' && G.players[sIdx]) {
    G.players[sIdx].gold += refund;
    if (sIdx === (G.mySlot || 0)) G.gold = G.players[sIdx].gold;
  } else { G.gold += refund; }
  t.sell(); const i = G.towers.indexOf(t); if (i >= 0) G.towers.splice(i, 1);
  if (!fromNet && G.mode === 'coop' && typeof NET !== 'undefined') NET.sendAction({ act: 'sell', pad: padIdx, slot: sIdx });
  return true;
}

const AI = { think: .15, wait: 0, last: '', botT: [0.4, 0.8, 1.2, 1.6] };
function aiThinkSlot(slotIdx, goldAvail, allowedPads, myTowers) {
  const B = G.B, empty = allowedPads.filter(p => !p.tower && !p.locked), N = myTowers.length;
  const cnt = { archer: 0, bombard: 0, spire: 0, guard: 0 }; for (const t of myTowers) cnt[t.kind]++;
  const ideal = { archer: .36, bombard: .22, spire: .2, guard: .22 };
  const lt = G.leakTypes; let air = 0, armor = 0, swarm = 0; for (const ty in lt) { const c = MON[ty].cat; if (c === 'air') air += lt[ty]; else if (c === 'armor') armor += lt[ty]; else if (c === 'swarm') swarm += lt[ty]; }
  const gatePress = sat(G.leaks / 8);
  const opts = [];
  for (const kind of TOWER_KINDS) {
    const def = getTowerDefForSlot(kind, slotIdx), cost0 = getTowerCostForSlot(kind, 0, slotIdx);
    let need = ideal[kind] * (N + 1.6) - cnt[kind] + .35;
    if (kind === 'archer') need += air * .2 + (N === 0 ? 1 : 0); if (kind === 'spire') need += air * .12 + armor * .1; if (kind === 'bombard') need += armor * .08 + swarm * .06 + (N >= 2 && cnt.bombard === 0 ? .5 : 0); if (kind === 'guard') need += swarm * .04 + (N >= 1 && cnt.guard === 0 ? .9 : 0);
    if (need <= 0) continue;
    for (const pad of empty) {
      const cov = padCoverage(pad, def.range[0]) / (def.range[0] * 2);
      let sc = need * (.55 + cov * .5);
      const lLen = (B.lanes && B.lanes[pad.laneIdx || 0] ? B.lanes[pad.laneIdx || 0].L : B.L);
      const rel = pad.s / lLen;
      if (pad.owner === slotIdx) sc *= 1.35; // prefer own branch first
      if (N < 2) sc *= 1 - Math.abs(rel - .42) * .9;
      sc *= 1 + gatePress * (rel - .5) * .8;
      let syn = 0;
      for (const t of myTowers) { const d = Math.hypot(t.x - pad.x, t.z - pad.z); if (kind === 'guard' && t.kind !== 'guard' && d < t.range + 1.5) syn += .16; if (kind !== 'guard' && t.kind === 'guard' && d < def.range[0] + 1) syn += .2; if (t.kind === kind && d < 6) syn -= .12; }
      sc *= 1 + syn;
      opts.push({ sc, cost: cost0, act: 'build', kind, pad });
    }
  }
  for (const t of myTowers) {
    if (t.state !== 'active' || t.lvl >= 2) continue;
    const c = getTowerCostForSlot(t.kind, t.lvl + 1, slotIdx), use = sat(t.recent / 60);
    let sc = (.5 + use * .9 + (t.lvl === 0 ? .12 : 0)) * (N >= 3 ? 1.35 : .75) * (empty.length === 0 ? 1.6 : 1) * (110 / Math.max(40, c));
    opts.push({ sc, cost: c, act: 'up', t });
  }
  if (!opts.length) return false;
  opts.sort((a, b) => b.sc - a.sc);
  let pick = opts[0];
  if (pick.cost > goldAvail) {
    const aff = opts.find(o => o.cost <= goldAvail && o.sc > pick.sc * .6);
    if (!aff) return false; pick = aff;
  }
  if (pick.act === 'build') buildTower(pick.pad, pick.kind, false, slotIdx, true); else upgradeTower(pick.t, false, slotIdx, true);
  return true;
}
function aiThink(dt) {
  if (G.phase !== 'play') return;
  const B = G.B;
  if (G.mode === 'coop') {
    for (let s = 0; s < G.players.length; s++) {
      const pl = G.players[s];
      const runAI = pl.type === 'bot' || (pl.type === 'human' && s === (G.mySlot || 0) && !UI.playerActive());
      if (!runAI) continue;
      AI.botT[s] = (AI.botT[s] || 0) - dt;
      if (AI.botT[s] > 0) continue;
      AI.botT[s] = 0.85 + s * 0.1;
      const myT = G.towers.filter(t => t.alive && t.owner === s);
      const pads = B.pads.filter(p => !p.locked && p.owner === s);
      aiThinkSlot(s, pl.gold, pads, myT);
    }
    return;
  }
  if (UI.playerActive()) return;
  AI.think -= dt; if (AI.think > 0) return; AI.think = .5;
  const towers = G.towers.filter(t => t.alive);
  if (aiThinkSlot(0, G.gold, B.pads, towers)) AI.think = towers.length < 3 ? .15 : .75;
}

function setPhase(p) {
  G.phase = p; G.phaseT = 0;
  if (p === 'clear') { EV.clear(); G.advance = true; UI.banner('Цитадель устояла!', 3.2, false); UI.closeMenu(); }
  if (p === 'defeat') { EV.clear(); UI.banner('Маяк погас...', 4.2, true); UI.closeMenu(); sfx('beaconOut', G.B.beacon.x, G.B.beacon.z, 1.2); fxEmbers(G.B.beacon.x, G.B.beacon.y, G.B.beacon.z, 60, .8); for (let i = 0; i < 14; i++) fxSmoke(G.B.beacon.x + rr(-.4, .4), G.B.beacon.y + rr(0, 1), G.B.beacon.z + rr(-.4, .4), rr(-.3, .3), rr(.8, 2), rr(-.3, .3), rr(2, 4), 1, 2, .2, .2, .22, .6, { drag: .5, rise: .2 }); }
  if (p === 'crumble') startCrumble();
  if (p === 'rise') startRise();
}
function startCrumble() {
  const B = G.B;
  for (const m of G.mons) if (!m.dead) { shatter(e => rigMonster(e), m, [0, 1, 0], { spread: 1.2, life: 1 }); removeMonster(m); }
  for (const f of G.men) if (!f.dead) { f.weapon = KIT.item.blade; shatter(e => rigHuman(KIT.foot, SPEC.foot, e), f, [0, 1, 0], { spread: 1, life: 1 }); f.dead = f.gone = true; f.alive = false; if (f.flame) removeFlame(f.flame); }
  G.mons.length = 0; G.men.length = 0; G.arrows.length = 0; G.shells.length = 0; G.stuck.length = 0; G.zones.length = 0;
  for (const t of G.towers) {
    t.em.alive = false; LT.emitters[t.idx] = null; removeFlame(t.flame); removeFlame(t.flame2); t.flame = t.flame2 = null; t.archers.length = 0; t.alive = false; t.state = 'gone';
    let best = null, bd = 1e9; for (const p of B.pieces) if (p.kind === 'chunk') { const d = dist2(p.cx, p.cz, t.x, t.z); if (d < bd) { bd = d; best = p; } }
    if (best) best.mesh.attach(t.group);
  }
  for (const f of B.flames) removeFlame(f); B.flames.length = 0;
  for (const p of B.pieces) { p.t = 0; p.delay = .25 + rnd() * .9 + sat((36 - (p.cx + p.cz)) / 72) * 1.3 + (p.kind !== 'chunk' ? .2 : 0); p.vy = 0; }
  FX.groundAt = () => -500; clearFX(); setBoardCasting(B, true);
  sfx('crumble', 0, 0, 1.3); FX.shake = 1.2;
}
function startRise() {
  if (G.B) { for (const t of G.towers) { t.clearModel(false); } G.towers.length = 0; clearDebris(); disposeBoard(G.B); }
  for (let i = 0; i < LT.emitters.length; i++) LT.emitters[i] = null;
  const B = G.B = buildBoard(G.boardSeed++, G.boardIndex++);
  R.scene.add(B.group); activateBoard(B, false);
  setBoardCasting(B, true);
  for (const p of B.pieces) { p.t = 0; p.delay = sat((p.cx + p.cz + 36) / 72) * 1.7 + rnd() * .25 + (p.kind === 'chunk' ? 0 : 2.0 + rnd() * .3); p.mesh.visible = false; }
  sfx('rise', 0, 0, 1.2); UI.banner(B.bio.name, 3.6, false);
}
function activateBoard(B, lit) {
  B.flames = [];
  const b = B.beacon;
  B.beaconFlame = addFlame({ x: b.x, y: b.y - .12, z: b.z, size: 2.3, layers: 3, embers: 2.6, glow: 1.1, smoke: 5, on: lit ? 1 : 0 }); B.flames.push(B.beaconFlame);
  for (const f of B.fires) B.flames.push(addFlame(Object.assign({ x: f.x, y: f.y, z: f.z, size: f.size, embers: .5, glow: .8, on: lit ? 1 : 0 }, f.fx)));
  const bh = B.bh || BH, sc = LT.moon.shadow.camera;
  const rS = B.isCoop ? 46 : 31;
  sc.left = -rS; sc.right = rS; sc.top = rS; sc.bottom = -rS; sc.far = B.isCoop ? 170 : 130; sc.updateProjectionMatrix();
  if (WX.u && WX.u.uSpan) WX.u.uSpan.value = B.isCoop ? 64 : 48;
  LT.beacon.distance = B.isCoop ? 110 : 80;
  LT.beaconPos = b; LT.beaconOn = lit ? 1 : 0; LT.beaconLevel = 1; LT.envSrc = B.env.slice(0, LT.env.length); LT.envK = lit ? 1 : 0; setBiomeLook(B, lit);
  FX.groundAt = B.heightAt;
  G.padCov = null;
}
function beginBattle(first) {
  const B = G.B, diff = getDiff();
  G.maxLives = diff.lives;
  G.lives = G.maxLives;
  const startGold = diff.startGold + 80 * G.level;
  if (G.mode === 'coop' && G.players.length) {
    for (const p of G.players) if (p.type !== 'closed') p.gold = startGold;
    G.gold = G.players[G.mySlot || 0] ? G.players[G.mySlot || 0].gold : startGold;
  } else {
    G.gold = startGold;
    if (G.players[0]) G.players[0].gold = startGold;
  }
  G.bountyMul = (1 + .18 * G.level) * diff.bountyMul; G.dmgMul = (1.55 + .2 * G.level) * diff.dmgMul; G.press = lerp(G.press, 1, .5); UI.goldShown = G.gold; G.k = 0; G.leaks = 0; G.leakTypes = {}; G.spawning = false; G.bossWave = false; G.nextIn = first ? .9 : 1.6; G.queue = []; G.zones.length = 0; AI.think = .15; AI.wait = 0; AI.botT = [.4, .7, 1.0, 1.3];
  EV.clear();
  const lanes = activeLaneIds();
  const n = 4 + Math.min(3, G.level);
  for (let i = 0; i < n; i++) {
    const li = lanes[i % lanes.length];
    const cs = B.lanes && B.lanes[li] && B.lanes[li].cave ? B.lanes[li].cave.s : B.cave.s;
    spawnMonster(i === n - 1 && G.level > 0 ? 'knight' : 'skel', { laneIdx: li, s: cs + 2.2 + Math.floor(i / lanes.length) * 1.25, lat: rr(-.7, .7), hpMul: 1 + .22 * G.level });
  }
  G.phase = 'play'; G.phaseT = 0;
  if (typeof LOBBY !== 'undefined' && LOBBY.syncHud) LOBBY.syncHud();
}
function updatePhase(dt) {
  G.phaseT += dt; const B = G.B, t = G.phaseT;
  updateBiomeLook(dt); LT.envK = damp(LT.envK, G.phase === 'crumble' ? 0 : (G.phase === 'rise' && t < 2.4 ? 0 : 1), 2, dt); LT.beaconMul = damp(LT.beaconMul, B.bio.beacon || 1, 2, dt);
  const want = G.phase === 'defeat' ? 0 : (G.phase === 'rise' ? (t > B.igniteAt ? 1 : 0) : 1);
  LT.beaconOn = damp(LT.beaconOn, want, want ? 3 : 1.6, dt);
  LT.beaconLevel = damp(LT.beaconLevel, G.lives / G.maxLives, 3, dt);
  if (B.beaconFlame) { const f = B.beaconFlame, lv = LT.beaconLevel; f.on = LT.beaconOn; f.size = 2.35 * (.42 + .58 * lv) * (1 - .32 * LT.beaconGutter); f.embers = 1 + 2 * lv + 6 * LT.beaconGutter; }
  for (let i = 1; i < B.flames.length; i++) B.flames[i].on = LT.beaconOn;
  if (G.phase === 'clear') { if (t > 2.6) setPhase('crumble'); }
  else if (G.phase === 'defeat') {
    for (const tw of G.towers) { tw.em.on = damp(tw.em.on, 0, 1.5 + tw.idx * .15, dt); if (tw.flame) tw.flame.on = tw.em.on; if (tw.flame2) tw.flame2.on = tw.em.on; }
    // Stay on Defeat screen until player chooses Retry or Main Menu (no auto-skip to next level)
  } else if (G.phase === 'crumble') {
    let done = true;
    for (const p of B.pieces) {
      const u = t - p.delay;
      if (u < 0) { p.mesh.position.set(p.cx + rr(-.03, .03) * sat(t * 2), p.cy, p.cz + rr(-.03, .03) * sat(t * 2)); done = false; continue; }
      const y = p.cy - 9 * u * u - u * 1.2; p.mesh.position.set(p.cx, y, p.cz); p.mesh.rotation.set(p.spin.x * u * .5, p.spin.y * u * .25, p.spin.z * u * .5);
      if (!p.dusted) { p.dusted = true; fxDust(p.cx, 0, p.cz, 5, 2.2, { speed: 2.5, life: 1.4 }); FX.shake = Math.min(1, FX.shake + .12); }
      if (y > -60) done = false; else p.mesh.visible = false;
    }
    if (done || t > 5.2) { if (G.advance) { G.level++; G.advance = false; } setPhase('rise'); }
  } else if (G.phase === 'rise') {
    let done = true;
    for (const p of B.pieces) {
      const u = (t - p.delay) / (p.kind === 'chunk' ? 1.15 : .8);
      if (u < 0) { done = false; continue; }
      p.mesh.visible = true;
      if (u >= 1) { p.mesh.position.set(p.cx, p.cy, p.cz); p.mesh.rotation.set(0, 0, 0); if (!p.set) { p.set = true; if (p.kind !== 'chunk') { fxDust(p.cx, p.cy + .2, p.cz, 12, 2.2, { speed: 3 }); FX.shake = Math.min(1, FX.shake + .3); sfx('hammer', p.cx, p.cz, 1, .1); } } continue; }
      done = false; const e = easeOut(u), k = 1 - e;
      if (p.kind === 'chunk') { p.mesh.position.set(p.cx, p.cy - 30 * k, p.cz); p.mesh.rotation.set(p.spin.x * k * .7, p.spin.y * k * .5, p.spin.z * k * .7); }
      else { const d = 1 - u * u; p.mesh.position.set(p.cx, p.cy + 16 * d, p.cz); p.mesh.rotation.set(0, 0, 0); }
    }
    if (done && !B.igniteAt) { B.igniteAt = t + .25; }
    if (B.igniteAt && t > B.igniteAt && !B.lit) { B.lit = true; sfx('ignite', B.beacon.x, B.beacon.z, 1.3, 1); lightFlash(B.beacon.x, B.beacon.y + 1, B.beacon.z, 0xffa050, 2600, .7, 60); fxEmbers(B.beacon.x, B.beacon.y, B.beacon.z, 50, .6); FX.shake = .5; }
    if (B.lit && t > B.igniteAt + .7) { setBoardCasting(B, false); beginBattle(false); }
  }
}
