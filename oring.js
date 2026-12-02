/* O-ring piston gland calculator — JS port of piston.py (same formulas, same tables).
 * Works in the browser (window.ORing) and in Node (module.exports).
 *
 * A = O-ring ID, B = cross-section, C = bore dia, D = piston dia,
 * E = groove (root) dia, F = groove width, G = groove root radius. All in mm.
 */
(function (root) {
  'use strict';

  const PI_ = 3.142; // the page uses 3.142 in some formulas and Math.PI in others

  const LIMITS = [6, 10, 18, 30, 40, 50, 65, 80, 100, 120, 140, 160, 180, 200, 225, 250,
    280, 315, 355, 400, 500, 630, 800, 1000];
  const H8_UP = [0.018, 0.022, 0.027, 0.033, 0.039, 0.039, 0.046, 0.046, 0.054, 0.054, 0.063,
    0.063, 0.063, 0.072, 0.072, 0.072, 0.081, 0.081, 0.089, 0.089, 0.097, 0.11,
    0.125, 0.14];
  const F7_LO = [-0.022, -0.028, -0.034, -0.041, -0.05, -0.05, -0.06, -0.06, -0.071, -0.071,
    -0.083, -0.083, -0.083, -0.096, -0.096, -0.096, -0.108, -0.108, -0.119, -0.119,
    -0.131, -0.146, -0.16, -0.176];
  const F7_UP = [-0.01, -0.013, -0.016, -0.02, -0.025, -0.025, -0.03, -0.03, -0.036, -0.036,
    -0.043, -0.043, -0.043, -0.05, -0.05, -0.05, -0.056, -0.056, -0.062, -0.062,
    -0.068, -0.076, -0.08, -0.086];
  const H9_LO = [-0.030, -0.036, -0.043, -0.052, -0.062, -0.062, -0.074, -0.074, -0.087, -0.087,
    -0.100, -0.100, -0.100, -0.115, -0.115, -0.115, -0.130, -0.130, -0.140, -0.140,
    -0.155, -0.175, -0.200, 0.230];

  function lookup(size, table) {
    for (let i = 0; i < LIMITS.length; i++) if (size <= LIMITS[i]) return table[i];
    return 0.0;
  }

  function tolId(a) {
    const t = Math.pow(a, 0.95) * 0.009 + 0.11;
    return [a - t, a + t];
  }

  const CS_LIM = [2.25, 3.15, 4.50, 6.30, 8.40, 10, 12];
  const CS_TOL = [0.08, 0.09, 0.10, 0.13, 0.15, 0.21, 0.25];
  function tolCs(b) {
    for (let i = 0; i < CS_LIM.length; i++) if (b < CS_LIM[i]) return [b - CS_TOL[i], b + CS_TOL[i]];
    return [b, b];
  }

  /** Tolerance bands of every input, as used by calc(). */
  function tolerances(A, B, C, D, E, F, G) {
    return {
      A: tolId(A),
      B: tolCs(B),
      C: [C, C + lookup(C, H8_UP)],
      D: [D + lookup(D, F7_LO), D + lookup(D, F7_UP)],
      E: [E + lookup(E, H9_LO), E],
      F: [F, F + 0.2],
      G: [Math.max(G - 0.2, 0), G],
    };
  }

  function red(x) {
    return x < 3 ? 0.01 + 1.06 * x - 0.1 * x * x : 0.56 + 0.59 * x - 0.0046 * x * x;
  }

  function calc(A, B, C, D, E, F, G) {
    const t = tolerances(A, B, C, D, E, F, G);
    const [a0, a1] = t.A, [b0, b1] = t.B, [c0, c1] = t.C, [d0, d1] = t.D;
    const [e0, e1] = t.E, [f0, f1] = t.F, [g0, g1] = t.G;
    const PI = Math.PI;

    const extrusionGap = c1 - d0;
    const co0 = (PI_ * (a0 + 2 * b0) - PI_ * c1) / (PI_ * (a0 + 2 * b0)) * 100;
    const co1 = (PI_ * (a1 + 2 * b1) - PI_ * c0) / (PI_ * (a1 + 2 * b1)) * 100;
    const co = [Math.max(co0, 0), Math.max(co1, 0)];

    const el = [Math.max(e0 / a1 * 100 - 100, 0), Math.max(e1 / a0 * 100 - 100, 0)];

    const r0 = red(el[0]), r1 = red(el[1]);
    const cs0 = (100 - r1) / 100 * b0;
    const cs1 = (100 - r0) / 100 * b1;

    const sq = [Math.max((cs0 - (c1 - e0) / 2) / cs0 * 100, 0),
      Math.max((cs1 - (c0 - e1) / 2) / cs1 * 100, 0)];

    const seal = [PI * (b0 / 2) ** 2 * 2 * PI * (a0 / 2 + b0 / 2),
      PI * (b1 / 2) ** 2 * 2 * PI * (a1 / 2 + b1 / 2)];
    const gvMin = f0 * PI * ((c0 / 2) ** 2 - (e1 / 2) ** 2)
      - ((2 * g1 * PI * ((e1 / 2 + 2 * g1) ** 2 - (e1 / 2) ** 2))
        - (PI * g1 ** 2) * (PI * 2 * (e1 / 2 + g1))) / 2;
    const gvMax = f1 * PI * ((c1 / 2) ** 2 - (e0 / 2) ** 2)
      - ((2 * g0 * PI * ((e0 / 2 + 2 * g0) ** 2 - (e0 / 2) ** 2))
        - (PI * g0 ** 2) * (PI * 2 * (e0 / 2 + 2 * g0)));
    const fill = [seal[0] / gvMax * 100, seal[1] / gvMin * 100];

    const ecc = [Math.max(((cs0 - (d1 - e0) / 2) - extrusionGap) / cs0 * 100, 0),
      Math.max((cs1 - (d0 - e1) / 2) / cs1 * 100, 0)];

    return {
      squeeze: sq, fill, elong: el, comp_out: co, ecc,
      gap: [(c0 - d1) / 2, (c1 - d0) / 2], extrusion_gap: extrusionGap,
      stretched_cs: [cs0, cs1], tol: t,
    };
  }

  /** Exactly the red flags the page shows. */
  function flags(r, dynamic = true) {
    const hi = dynamic ? 20 : 35;
    const bad = [];
    if (r.squeeze.some(v => v < 8 || v > hi)) bad.push('squeeze');
    if (r.ecc.some(v => v < 8 || v > 35)) bad.push('ecc');
    if (r.elong.some(v => v > 8)) bad.push('elong');
    if (r.fill.some(v => v > 85)) bad.push('fill');
    return bad;
  }

  /** Additional guidance in the page's help text (not highlighted by the page). */
  function strict(r) {
    const bad = [];
    if (r.elong[0] <= 0) bad.push('elong>0');
    if (r.comp_out[1] > 3) bad.push('comp_out<=3');
    return bad;
  }

  /** Allowed band for each metric; null = no limit on that side. */
  function limits(dynamic = true, useStrict = false) {
    return {
      squeeze: [8, dynamic ? 20 : 35],
      ecc: [8, 35],
      elong: [useStrict ? 0 : null, 8],
      fill: [null, 85],
      comp_out: [null, useStrict ? 3 : null],
    };
  }

  /**
   * Robustness score: smallest normalised distance (in %) of any min/max value
   * to its limit, ignoring fill (fill is controlled by choosing the groove width).
   * Higher = more margin. Negative = violates a limit.
   */
  function score(r, dynamic = true, useStrict = false) {
    const L = limits(dynamic, useStrict);
    let m = Infinity;
    for (const k of ['squeeze', 'ecc', 'elong', 'comp_out']) {
      const [lo, hi] = L[k];
      const [v0, v1] = r[k];
      const span = (lo != null && hi != null) ? (hi - lo) / 2 : (hi != null ? hi : 10);
      if (lo != null) m = Math.min(m, (v0 - lo) / span);
      if (hi != null) m = Math.min(m, (hi - v1) / span);
      if (k === 'elong' && lo != null && v0 <= 0) m = Math.min(m, -0.01);
    }
    return m * 100;
  }

  function frange(a, b, s) {
    const n = Math.round((b - a) / s);
    const out = [];
    for (let i = 0; i <= n; i++) out.push(Math.round((a + i * s) * 1e4) / 1e4);
    return out;
  }

  const api = { calc, flags, strict, limits, score, frange, tolerances, tolId, tolCs };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ORing = api;
})(typeof window !== 'undefined' ? window : globalThis);
