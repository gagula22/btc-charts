/* boot.js — loaded in <head> so the data downloads start immediately, in parallel with the page scripts.
 * app.js takes these promises instead of starting its own requests after everything else has loaded.
 * Requests use cache: 'no-cache': the browser keeps a copy and only re-validates it (a tiny 304 answer when the file did not change),
 * so the second visit and moving between pages do not download the ~3 MB of history again, yet the data is always current.
 */
(function () {
  'use strict';
  const KEYS = ['price', 'market_cap', 'mvrv', 'hash_rate', 'miners_revenue', 'supply', 'difficulty', 'fees_usd', 'fees_btc',
    'n_tx', 'addresses', 'tx_volume_usd', 'block_size', 'cost_per_tx', 'utxo', 'nvt', 'nvts', 'trade_volume',
    'dxy', 'spx', 'gold', 'mstr', 'ndx', 'dji', 'rut', 'silver', 'oil', 'copper', 'tnx', 'vix', 'eurusd', 'tlt',
    'aapl', 'tsla', 'nvda', 'msft', 'amzn', 'googl', 'meta_stock', 'coin', 'mara', 'riot', 'ibit', 'fbtc', 'gbtc', 'arkb',
    'ibit_vol', 'fbtc_vol', 'gbtc_vol', 'arkb_vol',
    'us_m2', 'us_m1', 'fed_bs', 'fed_funds', 'cpi', 'mortgage30',
    'mx_unrate', 'mx_sahm', 'mx_payems', 'mx_claims', 'mx_corecpi', 'mx_corepce', 'mx_t10y2y', 'mx_t10y3m', 'mx_rrp', 'mx_nfci', 'mx_hy', 'mx_real10', 'mx_debtgdp', 'mx_gdp', 'mx_umich', 'mx_house', 'mx_houst', 'mx_credit', 'mx_usrec', 'eth_cap', 'eth_mvrv', 'eth_aa', 'eth_tx', 'eth_fee', 'eth_sply', 'usdt_cap', 'usdc_cap', 'fng_hist', 'btc_dom_seed', 'dom_daily', 'retarget',
    'm2_ez', 'm2_jp', 'm2_cn', 'm2_gb', 'fx_usd_eur', 'fx_jpy_usd', 'fx_cny_usd', 'fx_usd_gbp', 'adr_bal', 'ex_bal', 'risk_price', 'risk_onchain', 'risk_sum', 'risk_stbr', 'px_eth', 'px_sol', 'px_bnb', 'risk_eth', 'risk_sol', 'risk_bnb'];
  function bases() {
    const out = [], h = location.hostname;
    if (h.endsWith('.github.io')) {
      const user = h.split('.')[0], seg = location.pathname.split('/').filter(Boolean)[0];
      const repo = seg && !seg.includes('.') ? seg : h;
      out.push('https://raw.githubusercontent.com/' + user + '/' + repo + '/main/data/');
    }
    out.push('data/');
    return out;
  }
  const getJSON = (u) => fetch(u, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
  const B = { KEYS, bases, getJSON, pre: null };
  // ---------- libraries on demand (2027-01-02) ----------
  // needPlotly() / needXLSX() resolve to true once the library is ready and to false when it could not be loaded (two tries, 30 s each).
  // plotly-btc.min.js = official plotly.js 2.35.2 source built with the trace types this site draws: scatter, bar, candlestick, pie, heatmap.
  // A new trace type needs a new build: see HANDOFF.md section 8.
  const libs = {};
  const onChart = () => /^#(c|cat)-/.test(location.hash);
  const addScript = (src) => new Promise((ok) => {
    const s = document.createElement('script'), end = (v) => { clearTimeout(tm); if (!v) s.remove(); ok(v); }, tm = setTimeout(() => end(false), 30000);
    if (onChart()) s.fetchPriority = 'high'; // a chart page needs the library as much as the data
    s.src = src; s.onload = () => end(true); s.onerror = () => end(false); document.head.append(s);
  });
  function lib(name, src) {
    if (window[name]) return Promise.resolve(true);
    if (!libs[name]) libs[name] = (async () => { for (let i = 0; i < 2 && !window[name]; i++) await addScript(src); if (!window[name]) libs[name] = null; return !!window[name]; })();
    return libs[name];
  }
  const loadPlotly = () => lib('Plotly', 'assets/vendor/plotly-btc.min.js');
  let afterData = Promise.resolve();
  window.needPlotly = () => (window.Plotly || onChart() ? loadPlotly() : afterData.then(loadPlotly)); // the home page shows its numbers first
  window.needXLSX = () => lib('XLSX', 'assets/vendor/xlsx.mini.min.js');
  // only the home page (it has #sections) needs the whole history
  if (document.currentScript && document.currentScript.dataset.prefetch === 'all') {
    const b = bases()[0];
    B.t0 = performance.now();
    B.pre = { base: b, meta: getJSON(b + 'meta.json').catch(() => ({})), files: KEYS.map((k) => getJSON(b + k + '.json').then((j) => j.series).catch(() => null)) };
    afterData = Promise.all(B.pre.files).then(() => { B.t1 = performance.now(); });
    window.needPlotly();
    window.addEventListener('hashchange', () => { if (onChart()) loadPlotly(); }); // a chart opened before the data arrived
  }
  window.BTC_BOOT = B;
})();
