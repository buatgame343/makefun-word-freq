# makefun-word-freq

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/buatgame343/makefun-word-freq/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/buatgame343/makefun-word-freq/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Packed-key Top-10 Word Frequency v7 — adaptive presize + unrolled
packing + stride-3 table, no string allocation per occurrence. Fastest
top-10 word frequency in Node, standard library only. A tiny CommonJS
trampoline entry (main.ts) loads main.cjs: single byte scan packing each
word's first twelve letters into two integers (unrolled), direct
counters for one- to three-letter words, and a stride-3 open-addressing
table whose hash comes from the packed keys themselves. Capacity is
adaptive: a 4 KiB sample detects distinct-heavy inputs and presizes to
131072 slots to avoid a mid-scan rehash, while prose-like inputs keep a
smaller table; the table grows past 70% load. Exact native byte
comparison for words over twelve letters, and a fixed-array top-10 by
count descending then word ascending (packed keys compare
lexicographically). Reads /input/<id>.in, writes /output/<id>.out.

[make.fun bounty](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
