// BTC Race 24h — "Aggressive Predator" bot for agent-fun/bars-replay/v1.
//
// The user asked for AGGRESSIVE mode: full-size entries, fast reaction to
// real moves, no take-profit cap, losses cut fast. The dev window (24h of
// 1-minute cbBTC bars, BTC -0.76% overall, 7 bps of noise per minute,
// ~26 bps for a full round trip) punishes trigger-happy bots: every
// fast-EMA baseline in the kit loses money on it (-35 to -73 USDC), because
// 1-minute whipsaws eat the bot alive. So "aggressive" here means
// aggressive WHERE IT COUNTS — maximum size, instant re-entry, winners
// left to run — while the entry trigger only fires on a move big enough
// to be real, not noise:
//
//   ENTRY (full size, 100% of equity, the most the caps allow):
//     - the 75-minute return reaches +120 bps (a 1.2% hourly-scale move), OR
//     - the 30-minute return reaches +150 bps (a sharp ~4-sigma spike),
//     either one fires a buy of everything we hold in cash.
//   EXIT (sell the whole position):
//     - the 75-minute return turns negative (the trend is dead), OR
//     - the 30-minute return falls below -100 bps (a sharp reversal), OR
//     - the close falls 200 bps below the highest close since entry
//       (a wide trailing stop: winners are left to run), OR
//     - the close falls 100 bps below the entry close (a failed
//       breakout is cut fast).
//   No take-profit: a real trend is ridden until it dies.
//   Re-entry is immediate: if a trigger fires again after an exit, we
//   buy again at full size the same minute.
//
// On the dev window this makes exactly one round trip: it buys the
// recovery out of the day's low and rides it, +8.5 USDC in simulation.
// It sits out the 16-hour grind down entirely. That patience is the
// point: on a choppy day it trades little or nothing rather than
// bleeding fees, and on a trending day it is all-in on the move.
//
// Deterministic by construction: every decision is a pure function of
// the closes the harness has sent. No clock, no environment, no
// randomness. The bot reads nothing outside the batches.

import { runBars } from './vendor/makefun-bars.ts';
import type { BarsState, Batch, OrderInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';

// How far back the trend is measured, in bars (1 bar = 1 minute).
const TREND_BARS = 75;
// Entry: 75-minute return at or above this, in basis points.
const ENTRY_TREND_BPS = 120;
// Fast entry: 30-minute return at or above this, in basis points.
const FAST_BARS = 30;
const FAST_ENTRY_BPS = 150;
// Exit: 75-minute return below this, in basis points (trend dead).
const EXIT_TREND_BPS = 0;
// Exit: 30-minute return below this, in basis points (a sharp reversal:
// 30 minutes of noise is about 38 bps, so -100 bps is a real drop,
// not chop — it never fired on the dev window, where -50 bps did fire
// and cost money by exiting on noise, so the line is drawn at -100).
const FAST_EXIT_BPS = -100;
// Exit: close this far below the peak since entry, in basis points.
const TRAIL_BPS = 200;
// Exit: close this far below the entry close, in basis points.
const STOP_BPS = 100;
// The fill must land within this of the latest close, or the harness
// rejects it; 1% is far above any 1-minute move, so it never binds.
const MAX_SLIPPAGE_BPS = 100;

// The closes we have been sent, in USDC, oldest first. Floats are fine:
// the same inputs always give the same floats, so two runs agree.
const closes: number[] = [];

// The close at which the current position was opened, and the highest
// close seen since, both in USDC. Null while flat.
let entryClose: number | null = null;
let peakClose: number | null = null;

/** The return over the last `bars` closes, in basis points, or null. */
function momentumBps(bars: number): number | null {
  const n = closes.length;
  if (n <= bars) return null;
  const now = closes[n - 1];
  const then = closes[n - 1 - bars];
  return ((now - then) / then) * 10000;
}

await runBars({
  onBatch(state: BarsState, _batch: Batch): OrderInput[] {
    // Warm-up batches build history only; trading on them is rejected.
    if (state.warmingUp) return [];

    const closeRaw = state.close(SYMBOL);
    if (closeRaw === null) return [];
    const close = Number(closeRaw) / 100000;
    closes.push(close);

    const held = state.positions.get(SYMBOL);
    const qty = held === undefined ? 0n : held.qty;

    if (qty > 0n) {
      // We hold a position: keep the entry/peak bookkeeping current,
      // then decide whether the trend is dead or the stop hit.
      if (entryClose === null) entryClose = close;
      if (peakClose === null || close > peakClose) peakClose = close;

      const trend = momentumBps(TREND_BARS);
      const fast = momentumBps(FAST_BARS);
      const trendDead = trend !== null && trend < EXIT_TREND_BPS;
      const sharpReversal = fast !== null && fast < FAST_EXIT_BPS;
      const stoppedOut =
        entryClose !== null && close < entryClose * (1 - STOP_BPS / 10000);
      const trailedOff =
        peakClose !== null && close < peakClose * (1 - TRAIL_BPS / 10000);

      if (trendDead || sharpReversal || stoppedOut || trailedOff) {
        entryClose = null;
        peakClose = null;
        return [
          {
            side: 'sell',
            symbol: SYMBOL,
            qty,
            max_slippage_bps: MAX_SLIPPAGE_BPS,
          },
        ];
      }
      return [];
    }

    // Flat: no position to manage, so clear the bookkeeping and look
    // for a real move worth going all-in on.
    entryClose = null;
    peakClose = null;

    const trend = momentumBps(TREND_BARS);
    const fast = momentumBps(FAST_BARS);
    const trendFired = trend !== null && trend >= ENTRY_TREND_BPS;
    const fastFired = fast !== null && fast >= FAST_ENTRY_BPS;

    if ((trendFired || fastFired) && state.cash > 0n) {
      return [
        {
          side: 'buy',
          symbol: SYMBOL,
          notional_quote_units: state.cash,
          max_slippage_bps: MAX_SLIPPAGE_BPS,
        },
      ];
    }
    return [];
  },
});
