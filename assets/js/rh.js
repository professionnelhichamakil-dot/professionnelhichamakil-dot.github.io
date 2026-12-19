// Démo RH : 420 collaborateurs fictifs, générés de façon déterministe.
(function () {
  const T = window.DEMO_T, C = window.Charts;
  const $ = (id) => document.getElementById(id);
  const rnd = C.rng(77);
  const deptSize = [180, 70, 45, 30, 95];
  const deptBase = [6500, 14000, 12000, 10500, 9000];
  const deptGap = [0.06, 0.11, 0.08, 0.03, 0.14]; // écart femmes/hommes visé par département
  const E = [];
  deptSize.forEach((n, d) => { for (let i = 0; i < n; i++) {
    const years = Math.floor(rnd() * rnd() * 22);
    const woman = rnd() < (d === 3 ? 0.7 : d === 1 ? 0.3 : 0.48);
    const perf = Math.min(5, Math.max(1, Math.round(3 + (rnd() + rnd() - 1) * 2.2)));
    let salary = deptBase[d] * (1 + years * 0.035) * (0.82 + perf * 0.07) * (0.92 + rnd() * 0.16);
    E.push({ d, years, woman, perf, salary: Math.round(salary / 10) * 10 });
  } });
  // Calage : l'écart femmes/hommes de chaque département vaut exactement deptGap
  deptGap.forEach((g, d) => {
    const w = E.filter((e) => e.d === d && e.woman), m = E.filter((e) => e.d === d && !e.woman);
    const am = m.reduce((s, e) => s + e.salary, 0) / m.length, aw = w.reduce((s, e) => s + e.salary, 0) / w.length;
    const k = (1 - g) * am / aw;
    w.forEach((e) => { e.salary = Math.round(e.salary * k / 10) * 10; });
  });
  const tip = C.tooltip($('demo'));
  const money = (v) => C.nf.format(Math.round(v)) + ' ' + T.currency;
  const short = (v) => v >= 1e6 ? C.nf1.format(v / 1e6) + ' ' + T.million + ' ' + T.currency : money(v);
  const avg = (a) => a.reduce((s, e) => s + e.salary, 0) / (a.length || 1);
  const median = (a) => { const s = a.map((e) => e.salary).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
  const gapOf = (a) => { const w = a.filter((e) => e.woman), m = a.filter((e) => !e.woman); return w.length && m.length ? (avg(m) - avg(w)) / avg(m) * 100 : 0; };
  const pct = (v) => C.nf1.format(v) + ' %';
  const senBucket = (y) => y < 2 ? 0 : y <= 5 ? 1 : y <= 10 ? 2 : 3;

  function render() {
    const f = $('f-dept').value;
    const S = f === 'all' ? E : E.filter((e) => e.d === +f);
    const payroll = S.reduce((s, e) => s + e.salary, 0) * 12;
    $('k-payroll').textContent = short(payroll);
    $('k-head').textContent = C.nf.format(S.length);
    $('k-avg').textContent = money(avg(S));
    $('k-gap').textContent = pct(gapOf(S));
    const sen = [0, 1, 2, 3].map((b) => avg(S.filter((e) => senBucket(e.years) === b)));
    C.bars($('c-sen'), T.seniority, sen, tip, { value: money }, { labelW: 140 });
    const perf = [1, 2, 3, 4, 5].map((p) => avg(S.filter((e) => e.perf === p)));
    C.bars($('c-perf'), T.perf, perf, tip, { value: money }, { labelW: 140 });
    const gaps = T.depts.map((_, d) => gapOf(E.filter((e) => e.d === d)));
    const worst = gaps.indexOf(Math.max(...gaps));
    C.bars($('c-gap'), T.depts, gaps, tip, { value: pct }, { labelW: 160, highlight: f === 'all' ? worst : +f });
    // Talents sous-payés : note 4-5 et salaire sous la médiane de leur département
    const med = T.depts.map((_, d) => median(E.filter((e) => e.d === d)));
    const under = S.filter((e) => e.perf >= 4 && e.salary < med[e.d]);
    const budget = under.reduce((s, e) => s + (med[e.d] - e.salary), 0) * 12;
    const fill = (s) => s.replace('{gapDept}', T.depts[worst]).replace('{gapValue}', pct(gaps[worst]))
      .replace('{under}', C.nf.format(under.length)).replace('{budget}', short(budget))
      .replace('{budgetShare}', pct(budget / payroll * 100));
    const ol = $('recos'); ol.replaceChildren();
    T.recos.forEach((r) => { const li = document.createElement('li'); li.textContent = fill(r); ol.appendChild(li); });
    const rows = [[T.col_dept, T.kpi_headcount, T.kpi_avg, T.col_women, T.col_men, T.kpi_gap]];
    T.depts.forEach((name, d) => {
      const a = E.filter((e) => e.d === d);
      rows.push([name, C.nf.format(a.length), money(avg(a)), money(avg(a.filter((e) => e.woman))), money(avg(a.filter((e) => !e.woman))), pct(gapOf(a))]);
    });
    C.table($('t-data'), rows);
  }
  $('f-dept').addEventListener('change', render);
  C.toggle($('t-toggle'), $('t-wrap'), T.table_show, T.table_hide);
  C.onResize(render);
  render();
})();
