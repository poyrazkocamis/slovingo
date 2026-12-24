// Fredoka (our heading font) has š and ž but no č, so every "č" in a heading fell back to another typeface.
// This builds the two missing letters from Fredoka's own parts: its c / C outline + the caron of its š / Š.
// Usage: node scripts/caron.mjs  → src/assets/fonts/fredoka-c-caron-<weight>.ttf
// Fredoka is under the SIL Open Font License 1.1 (no reserved font name); the result keeps that licence.
import fs from 'node:fs';
import zlib from 'node:zlib';

const DIR = 'node_modules/@fontsource/fredoka/files/';
const OUT = 'src/assets/fonts/';

function open(file) {
  const b = fs.readFileSync(file);
  const T = {};
  for (let i = 0, o = 44; i < b.readUInt16BE(12); i++, o += 20) {
    const [off, cl, ol] = [4, 8, 12].map((d) => b.readUInt32BE(o + d));
    const raw = b.subarray(off, off + cl);
    T[b.toString('latin1', o, o + 4)] = cl < ol ? zlib.inflateSync(raw) : Buffer.from(raw);
  }
  const cmap = new Map();
  for (let k = 0; k < T.cmap.readUInt16BE(2); k++) {
    const d = T.cmap;
    const so = d.readUInt32BE(4 + k * 8 + 4);
    if (d.readUInt16BE(so) !== 4) continue;
    const n = d.readUInt16BE(so + 6) / 2;
    for (let j = 0; j < n; j++) {
      const at = (part) => so + 14 + part * n * 2 + (part ? 2 : 0) + j * 2;
      const [end, start, delta, ro] = [d.readUInt16BE(at(0)), d.readUInt16BE(at(1)), d.readInt16BE(at(2)), d.readUInt16BE(at(3))];
      for (let c = start; c <= end && c < 0xffff; c++) {
        const g = ro ? d.readUInt16BE(at(3) + ro + (c - start) * 2) : (c + delta) & 0xffff;
        if (g) cmap.set(c, g);
      }
    }
  }
  const long = T.head.readInt16BE(50) === 1;
  const loca = (g) => (long ? T.loca.readUInt32BE(g * 4) : T.loca.readUInt16BE(g * 2) * 2);
  const nh = T.hhea.readUInt16BE(34);
  const advance = (g) => T.hmtx.readUInt16BE(Math.min(g, nh - 1) * 4);
  /** contours of a glyph as [{x, y, on}], components resolved */
  const outline = (g) => {
    if (loca(g) === loca(g + 1)) return [];
    const d = T.glyf.subarray(loca(g), loca(g + 1));
    const nc = d.readInt16BE(0);
    let p = 10;
    if (nc < 0) {
      const out = [];
      for (let flags = 0x20; flags & 0x20; ) {
        flags = d.readUInt16BE(p);
        const sub = d.readUInt16BE(p + 2);
        const words = flags & 1;
        const [dx, dy] = words ? [d.readInt16BE(p + 4), d.readInt16BE(p + 6)] : [d.readInt8(p + 4), d.readInt8(p + 5)];
        p += words ? 8 : 6;
        if (flags & (0x8 | 0x40 | 0x80)) throw new Error('scaled component');
        out.push(...outline(sub).map((c) => c.map((q) => ({ ...q, x: q.x + dx, y: q.y + dy }))));
      }
      return out;
    }
    const ends = Array.from({ length: nc }, (_, i) => d.readUInt16BE(p + i * 2));
    p += nc * 2;
    p += 2 + d.readUInt16BE(p);
    const n = ends[nc - 1] + 1;
    const fl = [];
    while (fl.length < n) {
      const f = d[p++];
      fl.push(f);
      if (f & 8) for (let r = d[p++]; r > 0; r--) fl.push(f);
    }
    const read = (short, same) => {
      let v = 0;
      return fl.map((f) => {
        if (f & short) v += f & same ? d[p++] : -d[p++];
        else if (!(f & same)) (v += d.readInt16BE(p)), (p += 2);
        return v;
      });
    };
    const xs = read(2, 16);
    const ys = read(4, 32);
    return ends.map((e, i) => fl.slice(i ? ends[i - 1] + 1 : 0, e + 1).map((f, k) => ({ x: xs[(i ? ends[i - 1] + 1 : 0) + k], y: ys[(i ? ends[i - 1] + 1 : 0) + k], on: f & 1 })));
  };
  return { T, glyph: (ch) => ({ c: outline(cmap.get(ch.codePointAt(0))), adv: advance(cmap.get(ch.codePointAt(0))) }) };
}

const box = (cs) => {
  const q = cs.flat();
  return [Math.min(...q.map((a) => a.x)), Math.min(...q.map((a) => a.y)), Math.max(...q.map((a) => a.x)), Math.max(...q.map((a) => a.y))];
};
const u16 = (...v) => Buffer.from(v.flatMap((x) => [(x >> 8) & 255, x & 255]));

function encode(cs) {
  const pts = cs.flat();
  let e = -1;
  const ends = cs.map((c) => (e += c.length));
  const delta = (k) => pts.map((q, i) => q[k] - (i ? pts[i - 1][k] : 0));
  const b = Buffer.concat([u16(cs.length, ...box(cs)), u16(...ends), u16(0), Buffer.from(pts.map((q) => (q.on ? 1 : 0))), u16(...delta('x')), u16(...delta('y'))]);
  return Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4)]);
}

/** c + the caron of the matching s, centred on the c's optical middle and at the same height above it */
function withCaron(base, s) {
  const [, , , top] = box(base.c);
  const caron = s.c.filter((c) => box([c])[1] > top * 0.9);
  if (caron.length !== 1) throw new Error('caron not found: ' + s.c.map((c) => box([c])).join(' | '));
  const cb = box(base.c);
  const kb = box(caron);
  const dx = Math.round((cb[0] + cb[2]) / 2 - (kb[0] + kb[2]) / 2);
  return { c: [...base.c, ...caron.map((c) => c.map((q) => ({ ...q, x: q.x + dx })))], adv: base.adv };
}

function build(weight) {
  const lat = open(`${DIR}fredoka-latin-${weight}-normal.woff`);
  const ext = open(`${DIR}fredoka-latin-ext-${weight}-normal.woff`);
  const glyphs = [{ c: [], adv: 500 }, withCaron(lat.glyph('C'), ext.glyph('Š')), withCaron(lat.glyph('c'), ext.glyph('š'))];
  const data = glyphs.map((g) => (g.c.length ? encode(g.c) : Buffer.alloc(0)));
  const offs = [0];
  data.forEach((d) => offs.push(offs.at(-1) + d.length));
  const boxes = glyphs.slice(1).map((g) => box(g.c));
  const head = Buffer.from(lat.T.head);
  head.writeUInt32BE(0, 8);
  [0, 1].forEach((k) => head.writeInt16BE(Math.min(...boxes.map((b) => b[k])), 36 + k * 2));
  [2, 3].forEach((k) => head.writeInt16BE(Math.max(...boxes.map((b) => b[k])), 36 + k * 2));
  head.writeInt16BE(1, 50); // long loca
  const hhea = Buffer.from(lat.T.hhea);
  hhea.writeUInt16BE(glyphs.length, 34);
  const maxp = Buffer.from(lat.T.maxp);
  maxp.writeUInt16BE(glyphs.length, 4);
  const loca = Buffer.alloc(offs.length * 4);
  offs.forEach((o, i) => loca.writeUInt32BE(o, i * 4));
  // cmap: U+010C → 1, U+010D → 2 (format 4: one segment + the closing one)
  const sub = u16(4, 32, 0, 4, 4, 1, 0, 0x10d, 0xffff, 0, 0x10c, 0xffff, 1 - 0x10c, 1, 0, 0);
  const cmap = Buffer.concat([u16(0, 1, 3, 1, 0, 12), sub]);
  const os2 = Buffer.from(lat.T['OS/2']);
  os2.writeUInt16BE(0x10c, 64);
  os2.writeUInt16BE(0x10d, 66);
  const post = Buffer.alloc(32);
  lat.T.post.copy(post, 0, 0, 32);
  post.writeUInt32BE(0x00030000, 0);
  const tables = { 'OS/2': os2, cmap, glyf: Buffer.concat(data), head, hhea, hmtx: u16(...glyphs.flatMap((g) => [g.adv, g.c.length ? box(g.c)[0] : 0])), loca, maxp, name: lat.T.name, post };
  const tags = Object.keys(tables).sort();
  const sum = (b) => {
    let s = 0;
    for (let i = 0; i < b.length; i += 4) s = (s + (((b[i] ?? 0) << 24) >>> 0) + (((b[i + 1] ?? 0) << 16) | ((b[i + 2] ?? 0) << 8) | (b[i + 3] ?? 0))) >>> 0;
    return s;
  };
  const dir = Buffer.alloc(12 + tags.length * 16);
  dir.writeUInt32BE(0x00010000, 0);
  dir.writeUInt16BE(tags.length, 4);
  dir.writeUInt16BE(128, 6);
  dir.writeUInt16BE(3, 8);
  dir.writeUInt16BE(tags.length * 16 - 128, 10);
  const body = [];
  let at = dir.length;
  tags.forEach((t, i) => {
    const b = tables[t];
    const o = 12 + i * 16;
    dir.write(t, o, 'latin1');
    dir.writeUInt32BE(sum(b), o + 4);
    dir.writeUInt32BE(at, o + 8);
    dir.writeUInt32BE(b.length, o + 12);
    const pad = Buffer.alloc((4 - (b.length % 4)) % 4);
    body.push(b, pad);
    at += b.length + pad.length;
  });
  const font = Buffer.concat([dir, ...body]);
  const headAt = dir.readUInt32BE(12 + tags.indexOf('head') * 16 + 8);
  font.writeUInt32BE((0xb1b0afba - sum(font)) >>> 0, headAt + 8);
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(`${OUT}fredoka-c-caron-${weight}.ttf`, font);
  console.log(weight, font.length, 'bytes');
}
build(600);
build(700);
