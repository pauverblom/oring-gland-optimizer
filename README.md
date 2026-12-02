# O-ring piston gland optimizer

Open **`index.html`** in any browser (double-click it). No install or server needed.

## Tabs

- **Check design**: enter A–G and you get every check across the full tolerance stack (ID / cross-section
  tolerance, bore H8, piston f7, groove h9), a scaled gland cross-section, and the margin to the nearest limit.
- **Optimize**: each dimension A–G has a **Fixed** checkbox. Ticked, it holds one value. Unticked, it is
  searched over from / to / step. Some extra options:
  - Cross-section B can search a list of standard sizes instead of a range.
  - Groove Ø E and width F accept blank from/to for automatic bounds that follow B, C and D
    (E: C − 2B − 0.5 … D, F: B … max width × B).
  - **Use current design** copies A–G from the Check design tab.

  You get:
  - a chart with selectable X/Y axes (any searched dimension, gland depth % or margin), coloured by margin
    (click a dot to open that design),
  - a table grouped by any searched dimension,
  - the 100 best designs, ranked by margin.

The **Dynamic / Static** and **Strict guidance** switches in the header apply to both tabs.
Strict guidance also requires the ring to be stretched on the groove (> 0 %) and circumferential compression ≤ 3 %.

**Margin** is the smallest distance of any min or max value to its limit, as a % of half the allowed band.
Groove fill is left out of the margin because it is set by the groove width: the optimizer reports the
narrowest width that passes (`min F`) and recommends the narrowest width that keeps fill under the target
(75 % by default).

## Files

| File | What it is |
|---|---|
| `piston.py` | Original Python calculator (reference implementation) |
| `sweep.py`, `sweep_free_id.py` | Original command-line sweeps |
| `oring.js` | JS port of `piston.py` that the UI uses, with the same formulas and tables |
| `index.html`, `app.js`, `style.css` | The UI |
| `tests/` | Parity test: `python3 tests/gen_cases.py . > /tmp/cases.json && node tests/parity.js /tmp/cases.json` |

The JS port matches `piston.py` to about 1e-14 on 3000 random geometries.
