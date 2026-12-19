// Dashboard vitrine : données fictives générées de façon déterministe.
(function () {
  const T = window.DASH_T, LANG = window.DASH_LANG;
  const RTL = document.documentElement.dir === 'rtl';
  const locale = LANG === 'ar' ? 'ar-MA-u-nu-latn' : 'fr-FR';
  const nf = new Intl.NumberFormat(locale);
  const nf1 = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const SVGNS = 'http://www.w3.org/2000/svg';

  // --- Données fictives : 24 mois (12 de référence + 12 affichables) x 4 sites
  let seed = 42;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const base = [52000, 68000, 31000, 24000];
  const DATA = []; // DATA[site][m] = {calls, sla, aht, csat}
  for (let s = 0; s < 4; s++) {
    DATA.push([]);
    for (let m = 0; m < 24; m++) {
      const season = 1 + 0.12 * Math.sin((m % 12) / 12 * 2 * Math.PI - 1);
      const growth = 1 + m * 0.008;
      const calls = Math.round(base[s] * season * growth * (0.93 + rnd() * 0.14));
      const sla = Math.min(95, 70 + s * 1.5 + m * 0.35 + rnd() * 8 - (season - 1) * 30);
      const aht = 5.6 - m * 0.03 + s * 0.2 + rnd() * 0.5;
      const csat = Math.min(96, 80 + m * 0.25 + rnd() * 4 - s * 0.8);
      DATA[s].push({ calls, sla, aht, csat });
    }
  }

  const $ = (id) => document.getElementById(id);
  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const tip = $('tip');
  function showTip(evt, value, label) {
    tip.replaceChildren();
    const v = document.createElement('strong'); v.textContent = value;
    const l = document.createElement('span'); l.textContent = label;
    tip.append(v, l); tip.hidden = false;
    const r = $('dash').getBoundingClientRect();
    const x = (evt.clientX ?? evt.target.getBoundingClientRect().left) - r.left;
    const y = (evt.clientY ?? evt.target.getBoundingClientRect().top) - r.top;
    tip.style.left = Math.min(x + 12, r.width - 160) + 'px';
    tip.style.top = (y - 52) + 'px';
  }
  const hideTip = () => { tip.hidden = true; };

  // Agrège les sites choisis sur une plage de mois
  function agg(sites, from, to) {
    let calls = 0, slaW = 0, ahtW = 0, csatW = 0;
    for (const s of sites) for (let m = from; m < to; m++) {
      const d = DATA[s][m];
      calls += d.calls; slaW += d.sla * d.calls; ahtW += d.aht * d.calls; csatW += d.csat * d.calls;
    }
    return { calls, sla: slaW / calls, aht: ahtW / calls, csat: csatW / calls };
  }
  function delta(id, cur, prev, unit, betterLow) {
    const diff = cur - prev;
    const good = betterLow ? diff < 0 : diff > 0;
    const txt = unit === '%calls' ? (diff >= 0 ? '+' : '') + nf1.format(diff / prev * 100) + ' %'
      : (diff >= 0 ? '+' : '') + nf1.format(diff) + unit;
    const n = $(id);
    n.textContent = (good ? '▲ ' : '▼ ') + txt + ' ' + T.vs_prev;
    n.className = 'kpi-delta ' + (good ? 'up' : 'down');
  }

  function lineChart(box, labels, values) {
    box.replaceChildren();
    const W = box.clientWidth || 600, H = 260, P = RTL ? { t: 16, r: 52, b: 30, l: 16 } : { t: 16, r: 16, b: 30, l: 52 };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', direction: 'ltr' }, box);
    const max = Math.max(...values) * 1.1, min = 0;
    const iw = W - P.l - P.r, ih = H - P.t - P.b;
    const xs = (i) => RTL ? P.l + iw - (i / (values.length - 1)) * iw : P.l + (i / (values.length - 1)) * iw;
    const ys = (v) => P.t + ih - (v - min) / (max - min) * ih;
    for (let g = 0; g <= 4; g++) {
      const v = (max / 4) * g, y = ys(v);
      el('line', { x1: P.l, x2: W - P.r, y1: y, y2: y, class: 'grid-line' }, svg);
      const tx = el('text', { x: RTL ? W - P.r + 4 : P.l - 8, y: y + 4, class: 'axis', 'text-anchor': RTL ? 'start' : 'end' }, svg);
      tx.textContent = nf.format(Math.round(v / 1000)) + 'k';
    }
    const step = values.length > 6 ? 2 : 1;
    labels.forEach((lb, i) => { if (i % step === 0) {
      const tx = el('text', { x: xs(i), y: H - 8, class: 'axis', 'text-anchor': 'middle' }, svg); tx.textContent = lb; } });
    const pts = values.map((v, i) => `${xs(i)},${ys(v)}`);
    el('path', { d: `M${xs(0)},${ys(0)} L${pts.join(' L')} L${xs(values.length - 1)},${ys(0)} Z`, class: 'area' }, svg);
    el('path', { d: 'M' + pts.join(' L'), class: 'line' }, svg);
    const last = values.length - 1;
    el('circle', { cx: xs(last), cy: ys(values[last]), r: 4.5, class: 'dot' }, svg);
    const lt = el('text', { x: xs(last) + (RTL ? 8 : -8), y: ys(values[last]) - 12, class: 'label', 'text-anchor': RTL ? 'start' : 'end' }, svg);
    lt.textContent = nf.format(values[last]);
    // crosshair
    const cross = el('line', { y1: P.t, y2: P.t + ih, class: 'cross', visibility: 'hidden' }, svg);
    const hdot = el('circle', { r: 5, class: 'dot', visibility: 'hidden' }, svg);
    const hit = el('rect', { x: P.l, y: P.t, width: iw, height: ih, fill: 'transparent' }, svg);
    const move = (evt) => {
      const r = svg.getBoundingClientRect();
      const px = (evt.clientX - r.left) * (W / r.width);
      let i = Math.round(((px - P.l) / iw) * (values.length - 1));
      if (RTL) i = values.length - 1 - i;
      i = Math.max(0, Math.min(values.length - 1, i));
      cross.setAttribute('x1', xs(i)); cross.setAttribute('x2', xs(i)); cross.setAttribute('visibility', 'visible');
      hdot.setAttribute('cx', xs(i)); hdot.setAttribute('cy', ys(values[i])); hdot.setAttribute('visibility', 'visible');
      showTip(evt, nf.format(values[i]), labels[i]);
    };
    hit.addEventListener('pointermove', move);
    hit.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); hdot.setAttribute('visibility', 'hidden'); hideTip(); });
  }

  function barChart(box, labels, values, target) {
    box.replaceChildren();
    const W = box.clientWidth || 600, rowH = 46, P = { t: 10, r: 56, b: 28, l: 110 };
    const H = P.t + P.b + rowH * values.length;
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', direction: 'ltr' }, box);
    const iw = W - P.l - P.r;
    const xw = (v) => (v / 100) * iw;
    const x0 = RTL ? W - P.l : P.l;
    const tX = RTL ? x0 - xw(target) : x0 + xw(target);
    values.forEach((v, i) => {
      const y = P.t + i * rowH + 9, h = rowH - 18, w = xw(v);
      const lb = el('text', { x: RTL ? x0 + 10 : x0 - 10, y: y + h / 2 + 4, class: 'axis cat', 'text-anchor': RTL ? 'start' : 'end' }, svg);
      lb.textContent = labels[i];
      const bx = RTL ? x0 - w : x0;
      const bar = el('path', { d: roundedBar(bx, y, w, h, RTL), class: 'bar', tabindex: 0 }, svg);
      const val = el('text', { x: RTL ? bx - 8 : bx + w + 8, y: y + h / 2 + 4, class: 'label', 'text-anchor': RTL ? 'end' : 'start' }, svg);
      val.textContent = nf1.format(v) + ' %';
      const on = (e) => showTip(e, nf1.format(v) + ' %', labels[i]);
      bar.addEventListener('pointermove', on); bar.addEventListener('focus', on);
      bar.addEventListener('pointerleave', hideTip); bar.addEventListener('blur', hideTip);
    });
    el('line', { x1: tX, x2: tX, y1: P.t, y2: H - P.b + 4, class: 'target' }, svg);
    const tt = el('text', { x: tX, y: H - 8, class: 'axis', 'text-anchor': 'middle' }, svg);
    tt.textContent = T.target + ' ' + target + ' %';
  }
  // Barre horizontale : extrémité de donnée arrondie (4px), base droite sur l'axe
  function roundedBar(x, y, w, h, rtl) {
    const r = Math.min(4, w / 2, h / 2);
    if (!rtl) return `M${x},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} H${x} Z`;
    return `M${x + w},${y} H${x + r} Q${x},${y} ${x},${y + r} V${y + h - r} Q${x},${y + h} ${x + r},${y + h} H${x + w} Z`;
  }

  function table(rows) {
    const t = $('t-data'); t.replaceChildren();
    const head = t.createTHead().insertRow();
    rows[0].forEach((c) => { const th = document.createElement('th'); th.textContent = c; head.appendChild(th); });
    const body = t.createTBody();
    rows.slice(1).forEach((r) => { const tr = body.insertRow(); r.forEach((c) => { tr.insertCell().textContent = c; }); });
  }

  function render() {
    const n = +$('f-period').value, sv = $('f-site').value;
    const sites = sv === 'all' ? [0, 1, 2, 3] : [+sv];
    const from = 24 - n, prevFrom = from - n;
    const cur = agg(sites, from, 24), prev = agg(sites, prevFrom, from);
    $('k-calls').textContent = nf.format(cur.calls);
    $('k-sla').textContent = nf1.format(cur.sla) + ' %';
    $('k-aht').textContent = nf1.format(cur.aht) + ' ' + T.unit_min;
    $('k-csat').textContent = nf1.format(cur.csat) + ' %';
    delta('d-calls', cur.calls, prev.calls, '%calls');
    delta('d-sla', cur.sla, prev.sla, ' ' + T.unit_pt);
    delta('d-aht', cur.aht, prev.aht, ' ' + T.unit_min, true);
    delta('d-csat', cur.csat, prev.csat, ' ' + T.unit_pt);
    const labels = [], vols = [];
    for (let m = from; m < 24; m++) {
      labels.push(T.months[m % 12]);
      vols.push(sites.reduce((a, s) => a + DATA[s][m].calls, 0));
    }
    lineChart($('c-volume'), labels, vols);
    const slaBySite = [0, 1, 2, 3].map((s) => agg([s], from, 24).sla);
    barChart($('c-sla'), T.sites, slaBySite, 80);
    const rows = [[T.col_month, T.kpi_calls, T.kpi_sla, T.kpi_aht, T.kpi_csat]];
    for (let m = from; m < 24; m++) {
      const a = agg(sites, m, m + 1);
      rows.push([T.months[m % 12], nf.format(a.calls), nf1.format(a.sla) + ' %', nf1.format(a.aht) + ' ' + T.unit_min, nf1.format(a.csat) + ' %']);
    }
    table(rows);
  }

  $('f-period').addEventListener('change', render);
  $('f-site').addEventListener('change', render);
  $('t-toggle').addEventListener('click', () => {
    const w = $('t-wrap'), open = w.hidden;
    w.hidden = !open;
    $('t-toggle').textContent = open ? T.table_hide : T.table_show;
    $('t-toggle').setAttribute('aria-expanded', open);
  });
  let rt; window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(render, 150); });
  render();
})();
