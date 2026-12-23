
const BH = 18, BH_COOP = 27, CHUNK = 6, NCH = 6, NCH_COOP = 9, CELL = 0.5, ROAD_HALF = 1.25, PATH_STEP = 0.3;

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  let t = l2 > 0 ? ((px - ax) * dx + (pz - az) * dz) / l2 : 0; t = sat(t);
  const cx = ax + dx * t, cz = az + dz * t;
  return Math.hypot(px - cx, pz - cz);
}
function segInter(a, b, c, d) {
  const r0 = b[0] - a[0], r1 = b[1] - a[1], s0 = d[0] - c[0], s1 = d[1] - c[1], den = r0 * s1 - r1 * s0;
  if (Math.abs(den) < 1e-9) return -1;
  const t = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den, u = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den;
  return (t >= 0 && t <= 1 && u >= 0 && u <= 1) ? t : -1;
}
function catmull(pts, step) {
  const raw = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < 24; k++) {
      const t = k / 24, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      raw.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  raw.push(pts[pts.length - 1].slice());
  return resample(raw, step);
}
function resample(raw, step) {
  const out = [raw[0].slice()]; let acc = 0;
  for (let i = 1; i < raw.length; i++) {
    let ax = raw[i - 1][0], az = raw[i - 1][1]; const bx = raw[i][0], bz = raw[i][1];
    let seg = Math.hypot(bx - ax, bz - az);
    while (acc + seg >= step) {
      const t = (step - acc) / seg; ax = ax + (bx - ax) * t; az = az + (bz - az) * t; out.push([ax, az]);
      seg = Math.hypot(bx - ax, bz - az); acc = 0;
    }
    acc += seg;
  }
  const l = raw[raw.length - 1], o = out[out.length - 1];
  if (Math.hypot(l[0] - o[0], l[1] - o[1]) > step * 0.4) out.push(l.slice());
  return out;
}
function relax(poly, iters) {
  for (let k = 0; k < iters; k++) for (let i = 1; i < poly.length - 1; i++) {
    poly[i][0] = poly[i][0] * 0.5 + (poly[i - 1][0] + poly[i + 1][0]) * 0.25;
    poly[i][1] = poly[i][1] * 0.5 + (poly[i - 1][1] + poly[i + 1][1]) * 0.25;
  }
  return poly;
}
function polyMinDist(poly, x, z, i0 = 0, i1 = poly.length - 1) {
  let best = 1e9, bi = 0;
  for (let i = i0; i < i1; i++) { const d = segDist(x, z, poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]); if (d < best) { best = d; bi = i; } }
  return [best, bi];
}

function tryRoad(rng) {
  const zc = rng.range(-6.5, 9), kx = rng.range(0.5, 10.5);
  const way = [[-17.6, zc], [-12.0, zc]];
  const endA = [kx, -6.2], endB = [kx, -11.4];
  let cur = way[1], dir = 0;
  const nMid = rng.int(4, 7);
  const clearOf = (p, upto) => { for (let i = 0; i < upto; i++) if (segDist(p[0], p[1], way[i][0], way[i][1], way[i + 1][0], way[i + 1][1]) < 6.2) return false; return true; };
  for (let k = 0; k < nMid; k++) {
    let ok = false;
    for (let t = 0; t < 30 && !ok; t++) {
      const a = dir + rng.range(-2.3, 2.3), len = rng.range(5.5, 11.5);
      const p = [cur[0] + Math.cos(a) * len, cur[1] + Math.sin(a) * len];
      if (p[0] < -10.5 || p[0] > 14.2 || p[1] < -6.5 || p[1] > 14.2) continue;
      if (p[0] + p[1] > 24) continue;
      if (Math.abs(p[0] - kx) < 6.5 && p[1] < -4) continue;
      if (!clearOf(p, way.length - 2)) continue;
      let bad = false;
      for (let i = 0; i < way.length - 2 && !bad; i++) {
        if (segInter(cur, p, way[i], way[i + 1]) >= 0) bad = true;
        for (let u = 0.25; u <= 1 && !bad; u += 0.25) if (segDist(cur[0] + (p[0] - cur[0]) * u, cur[1] + (p[1] - cur[1]) * u, way[i][0], way[i][1], way[i + 1][0], way[i + 1][1]) < 5.6) bad = true;
      }
      if (bad) continue;
      way.push(p); dir = Math.atan2(p[1] - cur[1], p[0] - cur[0]); cur = p; ok = true;
    }
    if (!ok) return null;
  }
  way.push(endA, endB);
  let poly = relax(catmull(way, PATH_STEP), 10);
  poly = resample(poly, PATH_STEP);
  poly[poly.length - 1] = [kx, -11.4];
  const n = poly.length, L = (n - 1) * PATH_STEP;
  if (L < 58 || L > 92) return null;
  const gap = Math.round(10 / PATH_STEP);
  for (let i = 0; i < n; i++) {
    const [x, z] = poly[i], s = i * PATH_STEP;
    if (x > 15.3 || z > 15.3 || z < -11.6 || x + z > 26) return null;
    if (s > 7 && x < -12.2) return null;
    if (s < L - 5.5 && Math.abs(x - kx) < 5.6 && z < -8.6) return null;
    if (s > 7 && s < L - 6 && (z < -9.2)) return null;
    for (let j = i + gap; j < n; j += 2) if (Math.hypot(poly[j][0] - x, poly[j][1] - z) < 6.0) return null;
    if (i >= 4 && i < n - 4) {
      const a = Math.atan2(poly[i][1] - poly[i - 4][1], poly[i][0] - poly[i - 4][0]), b = Math.atan2(poly[i + 4][1] - poly[i][1], poly[i + 4][0] - poly[i][0]);
      if (Math.abs(angDiff(a, b)) > 0.62) return null;
    }
  }
  return { poly, L, zc, kx, way };
}

function tryStream(rng, road) {
  const { poly, L, kx } = road;
  for (let t = 0; t < 60; t++) {
    const sx = rng.range(-10, 12), sz = rng.range(-12.5, 2);
    if (Math.abs(sx - kx) < 7 && sz < -7) continue;
    if (polyMinDist(poly, sx, sz)[0] < 3.6) continue;
    const front = rng.chance(0.6);
    const ex = front ? rng.range(-13, 13) : BH + 0.6, ez = front ? BH + 0.6 : rng.range(-7, 13);
    const mx = (sx + ex) / 2 + rng.range(-5, 5), mz = (sz + ez) / 2 + rng.range(-5, 5);
    const raw = [];
    for (let k = 0; k <= 40; k++) { const u = k / 40, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; raw.push([a * sx + b * mx + c * ex, a * sz + b * mz + c * ez]); }
    const sp = resample(raw, 0.5);
    if (sp.length < 20) continue;
    let cross = null, count = 0, bad = false;
    for (let i = 0; i < sp.length - 1 && !bad; i++) {
      for (let j = 0; j < poly.length - 1; j++) {
        const tt = segInter(sp[i], sp[i + 1], poly[j], poly[j + 1]);
        if (tt >= 0) {
          count++; if (count > 1) { bad = true; break; }
          const sa = Math.atan2(sp[i + 1][1] - sp[i][1], sp[i + 1][0] - sp[i][0]), ra = Math.atan2(poly[j + 1][1] - poly[j][1], poly[j + 1][0] - poly[j][0]);
          let rel = Math.abs(angDiff(sa, ra)); if (rel > HPI) rel = PI - rel;
          cross = { i, j, s: j * PATH_STEP, x: sp[i][0] + (sp[i + 1][0] - sp[i][0]) * tt, z: sp[i][1] + (sp[i + 1][1] - sp[i][1]) * tt, rel, ra };
        }
      }
    }
    if (bad || count !== 1) continue;
    if (cross.rel < 1.0 || cross.s < 9 || cross.s > L - 9) continue;
    for (let i = 0; i < sp.length && !bad; i++) {
      const [x, z] = sp[i];
      if (Math.hypot(x - cross.x, z - cross.z) > 3.4 && polyMinDist(poly, x, z)[0] < 3.3) bad = true;
      if (Math.abs(x - kx) < 6.2 && z < -9) bad = true;
      if (x < -12.8) bad = true;
    }
    if (bad) continue;
    return { pts: sp, cross, src: [sx, sz], front };
  }
  return null;
}

function choosePads(rng, road, stream) {
  const { poly, L, kx } = road, cand = [];
  const off = ROAD_HALF + 2.0;
  for (let s = 7.5; s < L - 3.5; s += 0.9) {
    const i = Math.round(s / PATH_STEP), a = poly[Math.max(0, i - 2)], b = poly[Math.min(poly.length - 1, i + 2)];
    const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    for (const side of [-1, 1]) {
      const x = poly[i][0] + nx * off * side, z = poly[i][1] + nz * off * side;
      if (Math.abs(x) > BH - 2.4 || Math.abs(z) > BH - 2.4 || x < -11.2) continue;
      if (Math.abs(x - kx) < 6.4 && z < -9.6) continue;
      if (z < -12.6 || x + z < -21) continue;
      if (polyMinDist(poly, x, z)[0] < off - 0.25) continue;
      if (stream && polyMinDist(stream.pts, x, z)[0] < 2.9) continue;
      let cov = 0; for (let j = 0; j < poly.length; j++) if (dist2(x, z, poly[j][0], poly[j][1]) < 36) cov += PATH_STEP;
      cand.push({ x, z, s, side, cov });
    }
  }
  if (cand.length < 8) return null;
  cand.sort((p, q) => q.cov - p.cov);
  const pads = [], thirds = [0, 0, 0];
  const far = (c, dmin) => pads.every(p => dist2(p.x, p.z, c.x, c.z) > dmin * dmin);
  for (let pass = 0; pass < 2; pass++) for (let third = 0; third < 3; third++) {
    const c = cand.find(c => Math.min(2, Math.floor(c.s / L * 3)) === third && far(c, 4.6));
    if (c) { pads.push(c); thirds[third]++; }
  }
  for (const c of cand) { if (pads.length >= 11) break; if (far(c, 4.6)) pads.push(c); }
  if (pads.length < 8) return null;
  pads.sort((p, q) => p.s - q.s);
  return pads;
}

function genLayout(seed) {
  const rng = makeRng(seed * 7919 + 13);
  let best = null;
  for (let attempt = 0; attempt < 2500; attempt++) {
    const road = tryRoad(rng); if (!road) continue;
    const stream = tryStream(rng, road); if (!stream) continue;
    const pads = choosePads(rng, road, stream); if (!pads) continue;
    let minx = 99, maxx = -99, minz = 99, maxz = -99;
    for (const p of road.poly) { minx = Math.min(minx, p[0]); maxx = Math.max(maxx, p[0]); minz = Math.min(minz, p[1]); maxz = Math.max(maxz, p[1]); }
    let turn = 0; const pp = road.poly;
    for (let i = 6; i < pp.length - 6; i += 3) turn += Math.abs(angDiff(Math.atan2(pp[i][1] - pp[i - 3][1], pp[i][0] - pp[i - 3][0]), Math.atan2(pp[i + 3][1] - pp[i][1], pp[i + 3][0] - pp[i][0])));
    const score = Math.min(road.L, 84) * 0.55 + turn * 3.2 + pads.length * 2 + (maxx - Math.max(minx, -12)) * 0.3 + (maxz - minz) * 0.3 + rng() * 5;
    if (!best || score > best.score) best = { road, stream, pads, score, turn };
    if (attempt > 700 && best) break;
  }
  if (!best) return null;
  const { road, stream, pads } = best;
  return {
    seed, mode: 'solo', pts: road.poly, L: road.L, cave: { x: -14.6, z: road.zc }, gate: { x: road.kx, z: -11.4 }, kx: road.kx,
    stream: stream.pts, cross: stream.cross, streamFront: stream.front, pads, mirrored: false,
  };
}

function genCoopLayout(seed, activeFlags, boardIndex) {
  const rng = makeRng(seed * 9137 + 41);
  const bh = BH_COOP; // 27 -> 54x54 massive labyrinth battlefield
  const kx = 0;
  const active = activeFlags && activeFlags.length === 4 ? activeFlags.slice() : [true, true, true, true];
  if (!active.some(Boolean)) active[0] = true;

  // Shared fortified central approach from convergence plaza (jx, jz) to Citadel Gate (0, -20.4)
  const jx = rng.range(-0.4, 0.4), jz = -6.2 + rng.range(-0.4, 0.4);
  const trunkWay = [
    [jx, jz],
    [jx * 0.5, -10.8],
    [kx, -15.6],
    [kx, -20.4],
  ];

  // 3 distinct Dark Fantasy labyrinth archetypes rotating across boards
  const arch = Math.abs((boardIndex || 0) + seed) % 3;
  const j = (v, amp = 0.85) => v + rng.range(-amp, amp);
  let branchWays;
  if (arch === 0) {
    // Archetype 0: "Четыре Ущелья" — deep hairpin switchback labyrinths in all 4 sectors
    branchWays = [
      // Sector 0 (North-West labyrinth)
      [[-26.4, j(-17.8, .6)], [j(-19.5), j(-17.2)], [j(-12.5), j(-16.0)], [j(-18.8), j(-10.2)], [j(-11.2), j(-9.4)], [j(-14.6), j(-3.6)], [j(-6.6), j(-5.2)]],
      // Sector 1 (South-West labyrinth)
      [[-26.4, j(15.2, .6)], [j(-18.5), j(18.6)], [j(-12.2), j(13.2)], [j(-19.4), j(7.4)], [j(-11.0), j(6.4)], [j(-11.5), j(0.6)], [j(-5.2), j(-2.4)]],
      // Sector 2 (South-East labyrinth)
      [[j(11.8, .7), 26.4], [j(11.2), j(19.2)], [j(1.6), j(19.6)], [j(2.6), j(12.2)], [j(10.6), j(11.2)], [j(6.4), j(4.0)], [j(1.8), j(-1.6)]],
      // Sector 3 (East labyrinth)
      [[26.4, j(-6.8, .6)], [j(18.6), j(-13.8)], [j(12.2), j(-12.6)], [j(19.4), j(-4.8)], [j(12.4), j(-2.2)], [j(18.2), j(4.6)], [j(9.6), j(1.8)], [j(5.8), j(-4.8)]],
    ];
  } else if (arch === 1) {
    // Archetype 1: "Крепостные Серпантины" — sweeping outer loops & inner bastion alleys
    branchWays = [
      [[-26.4, j(-6.0, .6)], [j(-20.2), j(-13.6)], [j(-13.2), j(-17.8)], [j(-11.8), j(-11.4)], [j(-16.8), j(-5.4)], [j(-8.8), j(-4.6)], [j(-4.8), j(-5.6)]],
      [[-26.4, j(17.5, .6)], [j(-16.5), j(20.2)], [j(-8.8), j(16.8)], [j(-15.8), j(10.8)], [j(-7.8), j(8.6)], [j(-11.4), j(2.0)], [j(-4.6), j(-2.2)]],
      [[j(15.5, .7), 26.4], [j(17.8), j(17.8)], [j(9.8), j(18.6)], [j(4.2), j(13.2)], [j(11.4), j(8.6)], [j(3.4), j(5.0)], [j(2.2), j(-1.8)]],
      [[26.4, j(4.2, .6)], [j(20.6), j(9.2)], [j(16.2), j(2.4)], [j(20.4), j(-6.4)], [j(13.8), j(-13.4)], [j(10.2), j(-6.8)], [j(5.4), j(-5.4)]],
    ];
  } else {
    // Archetype 2: "Спираль Пепла" — dramatic zigzag bastions & crossfire pockets
    branchWays = [
      [[-26.4, j(-15.0, .6)], [j(-18.2), j(-18.8)], [j(-15.2), j(-11.6)], [j(-9.6), j(-14.6)], [j(-9.2), j(-8.2)], [j(-14.2), j(-4.2)], [j(-5.8), j(-5.2)]],
      [[-26.4, j(9.8, .6)], [j(-19.2), j(14.8)], [j(-13.2), j(19.0)], [j(-8.6), j(12.2)], [j(-14.6), j(5.8)], [j(-7.2), j(3.2)], [j(-4.6), j(-2.4)]],
      [[j(4.5, .7), 26.4], [j(-1.8), j(19.6)], [j(6.6), j(15.2)], [j(13.6), j(13.6)], [j(7.8), j(7.6)], [j(1.8), j(4.6)], [j(1.8), j(-1.8)]],
      [[26.4, j(-12.5, .6)], [j(18.2), j(-15.5)], [j(16.2), j(-8.4)], [j(21.0), j(-1.4)], [j(13.6), j(1.6)], [j(11.6), j(-6.4)], [j(5.6), j(-5.4)]],
    ];
  }

  const lanes = [];
  for (let li = 0; li < 4; li++) {
    const fullWay = branchWays[li].concat(trunkWay);
    let poly = relax(catmull(fullWay, PATH_STEP), 7);
    poly = resample(poly, PATH_STEP);
    poly[poly.length - 1] = [kx, -20.4];
    const n = poly.length, L = (n - 1) * PATH_STEP;
    let joinI = Math.floor(n * 0.72), bestD = 1e9;
    for (let i = 0; i < n; i++) {
      const d = Math.hypot(poly[i][0] - jx, poly[i][1] - jz);
      if (d < bestD) { bestD = d; joinI = i; }
    }
    let caveI = 0;
    for (let i = 0; i < n; i++) {
      if (Math.abs(poly[i][0]) <= bh - 3.0 && Math.abs(poly[i][1]) <= bh - 3.0) { caveI = i; break; }
    }
    const cPt = poly[caveI], cNext = poly[Math.min(n - 1, caveI + 4)];
    const cAng = Math.atan2(cNext[1] - cPt[1], cNext[0] - cPt[0]);
    lanes.push({
      id: li,
      active: !!active[li],
      poly, n, L,
      joinI, joinS: joinI * PATH_STEP,
      cave: { x: cPt[0], z: cPt[1], ang: cAng, i: caveI, s: Math.max(0.6, caveI * PATH_STEP) },
    });
  }

  // Scenic river / lava stream sweeping through southern valley to cliff edge waterfall
  const sWay = [
    [-bh + 4.5, 22.8],
    [-6.5, 23.6],
    [12.5, 21.8],
    [22.2, 16.4],
    [bh + 0.8, 12.6],
  ];
  const sp = resample(catmull(sWay, 0.5), 0.5);
  const crosses = [];
  for (let li = 0; li < 4; li++) {
    const poly = lanes[li].poly;
    for (let i = 0; i < sp.length - 1; i++) {
      for (let j2 = 4; j2 < lanes[li].joinI; j2++) {
        const tt = segInter(sp[i], sp[i + 1], poly[j2], poly[j2 + 1]);
        if (tt >= 0) {
          const sx = sp[i][0] + (sp[i + 1][0] - sp[i][0]) * tt;
          const sz = sp[i][1] + (sp[i + 1][1] - sp[i][1]) * tt;
          if (!crosses.some(c => Math.hypot(c.x - sx, c.z - sz) < 5.0)) {
            crosses.push({ laneIdx: li, i, j: j2, s: j2 * PATH_STEP, x: sx, z: sz });
          }
        }
      }
    }
  }
  const stream = { pts: sp, cross: crosses[0] || { i: 0, j: 0, s: -99, x: -99, z: -99, rel: 1.5, ra: 0 }, crosses, src: sp[0], front: false };

  // Build pads:
  // 1) EXACTLY 1 reserved Vanguard Pad per player (owner = 0..3, sharedZone = true) along the shared Citadel road!
  // 2) 5 high-coverage labyrinth pads inside each player's own winding sector (owner = 0..3, sharedZone = false)!
  const pads = [];
  const allPolys = lanes.map(l => l.poly);
  const distAnyRoad = (x, z) => {
    let best = 1e9;
    for (const p of allPolys) { const d = polyMinDist(p, x, z)[0]; if (d < best) best = d; }
    return best;
  };
  const farPads = (x, z, dmin) => pads.every(p => dist2(p.x, p.z, x, z) > dmin * dmin);
  const validPad = (x, z, dmin) => {
    if (Math.abs(x) > bh - 2.4 || Math.abs(z) > bh - 2.4) return false;
    if (Math.abs(x - kx) < 7.0 && z < -18.2) return false;
    if (z < -21.2) return false;
    if (distAnyRoad(x, z) < ROAD_HALF + 1.45) return false;
    if (polyMinDist(sp, x, z)[0] < 2.8) return false;
    for (const l of lanes) if (Math.hypot(x - l.cave.x, z - l.cave.z) < 3.6) return false;
    return farPads(x, z, dmin);
  };

  // Dedicated 1-per-player slots along the shared central road (staggered flanking the road to the Citadel)
  const refLane = lanes[0];
  const sharedOrder = [
    { owner: 0, frac: 0.16, side: -1 },
    { owner: 3, frac: 0.28, side: 1 },
    { owner: 1, frac: 0.56, side: -1 },
    { owner: 2, frac: 0.68, side: 1 },
  ];
  for (const sh of sharedOrder) {
    const s = lerp(refLane.joinS + 1.5, refLane.L - 3.2, sh.frac);
    const i = clamp(Math.round(s / PATH_STEP), 2, refLane.n - 3);
    const a = refLane.poly[i - 2], b = refLane.poly[i + 2];
    const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
    const off = ROAD_HALF + 2.15;
    const x = refLane.poly[i][0] + nx * off * sh.side, z = refLane.poly[i][1] + nz * off * sh.side;
    pads.push({ x, z, s, side: sh.side, cov: 18, owner: sh.owner, laneIdx: 0, sharedZone: true });
  }

  // Up to 5 high-coverage labyrinth pads per player branch (automatically favoring inner switchback loops!)
  for (let li = 0; li < 4; li++) {
    const lane = lanes[li], pp = lane.poly;
    const cand = [];
    for (let s = lane.cave.s + 3.2; s < lane.joinS - 1.8; s += 0.9) {
      const i = clamp(Math.round(s / PATH_STEP), 2, lane.n - 3);
      const a = pp[i - 2], b = pp[i + 2];
      const tx = b[0] - a[0], tz = b[1] - a[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl, nz = tx / tl;
      for (const side of [-1, 1]) {
        for (const off of [ROAD_HALF + 1.95, ROAD_HALF + 2.5]) {
          const x = pp[i][0] + nx * off * side, z = pp[i][1] + nz * off * side;
          if (!validPad(x, z, 4.0)) continue;
          let cov = 0;
          for (let j2 = 0; j2 < lane.joinI; j2 += 2) if (dist2(x, z, pp[j2][0], pp[j2][1]) < 42) cov += PATH_STEP * 2;
          cand.push({ x, z, s, side, cov, owner: li, laneIdx: li, sharedZone: false });
        }
      }
    }
    cand.sort((p, q) => q.cov - p.cov);
    let added = 0;
    // Spread across early/mid/late sections of each labyrinth + highest-coverage bends
    for (let sec = 0; sec < 3; sec++) {
      const s0 = lerp(lane.cave.s + 2.5, lane.joinS - 1.5, sec / 3);
      const s1 = lerp(lane.cave.s + 2.5, lane.joinS - 1.5, (sec + 1) / 3);
      const pick = cand.find(c => c.s >= s0 && c.s <= s1 && farPads(c.x, c.z, 4.4));
      if (pick) { pads.push(pick); added++; }
    }
    for (const c of cand) {
      if (added >= 5) break;
      if (farPads(c.x, c.z, 4.4)) { pads.push(c); added++; }
    }
  }

  return {
    seed, mode: 'coop', bh, nch: NCH_COOP, arch,
    pts: lanes[0].poly, L: lanes[0].L, lanes,
    cave: { x: lanes[0].cave.x, z: lanes[0].cave.z },
    gate: { x: kx, z: -20.4 }, kx,
    junction: { x: jx, z: jz },
    stream: stream.pts, cross: stream.cross, crosses: stream.crosses, streamFront: false,
    pads, mirrored: false,
  };
}
