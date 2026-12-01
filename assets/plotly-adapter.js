/* plotly-adapter.js — a small Lightweight-Charts-style API on top of Plotly.
 * app.js describes charts with addLineSeries / setData / createPriceLine / setMarkers …;
 * this adapter collects those calls and draws one Plotly figure (white theme, box zoom,
 * unified hover, legend inside the plot). Exposed as window.LW_PX.
 */
(function () {
  'use strict';
  const DAY = 86400;
  const GENESIS = Date.UTC(2009, 0, 3) / 1000;
  const fin = (x) => typeof x === 'number' && isFinite(x);
  const iso = (t) => new Date(t * 1000).toISOString().slice(0, 10);
  const PriceScaleMode = { Normal: 0, Logarithmic: 1 };
  const LineStyle = { Solid: 0, Dotted: 1, Dashed: 2 };
  const CrosshairMode = { Normal: 0 };

  function thin(arr, max) {
    if (arr.length <= max) return arr;
    const step = arr.length / max, out = [];
    for (let i = 0; i < max; i++) out.push(arr[Math.floor(i * step)]);
    out.push(arr[arr.length - 1]);
    return out;
  }
  function rgbaFill(c) { return c; }

  // Plotly's y autorange looks at ALL data, not only the visible x window. When a range (1Y, 2Y, zoom)
  // is shown, compute each y axis' range from the points inside the window instead.
  function yFit(gd, x0, x1, skip) {
    const ext = {};
    (gd.data || []).forEach((t) => {
      if (!t.x || !t.y || t.visible === 'legendonly' || t.visible === false || t.type === 'heatmap' || t.hoverinfo === 'skip' && !t.fill) return;
      const ax = 'yaxis' + (t.yaxis && t.yaxis !== 'y' ? t.yaxis.slice(1) : '');
      const lay = gd.layout && gd.layout[ax]; if (!lay || (skip && skip.has(ax))) return;
      const log = lay.type === 'log', e = ext[ax] || (ext[ax] = { mn: Infinity, mx: -Infinity, log });
      for (let i = 0; i < t.x.length; i++) {
        const xv = t.x[i], tv = typeof xv === 'number' ? xv : Date.parse(xv);
        if (!(tv >= x0 && tv <= x1)) continue;
        const v = t.y[i]; if (!fin(v) || (log && v <= 0)) continue;
        if (v < e.mn) e.mn = v; if (v > e.mx) e.mx = v;
      }
      if (!log && (t.fill === 'tozeroy' || t.type === 'bar')) { if (e.mn > 0) e.mn = 0; if (e.mx < 0) e.mx = 0; }
    });
    const upd = {};
    Object.keys(ext).forEach((ax) => {
      const e = ext[ax]; if (!(e.mx >= e.mn) || !isFinite(e.mn)) { upd[ax + '.autorange'] = true; return; }
      let a = e.log ? Math.log10(e.mn) : e.mn, b = e.log ? Math.log10(e.mx) : e.mx;
      const pad = (b - a) * 0.06 || (e.log ? 0.05 : Math.abs(b) * 0.05 || 1);
      if (!e.log && e.mn === 0) a = 0 - (b - a) * 0.02; else a -= pad;
      upd[ax + '.range'] = [a, b + pad]; upd[ax + '.autorange'] = false;
    });
    return upd;
  }
  // re-fit y after a box-zoom on the x axis
  function hookZoom(gd, getSkip) {
    if (gd.__yfit) return; gd.__yfit = true;
    gd.on('plotly_relayout', (ev) => {
      if (!ev || Object.keys(ev).some((k) => k.startsWith('yaxis'))) return;
      const r0 = ev['xaxis.range[0]'] ?? (ev['xaxis.range'] && ev['xaxis.range'][0]), r1 = ev['xaxis.range[1]'] ?? (ev['xaxis.range'] && ev['xaxis.range'][1]);
      if (r0 === undefined || typeof r0 === 'number') return;
      const upd = yFit(gd, Date.parse(r0), Date.parse(r1), getSkip());
      if (Object.keys(upd).length) window.Plotly.relayout(gd, upd);
    });
  }

  // ---------- chart styles ----------
  // 'bitbo' = the default look (layouts copied from charts.bitbo.io). 'lib' = Look Into Bitcoin's look:
  // Archivo font, horizontal grid only, compact $1k / $1M ticks, dotted crosshair, legend under the plot,
  // thicker lines, faint watermark. Chosen on the page (localStorage 'btc-charts-style').
  function chartStyle() { try { return localStorage.getItem('btc-charts-style') === 'lib' ? 'lib' : 'bitbo'; } catch (_) { return 'bitbo'; } }
  const compact = (v) => { const a = Math.abs(v); const f = (x, u) => (Math.round(x * 100) / 100).toString() + u;
    return a >= 1e12 ? f(v / 1e12, 'T') : a >= 1e9 ? f(v / 1e9, 'B') : a >= 1e6 ? f(v / 1e6, 'M') : a >= 1e3 ? f(v / 1e3, 'k') : a >= 1 ? f(v, '') : String(+v.toPrecision(2)); };
  const MONEY = /USD|\$|price|מחיר|דולר|value|cap|שווי/i;
  function applyStyle(data, L, thumb, opts) {
    opts = opts || {};
    const axes = Object.keys(L).filter((k) => /^[xy]axis\d*$/.test(k));
    // log / linear switch for the main price axis (per chart, from the toolbar)
    if (opts.yType && L.yaxis && L.yaxis.type !== opts.yType && (L.yaxis.type === 'log' || L.yaxis.type === 'linear' || !L.yaxis.type)) {
      L.yaxis.type = opts.yType; delete L.yaxis.range; delete L.yaxis.dtick; delete L.yaxis.tickvals; delete L.yaxis.ticktext; L.yaxis.autorange = true;
      if (opts.yType === 'linear') L.yaxis.tickformat = ',.0f';
    }
    if (chartStyle() !== 'lib' || thumb) return;
    const font = { family: 'Archivo, Heebo, "Segoe UI", Arial, sans-serif', size: 12, color: '#000000' };
    L.font = font;
    L.paper_bgcolor = 'rgba(0,0,0,0)'; L.plot_bgcolor = 'rgba(0,0,0,0)';
    L.hoverlabel = { bgcolor: 'rgba(255,255,255,0.95)', bordercolor: '#d0d4dc', font: { family: font.family, size: 12, color: '#000000' }, namelength: -1 };
    if (L.hovermode === 'x unified') L.hovermode = 'x';
    const spikes = { showspikes: true, spikemode: 'across', spikedash: 'dot', spikecolor: 'rgba(0,0,0,0.35)', spikethickness: 1, spikesnap: 'cursor' };
    // data span per y axis, to place compact $1k / $1M ticks on log axes
    const span = {};
    data.forEach((t) => { if (t.visible === 'legendonly') return; const k = 'yaxis' + (t.yaxis && t.yaxis !== 'y' ? t.yaxis.slice(1) : ''); (t.y || []).forEach((v) => { if (typeof v === 'number' && isFinite(v) && v > 0) { const e = span[k] || (span[k] = [Infinity, 0]); if (v < e[0]) e[0] = v; if (v > e[1]) e[1] = v; } }); });
    axes.forEach((a) => {
      const ax = L[a]; const isX = a.startsWith('x');
      Object.assign(ax, spikes, { linecolor: '#333333', showline: true, ticks: '', zeroline: false });
      if (ax.title && ax.title.font) ax.title.font = Object.assign({}, ax.title.font, { color: '#333333' });
      ax.tickfont = { color: '#333333', size: 12 };
      if (isX) { ax.showgrid = false; return; }
      if (ax.showgrid !== false || a === 'yaxis') { ax.showgrid = true; ax.gridcolor = 'rgba(0,0,0,0.1)'; }
      const e = span[a];
      if (ax.type === 'log' && e && !ax.tickvals) {
        const lo = Math.floor(Math.log10(e[0])), hi = Math.ceil(Math.log10(e[1])), money = MONEY.test(((ax.title && ax.title.text) || '') + ' ' + (ax.tickprefix || ''));
        const step = hi - lo > 8 ? 2 : 1, vals = [];
        for (let k = lo; k <= hi; k += step) vals.push(Math.pow(10, k));
        ax.tickvals = vals; ax.ticktext = vals.map((v) => (money ? '$' : '') + compact(v)); delete ax.dtick;
      }
    });
    // legend: one horizontal row under the plot, no box (charts that use their own coloured legend keep its colours)
    const leg = L.legend || {};
    L.legend = { orientation: 'h', x: 0.5, xanchor: 'center', y: -0.14, yanchor: 'top', bgcolor: 'rgba(0,0,0,0)', borderwidth: 0, font: { size: 13, color: '#000000' }, traceorder: leg.traceorder || 'normal' };
    L.margin = Object.assign({}, L.margin || {}, { t: 35, r: Math.max(72, (L.margin && L.margin.r) || 0), b: 70 });
    data.forEach((t) => { if (t.line && t.mode !== 'markers' && t.type !== 'bar') { const w = t.line.width == null ? 1.5 : t.line.width; if (w > 0.3) t.line = Object.assign({}, t.line, { width: Math.min(2.6, Math.max(1.6, w * 1.3)) }); } });
    // faint watermark in the middle of the plot
    if (!opts.noMark) L.annotations = (L.annotations || []).concat([{ text: 'BTC Charts', xref: 'paper', yref: 'paper', x: 0.5, y: 0.5, showarrow: false, font: { family: 'Archivo, sans-serif', size: 64, color: 'rgba(0,0,0,0.06)' } }]);
  }

  function createChart(container, options) {
    options = options || {};
    const chart = {
      container, options, series: [], scaleOpts: {}, rendered: false, timer: null, range: null,
      thumb: !!options._thumb, dayAxis: !!options._dayAxis, logDays: !!options._logDays, yLeft: !!options._yLeft, axisTitles: options._axisTitles || {}, lang: options._lang || 'he',
      addLineSeries(o) { return addSeries('line', o); },
      addAreaSeries(o) { return addSeries('area', o); },
      addHistogramSeries(o) { return addSeries('bar', o); },
      addBaselineSeries(o) { return addSeries('baseline', o); },
      addCandlestickSeries(o) { return addSeries('candle', o); },
      priceScale(id) { return { applyOptions(o) { chart.scaleOpts[id] = Object.assign(chart.scaleOpts[id] || {}, o); chart.dirty(); } }; },
      applyOptions(o) {
        if (o.leftPriceScale) chart.options.leftPriceScale = Object.assign(chart.options.leftPriceScale || {}, o.leftPriceScale);
        if (o.rightPriceScale) chart.options.rightPriceScale = Object.assign(chart.options.rightPriceScale || {}, o.rightPriceScale);
        chart.dirty();
      },
      timeScale() {
        return {
          fitContent() { chart.range = null; chart.relayoutRange(); },
          setVisibleRange(r) { chart.range = [r.from, r.to]; chart.relayoutRange(); },
          setVisibleLogicalRange() {}, subscribeVisibleLogicalRangeChange() {}
        };
      },
      subscribeCrosshairMove() {},
      remove() { try { window.Plotly.purge(container); } catch (_) { /* ignore */ } chart.rendered = false; },
      dirty() { if (!chart.rendered) return; clearTimeout(chart.timer); chart.timer = setTimeout(() => chart.render(), 250); },
      relayoutRange() {
        if (!chart.rendered || chart.dayAxis) return;
        const rx = (t) => (chart.logDays ? Math.log10((t - GENESIS) / DAY) : iso(t));
        const upd = chart.range ? { 'xaxis.range': [rx(chart.range[0]), rx(chart.range[1])], 'xaxis.autorange': false } : { 'xaxis.autorange': true };
        // let y axes re-fit to the visible window
        if (chart.range && !chart.logDays) Object.assign(upd, yFit(container, chart.range[0] * 1000, chart.range[1] * 1000));
        else { upd['yaxis.autorange'] = true; upd['yaxis2.autorange'] = true; }
        window.Plotly.relayout(container, upd);
      },
      xOf(t) { return chart.dayAxis ? Math.round(t / DAY - 1) : chart.logDays ? (t - GENESIS) / DAY : iso(t); },
      keyOf(t) { return chart.dayAxis ? Math.round(t / DAY - 1) : iso(t); },
      exportRows() {
        const cols = chart.series.filter((s) => s.data.length && s.kind !== 'candle');
        const map = new Map();
        cols.forEach((s, j) => s.data.forEach((p) => { const k = chart.keyOf(p.time); if (!map.has(k)) map.set(k, {}); map.get(k)[j] = p.value; }));
        chart.series.filter((s) => s.kind === 'candle').forEach((s) => s.data.forEach((p) => { const k = chart.keyOf(p.time); if (!map.has(k)) map.set(k, {}); Object.assign(map.get(k), { o: p.open, h: p.high, l: p.low, c: p.close }); }));
        const keys = [...map.keys()].sort((a, b) => (a > b ? 1 : a < b ? -1 : 0));
        const head = [chart.dayAxis ? (chart.lang === 'he' ? 'יום' : 'Day') : (chart.lang === 'he' ? 'תאריך' : 'Date')].concat(cols.map((s) => s.title || 'series'));
        const hasCandle = chart.series.some((s) => s.kind === 'candle');
        if (hasCandle) head.push('Open', 'High', 'Low', 'Close');
        const rows = keys.map((k) => { const r = map.get(k); const row = [k].concat(cols.map((_, j) => (fin(r[j]) ? r[j] : ''))); if (hasCandle) row.push(r.o ?? '', r.h ?? '', r.l ?? '', r.c ?? ''); return row; });
        return { head, rows };
      },
      render() {
        const P = window.Plotly; if (!P) return;
        const fig = build(chart);
        const config = chart.thumb
          ? { staticPlot: true, responsive: true, displayModeBar: false }
          : { responsive: true, displaylogo: false, scrollZoom: false, doubleClick: 'reset+autosize', modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d', 'toggleSpikelines', 'hoverClosestCartesian', 'hoverCompareCartesian'], locale: chart.lang === 'he' ? 'en' : 'en' };
        applyStyle(fig.data, fig.layout, chart.thumb, { yType: chart.yType });
        P.react(container, fig.data, fig.layout, config);
        chart.rendered = true;
        if (!chart.thumb && !chart.dayAxis && !chart.logDays) {
          hookZoom(container, () => null);
          if (chart.range) { const u = yFit(container, chart.range[0] * 1000, chart.range[1] * 1000); if (Object.keys(u).length) P.relayout(container, u); }
        }
      }
    };
    function addSeries(kind, o) {
      o = o || {};
      const s = {
        kind, o, data: [], markers: [], priceLines: [],
        scale: o.priceScaleId || 'right',
        color: o.color || o.lineColor || '#2B2116',
        width: o.lineWidth || 2,
        dash: o.lineStyle === LineStyle.Dashed ? 'dash' : o.lineStyle === LineStyle.Dotted ? 'dot' : 'solid',
        fmt: (o.priceFormat && o.priceFormat.formatter) || ((v) => (fin(v) ? v.toLocaleString('en-US', { maximumFractionDigits: 2 }) : '—')),
        title: o.title || '',
        showInLegend: o.lastValueVisible !== false || o.title,
        setData(d) { s.data = (d || []).slice(); chart.dirty(); },
        update(p) { const last = s.data[s.data.length - 1]; if (last && last.time === p.time) s.data[s.data.length - 1] = p; else s.data.push(p); chart.dirty(); },
        data() { return s.data; },
        setMarkers(m) { s.markers = m || []; chart.dirty(); },
        createPriceLine(pl) { s.priceLines.push(pl); chart.dirty(); },
        applyOptions(x) { Object.assign(s.o, x); if (x.title) s.title = x.title; chart.dirty(); }
      };
      chart.series.push(s);
      return s;
    }
    return chart;
  }

  const AX = { right: 'y', left: 'y2' };
  function build(chart) {
    const thumb = chart.thumb, data = [], shapes = [], annotations = [];
    const extra = {}; let extraN = 3;
    const axisOf = (id) => { if (AX[id]) return AX[id]; if (!extra[id]) extra[id] = 'y' + (extraN++); return extra[id]; };
    const usedAxes = new Set();
    chart.series.forEach((s) => {
      if (!s.data.length) return;
      const ax = axisOf(s.scale); usedAxes.add(ax);
      const pts = thumb ? thin(s.data, 260) : s.data;
      const x = pts.map((p) => chart.xOf(p.time));
      const name = s.title || '';
      const common = { x, name, yaxis: ax, showlegend: !thumb && !!name };
      if (s.kind === 'candle') {
        data.push(Object.assign(common, { type: 'candlestick', open: pts.map((p) => p.open), high: pts.map((p) => p.high), low: pts.map((p) => p.low), close: pts.map((p) => p.close),
          increasing: { line: { color: s.o.upColor || '#2F7D4F' }, fillcolor: s.o.upColor || '#2F7D4F' }, decreasing: { line: { color: s.o.downColor || '#A8322D' }, fillcolor: s.o.downColor || '#A8322D' }, showlegend: false }));
        delete common.y;
        return;
      }
      const y = pts.map((p) => p.value);
      const text = thumb ? undefined : chart.logDays ? pts.map((p) => iso(p.time) + ' · ' + s.fmt(p.value)) : pts.map((p) => s.fmt(p.value));
      if (s.kind === 'baseline') {
        // filled above/below a base value (e.g. MVRV around 1): green above, red below
        const base = s.o.baseValue || 0, hi = y.map((v) => (fin(v) ? Math.max(v, base) : null)), lo = y.map((v) => (fin(v) ? Math.min(v, base) : null));
        const bl = { x, y: x.map(() => base), yaxis: ax, type: 'scatter', mode: 'lines', line: { width: 0, color: 'rgba(0,0,0,0)' }, hoverinfo: 'skip', showlegend: false };
        data.push(Object.assign({}, bl));
        data.push({ x, y: hi, yaxis: ax, type: 'scatter', mode: 'lines', line: { width: 0.6, color: s.o.topLineColor || '#16c60c' }, fill: 'tonexty', fillcolor: s.o.topFillColor || 'rgba(0,214,0,0.85)', name, showlegend: !thumb && !!name, legendgroup: name, customdata: text, hovertemplate: thumb ? undefined : (name ? name + ': ' : '') + '%{customdata}<extra></extra>', hoverinfo: thumb ? 'skip' : undefined });
        data.push(Object.assign({}, bl));
        data.push({ x, y: lo, yaxis: ax, type: 'scatter', mode: 'lines', line: { width: 0.6, color: s.o.bottomLineColor || '#e01010' }, fill: 'tonexty', fillcolor: s.o.bottomFillColor || 'rgba(235,0,0,0.85)', showlegend: false, legendgroup: name, hoverinfo: 'skip' });
        return;
      }
      if (s.kind === 'bar') {
        data.push(Object.assign(common, { type: 'bar', y, marker: { color: pts.map((p) => p.color || s.color) }, customdata: text, hovertemplate: thumb ? undefined : (name ? name + ': ' : '') + '%{customdata}<extra></extra>' }));
      } else {
        const tr = Object.assign(common, { type: 'scatter', mode: 'lines', y, line: { color: s.color, width: thumb ? Math.min(s.width, 1.4) : s.width, dash: s.dash }, customdata: text,
          hovertemplate: thumb ? undefined : (name ? name + ': ' : '') + '%{customdata}<extra></extra>', hoverinfo: thumb ? 'skip' : undefined, connectgaps: false });
        if (s.kind === 'area') { tr.fill = 'tozeroy'; tr.fillcolor = s.o.bottomColor || s.o.topColor || 'rgba(0,0,0,.1)'; }
        data.push(tr);
      }
      if (!thumb && s.markers.length) {
        const vmap = new Map(s.data.map((p) => [p.time, p.value]));
        const mk = s.markers.filter((m) => vmap.has(m.time));
        data.push({ type: 'scatter', mode: 'markers+text', x: mk.map((m) => chart.xOf(m.time)), y: mk.map((m) => vmap.get(m.time)), yaxis: ax, showlegend: false, hoverinfo: 'skip',
          text: mk.map((m) => m.text || ''), textposition: mk.map((m) => (m.position === 'belowBar' ? 'bottom center' : 'top center')), textfont: { size: 10, color: mk.map((m) => m.color) },
          marker: { size: 10, color: mk.map((m) => m.color), symbol: mk.map((m) => (m.shape === 'arrowDown' ? 'triangle-down' : m.shape === 'arrowUp' ? 'triangle-up' : 'circle')) } });
      }
      if (!thumb) s.priceLines.forEach((pl) => {
        const yref = ax;
        shapes.push({ type: 'line', xref: 'paper', x0: 0, x1: 1, yref, y0: pl.price, y1: pl.price, line: { color: pl.color || '#999', width: 1, dash: pl.lineStyle === LineStyle.Solid ? 'solid' : 'dash' } });
        const label = (pl.title ? pl.title : (name ? name + ' = ' : '') + pl.price);
        annotations.push({ xref: 'paper', x: 0.5, yref, y: pl.price, text: label, showarrow: false, yshift: -9, font: { size: 11, color: pl.color || '#666' } });
      });
    });
    const o = chart.options;
    const rightLog = o.rightPriceScale && o.rightPriceScale.mode === PriceScaleMode.Logarithmic;
    const leftLog = o.leftPriceScale && o.leftPriceScale.mode === PriceScaleMode.Logarithmic;
    const font = { family: '"Open Sans", "Segoe UI", Arial, sans-serif', size: 12, color: '#1f2430' };
    const grid = '#e9ecf1';
    const yTitle = (id) => (thumb ? '' : chart.axisTitles[id] || '');
    // decades covered per axis: 1-2-5 ticks for up to 7 decades, otherwise one tick per power of ten
    const span = {};
    chart.series.forEach((sr) => { const ax = axisOf(sr.scale); sr.data.forEach((p) => { const v = p.value != null ? p.value : p.close; if (fin(v) && v > 0) { const e = span[ax] || (span[ax] = [Infinity, 0]); if (v < e[0]) e[0] = v; if (v > e[1]) e[1] = v; } }); });
    const decades = (ax) => (span[ax] ? Math.log10(span[ax][1] / span[ax][0]) : 0);
    const axisFmt = (log, ax) => (log ? { type: 'log', dtick: decades(ax) > 7 ? 1 : 'D2', tickformat: ',' } : { type: 'linear', tickformat: ',~r' });
    const layout = {
      paper_bgcolor: '#ffffff', plot_bgcolor: '#ffffff', font,
      margin: thumb ? { l: 4, r: 4, t: 4, b: 4 } : { l: 60, r: 95, t: 20, b: 50 },
      hovermode: thumb ? false : 'x unified', dragmode: 'zoom',
      hoverlabel: { bgcolor: '#ffffff', bordercolor: '#c9ced8', font: { family: font.family, size: 12, color: '#1f2430' } },
      showlegend: !thumb,
      legend: { x: 0.985, xanchor: 'right', y: 0.42, yanchor: 'middle', bgcolor: 'rgba(255,255,255,0.88)', bordercolor: '#c9ced8', borderwidth: 1, font: { size: 12 } },
      xaxis: Object.assign({ showgrid: true, gridcolor: grid, zeroline: false, linecolor: '#c9ced8', showline: true, ticks: 'outside', tickcolor: '#c9ced8', visible: !thumb,
        title: thumb ? '' : { text: chart.dayAxis ? (chart.lang === 'he' ? 'ימים מאז ההאלווינג' : 'Days since halving') : (chart.lang === 'he' ? 'יום' : 'Day'), standoff: 8 },
        rangeslider: { visible: false }, hoverformat: chart.dayAxis ? '' : '%d %b %Y' }, chart.dayAxis || chart.logDays ? { type: 'linear' } : { type: 'date' }),
      yaxis: Object.assign({ side: 'right', showgrid: true, gridcolor: grid, zeroline: false, linecolor: '#c9ced8', showline: true, ticks: 'outside', tickcolor: '#c9ced8', visible: !thumb, title: { text: yTitle('right'), standoff: 14 }, automargin: true }, axisFmt(rightLog, 'y')),
      shapes, annotations
    };
    if (usedAxes.has('y2')) {
      layout.yaxis2 = Object.assign({ side: 'left', overlaying: 'y', showgrid: false, zeroline: false, linecolor: '#c9ced8', showline: true, ticks: 'outside', tickcolor: '#c9ced8', visible: !thumb, title: { text: yTitle('left'), standoff: 14 }, automargin: true }, axisFmt(leftLog, 'y2'));
    }
    Object.entries(extra).forEach(([id, ax]) => {
      const so = chart.scaleOpts[id] || {}; const top = so.scaleMargins ? so.scaleMargins.top : 0.7;
      let mx = 0; chart.series.filter((s) => s.scale === id).forEach((s) => s.data.forEach((p) => { if (fin(p.value) && p.value > mx) mx = p.value; }));
      layout['yaxis' + ax.slice(1)] = { overlaying: 'y', side: 'right', visible: false, showgrid: false, range: [0, mx > 0 ? mx / Math.max(0.05, 1 - top) : 1], fixedrange: false };
    });
    if (chart.logDays) {
      const tv = [], tt = [];
      const labelled = new Set([2010, 2011, 2012, 2013, 2014, 2016, 2018, 2020, 2022, 2024, 2026, 2028, 2032, 2036, 2040]);
      for (let y = 2010; y <= 2045; y++) { tv.push((Date.UTC(y, 0, 1) / 1000 - GENESIS) / DAY); tt.push(labelled.has(y) ? String(y) : ''); }
      Object.assign(layout.xaxis, { type: 'log', tickvals: tv, ticktext: tt, title: thumb ? '' : { text: chart.lang === 'he' ? 'שנה (סקאלה לוגריתמית של הימים מאז בלוק הג\'נסיס)' : 'Year (log scale of days since the genesis block)', standoff: 8 } });
      delete layout.xaxis.hoverformat;
      layout.hovermode = thumb ? false : 'closest';
    }
    if (chart.yLeft) { layout.yaxis.side = 'left'; layout.margin = thumb ? layout.margin : { l: 95, r: 30, t: 20, b: 50 }; }
    if (!thumb && !chart.dayAxis && chart.range) layout.xaxis.range = chart.logDays ? [Math.log10((chart.range[0] - GENESIS) / DAY), Math.log10((chart.range[1] - GENESIS) / DAY)] : [iso(chart.range[0]), iso(chart.range[1])];
    if (!thumb && chart.watermark) annotations.push({ xref: 'paper', yref: 'paper', x: 0.5, y: 0.93, text: chart.watermark, showarrow: false, font: { size: 18, color: 'rgba(31,36,48,0.18)', family: font.family } });
    return { data, layout };
  }

  // ---------- native figures (Bitbo-identical layouts, white theme) ----------
  // fig = { traces: [plotly traces, x as unix seconds unless xNum], layout: {...}, xNum?: true }
  const DARK = '#1f2430';
  const RECOLOR = { '#fff': DARK, '#ffffff': DARK, 'white': DARK, '#ff0': '#c9b000', '#ffff00': '#c9b000' };
  const rc = (c) => (typeof c === 'string' && RECOLOR[c.trim().toLowerCase()]) || c;
  function recolor(o) {
    if (!o || typeof o !== 'object') return;
    ['color', 'fillcolor', 'bordercolor'].forEach((k) => { if (typeof o[k] === 'string') o[k] = rc(o[k]); });
    ['line', 'marker', 'font'].forEach((k) => recolor(o[k]));
  }
  function createFigure(container, options) {
    options = options || {};
    const fig = {
      container, thumb: !!options.thumb, lang: options.lang || 'he', range: null, rendered: false, spec: null,
      set(spec) { fig.spec = spec; },
      timeScale() {
        return {
          fitContent() { fig.range = null; fig.relayoutRange(); },
          setVisibleRange(r) { fig.range = [r.from, r.to]; fig.relayoutRange(); }
        };
      },
      relayoutRange() {
        if (!fig.rendered || !fig.spec || fig.spec.xNum) return;
        const upd = fig.range ? { 'xaxis.range': [iso(fig.range[0]), iso(fig.range[1])], 'xaxis.autorange': false } : { 'xaxis.autorange': true };
        if (fig.range) Object.assign(upd, yFit(container, fig.range[0] * 1000, fig.range[1] * 1000, fig.fixedY));
        else ['yaxis', 'yaxis2', 'yaxis3'].forEach((a) => { if (fig.layoutAxes && fig.layoutAxes.has(a) && !(fig.fixedY && fig.fixedY.has(a))) upd[a + '.autorange'] = true; });
        window.Plotly.relayout(container, upd);
      },
      remove() { try { window.Plotly.purge(container); } catch (_) { /* ignore */ } fig.rendered = false; },
      exportRows() {
        const sp = fig.spec || { traces: [] };
        const cols = sp.traces.filter((t) => t.name && t.y && t.x && t.type !== 'heatmap');
        const map = new Map();
        cols.forEach((t, j) => t.x.forEach((x, i) => { const k = sp.xNum ? x : iso(x); if (!map.has(k)) map.set(k, {}); map.get(k)[j] = t.y[i]; }));
        const keys = [...map.keys()].sort((a, b) => (a > b ? 1 : a < b ? -1 : 0));
        const head = [sp.xNum ? (sp.xTitle || 'x') : (fig.lang === 'he' ? 'תאריך' : 'Date')].concat(cols.map((t) => t.name));
        const rows = keys.map((k) => [k].concat(cols.map((_, j) => (fin(map.get(k)[j]) ? map.get(k)[j] : ''))));
        return { head, rows };
      },
      render() {
        const P = window.Plotly; if (!P || !fig.spec) return;
        const sp = fig.spec, thumb = fig.thumb;
        const font = { family: '"Open Sans", "Segoe UI", Arial, sans-serif', size: 12, color: DARK };
        const grid = '#e9ecf1';
        const data = sp.traces.map((t0) => {
          const t = Object.assign({}, t0);
          if (t.x && !sp.xNum && t.type !== 'heatmap') t.x = t.x.map((x) => (typeof x === 'number' ? iso(x) : x));
          if (thumb && t.x && t.x.length > 320) {
            const idx = thin(t.x.map((_, i) => i), 300);
            t.x = idx.map((i) => t0.x[i]).map((x) => (typeof x === 'number' && !sp.xNum ? iso(x) : x)); t.y = idx.map((i) => t0.y[i]);
            if (t.marker && Array.isArray(t.marker.color)) t.marker = Object.assign({}, t.marker, { color: idx.map((i) => t0.marker.color[i]) });
            if (Array.isArray(t.customdata)) t.customdata = idx.map((i) => t0.customdata[i]);
          }
          if (t.line) t.line = Object.assign({}, t.line); else delete t.line;
          if (t.marker) t.marker = Object.assign({}, t.marker); else delete t.marker;
          recolor(t);
          if (t.marker && t.marker.colorbar) t.marker.colorbar = Object.assign({}, t.marker.colorbar, { outlinewidth: 0, tickfont: { color: DARK } });
          if (thumb) { t.hoverinfo = 'skip'; delete t.hovertemplate; t.showlegend = false; if (t.marker) { t.marker.showscale = false; delete t.marker.colorbar; } }
          if (t.type === 'scatter' && !t.mode) t.mode = 'lines';
          return t;
        });
        const L = JSON.parse(JSON.stringify(sp.layout || {}));
        const axes = Object.keys(L).filter((k) => /^[xy]axis\d*$/.test(k));
        if (!L.xaxis) { L.xaxis = {}; axes.push('xaxis'); }
        if (!L.yaxis) { L.yaxis = {}; axes.push('yaxis'); }
        fig.layoutAxes = new Set(axes);
        fig.fixedY = new Set(axes.filter((a) => a.startsWith('y') && (L[a].autorange === false || L[a].fixedrange)));
        // log axes: one label per power of ten when the data spans many decades, 1-2-5 otherwise
        const span = {};
        data.forEach((t) => { const k = 'yaxis' + (t.yaxis && t.yaxis !== 'y' ? t.yaxis.slice(1) : ''); (t.y || []).forEach((v) => { if (fin(v) && v > 0) { const e = span[k] || (span[k] = [Infinity, 0]); if (v < e[0]) e[0] = v; if (v > e[1]) e[1] = v; } }); });
        axes.forEach((a) => { const ax = L[a]; if (ax.type === 'log' && ax.dtick === undefined && !ax.tickvals && span[a]) ax.dtick = Math.log10(span[a][1] / span[a][0]) > 3.5 ? 1 : 'D2'; });
        axes.forEach((a) => {
          const ax = L[a];
          Object.assign(ax, { gridcolor: grid, linecolor: '#c9ced8', showline: true, ticks: 'outside', tickcolor: '#c9ced8', zerolinecolor: '#c9ced8', automargin: true });
          if (ax.showgrid === undefined) ax.showgrid = a.startsWith('x') || a === 'yaxis';
          if (ax.title && typeof ax.title === 'string') ax.title = { text: ax.title };
          if (ax.title) ax.title = Object.assign({ standoff: 12 }, ax.title, { font: { color: '#5b6273', size: 13 } });
          delete ax.titlefont;
          if (a.startsWith('x') && ax.type === 'date' && !ax.hoverformat) ax.hoverformat = '%Y-%m-%d';
          if (thumb) { ax.visible = false; ax.title = ''; }
        });
        if (!sp.xNum && !L.xaxis.type) L.xaxis.type = 'date';
        if (!thumb && fig.range && !sp.xNum) { L.xaxis.range = [iso(fig.range[0]), iso(fig.range[1])]; L.xaxis.autorange = false; }
        (L.shapes || []).forEach((s) => { recolor(s); if (s.line) recolor(s.line); });
        L.annotations = (L.annotations || []).map((a) => Object.assign({ showarrow: false, font: { size: 12, color: DARK } }, a, a.font ? { font: Object.assign({}, a.font, { color: rc(a.font.color) || DARK }) } : {}));
        if (thumb) { L.annotations = []; L.showlegend = false; }
        Object.assign(L, {
          paper_bgcolor: '#ffffff', plot_bgcolor: '#ffffff', font, uirevision: 'keep',
          margin: thumb ? { l: 4, r: 4, t: 4, b: 4 } : Object.assign({ l: 70, r: 70, t: 16, b: 50, pad: 4 }, sp.margin || {}),
          hovermode: thumb ? false : (L.hovermode || 'x'), dragmode: 'zoom',
          hoverlabel: { namelength: -1, bgcolor: '#ffffff', bordercolor: '#c9ced8', font: { family: font.family, size: 12, color: DARK } }
        });
        if (!thumb) L.legend = Object.assign({ x: 0.98, y: 0.1, bgcolor: 'rgba(255,255,255,0.9)', bordercolor: '#c9ced8', borderwidth: 1, font: { size: 13, color: DARK } }, L.legend || {}); // a chart may set its own legend colours (e.g. Bitbo's black legend)
        const config = thumb
          ? { staticPlot: true, responsive: true, displayModeBar: false }
          : { responsive: true, displaylogo: false, scrollZoom: false, doubleClick: 'reset+autosize', modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d', 'toggleSpikelines', 'hoverClosestCartesian', 'hoverCompareCartesian'] };
        applyStyle(data, L, thumb, { yType: fig.yType });
        P.react(container, data, L, config);
        fig.rendered = true;
        if (!thumb && !sp.xNum) {
          hookZoom(container, () => fig.fixedY);
          if (fig.range) { const u = yFit(container, fig.range[0] * 1000, fig.range[1] * 1000, fig.fixedY); if (Object.keys(u).length) P.relayout(container, u); }
        }
      }
    };
    return fig;
  }

  window.LW_PX = { chartStyle, createChart, createFigure, PriceScaleMode, LineStyle, CrosshairMode };
})();
