/* Browser check of every chart on the live site. Paste into the DevTools console on
 * https://gagula22.github.io/btc-charts/index.html (or run it with Claude in Chrome's javascript tool, in parts:
 * each call may run ~35 s, results accumulate in window.__res).
 * Result: { done, of, bad: [[id, reason]], errs } — "bad" should be empty.
 * Slow live charts (liqheat, cbprem, leverage, treasuries) can show "EMPTY:טוען…" with a short wait; re-check them with 4 s.
 */
(async () => {
  window.__errs = window.__errs || [];
  if (!window.__errHook) { window.__errHook = 1; window.addEventListener('error', (e) => __errs.push(String(e.message).slice(0, 120))); }
  if (!window.__ids) {
    const all = [];
    for (const c of ['projection', 'ma', 'indicators', 'onchain', 'mining', 'price', 'halving', 'pricedbtc', 'macro', 'etf', 'calc']) {
      location.hash = '#cat-' + c; await new Promise((r) => setTimeout(r, 250));
      document.querySelectorAll('#index-nav a.sub').forEach((a) => all.push(a.getAttribute('href').slice(3)));
    }
    window.__ids = [...new Set(all)];
  }
  window.__res = window.__res || {};
  const t0 = Date.now();
  for (const id of __ids) {
    if (__res[id]) continue; if (Date.now() - t0 > 32000) break;
    location.hash = '#c-' + id; await new Promise((r) => setTimeout(r, 450));
    const box = document.querySelector('.sections'), empty = box.querySelector('.empty, .nodata');
    const plot = box.querySelector('.js-plotly-plot, canvas, table, .lh-plot, .cb-plot, .lev-plot, .calc, input');
    const traces = box.querySelectorAll('.js-plotly-plot .trace').length;
    __res[id] = empty ? 'EMPTY:' + empty.innerText.slice(0, 40) : (!plot ? 'NOPLOT' : (box.querySelector('.js-plotly-plot') && !traces ? 'NOTRACES' : 'ok'));
  }
  return JSON.stringify({ done: Object.keys(__res).length, of: __ids.length, bad: Object.entries(__res).filter(([, v]) => v !== 'ok'), errs: __errs.slice(0, 10) });
})();
