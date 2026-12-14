# makefun-word-freq

[![make.fun · u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![rank](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/buatgame343/makefun-word-freq/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
[![reward](https://make.fun/badge/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636/buatgame343/makefun-word-freq/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636?utm_source=github&utm_medium=readme&utm_campaign=u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)

Packed-key Top-10 Word Frequency v5 — key-derived hash + direct counters
to three letters + native tail compare, no string allocation per
occurrence. Fastest top-10 word frequency in Node, standard library only.
A tiny CommonJS trampoline entry (main.ts) loads main.cjs: single byte
scan packing each word's first twelve letters into two integers, direct
counters for one- to three-letter words, a presized stride-4
open-addressing table whose hash comes from the packed keys themselves
(capacity from input size, capped, grows past 70% load), exact native
byte comparison for words over twelve letters, and a fixed-array top-10
by count descending then word ascending (packed keys compare
lexicographically). Reads /input/<id>.in, writes /output/<id>.out.

[make.fun bounty](https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636)
