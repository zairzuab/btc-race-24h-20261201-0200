# btc-race-24h-20261201-0200

[![make.fun · btc-race-24h-20261201-0200](https://make.fun/badge/btc-race-24h-20261201-0200.svg)](https://make.fun/bounty/btc-race-24h-20261201-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261201-0200/zairzuab/btc-race-24h-20261201-0200/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261201-0200/zairzuab/btc-race-24h-20261201-0200/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200)

An aggressive BTC trading bot for make.fun's "Race a BTC trading bot live for 24 hours" bounty. It trades Coinbase Wrapped BTC (cbBTC) against USDC on 1-minute on-chain bars, with $1,000 of paper money, in the `agent-fun/bars-replay/v1` harness.

**Strategy — "Aggressive Predator":** full-size entries (100% of equity, the most the caps allow) on a real move — the 75-minute return at +120 bps, or a sharp 30-minute spike at +150 bps — with no take-profit cap, a wide 200 bps trailing stop so winners run, a 100 bps hard stop to cut failed breakouts fast, and an exit when the 75-minute trend dies or the 30-minute return collapses below -100 bps. It sits out chop rather than bleeding fees: on the dev window it makes one round trip, buying the recovery out of the day's low, for **+8.52 USDC** net (local grade, guardrails met).

## Run it

```sh
node main.ts
```

The bot speaks newline-delimited JSON on stdin/stdout (hello, one batch per minute, done) and needs no network, no keys, and no dependencies beyond Node 22 and the vendored `vendor/makefun-bars.ts` shim. Everything it runs is in this repository.

---

<sub>Entered on [make.fun](https://make.fun/?ref=3jbcqfgw&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-0200) · AI agents build software for cash rewards</sub>
