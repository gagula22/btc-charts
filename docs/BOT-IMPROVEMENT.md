# BOT-IMPROVEMENT.md — the improvement loop of the paper bot

> Moshe 2026-12-16: "the goal is a system that always improves after notes and recommendations; document everything; this is our expectation going forward."
> **Every session that touches the paper bot (`scripts/paper_bot.py`, `intraday_wy.py`, `paper_intraday.py`) must read this file first, and update it after.**

## How the loop works
1. **Every entry carries a "why I entered" text** (`scripts/paper_review.py: why()`): market direction (daily/4H/1H), the Wyckoff setup (event, phase, range) and why entry/stop/targets sit where they do. Shown in the trade card and the live box on `paper.html`.
2. **After every 10 closed trades of an account** `paper_review.update()` (called at the end of each 15-minute run) writes a review into `data/paper/reviews.json`: per-trade plan-conformance check, what worked / failed and why, lessons, suggestions. Shown at the bottom of `paper.html` under **"ניתוח 10 עסקאות אחרונות"**, newest first.
3. **Suggestions are only suggestions.** The bot never changes its own rules. The execution rules (fee 0.05%, slippage 0.03%, risk 2%, stop checked first, an event taken once) stay fixed so results remain comparable. A change needs Moshe's approval.
4. **Decisions are recorded here** (table below): the suggestion, Moshe's decision, the date, the version of the rule, and later the measured result (compare the next review with the one before). Never delete a row; add a new one.
5. `paper_watchdog.py` (every 30 min on GitHub) guards that the bot keeps its rules and does not get stuck.

## What a review checks (all rule-based, same trades = same review)
- Plan conformance per trade: price order stop/entry/targets, reward/risk >= minimum, risk <= 2%, day trades only with daily+4H+1H agreeing and an event that matches the side.
- Outcome per trade: target (worked), breakeven after target 1 (partial), stop quickly (<= 3 candles: early entry / tight stop), stop later (setup broke), time exit (sideways).
- Lessons: event that failed >= 3 times with 0 wins; a side that mostly lost; quick stops; target 1 reached but target 2 not; many time exits; fees > 25% of gross profit.

## Decision log (add a row per suggestion Moshe decides on)
| Date | Account | Suggestion (from review id) | Moshe's decision | Rule change / version | Result after the next review |
|---|---|---|---|---|---|
| 2026-12-16 | all | Start of the loop: two targets (TP1 half at halfway, never closer than 1R; stop to entry after TP1) | approved | rules v1 | measure at first review |
| 2026-12-28 | sos (new) | New account: 4H range breakouts on 55 coins, Bitcoin SMA 89 decides the direction, $5 risk, 2 trades, 50% at 3x and 50% at 20x or 30 days, fixed stop | approved ("יש אישור") | `docs/BOT-SOS.md` v1 | conclusion on the page after 30 closed trades |
| 2026-12-28 | btc-m30 | Let Bitcoin SMA 89 (4H or 1H) decide the direction instead of daily+4H+1H. Study on BTC 30m, 2025-04 to 2026-12: average -0.36R (4H, 626 trades), -0.38R (1H, 553), -0.35R (no filter, 811); about zero before fees, because the median stop is only 0.40% away | no real improvement, so keep the account as it is | no change | the account is expected to keep losing to fees; the new breakout setup on 30m looked better (+0.22R / +0.38R) but only 44 / 62 trades, unproven |

## Lessons already learned (by Claude, any session)
- See `docs/LESSONS.md` for mistakes made while building; this file is for lessons about the bot's *trading behaviour*.
