/* Smoke test for assets/snapshot.js (the snapshot engine) with mocked APIs — no network needed.
 * Run from the repo root:  node tools/snapshot-smoketest.js
 * Prints, for BTC and ETH and each timeframe: score, bias, confidence, every signal id:score, the written summary,
 * plus Wyckoff, levels map, track record and a popup spec. Any exception = something is broken.
 * The mocked candles are random, so the numbers mean nothing; only "runs without errors" matters.
 */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
global.window = { I18N: { lang: 'he' }, addEventListener: () => {}, matchMedia: () => ({ matches: false }) }; global.document = { getElementById: () => null, querySelector: () => null, querySelectorAll: () => [], addEventListener: () => {}, body: { append: () => {} }, documentElement: {} };
global.location = { hostname: 'localhost', pathname: '/', search: '', hash: '' };
global.localStorage = { _: {}, getItem(k) { return this._[k] || null; }, setItem(k, v) { this._[k] = String(v); } };
global.setInterval = () => 0;
const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);
function kl(n, step, p0) { let p = p0; const o = []; const t0 = Date.now() - n * step; for (let i = 0; i < n; i++) { const c = p * (1 + (rnd() - 0.49) * 0.04); o.push([t0 + i * step, '' + p, '' + Math.max(p, c) * 1.01, '' + Math.min(p, c) * 0.99, '' + c, '1', 0, '' + (1e8 * (0.5 + rnd()))]); p = c; } return o; }
global.fetch = async (u) => {
  let j;
  if (u.includes('klines')) { const m = u.match(/interval=(\w+)&limit=(\d+)/); const st = { '4h': 4, '1d': 24, '1w': 168, '1h': 1, '5m': 1 / 12, '15m': 0.25, '30m': 0.5 }[m[1]] * 3600e3; j = kl(+m[2], st, u.includes('ETHBTC') ? 0.03 : 60000); }
  else if (u.includes('premiumIndex')) j = { lastFundingRate: '0.0002', markPrice: '60000' };
  else if (u.includes('fundingRate')) j = Array.from({ length: 100 }, (_, i) => ({ fundingTime: Date.now() - (100 - i) * 8 * 3600e3, fundingRate: '' + (rnd() * 0.0003 - 0.0001) }));
  else if (u.includes('openInterestHist')) { const n = +u.match(/limit=(\d+)/)[1]; j = Array.from({ length: n }, (_, i) => ({ timestamp: Date.now() - (n - i) * 3600e3, sumOpenInterest: '' + (90000 + i), sumOpenInterestValue: '' + (5e9 * (1 + i * 0.002)) })); }
  else if (u.includes('LongShort') || u.includes('longShort')) j = Array.from({ length: 24 }, (_, i) => ({ timestamp: Date.now() - (24 - i) * 3600e3, longShortRatio: '2.7', longAccount: '0.73' }));
  else if (u.includes('takerlong')) j = Array.from({ length: 24 }, (_, i) => ({ timestamp: Date.now() - (24 - i) * 3600e3, buySellRatio: '' + (0.9 + rnd() * 0.2) }));
  else if (u.includes('coinmetrics')) { const d = []; for (let i = 0; i < 3000; i++) d.push({ time: new Date(Date.UTC(2018, 0, 1) + i * 864e5).toISOString(), FlowInExNtv: '' + (1e4 + rnd() * 5e3), FlowOutExNtv: '' + (1e4 + rnd() * 5e3), SplyExNtv: '' + (2.5e6 - i * 100), CapMVRVCur: '' + (1 + rnd()), CapMrktCurUSD: '' + (1e11 * (1 + i / 1000)), PriceUSD: '50000' }); j = { data: d }; }
  else if (u.startsWith('data/')) j = JSON.parse(fs.readFileSync(path.join(ROOT, u.split('?')[0])));
  else throw new Error('unmocked ' + u);
  return { ok: true, status: 200, json: async () => j, text: async () => JSON.stringify(j) };
};
eval(fs.readFileSync(path.join(ROOT, 'assets/liqheat.js'), 'utf8'));
eval(fs.readFileSync(path.join(ROOT, 'assets/indcalc.js'), 'utf8'));
eval(fs.readFileSync(path.join(ROOT, 'assets/snapshot.js'), 'utf8'));
(async () => {
  const S = window.Snap;
  for (const A of ['BTC', 'ETH']) {
    const r = await S.analyze(A);
    for (const R of r.tfs) {
      const c = R.tf.key === 'h4' ? r.D.k4 : R.tf.key === 'd1' ? r.D.k1 : r.D.kw;
      console.log(A, R.tf.key, 'score', R.score.toFixed(2), 'bias', R.bias, 'conf', R.conf, '|', R.sigs.map((s) => s.id + ':' + s.s).join(' '));
      console.log('   ', S.summary(R, A).slice(0, 160) + '…');
      const M = S.levelMap(c, r.D, R.tf.key, R); console.log('    levels above', M.above.length, 'below', M.below.length);
      const T = S.trackRecord(c, R.tf.key); console.log('    track bull', T.bull[0], 'bear', T.bear[0], 'base', T.base[0]);
      R.sigs.forEach((sg) => { try { S.popSpec(sg, R, r.D); } catch (e) { console.log('    popSpec FAIL', sg.id, e.message); } });
    }
  }
  console.log('OK — engine ran without errors');
})().catch((e) => { console.error('FAIL', e.stack); process.exit(1); });
