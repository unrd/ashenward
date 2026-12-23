#!/usr/bin/env node
// Compiles the exact 5x7 / 5x5 bitmap glyphs in src/70-pixelfont.js (ASCII + Cyrillic)
// into a crisp TrueType (.ttf) pixel font so HTML/CSS overlays use the EXACT same font as the canvas HUD.
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const pxSrc = fs.readFileSync(path.join(ROOT, 'src', '70-pixelfont.js'), 'utf8');

// Extract SRC map safely from src/70-pixelfont.js
const m = pxSrc.match(/const SRC = (\{[\s\S]*?\n  \});/);
if (!m) throw new Error('Could not find SRC map in src/70-pixelfont.js');
const SRC = (new Function('return ' + m[1]))();

const LINE = 9;
const UNIT = 100; // 1 pixel = 100 font units; unitsPerEm = 900 -> 18px = 2x pixel scale, 27px = 3x!
const UPM = LINE * UNIT; // 900
const ASC = 800;  // top of row 0
const DESC = -100; // bottom of row 8

function parseGlyph(def) {
  let off = 0, s = def;
  if (s.length > 1 && s[1] === ':' && s[0] >= '0' && s[0] <= '9') { off = +s[0]; s = s.slice(2); }
  const rows = s.split('/');
  let w = 0;
  for (const r of rows) if (r.length > w) w = r.length;
  const rects = [];
  for (let i = 0; i < rows.length && off + i < LINE; i++) {
    const r = rows[i];
    const rowIdx = off + i;
    // Merge adjacent '#' horizontally into crisp rectangles
    let x = 0;
    while (x < r.length) {
      if (r[x] !== '#') { x++; continue; }
      let x2 = x + 1;
      while (x2 < r.length && r[x2] === '#') x2++;
      const xMin = x * UNIT;
      const xMax = x2 * UNIT;
      const yMax = ASC - rowIdx * UNIT;
      const yMin = yMax - UNIT;
      rects.push([xMin, yMin, xMax, yMax]);
      x = x2;
    }
  }
  return { w, rects };
}

// Build ordered glyph list: 0 = .notdef, 1 = space, then all sorted Unicode codepoints from SRC
const glyphList = [
  { cp: -1, name: '.notdef', ...parseGlyph('1:####/#..#/#..#/#..#/#..#/####') },
  { cp: 0x20, name: 'space', w: 3, rects: [] },
];
const codePoints = Object.keys(SRC).map(ch => ch.codePointAt(0)).filter(cp => cp !== 0x20 && cp <= 0xffff);
codePoints.sort((a, b) => a - b);
for (const cp of codePoints) {
  const ch = String.fromCodePoint(cp);
  glyphList.push({ cp, ...parseGlyph(SRC[ch]) });
}

class Buf {
  constructor() { this.b = []; }
  u8(v) { this.b.push(v & 0xff); }
  u16(v) { this.b.push((v >> 8) & 0xff, v & 0xff); }
  i16(v) { this.u16(v < 0 ? 0x10000 + v : v); }
  u32(v) { this.b.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff); }
  bytes(arr) { for (let i = 0; i < arr.length; i++) this.b.push(arr[i] & 0xff); }
  str(s) { for (let i = 0; i < s.length; i++) this.b.push(s.charCodeAt(i) & 0xff); }
  utf16(s) { for (let i = 0; i < s.length; i++) this.u16(s.charCodeAt(i)); }
  pad4() { while (this.b.length % 4) this.b.push(0); }
  toBuffer() { return Buffer.from(this.b); }
}

// Encode glyf + loca
const glyfBuf = new Buf();
const locaOffsets = [];
let maxPts = 0, maxContours = 0;
let gXMin = 32767, gYMin = 32767, gXMax = -32768, gYMax = -32768;

for (const g of glyphList) {
  locaOffsets.push(glyfBuf.b.length);
  if (!g.rects.length) { g.lsb = 0; continue; }
  let xMin = 32767, yMin = 32767, xMax = -32768, yMax = -32768;
  for (const [a, b, c, d] of g.rects) {
    if (a < xMin) xMin = a; if (b < yMin) yMin = b;
    if (c > xMax) xMax = c; if (d > yMax) yMax = d;
  }
  if (xMin < gXMin) gXMin = xMin; if (yMin < gYMin) gYMin = yMin;
  if (xMax > gXMax) gXMax = xMax; if (yMax > gYMax) gYMax = yMax;
  g.lsb = xMin;

  const nC = g.rects.length;
  const nP = nC * 4;
  if (nC > maxContours) maxContours = nC;
  if (nP > maxPts) maxPts = nP;

  glyfBuf.i16(nC);
  glyfBuf.i16(xMin); glyfBuf.i16(yMin); glyfBuf.i16(xMax); glyfBuf.i16(yMax);
  for (let i = 0; i < nC; i++) glyfBuf.u16((i + 1) * 4 - 1);
  glyfBuf.u16(0); // instructionLength
  // Flags: 0x01 = on-curve (no short/repeat flags, use 16-bit deltas for simplicity & rock-solid compatibility)
  for (let i = 0; i < nP; i++) glyfBuf.u8(0x01);
  // Clockwise rectangle points: (xMin,yMin) -> (xMin,yMax) -> (xMax,yMax) -> (xMax,yMin)
  const xs = [], ys = [];
  for (const [a, b, c, d] of g.rects) {
    xs.push(a, a, c, c);
    ys.push(b, d, d, b);
  }
  let px = 0;
  for (const x of xs) { glyfBuf.i16(x - px); px = x; }
  let py = 0;
  for (const y of ys) { glyfBuf.i16(y - py); py = y; }
  glyfBuf.pad4();
}
locaOffsets.push(glyfBuf.b.length);

const locaBuf = new Buf();
for (const off of locaOffsets) locaBuf.u32(off);

// hmtx
const hmtxBuf = new Buf();
let maxAdv = 0;
for (const g of glyphList) {
  const adv = (g.w + 1) * UNIT;
  if (adv > maxAdv) maxAdv = adv;
  hmtxBuf.u16(adv);
  hmtxBuf.i16(g.lsb || 0);
}

// cmap (Format 4, subtable shared by platform 0 enc 3 and platform 3 enc 1)
const segs = [];
const cpEntries = glyphList.map((g, gid) => ({ cp: g.cp, gid })).filter(e => e.cp >= 0).sort((a, b) => a.cp - b.cp);
for (const e of cpEntries) {
  const prev = segs[segs.length - 1];
  if (prev && e.cp === prev.end + 1 && (e.gid - e.cp) === prev.delta) {
    prev.end = e.cp;
  } else {
    segs.push({ start: e.cp, end: e.cp, delta: (e.gid - e.cp + 65536) % 65536 });
  }
}
segs.push({ start: 0xffff, end: 0xffff, delta: 1 });
const segCount = segs.length;
const searchRange = 2 * Math.pow(2, Math.floor(Math.log2(segCount)));
const entrySelector = Math.floor(Math.log2(searchRange / 2));
const rangeShift = 2 * segCount - searchRange;

const fmt4 = new Buf();
fmt4.u16(4); // format
fmt4.u16(16 + segCount * 8); // length
fmt4.u16(0); // language
fmt4.u16(segCount * 2);
fmt4.u16(searchRange);
fmt4.u16(entrySelector);
fmt4.u16(rangeShift);
for (const s of segs) fmt4.u16(s.end);
fmt4.u16(0);
for (const s of segs) fmt4.u16(s.start);
for (const s of segs) fmt4.u16(s.delta);
for (const s of segs) fmt4.u16(0);

const cmapBuf = new Buf();
cmapBuf.u16(0); // version
cmapBuf.u16(2); // numTables
const subOff = 4 + 2 * 8;
cmapBuf.u16(0); cmapBuf.u16(3); cmapBuf.u32(subOff);
cmapBuf.u16(3); cmapBuf.u16(1); cmapBuf.u32(subOff);
cmapBuf.bytes(fmt4.b);

// head
const headBuf = new Buf();
headBuf.u32(0x00010000);
headBuf.u32(0x00010000);
headBuf.u32(0); // checkSumAdjustment placeholder
headBuf.u32(0x5F0F3CF5);
headBuf.u16(0x000B);
headBuf.u16(UPM);
headBuf.u32(0); headBuf.u32(0); // created
headBuf.u32(0); headBuf.u32(0); // modified
headBuf.i16(gXMin); headBuf.i16(gYMin); headBuf.i16(gXMax); headBuf.i16(gYMax);
headBuf.u16(0);
headBuf.u16(8);
headBuf.i16(2);
headBuf.i16(1); // indexToLocFormat = 1 (long)
headBuf.i16(0);

// hhea
const hheaBuf = new Buf();
hheaBuf.u32(0x00010000);
hheaBuf.i16(ASC);
hheaBuf.i16(DESC);
hheaBuf.i16(100);
hheaBuf.u16(maxAdv);
hheaBuf.i16(0); hheaBuf.i16(0); hheaBuf.i16(gXMax);
hheaBuf.i16(1); hheaBuf.i16(0); hheaBuf.i16(0);
hheaBuf.i16(0); hheaBuf.i16(0); hheaBuf.i16(0); hheaBuf.i16(0);
hheaBuf.i16(0);
hheaBuf.u16(glyphList.length);

// maxp
const maxpBuf = new Buf();
maxpBuf.u32(0x00010000);
maxpBuf.u16(glyphList.length);
maxpBuf.u16(maxPts);
maxpBuf.u16(maxContours);
maxpBuf.u16(0); maxpBuf.u16(0);
maxpBuf.u16(2); maxpBuf.u16(0); maxpBuf.u16(0); maxpBuf.u16(0); maxpBuf.u16(0);
maxpBuf.u16(0); maxpBuf.u16(0); maxpBuf.u16(0); maxpBuf.u16(0);

// OS/2 (version 3, 96 bytes)
const os2Buf = new Buf();
os2Buf.u16(3);
os2Buf.i16(600); // xAvgCharWidth
os2Buf.u16(400); // usWeightClass
os2Buf.u16(5);   // usWidthClass
os2Buf.u16(0);
os2Buf.i16(450); os2Buf.i16(450); os2Buf.i16(0); os2Buf.i16(100);
os2Buf.i16(450); os2Buf.i16(450); os2Buf.i16(0); os2Buf.i16(350);
os2Buf.i16(100); os2Buf.i16(300);
os2Buf.i16(0);
os2Buf.bytes([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]); // panose
os2Buf.u32(0x00000203); // ulUnicodeRange1 (Basic Latin + Latin-1 + Cyrillic bit 9)
os2Buf.u32(0); os2Buf.u32(0); os2Buf.u32(0);
os2Buf.str('CWDF');
os2Buf.u16(0x0040); // REGULAR
os2Buf.u16(0x0020);
os2Buf.u16(0x2026);
os2Buf.i16(ASC);
os2Buf.i16(DESC);
os2Buf.i16(100);
os2Buf.u16(ASC);
os2Buf.u16(-DESC);
os2Buf.u32(0x00000005); // Latin 1 + Cyrillic codepages
os2Buf.u32(0);
os2Buf.i16(500); // sxHeight
os2Buf.i16(700); // sCapHeight
os2Buf.u16(0);
os2Buf.u16(0x0020);
os2Buf.u16(1);

// name
const names = [
  [1, 'CinderwatchPX'],
  [2, 'Regular'],
  [3, 'CinderwatchPX-Regular'],
  [4, 'CinderwatchPX'],
  [5, 'Version 1.0'],
  [6, 'CinderwatchPX-Regular'],
];
const nameRecords = [];
const strPool = new Buf();
for (const [id, text] of names) {
  const off1 = strPool.b.length;
  strPool.str(text);
  nameRecords.push({ plat: 1, enc: 0, lang: 0, id, len: text.length, off: off1 });
}
for (const [id, text] of names) {
  const off3 = strPool.b.length;
  strPool.utf16(text);
  nameRecords.push({ plat: 3, enc: 1, lang: 0x0409, id, len: text.length * 2, off: off3 });
}
const nameBuf = new Buf();
nameBuf.u16(0);
nameBuf.u16(nameRecords.length);
nameBuf.u16(6 + nameRecords.length * 12);
for (const r of nameRecords) {
  nameBuf.u16(r.plat); nameBuf.u16(r.enc); nameBuf.u16(r.lang); nameBuf.u16(r.id); nameBuf.u16(r.len); nameBuf.u16(r.off);
}
nameBuf.bytes(strPool.b);

// post (version 3.0)
const postBuf = new Buf();
postBuf.u32(0x00030000);
postBuf.u32(0);
postBuf.i16(-100);
postBuf.i16(100);
postBuf.u32(0);
postBuf.u32(0); postBuf.u32(0); postBuf.u32(0); postBuf.u32(0);

function checksum(buf) {
  let sum = 0;
  for (let i = 0; i < buf.length; i += 4) {
    const v = ((buf[i] || 0) << 24) | ((buf[i + 1] || 0) << 16) | ((buf[i + 2] || 0) << 8) | (buf[i + 3] || 0);
    sum = (sum + (v >>> 0)) >>> 0;
  }
  return sum;
}

const tables = [
  ['OS/2', os2Buf.toBuffer()],
  ['cmap', cmapBuf.toBuffer()],
  ['glyf', glyfBuf.toBuffer()],
  ['head', headBuf.toBuffer()],
  ['hhea', hheaBuf.toBuffer()],
  ['hmtx', hmtxBuf.toBuffer()],
  ['loca', locaBuf.toBuffer()],
  ['maxp', maxpBuf.toBuffer()],
  ['name', nameBuf.toBuffer()],
  ['post', postBuf.toBuffer()],
].sort((a, b) => (a[0] < b[0] ? -1 : 1));

const numT = tables.length;
const srT = Math.pow(2, Math.floor(Math.log2(numT))) * 16;
const esT = Math.floor(Math.log2(numT));
const rsT = numT * 16 - srT;

const out = new Buf();
out.u32(0x00010000);
out.u16(numT); out.u16(srT); out.u16(esT); out.u16(rsT);

let offset = 12 + numT * 16;
let headOff = 0;
for (const [tag, buf] of tables) {
  const padded = Buffer.alloc(Math.ceil(buf.length / 4) * 4);
  buf.copy(padded);
  if (tag === 'head') headOff = offset;
  out.str(tag);
  out.u32(checksum(padded));
  out.u32(offset);
  out.u32(buf.length);
  offset += padded.length;
}
for (const [, buf] of tables) {
  const padded = Buffer.alloc(Math.ceil(buf.length / 4) * 4);
  buf.copy(padded);
  out.bytes(padded);
}

const finalBuf = out.toBuffer();
const adj = (0xB1B0AFBA - checksum(finalBuf)) >>> 0;
finalBuf.writeUInt32BE(adj, headOff + 8);

const outDir = path.join(ROOT, 'assets', 'fonts');
fs.mkdirSync(outDir, { recursive: true });
const ttfPath = path.join(outDir, 'cinderwatch-px.ttf');
fs.writeFileSync(ttfPath, finalBuf);
console.log(`Generated native pixel font ${ttfPath} (${finalBuf.length} bytes, ${glyphList.length} glyphs)`);
