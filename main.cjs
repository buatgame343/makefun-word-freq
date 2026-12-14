'use strict';
// Packed-key top-10 word frequency, v7: v5 developed further.
//  - Adaptive presize: sample the first 4 KiB; if almost every
//    sampled word of 4+ letters is distinct (>90%) and words are
//    short, the input is distinct-heavy, so presize the table to
//    131072 and avoid a mid-scan grow/rehash. Otherwise keep the
//    v5 presize (n/14, max 65536) and avoid zeroing an oversized
//    table on prose-like inputs.
//  - Stride-3 table [keyA, keyB, count] with start/length side
//    arrays, hash inlined in the probe loop, unrolled packing of
//    the first twelve letters, quick top-10 reject.
// Hash derived from the packed keys, direct counters up to
// 3-letter words, native tail compare for words over 12 letters,
// no string allocation per occurrence.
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

// Open-addressing table, stride 3: [keyA, keyB, count]; count 0 =
// empty slot. Start/length live in side arrays touched only on key
// matches and inserts. keyA/keyB pack the first twelve letters,
// 5 bits each, zero padded, so they compare lexicographically and
// identify any word of at most 12 letters.
let cap = 1024;
while (cap < n / 14 && cap < 65536) cap <<= 1;
if (n >= 262144) {
  const lim = 4096;
  const seen = new Int32Array(2048);
  let words = 0, distinct = 0, i = 0;
  while (i < lim) {
    while (i < lim && ((b[i] - 97) >>> 0) >= 26) i++;
    if (i >= lim) break;
    let h = 0, len = 0;
    while (i < lim && ((b[i] - 97) >>> 0) < 26) {
      if (len < 12) h = (Math.imul(h, 31) + b[i]) | 0;
      len++; i++;
    }
    if (len >= 4) {
      words++;
      h = (h ^ len) | 0;
      let j = (h >>> 21) & 2047;
      while (seen[j] !== 0 && seen[j] !== h) j = (j + 1) & 2047;
      if (seen[j] === 0) { seen[j] = h === 0 ? 1 : h; distinct++; }
    }
  }
  if (words > 200 && distinct > words * 0.9) cap = 131072;
}
let shift = 32 - Math.log2(cap);
let tab = new Int32Array(cap * 3);
let starts = new Int32Array(cap);
let lens = new Uint16Array(cap);
let used = new Int32Array(cap);
let usedN = 0;
let growAt = cap * 0.7;

function slotOf(kA, kB, start, len, end) {
  let h = Math.imul(kA ^ kB, 0x9e3779b1);
  if (len > 12) {
    const s = (b[start + 12] | (b[end - 1] << 8) |
      (b[start + (len >> 1)] << 16) | (b[end - 13] << 24)) ^ len;
    h ^= Math.imul(s, 0x85ebca6b);
  }
  return h >>> shift;
}

function grow() {
  const ot = tab, ol = lens, ou = used, os = starts;
  cap <<= 1; shift = 32 - Math.log2(cap); growAt = cap * 0.7;
  tab = new Int32Array(cap * 3);
  starts = new Int32Array(cap);
  lens = new Uint16Array(cap);
  used = new Int32Array(cap);
  let un = 0;
  for (let u = 0; u < usedN; u++) {
    const sl = ou[u], o = sl * 3;
    const kA = ot[o], kB = ot[o + 1], st = os[sl], ln = ol[sl];
    let s2 = slotOf(kA, kB, st, ln, st + ln);
    let j = s2 * 3;
    while (tab[j + 2] !== 0) { s2++; j += 3; if (s2 >= cap) { s2 = 0; j = 0; } }
    tab[j] = kA; tab[j + 1] = kB; tab[j + 2] = ot[o + 2];
    starts[s2] = st; lens[s2] = ln;
    used[un++] = s2;
  }
  usedN = un;
}

let i = 0;
while (i < n) {
  while (i < n && ((b[i] - 97) >>> 0) >= 26) i++;
  if (i >= n) break;
  const start = i;
  // Unrolled packing of the first six letters; the first letter is
  // known valid because the whitespace skip just stopped on it.
  let keyA = b[i] - 96, keyB = 0, len = 1; i++;
  if (i < n) { const c2 = b[i] - 96; if (c2 >= 1 && c2 <= 26) { keyA = (keyA << 5) | c2; len = 2; i++;
    if (i < n) { const c3 = b[i] - 96; if (c3 >= 1 && c3 <= 26) { keyA = (keyA << 5) | c3; len = 3; i++;
      if (i < n) { const c4 = b[i] - 96; if (c4 >= 1 && c4 <= 26) { keyA = (keyA << 5) | c4; len = 4; i++;
        if (i < n) { const c5 = b[i] - 96; if (c5 >= 1 && c5 <= 26) { keyA = (keyA << 5) | c5; len = 5; i++;
          if (i < n) { const c6 = b[i] - 96; if (c6 >= 1 && c6 <= 26) { keyA = (keyA << 5) | c6; len = 6; i++;
   } } } } } } } } } }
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
    // Unrolled packing of letters seven to twelve.
    if (i < n) { const d7 = b[i] - 96; if (d7 >= 1 && d7 <= 26) { keyB = (keyB << 5) | d7; len = 7; i++;
      if (i < n) { const d8 = b[i] - 96; if (d8 >= 1 && d8 <= 26) { keyB = (keyB << 5) | d8; len = 8; i++;
        if (i < n) { const d9 = b[i] - 96; if (d9 >= 1 && d9 <= 26) { keyB = (keyB << 5) | d9; len = 9; i++;
          if (i < n) { const d10 = b[i] - 96; if (d10 >= 1 && d10 <= 26) { keyB = (keyB << 5) | d10; len = 10; i++;
            if (i < n) { const d11 = b[i] - 96; if (d11 >= 1 && d11 <= 26) { keyB = (keyB << 5) | d11; len = 11; i++;
              if (i < n) { const d12 = b[i] - 96; if (d12 >= 1 && d12 <= 26) { keyB = (keyB << 5) | d12; len = 12; i++;
     } } } } } } } } } } } }
    if (len < 12) keyB <<= 5 * (12 - len);
    else if (i < n && ((b[i] - 97) >>> 0) < 26) {
      i++;
      while (i < n && ((b[i] - 97) >>> 0) < 26) i++;
      len = i - start;
    }
  }
  let hh = Math.imul(keyA ^ keyB, 0x9e3779b1);
  if (len > 12) {
    const smp = (b[start + 12] | (b[i - 1] << 8) |
      (b[start + (len >> 1)] << 16) | (b[i - 13] << 24)) ^ len;
    hh ^= Math.imul(smp, 0x85ebca6b);
  }
  let sl = hh >>> shift;
  let j = sl * 3;
  for (;;) {
    const cnt = tab[j + 2];
    if (cnt === 0) {
      tab[j] = keyA; tab[j + 1] = keyB; tab[j + 2] = 1;
      starts[sl] = start; lens[sl] = len;
      used[usedN++] = sl;
      if (usedN > growAt) grow();
      break;
    }
    if (tab[j] === keyA && tab[j + 1] === keyB && lens[sl] === len) {
      if (len <= 12) { tab[j + 2] = cnt + 1; break; }
      const s0 = starts[sl];
      if (buf.compare(buf, start + 12, i, s0 + 12, s0 + len) === 0) {
        tab[j + 2] = cnt + 1; break;
      }
    }
    sl++; j += 3;
    if (sl >= cap) { sl = 0; j = 0; }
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
  if (tn === 10 && count < tC[9]) continue;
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
  const sl = used[u], o = sl * 3;
  const count = tab[o + 2];
  if (tn === 10 && count < tC[9]) continue;
  consider(count, tab[o], tab[o + 1], starts[sl], lens[sl]);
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
