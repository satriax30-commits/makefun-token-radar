# makefun-token-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/satriax30-commits/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/satriax30-commits/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token Radar (radar-3) ranks every pre-token protocol in a sealed DefiLlama snapshot by what its
launch would be worth, and shows a reader how to farm each one. The implied value of every row is
an expected value: a market cap fitted by least squares on the snapshot's own 128 tokenized
protocols (log10 market cap on log10 TVL and log10 age, plus seven-day growth clipped to
±25% with a validated coefficient of 1.0 — a free fit inverts growth's sign and crowns a
collapsing protocol), times the odds that the protocol ever issues a token, taken from its
(category, age band) peers and shrunk toward the global share. The fit is held out twice
(median miss x3.85 / x3.11) and walk-forward tested (x6.99, shown anyway — the 2025 cohort's
median market cap / TVL is 0.32 against 0.18 pre-2025, a level shift no model fit on pre-2025
data alone can learn), and the starter formula is scored on the same splits for comparison. The
board ranks all 198 rankable pre-token protocols — the 40-protocol watchlist plus 158 below the
floor — sets aside 102 wrapped, staked and bridged products whose token already trades, and keeps
24 live-token protocols apart at the market's own values. The dashboard is a static page with a
ranked board, a detail view for every protocol with its model breakdown and costed seven-step farm
plan, category, chain and watchlist filters, sorting, and a copyable farm plan.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input token-radar-01-kit/input/snapshot.json
```

Node 22 or later, standard library only, no network. The program writes `out/board.json`,
`out/data.js`, `out/dashboard/`, `out/screenshots/` and `out/dossier.json`. Open
`out/dashboard/index.html` in a browser to use the radar.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kssgyf66&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
