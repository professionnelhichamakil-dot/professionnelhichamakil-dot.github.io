// Démo e-commerce : données fictives déterministes (12 mois x 6 régions x 4 catégories).
(function () {
  const T = window.DEMO_T, C = window.Charts;
  const $ = (id) => document.getElementById(id);
  const rnd = C.rng(2026);
  const regionW = [0.34, 0.21, 0.13, 0.12, 0.11, 0.09];
  const catW = [0.36, 0.28, 0.2, 0.16];
  const catBasket = [780, 340, 410, 260];
  const catMargin = [0.14, 0.42, 0.33, 0.48];
  const season = [0.8, 0.75, 0.95, 1.05, 0.9, 0.85, 1.0, 1.1, 1.0, 0.95, 1.35, 1.5];
  // ~12 450 commandes sur l'année
  const D = []; // D[m][r][c] = {orders, ca, margin}
  const sumSeason = season.reduce((a, b) => a + b, 0);
  for (let m = 0; m < 12; m++) { D.push([]); for (let r = 0; r < 6; r++) { D[m].push([]); for (let c = 0; c < 4; c++) {
    const orders = Math.round(12450 * (season[m] / sumSeason) * regionW[r] * catW[c] * (0.9 + rnd() * 0.2));
    const ca = orders * catBasket[c] * (0.92 + rnd() * 0.16);
    D[m][r].push({ orders, ca, margin: ca * catMargin[c] * (0.95 + rnd() * 0.1) });
  } } }
  const rfmBase = [0.12, 0.23, 0.28, 0.17, 0.2];
  const tip = C.tooltip($('demo'));
  const cur = T.currency;
  const money = (v) => C.nf.format(Math.round(v)) + ' ' + cur;
  const short = (v) => v >= 1e6 ? C.nf1.format(v / 1e6) + ' M' : C.nf.format(Math.round(v / 1000)) + ' k';

  function months() { const p = $('f-period').value; return p === 'all' ? [...Array(12).keys()] : [0, 1, 2].map((i) => +p * 3 + i); }
  function cats() { const c = $('f-cat').value; return c === 'all' ? [0, 1, 2, 3] : [+c]; }
  function sum(ms, rs, cs, key) { let s = 0; for (const m of ms) for (const r of rs) for (const c of cs) s += D[m][r][c][key]; return s; }

  function render() {
    const ms = months(), cs = cats(), rs = [0, 1, 2, 3, 4, 5];
    const ca = sum(ms, rs, cs, 'ca'), orders = sum(ms, rs, cs, 'orders'), margin = sum(ms, rs, cs, 'margin');
    $('k-ca').textContent = money(ca);
    $('k-margin').textContent = C.nf1.format(margin / ca * 100) + ' %';
    $('k-basket').textContent = money(ca / orders);
    $('k-orders').textContent = C.nf.format(orders);
    const caM = ms.map((m) => sum([m], rs, cs, 'ca'));
    C.line($('c-ca'), ms.map((m) => T.months[m]), caM, tip, { axis: short, value: money });
    const caR = rs.map((r) => sum(ms, [r], cs, 'ca'));
    C.bars($('c-region'), T.regions, caR, tip, { value: short }, { labelW: 150, highlight: caR.indexOf(Math.max(...caR)) });
    const clients = Math.round(orders / 2.4);
    const rfm = rfmBase.map((w, i) => Math.round(clients * w * (1 + (i - 2) * 0.01)) + 3);
    C.bars($('c-rfm'), T.rfm, rfm, tip, { value: (v) => C.nf.format(v) }, { labelW: 150, highlight: 3 });
    // Recommandations calculées à partir des chiffres affichés
    const top = caR.indexOf(Math.max(...caR));
    const basket = ca / orders;
    const fill = (s) => s.replace('{top}', T.regions[top]).replace('{topShare}', C.nf1.format(caR[top] / ca * 100) + ' %')
      .replace('{risk}', C.nf.format(rfm[3])).replace('{basket}', money(basket))
      .replace('{threshold}', money(Math.ceil(basket * 1.25 / 50) * 50));
    const ol = $('recos'); ol.replaceChildren();
    T.recos.forEach((r) => { const li = document.createElement('li'); li.textContent = fill(r); ol.appendChild(li); });
    const rows = [[T.col_month, T.kpi_ca, T.kpi_margin, T.kpi_basket, T.kpi_orders]];
    ms.forEach((m) => {
      const c = sum([m], rs, cs, 'ca'), o = sum([m], rs, cs, 'orders'), g = sum([m], rs, cs, 'margin');
      rows.push([T.months[m], money(c), C.nf1.format(g / c * 100) + ' %', money(c / o), C.nf.format(o)]);
    });
    C.table($('t-data'), rows);
  }
  $('f-period').addEventListener('change', render);
  $('f-cat').addEventListener('change', render);
  C.toggle($('t-toggle'), $('t-wrap'), T.table_show, T.table_hide);
  C.onResize(render);
  render();
})();
