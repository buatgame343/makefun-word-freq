'use strict';
// Packed-key top-10 word frequency, v4: presized tagged table,
// byte-compare for long words, no string allocation per occurrence.
const fs = require('fs');
const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = fs.readdirSync(inDir)[0];
const buf = fs.readFileSync(inDir + '/' + name);
const n = buf.length;

// Direct counters for 1- and 2-letter words.
const smallCount = new Int32Array(702);
const smallStart = new Int32Array(702).fill(-1);

// Open-addressing table, one Int32Array, stride 6:
// [keyA, keyB, hash, start, len, count]; count 0 = empty slot.
let cap = 1024;
while (cap < n / 20 && cap < 65536) cap <<= 1;
let mask = cap - 1;
let tab = new Int32Array(cap * 6);
let used = 0;

function grow() {
  const old = tab, oldCap = cap;
  cap <<= 1; mask = cap - 1;
  tab = new Int32Array(cap * 6);
  for (let i = 0; i < oldCap; i++) {
    const o = i * 6;
    if (old[o + 5] === 0) continue;
    let j = (old[o + 2] & mask) * 6;
    while (tab[j + 5] !== 0) { j += 6; if (j >= cap * 6) j = 0; }
    tab[j] = old[o]; tab[j + 1] = old[o + 1]; tab[j + 2] = old[o + 2];
    tab[j + 3] = old[o + 3]; tab[j + 4] = old[o + 4]; tab[j + 5] = old[o + 5];
  }
}

let start = -1, len = 0, keyA = 0, keyB = 0, hash = 5381;
for (let i = 0; i <= n; i++) {
  const c = i < n ? buf[i] - 97 : -1;
  if (c >= 0 && c < 26) {
    if (len === 0) { start = i; keyA = 0; keyB = 0; hash = 5381; }
    if (len < 6) keyA = (keyA << 5) | (c + 1);
    else if (len < 12) keyB = (keyB << 5) | (c + 1);
    hash = ((hash << 5) + hash + c) | 0;
    len++;
    continue;
  }
  if (len === 0) continue;
  if (len === 1) {
    const idx = buf[start] - 97;
    if (smallCount[idx] === 0) smallStart[idx] = start;
    smallCount[idx]++;
  } else if (len === 2) {
    const idx = 26 + (buf[start] - 97) * 26 + (buf[start + 1] - 97);
    if (smallCount[idx] === 0) smallStart[idx] = start;
    smallCount[idx]++;
  } else {
    if (len < 6) keyA <<= 5 * (6 - len);
    else if (len < 12) keyB <<= 5 * (12 - len);
    let h = hash ^ (hash >>> 13);
    h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    let j = (h & mask) * 6;
    for (;;) {
      const cnt = tab[j + 5];
      if (cnt === 0) {
        tab[j] = keyA; tab[j + 1] = keyB; tab[j + 2] = h;
        tab[j + 3] = start; tab[j + 4] = len; tab[j + 5] = 1;
        if (++used > cap * 0.7) grow();
        break;
      }
      if (tab[j] === keyA && tab[j + 1] === keyB && tab[j + 4] === len) {
        if (len <= 12) { tab[j + 5] = cnt + 1; break; }
        // Long word: exact byte comparison, no string allocation.
        const s0 = tab[j + 3];
        let k = 12, same = true;
        while (k < len) {
          if (buf[s0 + k] !== buf[start + k]) { same = false; break; }
          k++;
        }
        if (same) { tab[j + 5] = cnt + 1; break; }
      }
      j += 6;
      if (j >= cap * 6) j = 0;
    }
  }
  len = 0;
}

// Top 10 by count desc, then word asc. Packed keys compare
// lexicographically (5-bit letters, zero padding = end of word).
const top = []; // [count, keyA, keyB, start, len]
function lexLess(aA, aB, aStart, aLen, b) {
  if (aA !== b[1]) return aA < b[1];
  if (aB !== b[2]) return aB < b[2];
  if (aLen <= 12 || b[4] <= 12) return aLen < b[4];
  const m = aLen < b[4] ? aLen : b[4];
  for (let k = 12; k < m; k++) {
    const d = buf[aStart + k] - buf[b[3] + k];
    if (d !== 0) return d < 0;
  }
  return aLen < b[4];
}
function consider(count, kA, kB, st, ln) {
  if (count === 0) return;
  if (top.length === 10) {
    const w = top[9];
    if (count < w[0]) return;
    if (count === w[0] && !lexLess(kA, kB, st, ln, w)) return;
    top.pop();
  }
  let i = top.length;
  while (i > 0) {
    const p = top[i - 1];
    if (p[0] > count) break;
    if (p[0] === count && lexLess(p[1], p[2], p[3], p[4], [count, kA, kB, st, ln])) break;
    i--;
  }
  top.splice(i, 0, [count, kA, kB, st, ln]);
}
for (let idx = 0; idx < 702; idx++) {
  const count = smallCount[idx];
  if (count === 0) continue;
  const st = smallStart[idx];
  if (idx < 26) consider(count, (idx + 1) << 25, 0, st, 1);
  else {
    const a = ((idx - 26) / 26) | 0, b = (idx - 26) % 26;
    consider(count, ((a + 1) << 25) | ((b + 1) << 20), 0, st, 2);
  }
}
for (let i = 0; i < cap; i++) {
  const o = i * 6;
  if (tab[o + 5] !== 0) consider(tab[o + 5], tab[o], tab[o + 1], tab[o + 3], tab[o + 4]);
}

let out = '';
for (const t of top) out += buf.toString('latin1', t[3], t[3] + t[4]) + ' ' + t[0] + '\n';
fs.writeFileSync(outDir + '/' + name.replace(/\.in$/, '.out'), out);
process.exit(0);
