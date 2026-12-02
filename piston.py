"""Replica of the Ceetak O-ring calculator, Piston Working tab (logic copied from the page's JS).

Usage:  python3 piston.py            -> validation + feasible ranges for ID 96 / bore 98
"""
import math
import itertools

PI_ = 3.142  # the page uses 3.142 in some formulas and Math.PI in others

LIMITS = [6, 10, 18, 30, 40, 50, 65, 80, 100, 120, 140, 160, 180, 200, 225, 250,
          280, 315, 355, 400, 500, 630, 800, 1000]
H8_UP = [0.018, 0.022, 0.027, 0.033, 0.039, 0.039, 0.046, 0.046, 0.054, 0.054, 0.063,
         0.063, 0.063, 0.072, 0.072, 0.072, 0.081, 0.081, 0.089, 0.089, 0.097, 0.11,
         0.125, 0.14]
F7_LO = [-0.022, -0.028, -0.034, -0.041, -0.05, -0.05, -0.06, -0.06, -0.071, -0.071,
         -0.083, -0.083, -0.083, -0.096, -0.096, -0.096, -0.108, -0.108, -0.119, -0.119,
         -0.131, -0.146, -0.16, -0.176]
F7_UP = [-0.01, -0.013, -0.016, -0.02, -0.025, -0.025, -0.03, -0.03, -0.036, -0.036,
         -0.043, -0.043, -0.043, -0.05, -0.05, -0.05, -0.056, -0.056, -0.062, -0.062,
         -0.068, -0.076, -0.08, -0.086]
H9_LO = [-0.030, -0.036, -0.043, -0.052, -0.062, -0.062, -0.074, -0.074, -0.087, -0.087,
         -0.100, -0.100, -0.100, -0.115, -0.115, -0.115, -0.130, -0.130, -0.140, -0.140,
         -0.155, -0.175, -0.200, 0.230]


def _lookup(size, table):
    for lim, v in zip(LIMITS, table):
        if size <= lim:
            return v
    return 0.0


def tol_id(a):
    t = a ** 0.95 * 0.009 + 0.11
    return a - t, a + t


def tol_cs(b):
    for lim, v in zip([2.25, 3.15, 4.50, 6.30, 8.40, 10, 12],
                      [0.08, 0.09, 0.10, 0.13, 0.15, 0.21, 0.25]):
        if b < lim:
            return b - v, b + v
    return b, b


def calc(A, B, C, D, E, F, G):
    a0, a1 = tol_id(A)
    b0, b1 = tol_cs(B)
    c0, c1 = C, C + _lookup(C, H8_UP)
    d0, d1 = D + _lookup(D, F7_LO), D + _lookup(D, F7_UP)
    e0, e1 = E + _lookup(E, H9_LO), E
    f0, f1 = F, F + 0.2          # "Typ" width:  +0 / +0.2
    g0, g1 = max(G - 0.2, 0), G  # "Typ" radius: -0.2 / +0

    extrusion_gap = c1 - d0
    co0 = (PI_ * (a0 + 2 * b0) - PI_ * c1) / (PI_ * (a0 + 2 * b0)) * 100
    co1 = (PI_ * (a1 + 2 * b1) - PI_ * c0) / (PI_ * (a1 + 2 * b1)) * 100
    co = (max(co0, 0), max(co1, 0))

    el = (max(e0 / a1 * 100 - 100, 0), max(e1 / a0 * 100 - 100, 0))

    def red(x):
        return 0.01 + 1.06 * x - 0.1 * x * x if x < 3 else 0.56 + 0.59 * x - 0.0046 * x * x
    r0, r1 = red(el[0]), red(el[1])
    cs0 = (100 - r1) / 100 * b0
    cs1 = (100 - r0) / 100 * b1

    sq = (max((cs0 - (c1 - e0) / 2) / cs0 * 100, 0),
          max((cs1 - (c0 - e1) / 2) / cs1 * 100, 0))

    seal = (math.pi * (b0 / 2) ** 2 * 2 * math.pi * (a0 / 2 + b0 / 2),
            math.pi * (b1 / 2) ** 2 * 2 * math.pi * (a1 / 2 + b1 / 2))
    gv_min = (f0 * math.pi * ((c0 / 2) ** 2 - (e1 / 2) ** 2)
              - ((2 * g1 * math.pi * ((e1 / 2 + 2 * g1) ** 2 - (e1 / 2) ** 2))
                 - (math.pi * g1 ** 2) * (math.pi * 2 * (e1 / 2 + g1))) / 2)
    gv_max = (f1 * math.pi * ((c1 / 2) ** 2 - (e0 / 2) ** 2)
              - ((2 * g0 * math.pi * ((e0 / 2 + 2 * g0) ** 2 - (e0 / 2) ** 2))
                 - (math.pi * g0 ** 2) * (math.pi * 2 * (e0 / 2 + 2 * g0))))
    fill = (seal[0] / gv_max * 100, seal[1] / gv_min * 100)

    ecc = (max(((cs0 - (d1 - e0) / 2) - extrusion_gap) / cs0 * 100, 0),
           max((cs1 - (d0 - e1) / 2) / cs1 * 100, 0))

    return dict(squeeze=sq, fill=fill, elong=el, comp_out=co, ecc=ecc,
                gap=((c0 - d1) / 2, (c1 - d0) / 2), extrusion_gap=extrusion_gap)


def flags(r, dynamic=True):
    """Exactly the red flags the page shows."""
    hi = 20 if dynamic else 35
    bad = []
    if any(v < 8 or v > hi for v in r['squeeze']): bad.append('squeeze')
    if any(v < 8 or v > 35 for v in r['ecc']): bad.append('ecc')
    if any(v > 8 for v in r['elong']): bad.append('elong')
    if any(v > 85 for v in r['fill']): bad.append('fill')
    return bad


def strict(r):
    """Additional guidance in the page's help text (not highlighted by the page)."""
    bad = []
    if r['elong'][0] <= 0: bad.append('elong>0')
    if r['comp_out'][1] > 3: bad.append('comp_out<=3')
    return bad


def frange(a, b, s):
    n = int(round((b - a) / s))
    return [round(a + i * s, 4) for i in range(n + 1)]


if __name__ == '__main__':
    # Validation against values read from the live page
    for args, expect in [
        ((96, 1, 98, 98, 96.2, 1.4, 0.2), 'sq 0/16.658 fill 42.387/74.295 el 0/1.048 co 0/0.968 ecc 0/19.946'),
        ((96, 3, 98, 98, 93, 4.2, 0.2), 'sq 11.658/19.086 fill 60.423/74.821 el 0/0 co 2.938/4.834 ecc 8.908/20.235'),
        ((89.5, 3.53, 98, 98, 92.2, 4.8, 0.3), 'sq 10.914/18.671 fill 60.344/73.595 el 2.060/3.891 co 0/0 ecc 8.515/19.667'),
    ]:
        r = calc(*args)
        print(args)
        print('  page :', expect)
        print('  py   : sq %.3f/%.3f fill %.3f/%.3f el %.3f/%.3f co %.3f/%.3f ecc %.3f/%.3f' % (
            *r['squeeze'], *r['fill'], *r['elong'], *r['comp_out'], *r['ecc']))
