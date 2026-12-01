/* ticker.js — a thin, always-moving band at the very top of every page (USD/ILS, S&P 500, Dow Jones, NASDAQ, gold, silver, copper, platinum, palladium, then):
 * the 30 largest cryptocurrencies by market cap (CoinGecko) — stablecoins, wrapped/staked copies and tokenized gold/assets excluded, with logo, symbol, price, 24h change and a 7-day sparkline.
 * Refreshes every 60 s; the scroll pauses while hovered. Click opens the coin on CoinGecko.
 */
(function () {
  'use strict';
  const URL = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=80&page=1&sparkline=true&price_change_percentage=24h';
  const bar = document.createElement('div'); bar.className = 'ticker'; bar.setAttribute('aria-label', 'Top 30 cryptocurrencies');
  const track = document.createElement('div'); track.className = 'ticker-track'; bar.append(track);
  document.body.prepend(bar);
  const fin = (x) => typeof x === 'number' && isFinite(x);
  const price = (v) => (!fin(v) ? '—' : '$' + (v >= 1000 ? v.toLocaleString('en-US', { maximumFractionDigits: 0 }) : v >= 1 ? v.toFixed(2) : v >= 0.01 ? v.toFixed(4) : v.toPrecision(3)));
  const spark = (arr, up) => {
    const v = (arr || []).filter(fin); if (v.length < 2) return '';
    const s = v; const lo = Math.min(...s), hi = Math.max(...s), k = (hi - lo) || 1;
    const pts = s.map((x, i) => (i / (s.length - 1) * 44).toFixed(1) + ',' + (14 - (x - lo) / k * 12).toFixed(1)).join(' ');
    return '<svg width="44" height="16" viewBox="0 0 44 16" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke="' + (up ? '#16a34a' : '#dc2626') + '" stroke-width="1.3"/></svg>';
  };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // USD/ILS: Yahoo ILS=X saved by GitHub Actions every 15 min (data/usdils.json); backup open.er-api.com (daily)
  let fx = null;
  async function loadFx() {
    for (const u of ['https://raw.githubusercontent.com/gagula22/btc-charts/main/data/usdils.json', 'data/usdils.json']) {
      try {
        const r = await fetch(u + '?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' }); if (!r.ok) continue;
        const s = (await r.json()).series; if (!s || s.length < 2) continue;
        const v = s[s.length - 1][1], p = s[s.length - 2][1]; fx = { v, ch: (v / p - 1) * 100 }; return;
      } catch (_) { /* next */ }
    }
    try { const j = await (await fetch('https://open.er-api.com/v6/latest/USD')).json(); if (j && j.rates && j.rates.ILS) fx = { v: j.rates.ILS, ch: NaN }; } catch (_) { /* keep last */ }
  }
  const fxItem = () => {
    if (!fx) return '';
    const up = fin(fx.ch) && fx.ch >= 0;
    return '<span class="tk tk-fx" title="1 USD in ILS"><b>USD/ILS</b><span class="tk-p">₪' + fx.v.toFixed(3) + '</span>' +
      (fin(fx.ch) ? '<span class="tk-c ' + (up ? 'up' : 'dn') + '">' + (up ? '▲' : '▼') + Math.abs(fx.ch).toFixed(2) + '%</span>' : '') + '</span>';
  };
  // metals: Yahoo futures saved by GitHub Actions every 15 min (data/gold.json …); change vs the previous daily close, 7-day sparkline
  const METALS = [['spx', 'S&P 500', 'S&P 500', 'SP-SPX', '#2563eb'], ['dji', 'דאו ג׳ונס', 'Dow Jones', 'DJ-DJI', '#1e3a8a'], ['ndx', 'נאסד״ק', 'NASDAQ', 'NASDAQ-IXIC', '#0891b2'],
    ['gold', 'זהב', 'Gold', 'COMEX-GC1!', '#d4a017'], ['silver', 'כסף', 'Silver', 'COMEX-SI1!', '#9ca3af'], ['copper', 'נחושת', 'Copper', 'COMEX-HG1!', '#b87333'],
    ['platinum', 'פלטינה', 'Platinum', 'NYMEX-PL1!', '#a5b4c3'], ['palladium', 'פלדיום', 'Palladium', 'NYMEX-PA1!', '#6b7280']];
  let metals = [];
  async function loadMetals() {
    const out = [];
    await Promise.all(METALS.map(async ([k, he, en, tv, col], i) => {
      for (const b of bases()) {
        try { const r = await fetch(b + k + '.json', { cache: 'no-cache' }); if (!r.ok) continue; const s = (await r.json()).series; if (!s || s.length < 8) continue;
          const v = s[s.length - 1][1], p = s[s.length - 2][1]; out[i] = { k, he, en, tv, col, v, ch: (v / p - 1) * 100, spark: s.slice(-8).map((q) => q[1]) }; return;
        } catch (_) { /* next */ }
      }
    }));
    metals = out.filter(Boolean);
  }
  const metalItems = () => {
    const he = (document.documentElement.lang || 'he') === 'he';
    return metals.map((m) => { const up = fin(m.ch) && m.ch >= 0;
      return '<a class="tk tk-metal" href="https://www.tradingview.com/symbols/' + m.tv + '/" target="_blank" rel="noopener" title="' + (he ? m.he : m.en) + (m.k === 'copper' ? ' ($/lb)' : ['spx', 'dji', 'ndx'].includes(m.k) ? '' : ' ($/oz)') + '">' +
        '<i class="tk-dot" style="background:' + m.col + '"></i><b>' + (he ? m.he : m.en) + '</b><span class="tk-p">' + (['spx', 'dji', 'ndx'].includes(m.k) ? m.v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : price(m.v)) + '</span>' +
        '<span class="tk-c ' + (up ? 'up' : 'dn') + '">' + (fin(m.ch) ? (up ? '▲' : '▼') + Math.abs(m.ch).toFixed(2) + '%' : '') + '</span>' + spark(m.spark, up) + '</a>'; }).join('');
  };
  // coin list + sparklines: data/markets.json saved by GitHub Actions every 15 min (CoinGecko top 120);
  // prices and 24h change refreshed live from Binance every 60 s; CoinGecko direct only as a last resort
  let coins = null;
  const bases = () => { const h = location.hostname, out = []; if (h.endsWith('.github.io')) out.push('https://raw.githubusercontent.com/' + h.split('.')[0] + '/' + location.pathname.split('/').filter(Boolean)[0] + '/main/data/'); out.push('data/'); return out; };
  const NOT_CRYPTO_RE = /wrapped|staked|bridged|tokenized/i;
  async function loadList() {
    let raw = null;
    for (const b of bases()) { try { const r = await fetch(b + 'markets.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-store' }); if (r.ok) { raw = (await r.json()).coins; break; } } catch (_) { /* next */ } }
    if (!raw) {
      try { const r = await fetch(URL.replace('per_page=80', 'per_page=80'), { cache: 'no-store' }); if (r.ok) raw = (await r.json()).map((c) => ({ id: c.id, symbol: c.symbol, name: c.name, image: c.image, price: c.current_price, ch24: c.price_change_percentage_24h, spark: ((c.sparkline_in_7d || {}).price || []).filter((_, i) => i % 4 === 0) })); } catch (_) { /* keep */ }
    }
    if (!raw) return;
    const NOT = new Set(['usdt', 'usdc', 'dai', 'fdusd', 'tusd', 'usde', 'usds', 'pyusd', 'usdd', 'busd', 'usd1', 'rlusd', 'usdt0', 'bsc-usd', 'susde', 'usdtb', 'buidl', 'usdf', 'usdg', 'gho', 'frax', 'lusd', 'eurc', 'usdx', 'usd0', 'syrupusdc',
      'wbtc', 'weth', 'steth', 'wsteth', 'weeth', 'cbbtc', 'reth', 'rseth', 'meth', 'lbtc', 'solvbtc', 'clbtc', 'bnsol', 'jitosol', 'msol', 'wbeth', 'ezeth', 'cbeth', 'tbtc', 'btcb', 'wbnb', 'xaut', 'paxg', 'kau', 'figr_heloc']);
    const flat = (c) => { const v = (c.spark || []).filter(fin); if (v.length < 10) return false; const lo = Math.min(...v), hi = Math.max(...v); return (hi - lo) / ((hi + lo) / 2) < 0.015; };
    coins = raw.filter((c) => !NOT.has(String(c.symbol).toLowerCase()) && !NOT_CRYPTO_RE.test(c.name) && !flat(c)).slice(0, 30);
  }
  async function livePrices() {
    if (!coins) return;
    await Promise.all(coins.map(async (c) => {
      const sym = c.symbol.toUpperCase() + 'USDT';
      try { const r = await fetch('https://data-api.binance.vision/api/v3/ticker/24hr?symbol=' + sym); if (!r.ok) return; const j = await r.json(); const p = +j.lastPrice; if (p > 0 && +j.closeTime > Date.now() - 2 * 86400000) { /* skip delisted Binance pairs (stale price) */ c.price = p; c.ch24 = +j.priceChangePercent; } } catch (_) { /* keep CoinGecko value */ }
    }));
  }
  function render() {
    if (!coins) { if (!track.children.length) track.innerHTML = fxItem() ? '<div class="tk-run">' + fxItem() + '</div>' : '<span class="tk-err">—</span>'; return; }
    const items = fxItem() + metalItems() + coins.map((c, i) => {
      const ch = c.ch24, up = fin(ch) && ch >= 0;
      return '<a class="tk" href="https://www.coingecko.com/en/coins/' + encodeURIComponent(c.id) + '" target="_blank" rel="noopener" title="' + esc(c.name) + '">' +
        '<span class="tk-rk">' + (i + 1) + '</span>' + (c.image ? '<img src="' + esc(c.image) + '" alt="" width="16" height="16" loading="lazy">' : '') +
        '<b>' + esc(c.symbol.toUpperCase()) + '</b><span class="tk-p">' + price(c.price) + '</span>' +
        '<span class="tk-c ' + (up ? 'up' : 'dn') + '">' + (fin(ch) ? (up ? '▲' : '▼') + Math.abs(ch).toFixed(2) + '%' : '') + '</span>' + spark(c.spark, up) + '</a>';
    }).join('');
    const runs = track.querySelectorAll('.tk-run');
    if (runs.length === 2) { runs[0].innerHTML = items; runs[1].innerHTML = items; }   // keep the animation running smoothly
    else track.innerHTML = '<div class="tk-run">' + items + '</div><div class="tk-run" aria-hidden="true">' + items + '</div>';
  }
  async function load() { await Promise.all([loadFx(), loadList(), loadMetals()]); render(); await livePrices(); render(); }
  load(); setInterval(load, 15 * 60 * 1000); setInterval(async () => { await livePrices(); render(); }, 60 * 1000);

})();
