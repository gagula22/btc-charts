# HANDOFF — btc-charts (for the next agent)

## What this is
Moshe's own free, self-updating crypto charts site, inspired by the category structure of charts.bitbo.io (his Bitbo plan is limited to ~20 views/month). Bitbo's branding, design, text and data were deliberately NOT copied: own design (gold #B8762A, parchment palette, Frank Ruhl Libre + Crimson Pro), own computations from free public data, and our own explanations.
Target: `https://gagula22.github.io/btc-charts/` (repo `gagula22/btc-charts`, public, Pages from `main` / root).

## Requirements Moshe set (2026-11-30)
- At least 50% of Bitbo's ~245 charts → the site has 130 items (120 on the Bitcoin page + 10 on the Altcoins page) in 14 categories, with a sidebar index of categories and sub-items like Bitbo.
- A thorough explanation under every chart (what it is / how it is calculated / how to read it / limits), in Hebrew and English, with a language toggle (localStorage key `btc-charts-lang`, default Hebrew).
- Data must update at least every 30 minutes → the Actions cron runs every 15 minutes (`2,17,32,47 * * * *`); the page re-checks data every 5 minutes; the live BTC price updates in seconds.
- Phase 2 (approved): CoinCodex-inspired altcoin features: per-coin correlations with top/bottom 5 and top-10/top-100 baskets, altcoin coverage (chart, MAs, RSI), market breadth, plus altseason and ETH/BTC. The low-priority technical-signals counter was NOT built.
- Decided for after the first real data check: NUPL (already added), difficulty and fees (already added), and Telegram alerts from GitHub Actions (NOT built yet; needs a bot token as a repo secret).

## v2 (2026-11-30 evening) — reference-site layout, white theme
- Chart layer is now Plotly 2.35.2 (assets/vendor/plotly.min.js) through `assets/plotly-adapter.js`, a small Lightweight-Charts-style API (addLineSeries/addAreaSeries/addHistogramSeries/addCandlestickSeries/addBaselineSeries, setData, update, createPriceLine, setMarkers, priceScale().applyOptions, timeScale().setVisibleRange) so the chart specs in app.js stay unchanged. White theme, box zoom (drag), double-click reset, unified hover, legend inside the plot, log price axis with 1-2-5 ticks, "MVRV = 1"-style labelled reference lines, green/red baseline fills (MVRV, Z-Score, NUPL, PL oscillator).
- Like the reference site, an indicator without its own price line is drawn on the left axis with BTC price (orange, log) on the right; `overlay: false` turns this off (supply, assets, btcgold, ETF charts, priced-in-BTC charts).
- Hash routing (one view at a time): `#` home = metric cards + every category as a grid of thumbnail cards (static mini Plotly, rendered lazily); `#cat-<key>` one category; `#c-<id>` one chart page: title, status line ("price updated Ns ago · data updated Nm ago"), range dropdown (Unlimited/10y/8y/4y/2y/1y/6m/3m), "On Bitbo ↗" link (exact page, from the sitemap; `SRC` map in app.js), favorite (localStorage `btc-charts-favs`, shown in the sidebar and on home), PNG screenshot, full screen, CSV/XLSX/JSON downloads (SheetJS mini, assets/vendor/xlsx.mini.min.js), explanation split into headed sections (paragraph "Label: text" → h2 Label), "more in this category" links. Sidebar shows categories; only the active category expands its charts.
- Exact Bitbo matches: 56 of 120 charts (list in `SRC`). 64 charts have no exact page on Bitbo (Moshe to decide: keep without link / remove / link to the closest page labelled "similar chart").
- Altcoins page: white theme fonts; "On CoinCodex ↗" link per coin (coincodex.com/crypto/<coingecko-id>/price-prediction/) and on the breadth card (coincodex.com/market-overview/). Its charts still use Lightweight Charts.
- Bitbo pages could not be inspected live: Cloudflare blocks automated browsers; the layout follows Moshe's full screenshot of /mvrv/ and the public sitemap.

## Status
- Tested only with synthetic data (Playwright, desktop and mobile, Hebrew and English): all 130 items render, no JS errors; live-price path and offline API mocks are tested. NOT yet run against the real APIs (the build sandbox had no network access to them).
- A preview artifact with sample data exists (separate copy with `assets/preview-shim.js`, a banner and fetch mocks; NOT part of this repo).
- Not yet on GitHub: Moshe uploads it himself, or creates the empty repo and Claude pushes after `add_repo`.

## Files
- `index.html` + `assets/app.js`: Bitcoin page. `specs(d)` holds every chart as `add(category, id, build, opts)`. Factories: `chart({need, price, log, left, from, lines, levels, markers, fmt})`, `vsBtc`, `inBtc`, `corrWith`, `etf`, `metric`. HTML widgets: `monthlyHeat`, `barList`, `dcaCalc`, `roiCalc`, `plCalc`. A card's DOM id is `c-<id>`; its texts come from `TX[id] = {t, d, x}`, each `[he, en]`.
- `alts.html` + `assets/alts.js`: Altcoins page. Data comes straight from `data-api.binance.vision` (ticker/24hr, klines) and CoinGecko (`coins/markets`, `global`). Universe = USDT pairs minus stablecoins, wrapped tokens and leveraged tokens; rank by CoinGecko market cap, falling back to Binance volume. Correlation windows: 7d on 1h candles, 30d on 4h, 90d on 1d. Altseason = % of the top 50 alts beating BTC over 90 days (history from 460 daily candles).
- `assets/i18n.js`: `window.I18N` (UI strings, category names and descriptions, `t()`, `pick()`, `apply()` for `data-t` and `data-th`). `assets/texts-btc-1/2/3.js`: chart texts. `assets/texts-alts.js`: altcoin UI strings and `window.TXA` explanations.
- `scripts/fetch_data.py` (stdlib only): writes `data/<key>.json` = `{"series":[[unix_day, value], ...]}` with one point per line (small git diffs), plus `data/meta.json`. A failing source keeps its previous file. The key `meta` is reserved for meta.json, which is why Meta stock is `meta_stock`.
  - blockchain.com: price, market_cap, mvrv, hash_rate, miners_revenue, supply, difficulty, fees_usd, fees_btc, n_tx, addresses, tx_volume_usd, block_size, cost_per_tx, utxo, nvt, nvts, trade_volume.
  - Yahoo: dxy, spx, gold, mstr, ndx, dji, rut, silver, oil, copper, tnx, vix, eurusd, tlt, aapl, tsla, nvda, msft, amzn, googl, meta_stock, coin, mara, riot, ibit, fbtc, gbtc, arkb, plus dollar volume `<etf>_vol` for the 4 ETFs.
- `.github/workflows/update-data.yml`: every 15 minutes, plus manual runs and runs on push of the script or workflow. Commits `data/` only when it changed.
- `assets/vendor/lightweight-charts.standalone.production.js`: v4.2.3 (v4 API; do not swap in v5 without porting).

## Known risks / next steps
1. First real run: check `data/meta.json`. Yahoo may block GitHub runners; if it does, switch to Stooq or FRED (FRED needs a key as a repo secret). If blockchain.com renamed a chart, the key's `ok` will be false.
2. Possible renames on blockchain.com's side (`utxo-count`, `nvts`, `trade-volume`): verify on the first run.
3. Next: Telegram alerts (thresholds on MVRV, Pi Cycle, NUPL zones, Mayer, weekly RSI) from the workflow using a `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID` secret; then possibly the technical-signals counter on the Altcoins page.

## Group 1 from Bitbo (2026-12-01) — 26 new charts (156 items)
- Charts (id → Bitbo slug, all in `specs()` after `cyclelow`): ma: pitop, pibottom, wma50, wma300, mult90; indicators: temperature, fng, fng100, funding; price: nlb, bearmarkets, roipeaks, dayshigher, dominance, flippening; halving: comparebull; mining: retarget, blocktime; macro: usm2, usm1, fedbs, fedfunds, cpi, mortgage, tetheryoy, tethermom. Texts in `assets/texts-btc-4.js`. "On Bitbo" links also added for mvrvz, boll, difficulty, revenue, ndx.
- New data (Actions, `fetch_data.py`): FRED us_m2, us_m1, fed_bs, fed_funds, cpi, mortgage30 and CoinMetrics eth_cap, usdt_cap, usdc_cap (`fetch_macro`, every 2 h); `fng_hist` (alternative.me, every 2 h); `dom_daily` (today's CMC dominance snapshot appended every run); `retarget` (mempool.space estimate appended every run, first run backfills 30 days; keeps 45 days).
- `btc_dom_seed.json` = weekly BTC.D from TradingView (CRYPTOCAP:BTC.D) since 2014, loaded once; the free CMC plan has no historical global metrics (HTTP 400). Dominance chart = seed interpolated daily + dom_daily; ETH/stablecoin shares = CoinMetrics caps ÷ (BTC cap ÷ BTC.D).
- Funding history is fetched in the browser (`loadFunding`, Binance fapi, paginated from 2022-05) because GitHub's US runners are blocked from fapi.
- Compare Bull Markets: breakout = first close above the previous cycle top (TOPS list), each era scaled to the current era's breakout price; runs until the next breakout (max 1,242 days).
- Known cosmetic: Plotly logs "path d NaN" when every trace on an axis is legend-hidden (also on older charts like btcgold); harmless.

## Bitbo audit (2026-12-01)
- Method: each Bitbo page was loaded in an iframe on charts.bitbo.io and its Plotly `data`/`layout` sampled (trace names, colours, axes, point counts, values at fixed dates); our charts were sampled the same way with Playwright. Notes: /home/claude/test/AUDIT_NOTES.md (sandbox only).
- Data: price + market cap now CoinMetrics daily closes (CM_FIRST in fetch_data.py); blockchain.com averages were 3-10% off Bitbo.
- Updates: GitHub cron never fired for this repo -> workflow is now a self-renewing loop (fetch every 15 min for 22 cycles, then `gh workflow run` starts the next run); cron every 2 h is only a safety net. If data stops: Actions tab -> Update data -> Run workflow.
- Fitted to Bitbo (error): S2F price = e^a·SF^b (463d: a=-1.8273 b=3.0727; 10d: a=-1.8412 b=3.0769; ~6%); Stock to Income = e^1.947·(supply / yearly(issuance+fees) over 1460d)^2.262 (~6%); Rainbow HPR log10 = -18.138+6.1005·log10(days since genesis) (<0.1%); LTPL fit/support/resistance in `LTPL` (exact); MVRV bands = rolling 90d mean/pop-std of MVRV-1 (0.01).
- Known remaining gaps: Bitbo price starts 2009-10-05 (ours 2010-07-18, so the first months of expanding averages differ); Bitbo daily RSI does not match any standard RSI-14 (kept Wilder RSI-14); NVT/NVTS use a different tx-volume source; ETF holdings in BTC, "unspent outputs by year" and the 1927+ S&P chart need data Bitbo does not publish -> our charts there are different.
- y axes now auto-fit to the visible time window on every chart (adapter `yFit`, also after box zoom).

## Look Into Bitcoin set (2026-12-01)
- Style switch (header button, localStorage `btc-charts-style` = bitbo|lib). `applyStyle()` in plotly-adapter.js turns any figure into the LIB look (Archivo/Heebo, horizontal grid only, compact $1k/$1M log ticks, dotted crosshair spikes, legend under the plot, lines ×1.3, "BTC Charts" watermark); `html[data-style=lib] .cp-frame` gives the card frame. Thumbnails keep the default look.
- Log/Linear toggle on chart pages whose main axis is price-like (sets `chart.yType`, applied in `applyStyle`). Sidebar search box (`#nav-search`, `state.navQ`).
- `LIB_SRC` in app.js maps chart id -> exact Look Into Bitcoin page (charts/ and bitcoin-macro/); shown as a second source button next to Bitbo.
- New charts: heat200, pitopbottom, yearhl, profdays (ma/price), gliq (macro), lncap, lnnodes, adrbal (onchain), blocksday, hpvol (mining). Texts in texts-btc-4.js.
- Global M2 data: OECD series on FRED stopped (CN 2018, others 2023), so m2_cn/jp/gb/ez come from TradingView seeds (data/m2_*_seed.json, monthly to 2026-10, loaded via the TradingView MCP). The euro area is extended live from the ECB API; CN/JP/UK need a manual seed refresh (TradingView ECONOMICS:CNM2/JPM2/GBM2) every few months. FX from FRED (DEXUSEU, DEXJPUS, DEXCHUS, DEXUSUK).
- Lightning: mempool.space /api/v1/lightning/statistics/{3y,1y,1m}; history rows have no node_count -> sum of tor/clearnet/unannounced/clearnet_tor. mempool's own stats stopped updating at 2026-08-30.
- Glassnode set (2026-12-01): exbal (CoinMetrics SplyExNtv, key ex_bal) and mcapthermo charts; home cards added: exbal, thermo, heat200, s2f, s2fdef, hashrate (7-day avg), adrbal. Entity-Adjusted Dormancy Flow and Realized Cap HODL Waves need paid on-chain data (coin-age / CDD) and were not added.

## Snapshot page + 3-row dashboard (2026-12-01)
- **`snapshot.html` + `assets/snapshot.js`** (`window.Snap`): "תמונת מצב" for BTC/ETH on 4H, daily and weekly. Everything runs in the browser:
  Binance spot klines (4h×500, 1d×1000, 1w×1000), Binance futures (premiumIndex, fundingRate×100, openInterestHist 1h×30 / 4h×60, globalLongShortAccountRatio, takerlongshortRatio), ETHBTC daily,
  CoinMetrics community API live (FlowInExNtv, FlowOutExNtv, SplyExNtv, CapMVRVCur, CapMrktCurUSD, PriceUSD; CORS works; cached 30 min), site data files (fng_hist, usdt/usdc caps, btc_dom_seed+dom_daily, dxy, M2 of US/EZ/CN/JP/GB + FX), and `LiqHeat.zones(sym,'3d')`.
- Signals score −2..+2 with weights (see `analyze()`): 4H = EMA20/50/200 stack, RSI, MACD, volume, funding now, OI 24h vs price, taker, L/S (contrarian), liquidation magnet, 1-day netflow.
  Daily = MA50/200 + golden/death cross, RSI, MACD, Bollinger, funding 7d, OI 7d, 7d netflow, exchange balance 30d, F&G (contrarian), stablecoins 30d, BTC dominance (BTC, w 0.5) or ETH/BTC vs MA50 (ETH).
  Weekly = Bull Market Support Band, 50W, 200W, weekly RSI, MVRV Z (computed from CM: sample std of market cap since 365 days in), NUPL, halving-cycle phase, global M2 3-month, DXY 3-month.
- Weighted score S∈[−1,1]: ≥0.4 bullish, ≥0.15 leaning bullish, |S|<0.15 neutral. Confidence: high if |S|≥0.35 and ≥75% of non-zero weight agrees, medium if ≥0.15 and ≥60%.
  Levels: pivots + MAs (+ liquidation clusters on 4H), at least ½ ATR from price, 2-ATR projection if none. Invalidation = support (bullish) / resistance (bearish).
- Signal rows link to the matching full chart; for ETH only asset-neutral charts are linked (`NEUTRAL` set). Copy button gives a plain-text summary. Not-advice note is fixed at the bottom.
- **Home dashboard** (`index.html` `#cards` → `#dash`): BTC/ETH switch (localStorage `snap-asset`, shared with the snapshot page) + snapshot pills; row "נגזרים · 4 שעות" (trend dots, funding, OI 24h, L/S·taker, nearest liquidations) + compact liquidation heatmap (`LiqHeat.mount(box, lang, {sym, range, height, compact})`);
  row "מומנטום ו-On-chain · יומי" (7d netflow, exchange balance, stablecoins, daily RSI, dominance/ETH-BTC) + altcoin-season panel (data/altseason.json, bands 75/25 like CoinGlass/Blockchain Center);
  row "מחזור · שבועי (BTC)" = app.js cards: MVRV Z, NUPL, Mayer, 200W, weekly RSI, 200W heatmap, S2F, S2F deflection, thermocap, cycle position (halving card now shows the phase), hash rate, addresses.
  Removed cards (user's decision): MVRV, Pi Cycle, Puell, Power Law deviation. NUPL kept at the user's request. Snap cards refresh every 5 minutes.
- `liqheat.js`: `cluster()` + `zones()` exported; timers are per-mount (`box.dataset.gen`) so the compact dashboard heatmap and the full chart don't stop each other.
- Engine smoke test with mocked APIs: /home/claude/test/snap/t.js (`node t.js`).
- **Update (user request):** the snapshot part of the home dashboard (asset switch, pills, derivatives + momentum rows, heatmap, altseason) sits in `#snap-panel`, **collapsed by default**.
  Clicking the nav link `#nav-snap` ("תמונת מצב") opens it (data is fetched only then), ✕ (`.sp-x`, top-left) closes it and stops the heatmap refresh; `index.html#snap` opens it on load.
  "פתח בחלון חדש ↗" opens snapshot.html in a new tab; Ctrl/middle-click on the nav link also opens the full page. The cycle cards row is always visible (the "regular" view).
- **Update (user request):** the header "סגנון" button was removed; the Bitbo / Look Into Bitcoin switch is now a segmented control (`.cp-style`) in every chart's toolbar (next to Log/Linear). The choice still applies site-wide via localStorage `btc-charts-style`.
- **Update (user request):** side menu — clicking the open category (the orange one) folds/unfolds its chart list in place (`state.navFold`, ▾/◂ marker); any navigation resets it to open.
- **Load speed (2026-12-01):** `assets/boot.js` is the first script in index.html `<head>`: it holds `KEYS` (app.js reads `window.BTC_BOOT.KEYS`) and starts all ~80 data downloads immediately (`data-prefetch="all"`), in parallel with Plotly. Requests use `cache: 'no-cache'` without the old `?t=` minute-bust, so repeat visits only re-validate (304). meta.json no longer blocks the files. Timing marks: `btc-derive0/1`, `btc-specs`, `btc-route`, `btc-cards`, `btc-built` (see `performance.getEntriesByType('mark')`).
- **Liquidation heatmap card** (`data-card="liqcard"`, always visible in the cards row): `LiqHeat.card(el, lang)` draws a canvas mini-heatmap (BTC, 3d model) + the strongest zone above/below; refreshes every 2 min; click → `#c-liqheat`.
- **History trimmed to 2005-01-01** (`HISTORY_FROM` in fetch_data.py `write_series`; existing files trimmed once): FRED/Yahoo series went back to 1927–1971 though no chart starts before 2009. Data payload 9.8 MB → 7.5 MB.
- Measured load (2026-12-01, Brave with extensions): data parse + build ≈ 1 s of CPU after the files arrive (derive ≈ 0.4 s, specs ≈ 0.45 s). JSON parse of all files ≈ 0.25 s.
- **Data loop fix (2026-12-01 12:22):** the loop run froze for ~3 h (no data commits 07:32→10:20 UTC): `git pull --rebase` hit a conflict and stayed mid-rebase, so every later cycle failed silently. Each cycle now does `rebase --abort` + `fetch` + `reset --hard origin/main` before fetching, and push races are replayed with `rebase -X theirs` (our fresh data wins). If the status line on the site says data is hours old, check `gh run list --workflow update-data.yml` first.
- **Main view (user-approved, 2026-12-01 12:36):** always visible: `#snap-strip` (BTC snapshot pills, filled 0.8 s after `load` so it never slows the first paint; click opens the panel) and a main cards row: exchange netflow 7d (`m-nf`), stablecoins 30d (`m-stab`), **Coinbase Premium** (`cbp`: Coinbase BTC-USD vs Binance BTCUSDT, live ticker + 72 h hourly; >+0.05% avg = US demand), liquidation heatmap card, MVRV Z, NUPL, 200W, Mayer, weekly RSI, cycle position.
  Lower row "מדדים נוספים": S2F, S2F deflection, Thermocap, 200W heatmap, addresses. Hash Rate card removed (user). Main cards refresh every 5 min (`startMain`).
- **Snapshot page hover popup (2026-12-01):** hovering the small chart (sparkline cell `td.sn-s`) of a signal row for 150 ms opens `#sn-pop`: a fixed card half the page wide, centred, above or below the row, with a static Plotly chart of that indicator (`popSpec(sig, R, D)`: candles+MAs, RSI 30/70, MACD, volume, funding history, OI vs price, taker/LS, liquidation zones as bars, netflow bars, exchange balance, F&G, stablecoins, dominance or ETH/BTC, MVRV Z history (`D.zHist`), NUPL, weekly price with halvings, global M2, DXY) + its explanation. Leaving the small chart (or scrolling) closes it; `pointer-events: none` so it never steals the hover.
