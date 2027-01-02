# tools — checks for the next agent

| File | What | How |
|---|---|---|
| `snapshot-smoketest.js` | Runs the whole snapshot engine (assets/snapshot.js + liqheat.js) on mocked APIs: every signal, summary, Wyckoff, levels map, track record, popup specs, for BTC and ETH | `node tools/snapshot-smoketest.js` from the repo root. Must end with `OK — engine ran without errors`. Run it after every change to snapshot.js |
| `paper_bot_test.py` | Offline test of the paper-trading bot (incl. two targets, trade charts, watchdog) (scripts/paper_bot.py, intraday_wy.py): sizing, fills, stop/target/tie, expiry, leverage cap, time stop, cooldown, idempotency, stats, the Wyckoff day signals, sticky day orders, thin writes | `python3 tools/paper_bot_test.py` from the repo root. Must end with `OK — paper bot` |
| `track_record_test.py` | Offline test of the engine's track record (scripts/track_record.py): true-horizon scoring, flat band, baseline/edge, GO plans, the "weak" self-correction, e-mail lines and the accuracy page | `python3 tools/track_record_test.py` from the repo root. Must end with `OK — track record`. Run it after every change to analyst.py / track_record.py |
| `test_study.py` | Study, not a test: which of the 15 tests of the stock screen raise the odds, over two years. Results: docs/SCREEN-STUDY.md. Needs Yahoo, so run it on GitHub from a side branch | `python tools/test_study.py` |
| `health_test.py` | Offline test: when a data problem sends an e-mail (check_health.py), and the ETF that changed its symbol (fetch_data.py) | `python3 tools/health_test.py` → `OK — health` |
| `stocks_page_compare.py` | Did a change to stocks.html damage anything that existed? Compares every part with a git ref (default `origin/main`), 1366 and 390 px, also without `stockmarket.json`. TradingView is stubbed | `python3 tools/stocks_page_compare.py [ref]` → `OK — nothing that existed has changed`; a planned change shows as `DIFF` |
| `stocks_example.py` | One HTML file of stocks.html with the data inside, to show Moshe before going live | `python3 tools/stocks_example.py OUT.html [DATA_DIR]` |
| `stock_market_test.py` | Offline test of stock_market.py (market states, runs, trades, yearly high / low) | `python3 tools/stock_market_test.py` → `OK — stock market` |
| `bubbles_stocks_test.py` | Offline test of the stock list of the bubbles page (filters, share classes, fallbacks) | `python3 tools/bubbles_stocks_test.py` → `OK — bubbles stocks` |
| `stock_scan_test.py` | Offline test of the stock screen (scripts/stock_scan.py: last meal, LPS, range, takeover filter, strength against SPY) and of the sector lists (stock_sectors.py: order, places, percent against the yearly high) | `python3 tools/stock_scan_test.py` → `OK — stock scan` |
| `sheet_test.py` | Morning strip: when there is an update, when the e-mail is due, the e-mail text incl. the screened stocks (sheet_fetch.py, morning_mail.py, stock_mail.py) | `python3 tools/sheet_test.py` → `OK — sheet` |
| `morning_kick_test.py` | Which morning workflow the data loop has to start, and how often it may try (morning_kick.py) | `python3 tools/morning_kick_test.py` → `OK — morning kick` |
| `new_highs_test.py` | New highs of the top-100 coins (new_highs.py) | `python3 tools/new_highs_test.py` |
| `build_bundle_test.py` | The combined history files (build_bundle.py): same numbers in Python and JavaScript, later updates, failures in the middle of an update | `python3 tools/build_bundle_test.py` |
| `apps-script/morning-sheet.gs` | Not a test: the Google Apps Script that runs in Moshe's account and returns the sheet as JSON | HANDOFF.md §15.1 |
| `check-all-charts.js` | Opens every chart on the live site and reports charts with no data / no plot / no traces, and JS errors | Paste into the browser console on the live index.html (or Claude in Chrome `javascript_tool`, repeated until `done == of`) |

Other checks used in the sessions (run in the live page through Claude in Chrome):
- **Load timing:** `performance.getEntriesByType('mark')` → `btc-derive0/1`, `btc-specs`, `btc-route`, `btc-cards`, `btc-built`; `BTC_BOOT.t0` / `BTC_BOOT.t1` = data prefetch start/end.
- **Data freshness:** fetch `https://raw.githubusercontent.com/gagula22/btc-charts/main/data/meta.json` → `sources[k].ok`, `.last` (unix day), `updated`.
- **Phone view:** the window cannot be resized from Claude in Chrome (it stays 1920 wide). Replace the page body with `<iframe style="width:390px;height:780px" src="index.html?x">` and inspect `iframe.contentDocument` (widths with `getBoundingClientRect`).
- **Every file:** `node --check assets/<file>.js` before each commit (see the pitfalls in HANDOFF.md).
