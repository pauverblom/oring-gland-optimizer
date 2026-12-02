/* UI for the O-ring piston gland calculator / optimizer. Engine lives in oring.js. */
(function () {
  'use strict';
  const O = window.ORing;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const num = id => parseFloat($('#' + id).value);
  // loop instead of Math.min(...arr): spreading 100k+ values overflows the call stack
  const minOf = a => { let m = Infinity; for (const v of a) if (v < m) m = v; return m; };
  const maxOf = a => { let m = -Infinity; for (const v of a) if (v > m) m = v; return m; };
  const fmt = (v, d = 2) => (v == null || !isFinite(v)) ? '—' : v.toFixed(d);

  const state = { dynamic: true, strict: false };
  const STORE = 'oring-ui-v2';

  /* ------------------------------------------------------------------ tabs / toggles */
  function showTab(name) {
    $$('.tab').forEach(t => { const on = t.dataset.tab === name; t.classList.toggle('active', on); t.setAttribute('aria-selected', on); });
    $$('.panel').forEach(p => p.classList.toggle('active', p.id === 'tab-' + name));
    save();
  }
  $$('.tab').forEach(t => t.addEventListener('click', () => showTab(t.dataset.tab)));

  $$('[data-service]').forEach(b => b.addEventListener('click', () => {
    state.dynamic = b.dataset.service === 'dynamic';
    $$('[data-service]').forEach(x => x.classList.toggle('active', x === b));
    update(); estimate(); save();
  }));
  $('#strict').addEventListener('change', e => { state.strict = e.target.checked; update(); save(); });

  /* ------------------------------------------------------------------ persistence */
  const SAVE_IDS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'oWmax', 'oFill'];
  let loading = false;
  function save() {
    if (loading) return;
    const s = { dynamic: state.dynamic, strict: state.strict, tab: $('.tab.active').dataset.tab, v: {}, vars: VARS };
    SAVE_IDS.forEach(id => { s.v[id] = $('#' + id).value; });
    try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) { /* file:// may block storage */ }
  }
  function load() {
    let s; try { s = JSON.parse(localStorage.getItem(STORE)); } catch (e) { return; }
    if (!s) return;
    loading = true;
    Object.entries(s.v || {}).forEach(([id, v]) => { const el = $('#' + id); if (el) el.value = v; });
    (s.vars || []).forEach(sv => { const v = VARS.find(x => x.k === sv.k); if (v) Object.assign(v, sv); });
    state.dynamic = s.dynamic !== false; state.strict = !!s.strict;
    $$('[data-service]').forEach(x => x.classList.toggle('active', (x.dataset.service === 'dynamic') === state.dynamic));
    $('#strict').checked = state.strict;
    if (s.tab) showTab(s.tab);
    loading = false;
  }

  /* ------------------------------------------------------------------ CHECK DESIGN */
  const METRICS = [
    { k: 'squeeze', name: 'Radial squeeze', desc: 'Piston centred in the bore', unit: '%' },
    { k: 'ecc', name: 'Eccentric squeeze', desc: 'Piston pushed against one side', unit: '%' },
    { k: 'elong', name: 'ID stretch', desc: 'Ring stretched onto groove diameter', unit: '%' },
    { k: 'fill', name: 'Groove fill', desc: 'Ring volume / groove volume', unit: '%' },
    { k: 'comp_out', name: 'Circumferential compression', desc: 'Ring OD squeezed by the bore', unit: '%' },
  ];

  function inputs() { return ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map(num); }

  function update() {
    const v = inputs();
    if (v.some(x => !isFinite(x)) || v[0] <= 0 || v[1] <= 0) {
      $('#status').className = 'status warn';
      $('#status').textContent = 'Enter all dimensions to see the result.';
      return;
    }
    const [A, B, C, D, E, F, G] = v;
    const r = O.calc(A, B, C, D, E, F, G);
    const fl = O.flags(r, state.dynamic);
    const st = O.strict(r);
    const lim = O.limits(state.dynamic, state.strict);

    // tolerances under each input
    const t = r.tol;
    const tolTxt = (k, [lo, hi]) => {
      const n = v['ABCDEFG'.indexOf(k)];
      const d0 = lo - n, d1 = hi - n;
      const s = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(3);
      return `${s(d1)} / ${s(d0)}  →  ${lo.toFixed(3)} … ${hi.toFixed(3)}`;
    };
    $$('#tab-check .field').forEach(f => { const k = f.dataset.k; $('.tol', f).textContent = tolTxt(k, t[k]); });

    // metrics
    const rows = METRICS.map(m => {
      const [v0, v1] = r[m.k];
      const [lo, hi] = lim[m.k];
      let status = 'ok', label = 'OK';
      if (fl.includes(m.k)) { status = 'bad'; label = 'Out of range'; }
      const strictKey = m.k === 'elong' ? 'elong>0' : m.k === 'comp_out' ? 'comp_out<=3' : null;
      if (status === 'ok' && strictKey && st.includes(strictKey)) {
        status = state.strict ? 'bad' : 'warn';
        label = m.k === 'elong' ? 'No stretch' : 'Above 3 %';
      }
      if (status === 'ok' && lo == null && hi == null) { status = 'info'; label = 'Info'; }
      const scaleMax = Math.max(hi != null ? hi * 1.3 : 10, v1 * 1.08, m.k === 'fill' ? 100 : 0, 5);
      const pct = x => Math.max(0, Math.min(100, x / scaleMax * 100));
      const band = (lo != null || hi != null)
        ? `<div class="band" style="left:${pct(lo ?? 0)}%;width:${pct(hi ?? scaleMax) - pct(lo ?? 0)}%"></div>` : '';
      const ticks = [lo, hi].filter(x => x != null)
        .map(x => `<span class="tick" style="left:${pct(x)}%">${x}</span>`).join('');
      return `<tr class="flag-${status}">
        <td><span class="name">${m.name}</span><span class="desc">${m.desc}</span></td>
        <td class="num">${fmt(v0)}</td><td class="num">${fmt(v1)}</td>
        <td><div class="bar"><div class="track"></div>${band}
          <div class="val ${status === 'bad' ? 'bad' : ''}" style="left:${pct(v0)}%;width:${pct(v1) - pct(v0)}%"></div>${ticks}</div></td>
        <td><span class="chip ${status}">${label}</span></td></tr>`;
    });
    $('#metrics').innerHTML = rows.join('');

    const depth = (C - E) / 2;
    $('#extra').innerHTML = `
      <span>Gland depth <b>${fmt(depth, 3)}</b> mm</span>
      <span>Diametral clearance <b>${fmt(r.gap[0] * 2, 3)} … ${fmt(r.gap[1] * 2, 3)}</b> mm</span>
      <span>Extrusion gap (one side, max) <b>${fmt(r.extrusion_gap, 3)}</b> mm</span>
      <span>Stretched cross-section <b>${fmt(r.stretched_cs[0], 3)} … ${fmt(r.stretched_cs[1], 3)}</b> mm</span>`;

    // status
    const hard = fl.length > 0;
    const strictFail = state.strict && st.length > 0;
    const sc = O.score(r, state.dynamic, state.strict);
    const s = $('#status');
    if (hard || strictFail) {
      const names = [...fl.map(k => METRICS.find(m => m.k === k).name.toLowerCase()),
        ...(strictFail ? st.map(x => x === 'elong>0' ? 'no ID stretch' : 'circumferential compression > 3 %') : [])];
      s.className = 'status bad';
      s.innerHTML = `<b>Not acceptable</b> — ${names.join(', ')}.`;
    } else if (st.length) {
      s.className = 'status warn';
      s.innerHTML = `<b>Passes the calculator's checks</b>, but not the stricter guidance (${st.map(x => x === 'elong>0' ? 'ring has no stretch on the groove' : 'circumferential compression above 3 %').join('; ')}). Margin ${fmt(sc, 1)} %.`;
    } else {
      s.className = 'status ok';
      s.innerHTML = `<b>Design OK</b> across the full tolerance stack · ${state.dynamic ? 'dynamic' : 'static'} service · margin to nearest limit ${fmt(sc, 1)} %.`;
    }

    drawGland(A, B, C, D, E, F, G, r);
    save();
  }
  $$('#tab-check input').forEach(i => i.addEventListener('input', update));

  /* ------------------------------------------------------------------ gland diagram */
  function drawGland(A, B, C, D, E, F, G, r) {
    const svg = $('#diagram');
    const W = 560, H = 230, pad = 26;
    const depth = (C - E) / 2;               // groove bottom → bore
    const pist = (D - E) / 2;                // groove bottom → piston OD
    const Bs = (r.stretched_cs[0] + r.stretched_cs[1]) / 2;
    const half = Math.max(F * 1.25, B * 1.9);
    const yLo = -Math.max(B * 0.55, 0.6), yHi = Math.max(depth, Bs) + Math.max(B * 0.45, 0.5);
    const s = Math.min((W - 2 * pad) / (2 * half), (H - 2 * pad) / (yHi - yLo));
    const cx = W / 2, by = H - pad - (0 - yLo) * s; // groove bottom y in px
    const X = x => cx + x * s, Y = y => by - y * s;
    const g = Math.min(G, F / 2, Math.max(pist, 0));

    const left = X(-half - 2), right = X(half + 2);
    const piston = `M${left},${H + 2} L${left},${Y(pist)} L${X(-F / 2)},${Y(pist)}
      L${X(-F / 2)},${Y(g)} Q${X(-F / 2)},${Y(0)} ${X(-F / 2 + g)},${Y(0)}
      L${X(F / 2 - g)},${Y(0)} Q${X(F / 2)},${Y(0)} ${X(F / 2)},${Y(g)}
      L${X(F / 2)},${Y(pist)} L${right},${Y(pist)} L${right},${H + 2} Z`;
    const housing = `M${left},-2 L${left},${Y(depth)} L${right},${Y(depth)} L${right},-2 Z`;

    // installed shape: ellipse of equal area in the gland depth, capped at groove width
    const ry = Math.max(depth, 0.01) / 2;
    const rx = Math.min(Bs * Bs / (4 * ry), F / 2);
    const fl = O.flags(r, state.dynamic);

    const dimH = (x0, x1, y, label) => `
      <line class="dim" x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" marker-start="url(#ar)" marker-end="url(#ar)"/>
      <text x="${(x0 + x1) / 2}" y="${y - 5}" text-anchor="middle">${label}</text>`;
    const dimV = (x, y0, y1, label, anchor = 'start') => `
      <line class="dim" x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" marker-start="url(#ar)" marker-end="url(#ar)"/>
      <text x="${x + (anchor === 'start' ? 6 : -6)}" y="${(y0 + y1) / 2 + 4}" text-anchor="${anchor}">${label}</text>`;

    svg.innerHTML = `
      <defs>
        <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="7" height="7" fill="var(--metal)"/><line x1="0" y1="0" x2="0" y2="7" stroke="var(--metal-2)" stroke-width="2"/>
        </pattern>
        <marker id="ar" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M0,1 L7,4 L0,7" fill="none" stroke="var(--ink-3)" stroke-width="1.2"/></marker>
        <clipPath id="gl"><rect x="${X(-F / 2)}" y="${Y(depth)}" width="${F * s}" height="${depth * s}"/></clipPath>
      </defs>
      <path d="${housing}" fill="url(#hatch)" stroke="var(--metal-2)"/>
      <path d="${piston}" fill="url(#hatch)" stroke="var(--metal-2)"/>
      <text x="${left + 10}" y="${Y(depth) - 8}">Bore / cylinder</text>
      <text x="${left + 10}" y="${Math.min(H - 8, Y(pist) + 18)}">Piston</text>
      <ellipse cx="${X(0)}" cy="${Y(ry)}" rx="${rx * s}" ry="${ry * s}" fill="var(--ring)" clip-path="url(#gl)"
        ${fl.length ? 'opacity=".85"' : ''}/>
      <circle cx="${X(0)}" cy="${Y(Bs / 2)}" r="${Bs / 2 * s}" fill="none" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="4 3"/>
      ${dimH(X(-F / 2), X(F / 2), Y(yLo) + 4 + 14, `F ${fmt(F, 2)}`)}
      ${dimV(X(F / 2) + 26, Y(0), Y(depth), `depth ${fmt(depth, 3)}`)}
      ${dimV(X(-F / 2) - 26, Y(0), Y(Bs), `Ø ${fmt(Bs, 2)}`, 'end')}
    `;
  }

  /* ------------------------------------------------------------------ OPTIMIZE */
  // Every dimension can be fixed (one value) or free (searched over a range).
  // E and F accept blank from/to = automatic bounds that follow B, C and D.
  const VARS = [
    { k: 'A', name: 'O-ring ID', fixed: true, v: 96, from: 80, to: 97, step: 0.1 },
    { k: 'B', name: 'Cross-section', fixed: false, v: 2.62, from: 0.8, to: 6, step: 0.05, useList: true,
      list: '1.78, 2, 2.5, 2.62, 3, 3.53, 4, 5, 5.33, 6.99' },
    { k: 'C', name: 'Bore Ø', fixed: true, v: 98, from: 98, to: 99, step: 0.1 },
    { k: 'D', name: 'Piston Ø', fixed: true, v: 98, from: 97, to: 98, step: 0.1 },
    { k: 'E', name: 'Groove Ø', fixed: false, v: 94, from: '', to: '', step: 0.05 },
    { k: 'F', name: 'Groove width', fixed: false, v: 3.6, from: '', to: '', step: 0.1 },
    { k: 'G', name: 'Root radius', fixed: true, v: 0.2, from: 0, to: 0.6, step: 0.1 },
  ];
  const AUTO_HINT = {
    E: 'Leave from/to blank for automatic bounds: C − 2B − 0.5 … D',
    F: 'Leave from/to blank for automatic bounds: B … max width × B',
  };
  const LABEL = {
    A: 'O-ring ID A (mm)', B: 'Cross-section B (mm)', C: 'Bore Ø C (mm)', D: 'Piston Ø D (mm)',
    E: 'Groove Ø E (mm)', F: 'Groove width F (mm)', G: 'Root radius G (mm)',
    depth: 'Gland depth (% of B)', score: 'Margin (%)',
  };
  const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

  function renderVars() {
    $('#vars').innerHTML = VARS.map(v => {
      const auto = AUTO_HINT[v.k] ? 'placeholder="auto"' : '';
      let body;
      if (v.fixed) {
        body = '';
      } else {
        const range = (v.k === 'B' && v.useList)
          ? `<input type="text" class="listin" data-f="list" value="${esc(v.list)}" aria-label="Cross-section sizes">`
          : `<div class="trio">
              <label>from<input type="number" step="any" data-f="from" value="${esc(v.from)}" ${auto}></label>
              <label>to<input type="number" step="any" data-f="to" value="${esc(v.to)}" ${auto}></label>
              <label>step<input type="number" step="any" data-f="step" value="${esc(v.step)}"></label></div>`;
        body = range +
          (v.k === 'B' ? `<label class="sub"><input type="checkbox" data-f="useList" ${v.useList ? 'checked' : ''}> Standard sizes only</label>` : '') +
          (AUTO_HINT[v.k] ? `<p class="hint note">${AUTO_HINT[v.k]}</p>` : '');
      }
      return `<div class="vrow ${v.fixed ? '' : 'free'}" data-k="${v.k}">
        <div class="vrow-head"><span class="vname">${v.name} <b>${v.k}</b></span>
          ${v.fixed ? `<input class="inline" type="number" step="any" data-f="v" value="${esc(v.v)}" aria-label="${v.name} value">` : ''}
          <label class="fix"><input type="checkbox" data-f="fixed" ${v.fixed ? 'checked' : ''}> Fixed</label></div>
        ${body}</div>`;
    }).join('');
  }
  const varOf = el => VARS.find(x => x.k === el.closest('.vrow').dataset.k);
  $('#vars').addEventListener('input', e => {
    const el = e.target, f = el.dataset.f;
    if (!f || el.type === 'checkbox') return;
    varOf(el)[f] = el.value; estimate(); save();
  });
  $('#vars').addEventListener('change', e => {
    const el = e.target, f = el.dataset.f;
    if (!f || el.type !== 'checkbox') return;
    varOf(el)[f] = el.checked; renderVars(); estimate(); save();
  });
  ['oWmax', 'oFill'].forEach(id => $('#' + id).addEventListener('input', () => { estimate(); save(); }));
  $('#loadCheck').addEventListener('click', () => {
    VARS.forEach(v => { v.v = $('#' + v.k).value; });
    renderVars(); estimate(); save();
  });

  /** Turn the variable rows into lists to search; returns { errors } when something is invalid. */
  function spec() {
    const P = x => (x === '' || x == null) ? NaN : parseFloat(x);
    const sp = { Wmax: num('oWmax'), fillT: num('oFill'), lists: {}, free: [], errors: [], auto: {} };
    for (const v of VARS) {
      if (v.fixed) {
        const x = P(v.v);
        if (!isFinite(x)) sp.errors.push(`${v.k}: enter a value`);
        sp.lists[v.k] = [x];
        continue;
      }
      sp.free.push(v.k);
      if (v.k === 'B' && v.useList) {
        const l = [...new Set(String(v.list).split(/[,;\s]+/).map(parseFloat).filter(x => x > 0))].sort((a, b) => a - b);
        if (!l.length) sp.errors.push('B: list at least one size');
        sp.lists.B = l;
        continue;
      }
      const a = P(v.from), b = P(v.to), s = P(v.step);
      if (!(s > 0)) { sp.errors.push(`${v.k}: step must be > 0`); continue; }
      if (AUTO_HINT[v.k]) {
        if (isFinite(a) && isFinite(b) && b < a) sp.errors.push(`${v.k}: "to" is below "from"`);
        sp.auto[v.k] = { a, b, s };
        continue;
      }
      if (!isFinite(a) || !isFinite(b)) { sp.errors.push(`${v.k}: enter from and to`); continue; }
      if (b < a) { sp.errors.push(`${v.k}: "to" is below "from"`); continue; }
      sp.lists[v.k] = O.frange(a, b, s);
    }
    if (!(sp.Wmax > 0)) sp.errors.push('Auto max width must be > 0');
    if (!isFinite(sp.fillT)) sp.errors.push('Enter a target fill');
    sp.Elist = (B, C, D) => {
      const r = sp.auto.E; if (!r) return sp.lists.E;
      const lo = isFinite(r.a) ? r.a : Math.round((C - 2 * B - 0.5) / r.s) * r.s;
      const hi = isFinite(r.b) ? r.b : D - r.s;
      return hi >= lo ? O.frange(lo, hi, r.s) : [];
    };
    sp.Flist = B => {
      const r = sp.auto.F; if (!r) return sp.lists.F;
      const lo = isFinite(r.a) ? r.a : Math.round(B * 10) / 10;
      const hi = isFinite(r.b) ? r.b : Math.round(B * sp.Wmax * 10) / 10;
      return hi >= lo ? O.frange(lo, hi, r.s) : [];
    };
    // outer loops (everything except E and F), decoded from a single job index
    sp.outer = ['C', 'D', 'G', 'B', 'A'];
    sp.jobs = sp.errors.length ? 0 : sp.outer.reduce((n, k) => n * sp.lists[k].length, 1);
    return sp;
  }
  function decode(sp, i) {
    const o = {};
    for (let j = sp.outer.length - 1; j >= 0; j--) {
      const L = sp.lists[sp.outer[j]]; o[sp.outer[j]] = L[i % L.length]; i = Math.floor(i / L.length);
    }
    return o;
  }

  function countEvals(sp) {
    if (sp.errors.length) return 0;
    const L = sp.lists, perB = L.B.reduce((n, B) => n + sp.Elist(B, L.C[0], L.D[0]).length, 0);
    return perB * L.A.length * L.C.length * L.D.length * L.G.length;
  }
  function estimate() {
    const sp = spec(), el = $('#estimate');
    if (sp.errors.length) { el.textContent = sp.errors[0]; el.style.color = 'var(--bad)'; return; }
    el.style.color = '';
    const n = countEvals(sp);
    el.textContent = sp.free.length
      ? `Searching ${sp.free.join(', ')} · ≈ ${Math.round(n).toLocaleString()} combinations`
      : 'Everything is fixed, so this checks one design (and is the same as Check design).';
  }

  let results = null, running = false;
  const MAX_FOUND = 1e6;

  function evaluate(sp, A, B, C, D, E, G) {
    if (C < D || !(E > 0) || E >= D || E / A > 1.1) return null;    // piston bigger than bore / no groove / elongation certainly > 8 %
    const Fs = sp.Flist(B); if (!Fs.length) return null;
    const Fmax = Fs[Fs.length - 1];
    const rMax = O.calc(A, B, C, D, E, Fmax, G);
    if (O.flags(rMax, state.dynamic).length) return null;  // includes fill at the widest groove
    if (state.strict && O.strict(rMax).length) return null;
    let Fmin = Fmax, Frec = Fmax, r = rMax;
    if (Fs.length > 1) {
      // fill falls monotonically with width → binary search for the narrowest passing / target width
      const fillAt = F => O.calc(A, B, C, D, E, F, G).fill;
      const first = pred => { let lo = 0, hi = Fs.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (pred(Fs[m])) hi = m; else lo = m + 1; } return Fs[lo]; };
      Fmin = first(F => { const f = fillAt(F); return f[0] <= 85 && f[1] <= 85; });
      if (rMax.fill[1] <= sp.fillT) Frec = first(F => fillAt(F)[1] <= sp.fillT);
      r = O.calc(A, B, C, D, E, Frec, G);
    }
    return { A, B, C, D, E, F: Frec, Fmin, G, score: O.score(r, state.dynamic, state.strict),
      sq: r.squeeze, ecc: r.ecc, el: r.elong, fill: r.fill, co: r.comp_out };
  }

  function run() {
    if (running) return;
    const sp = spec();
    if (sp.errors.length) { ostatus('warn', `Fix the search space first: ${sp.errors.join('; ')}.`); return; }
    const n = countEvals(sp);
    if (n > 3e7 && !confirm(`This search has about ${Math.round(n / 1e6)} million combinations and may take a while. Run it anyway?`)) return;
    running = true;
    const btn = $('#run'); btn.disabled = true; btn.textContent = 'Searching…';
    const bar = $('.progress'); bar.hidden = false;
    const found = [];
    let truncated = false, j = 0;
    const t0 = performance.now();
    (function step() {
      const end = performance.now() + 30;
      while (j < sp.jobs && performance.now() < end) {
        const { A, B, C, D, G } = decode(sp, j++);
        for (const E of sp.Elist(B, C, D)) {
          const d = evaluate(sp, A, B, C, D, E, G);
          if (d) { if (found.length < MAX_FOUND) found.push(d); else truncated = true; }
        }
      }
      $('div', bar).style.width = (j / sp.jobs * 100) + '%';
      if (j < sp.jobs) { setTimeout(step, 0); return; }
      running = false; btn.disabled = false; btn.textContent = 'Find feasible designs'; bar.hidden = true;
      results = { sp, found, truncated, ms: performance.now() - t0, dynamic: state.dynamic, strict: state.strict };
      renderResults();
    })();
  }
  $('#run').addEventListener('click', run);

  function ostatus(kind, html) { const s = $('#ostatus'); s.className = 'status ' + kind; s.innerHTML = html; }
  const designTxt = d => 'ABCDEFG'.split('').map(k => `${k} ${fmt(d[k], k === 'F' ? 1 : 2)}`).join(' · ');
  const val = (d, k) => k === 'depth' ? (d.C - d.E) / (2 * d.B) * 100 : d[k];

  function renderResults() {
    const { sp, found } = results;
    const mode = `${results.dynamic ? 'dynamic' : 'static'}${results.strict ? ', strict guidance' : ''}`;
    ['chartCard', 'topCard'].forEach(id => { $('#' + id).hidden = !found.length; });
    $('#summaryCard').hidden = !found.length || !sp.free.length;
    if (!found.length && !sp.free.length) {
      ostatus('bad', `<b>This design does not pass</b> (${mode}). Everything is fixed: open it in <b>Check design</b> to see which check fails, or untick <b>Fixed</b> on something to search.`);
      return;
    }
    if (!found.length) {
      ostatus('bad', `<b>No feasible design</b> in this search space (${mode}). Free up another dimension, widen the ranges${results.strict ? ', or turn off strict guidance' : ', or try static service'}.`);
      return;
    }
    found.sort((a, b) => b.score - a.score);
    ostatus('ok', `<b>${found.length.toLocaleString()} feasible designs</b> (${mode}, ${(results.ms / 1000).toFixed(1)} s)` +
      (results.truncated ? ` — stopped storing after ${MAX_FOUND.toLocaleString()}, narrow the ranges for a complete picture` : '') +
      `. Best margin ${fmt(found[0].score, 1)} %: ${designTxt(found[0])} — <a href="#" data-open="0">open it</a>.`);

    // axis + grouping choices follow whatever was searched
    const axes = [...sp.free, ...(sp.free.includes('E') || sp.free.includes('B') ? ['depth'] : []), 'score'];
    const opts = (sel, def) => { sel.innerHTML = axes.map(k => `<option value="${k}">${LABEL[k]}</option>`).join(''); sel.value = def; };
    const hasBE = sp.free.includes('B') && sp.free.includes('E');
    const others = sp.free.filter(k => k !== 'F');
    const x = hasBE ? 'B' : (others[0] || sp.free[0] || 'score');
    const y = hasBE ? 'depth' : (others.find(k => k !== x) || 'score');
    opts($('#axX'), x); opts($('#axY'), y === x ? 'score' : y);
    $('#groupBy').innerHTML = sp.free.map(k => `<option value="${k}">${LABEL[k]}</option>`).join('');
    $('#groupBy').value = sp.free.includes('B') ? 'B' : sp.free[0];

    renderSummary();
    renderTop();
    drawChart();
  }

  function renderSummary() {
    const { sp, found } = results;
    const g = $('#groupBy').value; if (!g) return;
    const rest = sp.free.filter(k => k !== g);
    const groups = new Map();
    for (const d of found) { const k = d[g]; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(d); }
    const keys = [...groups.keys()].sort((a, b) => a - b);
    const rows = keys.slice(0, 500).map(k => {
      const ds = groups.get(k), top = ds[0];          // found is sorted by score → first is best
      const rng = f => { const vs = ds.map(d => d[f]); const lo = minOf(vs), hi = maxOf(vs); return lo === hi ? fmt(lo) : `${fmt(lo)} – ${fmt(hi)}`; };
      return `<tr><td>${fmt(k)}</td><td>${ds.length.toLocaleString()}</td>
        ${rest.map(f => `<td>${rng(f)}</td>`).join('')}
        ${sp.free.includes('F') ? `<td>${fmt(minOf(ds.map(d => d.Fmin)), 1)}</td>` : ''}
        <td class="margin">${fmt(top.score, 1)}</td>
        <td>${rest.map(f => fmt(top[f], f === 'F' ? 1 : 2)).join(' / ')}</td>
        <td><button class="open" data-open="${found.indexOf(top)}">Open</button></td></tr>`;
    });
    $('#summary').innerHTML = `<thead><tr><th>${g}</th><th>Designs</th>${rest.map(f => `<th>${f} range</th>`).join('')}
      ${sp.free.includes('F') ? '<th>Min width F</th>' : ''}<th>Best margin %</th><th>Best ${rest.join(' / ')}</th><th></th></tr></thead>
      <tbody>${rows.join('')}</tbody>` + (keys.length > 500 ? `<tfoot><tr><td colspan="99" class="hint">Showing the first 500 of ${keys.length} groups.</td></tr></tfoot>` : '');
  }
  $('#groupBy').addEventListener('change', renderSummary);

  function renderTop() {
    const { sp, found } = results;
    const fr = k => sp.free.includes(k) ? 'free' : '';
    const r2 = ([a, b], d = 1) => `${fmt(a, d)}–${fmt(b, d)}`;
    $('#top').innerHTML = `<thead><tr><th>Margin %</th>${'ABCDEFG'.split('').map(k => `<th class="${fr(k)}">${k}</th>`).join('')}
      ${sp.free.includes('F') ? '<th>min F</th>' : ''}<th>Squeeze %</th><th>Eccentric %</th><th>Stretch %</th><th>Fill %</th><th>Circ. comp. %</th><th></th></tr></thead><tbody>` +
      found.slice(0, 100).map((d, i) => `<tr><td class="margin">${fmt(d.score, 1)}</td>
        ${'ABCDEFG'.split('').map(k => `<td class="${fr(k)}">${fmt(d[k], k === 'F' ? 1 : 2)}</td>`).join('')}
        ${sp.free.includes('F') ? `<td>${fmt(d.Fmin, 1)}</td>` : ''}
        <td>${r2(d.sq)}</td><td>${r2(d.ecc)}</td><td>${r2(d.el)}</td><td>${r2(d.fill)}</td><td>${r2(d.co)}</td>
        <td><button class="open" data-open="${i}">Open</button></td></tr>`).join('') + '</tbody>';
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-open]');
    if (!t || !results) return;
    e.preventDefault();
    openDesign(results.found[+t.dataset.open]);
  });

  function openDesign(d) {
    'ABCDEFG'.split('').forEach(k => { $('#' + k).value = +d[k].toFixed(k === 'F' || k === 'G' ? 2 : 3); });
    showTab('check'); update();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ------------------------------------------------------------------ chart */
  let chartPts = [];
  function colorFor(t) {
    const stops = [[232, 196, 106], [127, 191, 156], [15, 110, 99]];
    const x = Math.max(0, Math.min(1, t)) * 2, i = Math.min(1, Math.floor(x)), f = x - i;
    const c = stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
    return `rgb(${c})`;
  }
  function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x))); const f = x / p; return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p; }
  function extent(vs) {
    let lo = Infinity, hi = -Infinity; for (const v of vs) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const pad = Math.max((hi - lo) * 0.06, Math.abs(hi) * 0.002, 0.05);
    return [lo - pad, hi + pad];
  }
  function dotSize(vs, scale) {
    const u = [...new Set(vs.map(v => +v.toFixed(6)))].sort((a, b) => a - b);
    if (u.length < 2 || u.length > 150) return 4;
    let m = Infinity; for (let i = 1; i < u.length; i++) m = Math.min(m, u[i] - u[i - 1]);
    return Math.max(3, Math.min(12, m * scale * 0.8));
  }

  function drawChart() {
    if (!results || !results.found.length) return;
    const kx = $('#axX').value, ky = $('#axY').value;
    const cv = $('#chart'), dpr = window.devicePixelRatio || 1;
    const Wc = cv.clientWidth, Hc = 320;
    cv.width = Wc * dpr; cv.height = Hc * dpr;
    const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, Wc, Hc);

    // best design per (x, y) cell; found is sorted by score so the first hit wins
    const cell = new Map();
    for (const d of results.found) {
      const key = val(d, kx).toFixed(5) + '|' + val(d, ky).toFixed(5);
      if (!cell.has(key)) cell.set(key, d);
    }
    const pts = [...cell.values()];
    const xs = pts.map(d => val(d, kx)), ys = pts.map(d => val(d, ky));
    const [x0, x1] = extent(xs), [y0, y1] = extent(ys);
    const m = { l: 60, r: 12, t: 10, b: 38 };
    const sx = (Wc - m.l - m.r) / (x1 - x0), sy = (Hc - m.t - m.b) / (y1 - y0);
    const X = v => m.l + (v - x0) * sx, Y = v => Hc - m.b - (v - y0) * sy;

    const css = getComputedStyle(document.documentElement);
    ctx.font = '11px ui-monospace, Menlo, monospace'; ctx.fillStyle = css.getPropertyValue('--ink-3');
    ctx.strokeStyle = css.getPropertyValue('--line'); ctx.lineWidth = 1;
    const ticks = (a, b, n) => { const st = niceStep((b - a) / n); const out = []; for (let v = Math.ceil(a / st) * st; v <= b + 1e-9; v += st) out.push(+v.toFixed(6)); return out; };
    ctx.textAlign = 'center';
    for (const v of ticks(x0, x1, 8)) { ctx.beginPath(); ctx.moveTo(X(v), m.t); ctx.lineTo(X(v), Hc - m.b); ctx.stroke(); ctx.fillText(v, X(v), Hc - m.b + 15); }
    ctx.textAlign = 'right';
    for (const v of ticks(y0, y1, 6)) { ctx.beginPath(); ctx.moveTo(m.l, Y(v)); ctx.lineTo(Wc - m.r, Y(v)); ctx.stroke(); ctx.fillText(v, m.l - 6, Y(v) + 4); }
    ctx.fillStyle = css.getPropertyValue('--ink-2'); ctx.font = '12px -apple-system, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText(LABEL[kx], m.l + (Wc - m.l - m.r) / 2, Hc - 6);
    ctx.save(); ctx.translate(13, m.t + (Hc - m.t - m.b) / 2); ctx.rotate(-Math.PI / 2); ctx.fillText(LABEL[ky], 0, 0); ctx.restore();

    const smin = minOf(pts.map(d => d.score)), smax = maxOf(pts.map(d => d.score));
    const w = dotSize(xs, sx), h = dotSize(ys, sy);
    chartPts = pts.map(d => ({ d, x: X(val(d, kx)), y: Y(val(d, ky)) }));
    [...chartPts].reverse().forEach(p => {   // draw worst first so the best sit on top
      ctx.fillStyle = colorFor((p.d.score - smin) / ((smax - smin) || 1));
      ctx.fillRect(p.x - w / 2, p.y - h / 2, w, h);
    });
    const best = chartPts[0];
    ctx.strokeStyle = css.getPropertyValue('--ink'); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(best.x, best.y, 8, 0, Math.PI * 2); ctx.stroke();
  }
  ['axX', 'axY'].forEach(id => $('#' + id).addEventListener('change', drawChart));

  function nearest(ev) {
    const rc = $('#chart').getBoundingClientRect();
    const x = ev.clientX - rc.left, y = ev.clientY - rc.top;
    let best = null, bd = 144;
    for (const p of chartPts) { const dd = (p.x - x) ** 2 + (p.y - y) ** 2; if (dd < bd) { bd = dd; best = p; } }
    return best;
  }
  $('#chart').addEventListener('mousemove', ev => {
    const p = nearest(ev), tip = $('#tip');
    if (!p) { tip.hidden = true; return; }
    const d = p.d;
    tip.hidden = false;
    tip.innerHTML = `${'ABCDEFG'.split('').map(k => `${k} ${fmt(d[k], k === 'F' ? 1 : 2)}`).slice(0, 4).join(' · ')}<br>` +
      `${'ABCDEFG'.split('').map(k => `${k} ${fmt(d[k], k === 'F' ? 1 : 2)}`).slice(4).join(' · ')}<br>margin ${fmt(d.score, 1)} %`;
    const cw = $('#chart').clientWidth;
    tip.style.left = Math.min(p.x + 12, cw - 250) + 'px'; tip.style.top = (p.y - 10) + 'px';
  });
  $('#chart').addEventListener('mouseleave', () => { $('#tip').hidden = true; });
  $('#chart').addEventListener('click', ev => { const p = nearest(ev); if (p) openDesign(p.d); });
  window.addEventListener('resize', () => { if (!$('#chartCard').hidden) drawChart(); });

  /* ------------------------------------------------------------------ init */
  load();
  renderVars();
  update();
  estimate();
})();
