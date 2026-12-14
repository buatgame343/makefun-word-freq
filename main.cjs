const fs = require('node:fs');
const inp = process.env.MAKEFUN_INPUT_DIR || '/input';
const out = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inp)[0];
const buf = fs.readFileSync(inp + '/' + name);
const b = new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
const n = b.length;
let cap = 1024;
while (cap < n / 12 && cap < 262144) cap <<= 1;
let mask = cap - 1;
// Tagged table, stride 5: start+1, count<<12|len, packed letters 1-6,
// packed letters 7-12, hash. Words up to 12 letters compare by packed key
// alone; longer words continue a djb hash past letter 12 and compare exact.
let t = new Int32Array(cap * 5);
let used = new Int32Array(cap), usedN = 0;
// Direct counters for 1-2 letter words (702 possible).
const dc = new Int32Array(729), ds = new Int32Array(729);
function grow() {
  const ot = t, ou = used;
  cap <<= 1; mask = cap - 1;
  t = new Int32Array(cap * 5); used = new Int32Array(cap);
  let un = 0;
  for (let u = 0; u < usedN; u++) {
    const o = ou[u];
    let idx = ot[o + 4] & mask;
    while (t[idx * 5] !== 0) idx = (idx + 1) & mask;
    const d = idx * 5;
    t[d] = ot[o]; t[d + 1] = ot[o + 1]; t[d + 2] = ot[o + 2];
    t[d + 3] = ot[o + 3]; t[d + 4] = ot[o + 4];
    used[un++] = d;
  }
  usedN = un;
}
let i = 0;
while (i < n) {
  let c = b[i];
  while (c < 97 || c > 122) { i++; if (i >= n) break; c = b[i]; }
  if (i >= n) break;
  const s = i;
  let k1 = 0, k2 = 0, len = 0;
  while (c >= 97 && c <= 122 && len < 12) {
    const v = c - 96;
    if (len < 6) k1 = (k1 << 5) | v; else k2 = (k2 << 5) | v;
    len++; i++; if (i >= n) break; c = b[i];
  }
  let h;
  if (len === 12 && i < n && c >= 97 && c <= 122) {
    h = Math.imul(k1 ^ k2, 0x9e3779b1);
    while (c >= 97 && c <= 122) {
      h = ((h << 5) + h) ^ c;
      len++; i++; if (i >= n) break; c = b[i];
    }
    h ^= len; h ^= h >>> 16;
  } else {
    if (len <= 2) {
      const d = len === 1 ? (b[s] - 96) * 27 : (b[s] - 96) * 27 + (b[s + 1] - 96);
      if (dc[d] === 0) ds[d] = s;
      dc[d]++;
      continue;
    }
    h = Math.imul(k1 ^ k2 ^ len, 0x9e3779b1);
    h ^= h >>> 16;
  }
  let idx = h & mask;
  while (true) {
    const o = idx * 5;
    const os = t[o];
    if (os === 0) {
      t[o] = s + 1; t[o + 1] = 4096 + len; t[o + 2] = k1; t[o + 3] = k2; t[o + 4] = h;
      used[usedN++] = o;
      if (usedN * 10 > cap * 7) grow();
      break;
    }
    if (t[o + 4] === h && (t[o + 1] & 4095) === len && t[o + 2] === k1 && t[o + 3] === k2) {
      if (len <= 12) { t[o + 1] += 4096; break; }
      const oo = os - 1;
      if (buf.toString('latin1', s, i) === buf.toString('latin1', oo, oo + len)) {
        t[o + 1] += 4096; break;
      }
    }
    idx = (idx + 1) & mask;
  }
}
const tS = new Int32Array(11), tL = new Int32Array(11), tC = new Int32Array(11);
let tn = 0;
function cmpS(as, al, bs, bl) {
  const m = al < bl ? al : bl;
  for (let k = 0; k < m; k++) {
    const d = b[as + k] - b[bs + k];
    if (d) return d;
  }
  return al - bl;
}
for (let u = 0; u < usedN + 729; u++) {
  let st, ln, ct;
  if (u < usedN) {
    const o = used[u];
    st = t[o] - 1; ln = t[o + 1] & 4095; ct = t[o + 1] >>> 12;
  } else {
    const d = u - usedN;
    if (!dc[d]) continue;
    st = ds[d]; ln = d % 27 ? 2 : 1; ct = dc[d];
  }
  if (tn === 10) {
    if (ct < tC[9]) continue;
    if (ct === tC[9] && cmpS(st, ln, tS[9], tL[9]) > 0) continue;
  }
  let p = tn < 10 ? tn : 10;
  while (p > 0 && (ct > tC[p - 1] || (ct === tC[p - 1] && cmpS(st, ln, tS[p - 1], tL[p - 1]) < 0))) {
    tS[p] = tS[p - 1]; tL[p] = tL[p - 1]; tC[p] = tC[p - 1]; p--;
  }
  tS[p] = st; tL[p] = ln; tC[p] = ct;
  if (tn < 10) tn++;
}
let r = '';
for (let x = 0; x < tn; x++) r += buf.toString('latin1', tS[x], tS[x] + tL[x]) + ' ' + tC[x] + '\n';
fs.writeFileSync(out + '/' + name.replace(/\.in$/, '.out'), r);
process.exit(0);
