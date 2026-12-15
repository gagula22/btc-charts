# tools — checks for the next agent

| File | What | How |
|---|---|---|
| `snapshot-smoketest.js` | Runs the whole snapshot engine (assets/snapshot.js + liqheat.js) on mocked APIs: every signal, summary, Wyckoff, levels map, track record, popup specs, for BTC and ETH | `node tools/snapshot-smoketest.js` from the repo root. Must end with `OK — engine ran without errors`. Run it after every change to snapshot.js |
| `paper_bot_test.py` | Offline test of the paper-trading bot (incl. two targets, trade charts, watchdog) (scripts/paper_bot.py, intraday_wy.py): sizing, fills, stop/target/tie, expiry, leverage cap, time stop, cooldown, idempotency, stats, the Wyckoff day signals, sticky day orders, thin writes | `python3 tools/paper_bot_test.py` from the repo root. Must end with `OK — paper bot` |
| `track_record_test.py` | Offline test of the engine's track record (scripts/track_record.py): true-horizon scoring, flat band, baseline/edge, GO plans, the "weak" self-correction, e-mail lines and the accuracy page | `python3 tools/track_record_test.py` from the repo root. Must end with `OK — track record`. Run it after every change to analyst.py / track_record.py |
| `check-all-charts.js` | Opens every chart on the live site and reports charts with no data / no plot / no traces, and JS errors | Paste into the browser console on the live index.html (or Claude in Chrome `javascript_tool`, repeated until `done == of`) |

Other checks used in the sessions (run in the live page through Claude in Chrome):
- **Load timing:** `performance.getEntriesByType('mark')` → `btc-derive0/1`, `btc-specs`, `btc-route`, `btc-cards`, `btc-built`; `BTC_BOOT.t0` / `BTC_BOOT.t1` = data prefetch start/end.
- **Data freshness:** fetch `https://raw.githubusercontent.com/gagula22/btc-charts/main/data/meta.json` → `sources[k].ok`, `.last` (unix day), `updated`.
- **Phone view:** the window cannot be resized from Claude in Chrome (it stays 1920 wide). Replace the page body with `<iframe style="width:390px;height:780px" src="index.html?x">` and inspect `iframe.contentDocument` (widths with `getBoundingClientRect`).
- **Every file:** `node --check assets/<file>.js` before each commit (see the pitfalls in HANDOFF.md).
