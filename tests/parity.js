// Usage: node tests/parity.js cases.json  — compares oring.js against piston.py output
const O = require('../oring.js');
const cases = require(require('path').resolve(process.argv[2]));
let worst = 0, n = 0;
for (const c of cases) {
  const r = O.calc(...c.args);
  for (const k of Object.keys(c.r)) {
    const a = [].concat(c.r[k]), b = [].concat(r[k]);
    a.forEach((v, i) => { const d = Math.abs(v - b[i]) / Math.max(1, Math.abs(v)); if (d > worst) worst = d; n++; });
  }
}
console.log(`${cases.length} cases, ${n} values, worst relative diff ${worst.toExponential(2)}`);
process.exit(worst < 1e-9 ? 0 : 1);
