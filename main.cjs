'use strict';
// Packed-key top-10 word frequency, v5: hash derived from the packed
// keys (no per-char hash), direct counters up to 3-letter words,
// stride-4 table with a used-slot list, native tail compare for
// words over 12 letters, no string allocation per occurrence.
const fs = require('fs');
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inDir)[0];
const buf = fs.readFileSync(inDir + '/' + name);
const b = new Uint8Array(buf.buffer, buf.byteOffset, buf.length);
const n = b.length;

// Direct counters for 1-, 2- and 3-letter words: index ranges
// 0..25, 26..701, 702..18277. The word is rebuilt from the index.
const direct = new Int32Array(18278);

// Open-addressing table, stride 4: [keyA, keyB, start, count];
// count 0 = empty slot. Lengths live in a side array touched only
// on key matches and inserts. keyA/keyB pack the first twelve
// letters, 5 bits each, zero padded, so they compare
// lexicographically and identify any word of at most 12 letters.
let cap = 1024;
while (cap < n / 14 && cap < 65536) cap <<= 1;
let shift = 32 - Math.log2(cap);
let tab = new Int32Array(cap * 4);
let lens = new Uint16Array(cap);
let used = new Int32Array(cap);
let usedN = 0;

function slotOf(kA, kB, start, len, end) {
  let h = Math.imul(kA ^ kB, 0x9e3779b1);
  if (len > 12) {
    const s = (b[start + 12] | (b[end - 1] << 8) |
      (b[start + (len >> 1)] << 16) | (b[end - 13] << 24)) ^ len;
    h ^= Math.imul(s, 0x85ebca6b);
  }
  h ^= h >>> 13;
  return (h >>> shift) * 4;
}

function grow() {
  const ot = tab, ol = lens, ou = used;
  cap <<= 1; shift = 32 - Math.log2(cap);
  tab = new Int32Array(cap * 4);
  lens = new Uint16Array(cap);
  used = new Int32Array(cap);
  let un = 0;
  for (let u = 0; u < usedN; u++) {
    const o = ou[u];
    const kA = ot[o], kB = ot[o + 1], st = ot[o + 2], ln = ol[o >> 2];
    let j = slotOf(kA, kB, st, ln, st + ln);
    while (tab[j + 3] !== 0) { j += 4; if (j >= cap * 4) j = 0; }
    tab[j] = kA; tab[j + 1] = kB; tab[j + 2] = st; tab[j + 3] = ot[o + 3];
    lens[j >> 2] = ln;
    used[un++] = j;
  }
  usedN = un;
}

let i = 0;
while (i < n) {
  while (i < n && ((b[i] - 97) >>> 0) >= 26) i++;
  if (i >= n) break;
  const start = i;
  let keyA = 0, keyB = 0, len = 0;
  while (len < 6 && i < n) {
    const c = b[i] - 96;
    if (c < 1 || c > 26) break;
    keyA = (keyA << 5) | c;
    len++; i++;
  }
  if (len < 6 || i >= n || ((b[i] - 97) >>> 0) >= 26) {
    if (len <= 3) {
      let idx;
      if (len === 1) idx = keyA - 1;
      else if (len === 2) idx = 26 + ((keyA >> 5) - 1) * 26 + (keyA & 31) - 1;
      else idx = 702 + (((keyA >> 10) - 1) * 26 + ((keyA >> 5) & 31) - 1) * 26 +
        (keyA & 31) - 1;
      direct[idx]++;
      continue;
    }
    keyA <<= 5 * (6 - len);
  } else {
    while (len < 12 && i < n) {
      const c = b[i] - 96;
      if (c < 1 || c > 26) break;
      keyB = (keyB << 5) | c;
      len++; i++;
    }
    if (len < 12) keyB <<= 5 * (12 - len);
    else if (i < n && ((b[i] - 97) >>> 0) < 26) {
      i++;
      while (i < n && ((b[i] - 97) >>> 0) < 26) i++;
      len = i - start;
    }
  }
  let j = slotOf(keyA, keyB, start, len, i);
  for (;;) {
    const cnt = tab[j + 3];
    if (cnt === 0) {
      tab[j] = keyA; tab[j + 1] = keyB; tab[j + 2] = start; tab[j + 3] = 1;
      lens[j >> 2] = len;
      used[usedN++] = j;
      if (usedN > cap * 0.7) grow();
      break;
    }
    if (tab[j] === keyA && tab[j + 1] === keyB && lens[j >> 2] === len) {
      if (len <= 12) { tab[j + 3] = cnt + 1; break; }
      const s0 = tab[j + 2];
      if (buf.compare(buf, start + 12, i, s0 + 12, s0 + len) === 0) {
        tab[j + 3] = cnt + 1; break;
      }
    }
    j += 4;
    if (j >= cap * 4) j = 0;
  }
}

// Top 10 by count desc, then word asc, in fixed typed arrays.
const tC = new Int32Array(10), tA = new Int32Array(10),
  tB = new Int32Array(10), tS = new Int32Array(10), tL = new Int32Array(10);
let tn = 0;
function lexLess(aA, aB, aS, aL, bIdx) {
  if (aA !== tA[bIdx]) return aA < tA[bIdx];
  if (aB !== tB[bIdx]) return aB < tB[bIdx];
  const bL = tL[bIdx];
  if (aL <= 12 || bL <= 12) return aL < bL;
  const m = aL < bL ? aL : bL;
  const d = buf.compare(buf, tS[bIdx] + 12, tS[bIdx] + m, aS + 12, aS + m);
  if (d !== 0) return d < 0;
  return aL < bL;
}
function consider(count, kA, kB, st, ln) {
  if (tn === 10) {
    if (count < tC[9]) return;
    if (count === tC[9] && !lexLess(kA, kB, st, ln, 9)) return;
  }
  let p = tn < 10 ? tn : 9;
  while (p > 0) {
    const q = p - 1;
    if (tC[q] > count) break;
    if (tC[q] === count && !lexLess(kA, kB, st, ln, q)) break;
    tC[p] = tC[q]; tA[p] = tA[q]; tB[p] = tB[q]; tS[p] = tS[q]; tL[p] = tL[q];
    p--;
  }
  tC[p] = count; tA[p] = kA; tB[p] = kB; tS[p] = st; tL[p] = ln;
  if (tn < 10) tn++;
}
for (let idx = 0; idx < 18278; idx++) {
  const count = direct[idx];
  if (count === 0) continue;
  let kA, ln;
  if (idx < 26) { ln = 1; kA = (idx + 1) << 25; }
  else if (idx < 702) {
    const r = idx - 26;
    ln = 2; kA = (((r / 26 | 0) + 1) << 25) | ((r % 26 + 1) << 20);
  } else {
    const r = idx - 702;
    ln = 3;
    kA = (((r / 676 | 0) + 1) << 25) | ((((r / 26 | 0) % 26) + 1) << 20) |
      ((r % 26 + 1) << 15);
  }
  consider(count, kA, 0, -1 - idx, ln);
}
for (let u = 0; u < usedN; u++) {
  const o = used[u];
  consider(tab[o + 3], tab[o], tab[o + 1], tab[o + 2], lens[o >> 2]);
}

let out = '';
for (let x = 0; x < tn; x++) {
  let w;
  if (tS[x] >= 0) w = buf.toString('latin1', tS[x], tS[x] + tL[x]);
  else {
    const idx = -1 - tS[x];
    if (tL[x] === 1) w = String.fromCharCode(97 + idx);
    else if (tL[x] === 2) {
      const r = idx - 26;
      w = String.fromCharCode(97 + (r / 26 | 0), 97 + r % 26);
    } else {
      const r = idx - 702;
      w = String.fromCharCode(97 + (r / 676 | 0), 97 + ((r / 26 | 0) % 26),
        97 + r % 26);
    }
  }
  out += w + ' ' + tC[x] + '\n';
}
fs.writeFileSync(outDir + '/' + name.replace(/\.in$/, '.out'), out);
process.exit(0);
