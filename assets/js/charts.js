// Petits graphiques SVG partagés par les démos du portfolio (sans dépendance).
window.Charts = (function () {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const RTL = document.documentElement.dir === 'rtl';
  const LANG = document.documentElement.lang;
  const locale = LANG === 'ar' ? 'ar-MA-u-nu-latn' : 'fr-FR';
  const nf = new Intl.NumberFormat(locale);
  const nf1 = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const el = (tag, attrs, parent) => {
    const n = document.createElementNS(SVGNS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };
  const txt = (parent, attrs, s) => { const t = el('text', attrs, parent); t.textContent = s; return t; };

  // Graine fixe : les données fictives sont identiques à chaque visite
  function rng(seed) { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

  // Info-bulle unique par démo
  function tooltip(root) {
    const tip = document.createElement('div');
    tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
    root.appendChild(tip);
    return {
      show(evt, value, label) {
        tip.replaceChildren();
        const v = document.createElement('strong'); v.textContent = value;
        const l = document.createElement('span'); l.textContent = label;
        tip.append(v, l); tip.hidden = false;
        const r = root.getBoundingClientRect();
        const src = evt.clientX !== undefined ? evt : evt.target.getBoundingClientRect();
        const x = (src.clientX ?? src.left) - r.left, y = (src.clientY ?? src.top) - r.top;
        tip.style.left = Math.max(0, Math.min(x + 12, r.width - 170)) + 'px';
        tip.style.top = (y - 56) + 'px';
      },
      hide() { tip.hidden = true; }
    };
  }

  function svgFor(box, H) {
    box.replaceChildren();
    const W = box.clientWidth || 600;
    return { W, svg: el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', direction: 'ltr' }, box) };
  }

  // Courbe avec aire, réticule et info-bulle
  function line(box, labels, values, tip, fmt) {
    const H = 260, P = RTL ? { t: 16, r: 56, b: 30, l: 16 } : { t: 16, r: 16, b: 30, l: 56 };
    const { W, svg } = svgFor(box, H);
    const max = Math.max(...values) * 1.12;
    const iw = W - P.l - P.r, ih = H - P.t - P.b, n = values.length;
    const xs = (i) => { const f = n === 1 ? 0.5 : i / (n - 1); return RTL ? P.l + iw - f * iw : P.l + f * iw; };
    const ys = (v) => P.t + ih - (v / max) * ih;
    for (let g = 0; g <= 4; g++) {
      const v = (max / 4) * g, y = ys(v);
      el('line', { x1: P.l, x2: W - P.r, y1: y, y2: y, class: 'grid-line' }, svg);
      txt(svg, { x: RTL ? W - P.r + 6 : P.l - 8, y: y + 4, class: 'axis', 'text-anchor': RTL ? 'start' : 'end' }, fmt.axis(v));
    }
    const step = n > 6 ? 2 : 1;
    labels.forEach((lb, i) => { if (i % step === 0) txt(svg, { x: xs(i), y: H - 8, class: 'axis', 'text-anchor': 'middle' }, lb); });
    const pts = values.map((v, i) => `${xs(i)},${ys(v)}`);
    el('path', { d: `M${xs(0)},${ys(0)} L${pts.join(' L')} L${xs(n - 1)},${ys(0)} Z`, class: 'area' }, svg);
    el('path', { d: 'M' + pts.join(' L'), class: 'line' }, svg);
    el('circle', { cx: xs(n - 1), cy: ys(values[n - 1]), r: 4.5, class: 'dot' }, svg);
    txt(svg, { x: xs(n - 1) + (RTL ? 8 : -8), y: ys(values[n - 1]) - 12, class: 'label', 'text-anchor': RTL ? 'start' : 'end' }, fmt.value(values[n - 1]));
    const cross = el('line', { y1: P.t, y2: P.t + ih, class: 'cross', visibility: 'hidden' }, svg);
    const hdot = el('circle', { r: 5, class: 'dot', visibility: 'hidden' }, svg);
    const hit = el('rect', { x: P.l, y: P.t, width: iw, height: ih, fill: 'transparent' }, svg);
    hit.addEventListener('pointermove', (evt) => {
      const r = svg.getBoundingClientRect();
      const px = (evt.clientX - r.left) * (W / r.width);
      let i = Math.round(((px - P.l) / iw) * (n - 1));
      if (RTL) i = n - 1 - i;
      i = Math.max(0, Math.min(n - 1, i));
      cross.setAttribute('x1', xs(i)); cross.setAttribute('x2', xs(i)); cross.setAttribute('visibility', 'visible');
      hdot.setAttribute('cx', xs(i)); hdot.setAttribute('cy', ys(values[i])); hdot.setAttribute('visibility', 'visible');
      tip.show(evt, fmt.value(values[i]), labels[i]);
    });
    hit.addEventListener('pointerleave', () => { cross.setAttribute('visibility', 'hidden'); hdot.setAttribute('visibility', 'hidden'); tip.hide(); });
  }

  // Barres horizontales, extrémité arrondie, valeur en bout de barre, objectif optionnel
  function bars(box, labels, values, tip, fmt, opts = {}) {
    const rowH = 44, P = { t: 8, r: 76, b: opts.target != null ? 28 : 8, l: opts.labelW || 130 };
    const H = P.t + P.b + rowH * values.length;
    const { W, svg } = svgFor(box, H);
    const iw = W - P.l - P.r;
    const max = opts.max || Math.max(...values, opts.target || 0) * 1.05;
    const xw = (v) => Math.max(0, (v / max) * iw);
    const x0 = RTL ? W - P.l : P.l;
    values.forEach((v, i) => {
      const y = P.t + i * rowH + 9, h = rowH - 18, w = xw(v);
      txt(svg, { x: RTL ? x0 + 10 : x0 - 10, y: y + h / 2 + 4, class: 'axis cat', 'text-anchor': RTL ? 'start' : 'end' }, labels[i]);
      const bx = RTL ? x0 - w : x0;
      const r = Math.min(4, w / 2, h / 2);
      const d = RTL
        ? `M${bx + w},${y} H${bx + r} Q${bx},${y} ${bx},${y + r} V${y + h - r} Q${bx},${y + h} ${bx + r},${y + h} H${bx + w} Z`
        : `M${bx},${y} H${bx + w - r} Q${bx + w},${y} ${bx + w},${y + r} V${y + h - r} Q${bx + w},${y + h} ${bx + w - r},${y + h} H${bx} Z`;
      const bar = el('path', { d, class: 'bar' + (opts.highlight === i ? ' hl' : ''), tabindex: 0 }, svg);
      txt(svg, { x: RTL ? bx - 8 : bx + w + 8, y: y + h / 2 + 4, class: 'label', 'text-anchor': RTL ? 'end' : 'start' }, fmt.value(v));
      const on = (e) => tip.show(e, fmt.value(v), labels[i]);
      bar.addEventListener('pointermove', on); bar.addEventListener('focus', on);
      bar.addEventListener('pointerleave', tip.hide); bar.addEventListener('blur', tip.hide);
    });
    if (opts.target != null) {
      const tX = RTL ? x0 - xw(opts.target) : x0 + xw(opts.target);
      el('line', { x1: tX, x2: tX, y1: P.t, y2: H - P.b + 4, class: 'target' }, svg);
      txt(svg, { x: tX, y: H - 8, class: 'axis', 'text-anchor': 'middle' }, opts.targetLabel);
    }
  }

  function table(tbl, rows) {
    tbl.replaceChildren();
    const head = tbl.createTHead().insertRow();
    rows[0].forEach((c) => { const th = document.createElement('th'); th.textContent = c; head.appendChild(th); });
    const body = tbl.createTBody();
    rows.slice(1).forEach((r) => { const tr = body.insertRow(); r.forEach((c) => { tr.insertCell().textContent = c; }); });
  }

  function toggle(btn, wrap, showLabel, hideLabel) {
    btn.addEventListener('click', () => {
      const open = wrap.hidden; wrap.hidden = !open;
      btn.textContent = open ? hideLabel : showLabel;
      btn.setAttribute('aria-expanded', open);
    });
  }

  function onResize(fn) { let t; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fn, 150); }); }

  return { RTL, nf, nf1, rng, tooltip, line, bars, table, toggle, onResize };
})();
