// Compares model.js with values recalculated from the Excel workbook. Run: node tests/parity.test.js
const { DEFAULTS, run } = require('../model.js'),
  cases = require('./cases.json');
let n = 0,
  bad = 0,
  worst = 0;
const cmp = (w, a, b) => {
  n++;
  if (typeof b !== 'number') {
    if (a != null) {
      bad++;
      console.log('FAIL', w, a, b);
    }
    return;
  }
  const d = Math.abs(a - b) / Math.max(1e-6, Math.abs(b));
  if (Math.abs(a - b) > 1e-9) worst = Math.max(worst, d);
  if (a == null || (d > 1e-6 && Math.abs(a - b) > 1e-6)) {
    bad++;
    console.log('FAIL', w, a, b);
  }
};
for (const c of cases) {
  const inp = { ...DEFAULTS, ...c.inputs };
  if (c.inputs.crops)
    inp.crops = c.inputs.crops.map(([share, y, price, cost]) => ({ share, yield: y, price, cost }));
  if (c.inputs.land && !c.inputs.closeArea) inp.closeArea = c.inputs.land;
  const r = run(inp);
  for (const s in c.expected)
    for (const k in c.expected[s])
      if (k === 'bridge')
        for (const b in c.expected[s].bridge)
          cmp(`${c.name} ${s} ${b}`, r[s].bridge[b], c.expected[s].bridge[b]);
      else cmp(`${c.name} ${s} ${k}`, r[s][k], c.expected[s][k]);
}
console.log(`${n} comparisons, ${bad} failed, worst relative difference ${worst.toExponential(1)}`);
process.exit(bad ? 1 : 0);
