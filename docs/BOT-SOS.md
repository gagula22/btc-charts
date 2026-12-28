# BOT-SOS.md — the breakout account (4H, 55 coins) of the paper bot

> Approved by Moshe on 2026-12-28 after seeing an example page. Code: `scripts/paper_sos.py` (engine, watchdog checks, review), `assets/papersos.js` + `papersos.css` (first tab of `paper.html`), state `data/paper/sos.json`.
> **Simulation only.** Runs without Claude: the GitHub loop `update-data.yml` calls `paper_intraday.py` every 15 minutes, which calls `paper_sos.step()`. `paper-watchdog.yml` checks it every 30 minutes.

## The rules, and who decided them
| Rule | Decided by |
|---|---|
| Bitcoin decides: last 5 closed 4H candles above **SMA 89** (never EMA) = longs only; anything else = shorts only; never against Bitcoin | Moshe |
| 100$ start, 5$ risk per trade, at most 2 open trades | Moshe |
| Exits: 50% at 3x the risk, 50% at 20x the risk or after 30 days. The stop never moves | Moshe chose it on 2026-12-28 from the exit study (it replaced his first idea 50/30/20 at 3x/6x/9x) |
| Trading range of 15-21 days, SOS / SOW definition (`RULE` and `find()`): locked before the tests | the study, shown to Moshe |
| Several signals in one candle: larger coin first; no entry later than 2 hours after the close; total size at most 3x the balance; costs like the other accounts | Claude (technical), reported to Moshe |
| Price below Bitcoin's 50-day average is only **recorded** (`ma50`), never blocks | Moshe did not set such a rule. Do not present it as his |

## What the study found (56 coins, 4H candles, 2019-2026)
- Longs with Bitcoin up: 601 trades, 34% won, average +0.72R (+$3.59 per $5). Without the two best months about half of that.
- Shorts with Bitcoin down: 382 trades, 30% won, average -0.03R (-$0.17). **No proven edge**, therefore longs and shorts are always shown separately.
- Two-slot account, last two years: about $270-290 from $100, drawdown about 35% (up to 64% depending on which signals come first).
- Longs while Bitcoin was above SMA 89 but below its 50-day average lost on average.
- Only about 4 of 100 longs reached 20x the risk; most second halves close after 30 days. Many shorts cannot reach 20x at all (the price would be below zero); they close after 30 days.
- The exit plan was picked after looking at many plans, so expect live results to be weaker.

## Verified before launch
- `paper_sos.find()` against the study code on all candles: 1,457 of 1,457 events identical (stop, range, Spring); 3 extra ones are rejected later by the price-too-far rule.
- Replay of two years through `step()`: $290, 87 closed trades, 34% won, drawdown 32%, watchdog clean.
- `tools/paper_bot_test.py` section 26.

## After 30 closed trades
The page writes one of three conclusions (`verdict()`: 90% interval of the average against 0 and against the study). Do not change a rule before that without Moshe; log every decision in `BOT-IMPROVEMENT.md`.
HYPE is not on Binance spot; its candles come from Hyperliquid.
