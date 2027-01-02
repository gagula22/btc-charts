# btc-charts — build history (detailed, dated notes)

> The current state, architecture and open tasks are in [`../HANDOFF.md`](../HANDOFF.md). This file keeps the detailed notes written while each part was built; older sections may describe things that were later changed (e.g. Lightning was removed, the header style button moved into the charts).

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
- **"מינוף בשוק" card** (`data-sn="lev"`, main row, `paintLev()`): leverage ratio = OI in BTC (Binance `/fapi/v1/openInterest` + Bybit v5 `open-interest` 1d×90 using `singleOpenInterest` + OKX `public/open-interest` oiCcy) ÷ CoinMetrics BTC exchange balance; percentile vs 90 days (Bybit history exact, Binance 30 days exact, older Binance and all OKX history scaled from Bybit; OKX history endpoint blocks CORS).
  Crowding needle −100..+100 = 0.4·funding ((f−0.01%)/0.03%) + 0.3·account L/S ratio + 0.3·top-trader position ratio (each vs its 30-day mean, ±2σ). >33 = crowded longs, <−33 = crowded shorts.
- **Coinbase Premium and leverage as full charts** (indicators category): `cbprem` (`Snap.mountCbp`: hourly 12 days or daily 300 days, bars + average + price) and `leverage` (`Snap.mountLev`: leverage ratio + price, OI per exchange stacked, account / top-trader L/S, funding). Texts in texts-btc-4.js; source buttons go to CryptoQuant (EXT_SRC). Their home cards (and m-nf / m-stab) now open the chart and show the hover explanation (`data-tip-id`).
- **Update (user request):** the header link "תמונת מצב" was removed from index.html (the always-visible snapshot strip with "כל הפרטים ›" replaces it). alts.html keeps its link to snapshot.html. snapshot.js handles a missing `#nav-snap`.
- **Stablecoin card (`m-stab`) detail:** money in/out over 30 days ($), in/out bar (±5% = full), total before → after, USDT and USDC change each, 7-day change ("flow has paused" when <10% of the 30-day move), 90-day change, SSR (BTC market cap ÷ USDT+USDC; weekly rank in the last year: low SSR = high buying power) and a one-line meaning.
- **Snapshot page double-click (user request):** double-click on an indicator's name (`td.sn-n`) opens its full chart on the site (`data-link`; OI/taker/LS → `leverage`); when there is no matching site chart (4H-only indicators, most ETH ones) it opens `#sn-big`, a full-screen interactive view of the same chart (✕, Esc or outside click closes). Single click no longer navigates.
- **Expanded live cards (user request 13:15–13:19):** leverage (percentile bar, OI total / 1d / 7d / per exchange with share, funding meaning, accounts and top traders vs their 30-day average, one-line meaning), Coinbase Premium (gap in $, buy/sell bar, 24h and 7-day averages + trend, positive hours, US session open/closed, both prices, meaning), liquidation card (top 3 zones above/below with distance and $, above-vs-below bar, "magnet" sentence), exchange netflow (7d in $, bar vs normal = 7-day net / σ of 90 days, last day, 30 days, in vs out, outflow days, exchange balance, meaning).
  Live refresh: Coinbase Premium, leverage and liquidation card every 60 s (each shows "● עודכן HH:MM:SS"); snapshot strip / netflow / stablecoins every 5 min (CoinMetrics is daily). Snapshot full-screen view (`#sn-big`) now uses a fixed-size `newPlot` (the responsive Plotly inside the overlay froze the tab).
- **Sentiment tile hover (user request):** hovering "סנטימנט ביטקוין" shows its explanation plus the 9 signals with ✓/✗ and their current values (`state.sentList`, built in `updateSentiment`). Name and signals unchanged at the user's request.
- **Lightning removed (user, 2026-12-01):** mempool.space Lightning statistics stopped at 2026-08-25 and 1ML blocks browser access, so lncap/lnnodes charts, texts, `update_lightning`, the `lightning` key and data/lightning.json were deleted.
- **Late-data note:** chart status line shows `LAGGED[id]` (usm2, usm1, gliq, cpi): "נתון M2 חודשי, מתפרסם באיחור של חודש-חודשיים".
- **Phones:** ≤760px the snapshot table becomes one card per signal (name / value / score, explanation, full-width small chart; tapping the small chart opens the full-screen view on touch devices).
- **Main view BTC/ETH (item 7):** a BTC/ETH switch in `#snap-strip` (localStorage `main-asset`, `setMainAsset`). With ETH: strip = ETH snapshot, netflow = ETH (CoinMetrics), leverage = ETH OI on Binance/Bybit/OKX ÷ ETH exchange balance, Coinbase Premium = ETH-USD vs ETHUSDT, liquidation card = ETHUSDT (`el.dataset.sym`), and MVRV Z / NUPL / 200W / Mayer / weekly RSI cards show ETH (`paintEthCards`; app.js `setCard` skips `ETH_OWNED` keys while `window.__cardAsset === 'ETH'`, and their click opens snapshot.html?a=ETH). Cycle position and the lower row stay BTC (badges show the asset).
- **Top ticker (user request):** after USD/ILS it now shows S&P 500, Dow Jones, NASDAQ (Composite), gold, silver, copper, platinum and palladium (`METALS` in ticker.js) from the Yahoo files saved every 15 min (platinum `PL=F` and palladium `PA=F` added to `YAHOO`); change = vs previous daily close, sparkline = last 8 daily points; click opens TradingView. The ticker is now on snapshot.html too.
- **Snapshot additions (items 2–5):**
  - **Wyckoff** (`wyckoff(c)`, signal `wyck`, weight 1.5 on 4H and daily): trading range = high/low of the 50 bars before the last 6; context from the 50 bars before it (accumulation / distribution / re-…); events in the last 6 bars: Spring (low under range, close back in), Upthrust/UTAD, SOS / SOW (close outside on volume >1.4× avg), LPS / LPSY (retest after SOS/SOW); otherwise phase B (inside) or E (outside). Popup draws the range box and the event.
  - **Levels map** (`levelMap`): pivots, the timeframe's MAs, liquidation zones (4H), Bollinger (daily), previous day/week high-low, Wyckoff range edges, round numbers; merged within 0.4 ATR; strength = number of distinct sources (round number = 0.5).
  - **Track record** (`trackRecord`): the technical part (MA stack ×2, RSI ×1, MACD ×1.5) recomputed bar by bar; forward horizon 6 bars (4H) / 7 days / 4 weeks; shows hit rate when bullish / bearish vs the baseline. Plus a live log in localStorage `snap-log-v1` (verdicts per run, checked after the horizon).
  - **Trade calculator** (`calcHTML` / `hookCalcs`): side, account, risk %, entry, stop (invalidation), targets (resistances/supports) → risk $, size, value, leverage, stop %, R:R; account and risk saved in localStorage `snap-calc`.
- **Alerts (item 1):** 🔔 button in the home snapshot strip and the snapshot page toolbar opens a panel (localStorage `alerts-cfg-v1`): direction change per timeframe, price crossing the invalidation, extreme funding (>0.05% / <−0.03%), leverage ≥95th percentile of 90 days, crowding |x|>50, Coinbase Premium 24h avg crossing ±0.1%, MVRV Z < 0. `alCheck` stores the last state of each condition (`alerts-state-v1`) and fires only on a change: in-page toast + optional beep + system Notification (after permission). Works while a tab with the site is open (also in the background: the main timers no longer pause when hidden; the snapshot page refreshes itself every 5 min, keeping open sections and scroll). Telegram would need the user's own bot token as a GitHub secret.
- **Alert log + header bell (user, 14:38):** every alert is written to localStorage `alerts-log-v1` (title, body, "what it means", where on the site + link), whether or not pop-ups are on. A 🔔 button next to the English button (`.hdr-bell`, on index, snapshot and alts — alts now loads snapshot.js) appears once there is an alert, with a red unread badge; clicking lists the alerts newest first and marks them read. Each alert has ✕ and a checkbox ("מחק את המסומנות", "סמן הכל", "נקה הכל"); the log keeps at most 30 alerts and drops alerts older than 14 days.
  **Cycle alerts** (Look Into Bitcoin style, free here): app.js `updateCards` sends values once a minute to `SiteAlerts.cycle`: 200W heatmap (+7% / +14% monthly, leaving overbought, price within 2% of the 200W MA), 2-Year MA multiplier (under the MA / above 5×), Pi Cycle cross, Puell (<0.5 / >4), NUPL zone changes, BTC MVRV Z (<0 / >7), Fear & Greed (<20 / >80), Hash Ribbons (30d vs 60d hash-rate MA), Rainbow (Bitbo power-law bands, Q constants copied from the rainbow chart). LIB itself: 27–39 chart alerts by e-mail for $29/$99 a month.
- **CSS clash fixed:** the track-record grid uses `.trk-grid` (`.tr-grid` belongs to the treasuries chart; reusing it broke that layout).

- **Handoff restructured (2026-12-01 15:40):** HANDOFF.md rewritten as the master document; these notes moved to docs/HISTORY.md; tools/ added (snapshot-smoketest.js, check-all-charts.js); README rewritten; alts.js / i18n.js cache versions bumped to 94 (the previous bump had been skipped).

## 2026-12-01 — Electric Floor Cost
Added the Electric Floor Cost chart (mining), dashboard card and bell alert. See HANDOFF.md §14 item 15.

## 2026-12-01 — Bubbles page + clearer bias alerts
See HANDOFF.md §14 items 16–17.

## 2026-12-01 evening — Bubbles round 2, Hebrew news
- Bubbles spread over the full area with drift; Bybit fallback + chart source; stocks 1–1000 with industries, 4H, profiles; 19-currency picker; per-tab watchlists with an asset picker; instant start on phones.
- News headlines and snippets in simple Hebrew via Google Gemini (GitHub Models failed: answered "OK"); articles open via Google Translate in Hebrew mode.
- Alert body line: price move since the previous check, score from → to with its band, confidence in words.

## 2026-12-01 23:15 — Bubbles compared with the original
Trending rebuilt (data/trending.json); bubble look, fonts and header matched; settings sub-pages; news chips with sparklines. See HANDOFF §14 items 20–21.

## 2026-12-02 — Risk model (ITC-inspired)
Summary / price / on-chain risk 0–1, time in bands, log regression, STBR, risk table for 28 assets, card + alert. See HANDOFF §14 item 22.

## 2026-12-02 — Live risk + FRED macro
Risk values follow the live price; 18 FRED macro indicators with live boxes, macro board and card. See HANDOFF §14 items 22–23.

## 2026-12-02 — Cycles category
ROI from cycle lows, 4-year cycle years, days since a 30% fall, total crypto cap vs trend, correlation table. See HANDOFF §14 item 24.

## 2026-12-15 — CLAUDE.md + the engine's track record
CLAUDE.md (standing rules, plan-first, a "definition of done" table of checks, lessons log). scripts/track_record.py scores every logged conclusion against the real price at its horizon (Binance hourly), with a flat band, a baseline/edge, GO-plan outcomes and a self-correction (a weak daily layer lowers the confidence one step). Page alerts/accuracy.html, summary data/alerts/track.json, test tools/track_record_test.py. See HANDOFF §00 (15.12).


## Paper-trading bot (2026-12-15/16)
Moshe asked for a paper-trading bot (100$ start, 2% risk per trade) built autonomously, then (16.12) to trade by the Wyckoff plan, with the 4H GO verdict plus GO verdicts on 30m and 15m, i.e. also day trading, not only swings.
- `scripts/paper_bot.py` (accounts btc / btc-m30 / btc-m15, state in `data/paper/*.json`), `scripts/intraday_wy.py` (Python port of the site's `wyckoff()` + the day plans), `scripts/paper_intraday.py` (runs in the 15-minute data loop of `update-data.yml`), hook in `alerts_run.py` for the swing account and the e-mail block, page `paper.html` + `assets/paper.js`, nav key `navPaper`, home card in snapshot.js (`paintPaper`).
- Rules: see the module docstrings and HANDOFF §00. A candle touching stop and target counts as a stop; only the stop counts in the fill candle; fees 0.05%/side, slippage 0.03% on market-type fills; funding ignored.
- Verified offline only (Binance is blocked in the build sandbox): `tools/paper_bot_test.py`, screenshots of paper.html with synthetic data in a temp copy. The first real state is created by the first run after deployment.

### 2026-12-16 — two targets, real-candle trade charts, watchdog
- Paper bot: tp1 (halfway, never closer than 1R) closes 50% and moves the stop to entry; tp2 = plan target. State keeps `legs`, `tp1_hit`, `dirs`, `rng`, `ev_t`.
- `scripts/paper_chart.py`: Binance-style light SVG from REAL Binance candles (plan chart when the order is placed, exit chart when closed) in `data/paper/charts/`.
- All three accounts step from the 15-minute loop (`paper_intraday.py`); `alerts_run.py` only runs it as an hourly backup when stale.
- `scripts/paper_watchdog.py` + `paper-watchdog.yml` (every 30 min on GitHub): staleness, stuck orders/positions, stopped data loop (restarted by dispatch), rule drift (risk, leverage, 3-direction rule, geometry, min R/R, overlaps, money balance, pinned fee/slip/risk).
- 2026-12-16 (later): `paper_review.py` — 'why I entered' text per trade; rule-based review after every 10 closed trades into `data/paper/reviews.json`, shown at the bottom of paper.html; `docs/BOT-IMPROVEMENT.md` is the decision log every session must read/update.
- 2026-12-16 (video digests): summaries requested by link (all four CryptoHyper ones) had no publish date — those videos are not in the channel RSS feeds, and the oEmbed fallback has no date, so the list showed "CryptoHyper ·" with nothing. `video_digest.py`: `published_date(vid)` reads publishDate/uploadDate/datePublished from the public watch page; used for requested videos; `backfill_dates(st)` runs at the start of every channel check and fills summaries saved without a date (state → list order and date, plus the "פורסם" line in the summary page itself). Date source order: the followed channels' RSS feeds first (exact), then the watch page (with consent cookie — the first run on Actions got no date from it). Tested offline with a mocked page (4 filled, list rows and page meta correct).
- 2026-12-16 (video digests, cont.): the first Actions run already filled all four CryptoHyper dates (28.11, 30.11, 08.12, 12.12 — list rows and "פורסם" lines). Added a last-resort source for future link requests: `search_dates()` — one Gemini + Google Search call, kept only for a real date between 2005 and today and not after the summary was made; used only when the RSS feed and the watch page both fail.
- 2026-12-16 (new highs, Moshe approved plan + option A): `scripts/new_highs.py` (every 15 min in update-data.yml) checks the top-100 coins (CoinGecko rank, USDT pair on Binance spot, no stablecoins / wrapped / gold tokens) for a new 1M (30d) / 3M (91d) / 6M (182d) / 52W (365d) / all-time high on today's UTC daily candle; ALL criteria a coin meets are listed; a window needs full history; ATH from CoinGecko with the previous ATH remembered in `ath_mem`; events `SYM|crit|day` written once; after the close each event gets `close_state` held/failed (Wyckoff: SOS vs possible UT); relative volume time-of-day adjusted. Output `data/newhighs.json`. Browser: `assets/newhighs.js` (home strip "🚀 שיאים חדשים היום" at the top of index.html; alts.html section #newhighs with today's table, last 7 days + close check, "what it says now", closed explanation); bell in snapshot.js `checkNewHighs()` — pop-up only when the batch has 52W/ATH, otherwise logged quietly; settings item `newhighs`. 07:00 mail: `newhighs_md()` in alerts_run.py adds one line with the last 24 h's coins and all their criteria. Test: `tools/new_highs_test.py` (OK — new highs).
- 2026-12-21 (new highs): close check now also fetches candles for event coins that dropped out of the top 100 (EGLD's 20.12 event stayed without a close state).

### 2026-12-21 — "בוקר טוב, מניות חמות" strip
- Moshe is only a VIEWER of the sheet ("Alchemists Watchlist new"), so a screenshot by GitHub is impossible (not signed in to Google). Solution: `tools/apps-script/morning-sheet.gs` (web app in HIS Google account, read-only) returns the tab as JSON; `scripts/sheet_fetch.py` + `.github/workflows/morning-sheet.yml` (crons 03:25 and 04:25 UTC = ~06:25 Israel) store it in `data/morning/sheet.json`; `assets/morning.js` draws the table (text, colors, merges, widths) in a strip at the top of index.html. Web-app URL goes in `data/morning/config.json`.
- 2026-12-21 (late) — Morning strip live: Apps Script web app authorized (needs full `spreadsheets` scope; readonly fails on openById; doGet swallows errors so run `authorize()` in the editor to force consent). Real data status ok. morning.js trims trailing checkbox-only rows (v=4).
- 2026-12-21 (late) — Morning strip folded by default, +3 rows, wide centred message, "no update today", daily e-mail with picture and sheet link (scripts/morning_mail.py, tools/sheet_test.py).

### 2026-12-21 — "מניות אחרי סריקה" button in the morning strip
- `scripts/stock_scan.py` + `.github/workflows/stock-scan.yml` (manual run only until Moshe approves a daily schedule and e-mail) rebuild his Finviz screen "gagula1" with Yahoo data, test every candidate against the Book 1 rules (shakeout, LPS, range, weekly/monthly, earnings) and write `data/stockscan.json` (results only, no raw candles). `assets/stockscan.js` / `.css`: button in the strip (made in `morning.js`) and the folded report; charts are TradingView's Advanced Chart widget. Finviz is blocked for Claude; TradingView and StockCharts terms do not allow automated chart capture, hence the widget. Test: `python3 tools/stock_scan_test.py`.
- 2026-12-22 (stock scan): a date next to every test (`when` in `data/stockscan.json`), all report dates as DD.MM.YY.
- 2026-12-22 (stock scan, method pass): Moshe asked to re-read Book 1 and tighten the entry. The tests now follow the UPDATED long checklist: last meal = breakout attempt + a fall bigger than the previous ones (breaking the old low is not required, lesson 8.5), return to the same high, first LPS, 2-5 quiet days, each step weaker, range of 20+ candles and narrower than the one before, within 20% of the yearly high, weekly/monthly at the start of an up move, near the range, no report within a week. Quality points (7) only rank. Added sector, strength against SPY (1 month, 3 months, during SPY's last dip), 3R target and the gap rule. Screen: conditions measured from daily closes; Cboe listings added; shells and preferred shares out.
- 2026-12-22 (stock scan): daily schedule approved by Moshe (Tue-Sat, 02:37 UTC + a retry at 03:37); e-mail postponed at his request. Screen compared with his real Finviz list (367 tickers): 362 match; missing HAFN, IRDM, MDA, SLDE, TASK (Yahoo history differs or is short), extra BIP, TRVG. `EXPLAIN` input of the workflow prints why a symbol is or is not in the report. All watch stocks are in the report (8 open, the rest folded). TradingView widget locale is `en`: the Hebrew one mixed up the date under the crosshair.
- 2026-12-22 (stock scan): button renamed "מניות אחרי סינון"; the report is now a second part of the existing 06:30 morning e-mail (`scripts/stock_mail.py`), tables with links to live charts, no pictures.
- 2026-12-22 (stock scan): link to finviz.com (new tab) at the top of the opened panel.
- 2026-12-22 (morning): GitHub skipped the crons of the stock scan and the morning e-mail. The data loop now starts both when they are missing (`scripts/morning_kick.py`, test `tools/morning_kick_test.py`).
- 2026-12-22 (morning strip): two separate status lines, one for the sheet (checked / last changed) and one for the screened stocks (updated / closing day). The single old line looked as if both were from yesterday.

### 2026-12-22 — new page "📈 מניות" (`stocks.html`), stocks by sector
- Moshe compared three sample versions and chose the one with TradingView's prices. 11 sectors (last day / week / month / 3 months, against SPY), a list per sector, order by market value / day change / year / distance from the high / A–Z, search, ⭐ for stocks of the daily screen, chart inside the page.
- Lists: `scripts/stock_sectors.py` → `data/stocksectors.json`, run by `stock-scan.yml` after the scan. It stores only symbols, names and places (ranks), no prices: Yahoo limits redistribution. Prices: TradingView Market Data widget; charts: Advanced Chart widget. The Hebrew column help sits in transparent buttons over the widget's headings (columns are 75px wide, measured on Moshe's screen) and in a row above the table.
- Menu item in all pages (`navStocks`), button in the morning strip.
- Same day: a column "מול השיא השנתי" beside the TradingView table (percent of the last close against the high of the year before the last session; plus = breakout). It is our own column (a widget cannot take one), aligned by 54px heading / 36px rows, and repeats the symbol. On narrow screens the number is inside the stock name.
- Same day: sortable headings (Name, Change, Chg%, 52-week high) are red with an arrow; the last click, or the button "↺ ברירת מחדל", returns to market value.
- Same day: the row height of our column fixed to match the widget at any browser zoom (measured on Moshe's screenshot at 110%: 3px drift over 14 rows).

### 2026-12-22 (09:30) — documentation pass
- Asked by Moshe, so that a new agent can continue. HANDOFF.md: new §00 (state, what to check first, what is open), §15 (everything about stocks), new rows in §2, §3, §5, §11, §13 and pitfalls 16–20. CLAUDE.md: stock rules, tests and a lesson. README.md, tools/README.md, data/README.md brought up to date. Found on the way and not fixed: the bubbles page has fallen back to 149 stocks since about 17.12 (HANDOFF §13, row 17).

## Bubbles page: full stock list again (2026-12-22)
- Since 17.12 Nasdaq's screener timed out from GitHub and the page fell to a fixed list of 149 stocks without market cap or sector. Moshe approved moving the list to Yahoo.
- `scripts/fetch_bubbles.py`: `stock_list()` = Yahoo's screener (6 pages of 250, yfinance installed on first use) → Nasdaq → previous list → fixed list. `one_per_company()` prefers the share class already known (BRK-B, not BRK-A). A short emergency list no longer deletes cached charts and texts. After 3 Nasdaq profile failures the cycle moves on.
- `data/stocks-meta.json` (new): name, sector, industry, country from the last good Nasdaq file. `data/stocks-profile.json` restored from git (994 texts).
- `scripts/check_health.py`: alert issue under 800 stocks. Test: `tools/bubbles_stocks_test.py`.
- Trial on GitHub (branch `bubbles-trial`, never merge): 999 stocks, 53 seconds.

## Stocks page: market line, watch list by sector, look-back (2026-12-22)
- Approved by Moshe after four HTML examples, as additions only. New: `scripts/stock_market.py`, `stock-market.yml`, `assets/stockmarket.js/.css`, `tools/stock_market_test.py`. Small hooks in `assets/stocks.js` (`window.SX`).
- Averages 50 / 150 / 200 and the yearly high / low open the list of stocks behind the number. Wording rewritten after he did not understand the first version.
- Old and new page compared with Playwright (tiles, panel, sorting, search, chart, menu): identical, also without the new data file.
- Same day, asked by Moshe: third line and list, stocks that passed the yearly high in the last two weeks and still close above it, with the day and the time since (`held()` in stock_market.py).
- 13:00, approved by Moshe after an example: the breadth chart was replaced by the two-week yearly-high part (bars by date, days closed above the high), and sessions in a row above each average were added (median under each bar, a column in each list; `streak()`).
- Afternoon, approved after an example: parts 4–7 of the research (stocks that held up while SPY fell, commodities, stock card with a position calculator, industries inside a sector). New data file `stockcards.json`. Old and new page compared again: identical apart from the card above each chart.
- 15:30, approved after an example: 12th tile "commodities" next to the sectors, 12 commodities with their related stocks. The study of the 15 tests is in docs/SCREEN-STUDY.md (screen unchanged).

## Documentation pass (2026-12-22, 16:00)
- Asked by Moshe. HANDOFF.md: §00 rewritten (state, first checks on 23.12, what waits for him), §15.5 corrected (16 minutes, 12 commodities), new §15.6 (trial branches, example file, comparison with the live page, side branches, the proposed check of the lecturer's trades).
- The two helpers used today were saved: `tools/stocks_page_compare.py`, `tools/stocks_example.py`.

## Data alerts: no more e-mail flood (2026-12-22, evening)
- Moshe got 71 e-mails in a week from issue #47: every change of the list of failing sources was a comment. Now: one new issue, only for a serious lasting problem, at most once a week (`check_health.serious`). Issue #47 stays open and silent (closing it would send one more e-mail).
- Causes: short failures of FRED / Yahoo that recovered alone; `mx_house` limit too short (105 → 125 days); ARKB became TBIT on 15.12 (`RENAMED` in fetch_data.py keeps our old days and adds the new symbol's); blockchain.com publishes no new `tx_volume_usd` / `utxo` since 8–9.12 (no free replacement).

## A reliable second source for UTXO count and transfer volume; ARKB shown as TBIT (2026-12-22, 21:00)
- Asked by Moshe. Probed from GitHub (branch `source-trial`, never merge): CoinMetrics community answers 403 for both, blockchain.info/stats was stuck too, its charts API returned 502/503 at times. bitview.space (open source, whole chain) and mempool.space work.
- `utxo`: both agree to the unit; ratio to blockchain.com constant. `tx_volume_usd`: only an estimate is possible, from P2SH transfer volume (best of 106 series in a back test); labelled on the four charts that use it.
- `with_fallback()` now also goes on when blockchain.com is down, and completed days are never lost (all FRESH_FALLBACK series). Limits in check_health.py back to 3 days. The late note no longer says "an alert was sent".

## Empty stock report fixed (2026-12-23, morning)
- The 05:14 scan ran and the mail went out at 06:31, but with 0 of 338 stocks checked: overnight Yahoo's last daily candle has no close. Now the close comes from Yahoo's quote (same day, inside the candle); a report without data is not saved; up to 5 tries; `morning_kick.py` also starts `stock-market.yml`.

## 2026-12-28 — paper bot: the breakout account (4H, 55 coins)
New `scripts/paper_sos.py`, `assets/papersos.js`, `assets/papersos.css`, `docs/BOT-SOS.md`; first tab of `paper.html`. `paper_chart.py` accepts other coins, cheap prices and other target names (BTC charts byte-identical, 200/200). The three older accounts are unchanged. Not changed: the home-page card and the e-mails (they still list the three older accounts).

## 2027-01-01 — weekly e-mail fixed (it failed on 21.12 and 28.12)
The Monday weekly e-mail failed with HTTP 422: its body (≈95 alerts in full, ≈120k characters) was over GitHub's 65,536-character limit for an issue body. `alerts_run.py`: `fit_alerts()` keeps both e-mails under 60,000 characters (regular alerts become one short line each, then critical ones, then only the newest with a link to the full page on the site; the site pages keep everything); the weekly is remembered on its own (`meta.weekly_mailed`), so the hourly backup runs retry it on Monday; `--force-weekly` now works alone; a failed send prints GitHub's own reason. Approved by Moshe 01.01 20:45; test weekly sent the same evening.

## 2027-01-01 — verify skill, principle docs, shorter CLAUDE.md (branch `setup/verify-and-principles`)
- Asked by Moshe after comparing his setup with how Boris Cherny (creator of Claude Code) works. New: `.claude/skills/verify/` (SKILL.md + `check.sh`), `docs/PRODUCT.md`, `docs/DESIGN.md`, `docs/SECURITY.md`, `docs/LESSONS.md`. CLAUDE.md went from 14.7 KB to 6.4 KB: the table of checks moved to the skill, the lessons to LESSONS.md, the full paper-bot rules and the engine self-correction to PRODUCT.md, word for word.
- `check.sh` was tested against a syntax error, an undefined Python name and a changed asset without a new `?v=`: it fails on each, and passes on a clean tree. No page, script or data file of the site changed.

## 2027-01-01 — stock scan: hardened against Yahoo failures (plan approved by Moshe, with four clarifications)
- Causes, from the run logs: 29.12 and 30.12 one sector screen timed out after all candles were in and the whole scan stopped; 30.12 midday `stock-market.yml` was rate limited in a duplicate run (GitHub's crons come hours late and "written less than 5 hours ago" was already over); 25.12 all 145 industry screens got HTTP 401; 29.12 CVX was dropped without a word ("database is locked").
- `stock_scan.py`: `retry()` (3 more tries, 10 / 30 / 90 s), `candles()` asks again only for what is missing (20 / 60 / 180 s) and stops asking while Yahoo blocks, all waiting of a run limited to 8 minutes, new cookie after a block. `by_group()`: sectors (and the industries of `stock_market.py`) that fail come from yesterday's `data/stockcards.json`. A stock without candles is listed in `missing`.
- Over 5% without candles = `partial` in `stockscan.json` ({none, of, why}); `fresh()` and `morning_kick.py` do not count it as this morning's report, so the next scan runs again. It is a full run: raw candles are not kept. Over half = no report. A partial report never replaces a fuller one of the same day.
- `data/scanstate.json` ({ts, ok, why}) is written also after a failure; `assets/stockscan.js` `notice()` shows which date the report is of and why there is no new one (in the strip on top of the home page, visible also while the report is folded).
- One run a morning: "written since 04:00 Israel time" replaces "less than 5 hours ago".
- `stock_mail.py`: "אין דוח חדש הבוקר" never appeared on consecutive days (the limit was 30 hours, yesterday's report is 25 hours old); fixed, and a partial report says so.
- Screening rules and the 15 tests: unchanged. Tests: `tools/stock_scan_test.py` plays a failed request, a block and a day without any answer.

## 2027-01-02 — HANDOFF.md brought up to date (asked by Moshe)
- §00: what was built on 01.01.27, new first checks (scan of 02.01, weekly e-mail of 04.01, the first real Yahoo failure), the Wyckoff names (branch `ut-trial`) on hold by Moshe's decision. New §15.2א (what happens when Yahoo fails); §15.3, §5 and §0 corrected (who really starts the morning scan, 5 tries, the 04:00 rule). §9: the verify skill, and a command instead of the outdated table of `?v=` numbers.
- Documentation only: no page, script or data file changed.

## 2027-01-02 — Faster first load, stage A (approved by Moshe; look and numbers unchanged)
- index.html no longer blocks on Plotly and SheetJS. `boot.js` has `needPlotly()` (at once on `#c-…` / `#cat-…`, after the data downloads on the home page) and `needXLSX()` (first XLSX click). Two tries of 30 s each; a failure shows a message in the chart or next to the buttons, and the next click tries again.
- New `assets/vendor/plotly-btc.min.js` (368 KB gzipped, was 1,331): official plotly.js 2.35.2 source with scatter, bar, candlestick, pie and heatmap, the only trace types in use. Loaded by index, alts, liq and snapshot; the other pages (stocks, paper, flow, bubbles, heatmap, odds, chart) do not use Plotly. Guard: `tools/plotly_types_test.py`.
- Checked old against new with the same data and a frozen clock: all 215 charts and 13 category pages, desktop and phone, Hebrew and English: same trace data, text and pixels (apart from faint anti-aliasing noise). Exchange feeds were mocked.
- Time until the numbers or the chart show, first visit, median of 3, local copy: slow phone home 29.8 → 21.8 s, MVRV chart 31.9 → 25.4 s; desktop home 4.5 → 3.3 s, chart 5.2 → 4.0 s.
- Stage B (loading less history) is not approved; Moshe asked for a separate plan first.

## 2027-01-02 — Less history to load, stage B step 1: the combined files (approved by Moshe; the site does not use them yet)
- New `scripts/build_bundle.py`, called at the end of every `fetch_data.py` run: 96 series in two files, 9 stay separate (six stocks/ETFs that Yahoo re-adjusts, `mx_nfci`, `mx_hy`, `retarget`). No change to `update-data.yml`, so the running loop picks it up in its next cycle.
- Gzipped: history about 1.35 MB, recent 12 KB at the start of a month and about 21 KB at its end. Adds about 0.5 s to a cycle.
- Every value is compared with the regular files before publishing, in Python. `tools/build_bundle_test.py` repeats it in JavaScript and simulates: disk full, a wrong number, a stop before publishing, a half-written source file, damaged bundle files.
- Replayed on real past data: 56 consecutive cycles of 1–2 January and one version per day for December. Daily replay showed that `mx_nfci` (re-estimated weekly) and `mx_hy` (moving 3-year window) change from the start, which the 14-hour check behind the plan could not see.
- Two update runs that collide can leave the bundle one cycle behind the regular files; the next cycle corrects it.
- Next, each with Moshe's separate approval: merge, 24 hours of watching, then connecting the site.
