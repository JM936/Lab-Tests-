const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calculate, definitions, assess } = require('../app/calcs.js');
const metrics = require('../app/metrics.js');

const hydro = { dry: 1190, ssd: 1210, immersed: 710 };
const raw = (fields, groups = {}) => ({ fields, groups });
const read = (fields, row) => raw(fields, { rows: [row] });
const grad = [
  { mm: 10, retained: 0 }, { mm: 5, retained: 400 }, { mm: 2, retained: 500 },
  { mm: 1, retained: 50 }, { mm: 0, retained: 50 },
];
const points = [
  { full: 2750, tare: 10, wet: 115, dry: 110 },
  { full: 2980, tare: 10, wet: 120, dry: 110 },
  { full: 2955, tare: 10, wet: 125, dry: 110 },
];
const bulk = { water: 0.9971, factor: 1 };
const mix = { water: 0.9971, max: 2.5, binder: 5, binderDensity: 1.02 };
const specimen = { ...hydro, flow: 3, load: 10, correction: 1.1 };
const repeated = (value, length = 3) => Array.from({ length }, () => value);
const waterFactor = 1190 * 0.9971 / 500;
const fineness = [76.2, 38.1, 19.1, 9.52, 4.76, 2.36, 1.25, 0.63, 0.315, 0.16, 0]
  .map(mm => ({ mm, retained: mm === 0 ? 80 : mm === 4.76 ? 900 : 0 }));
const fragment = { rows: grad.map(r => ({ mm: r.mm, before: r.retained, after: r.retained })) };
const cant = { diameter: 10, height: 6.5, initial: 1200, final: 1080 };

const cases = {
  'gra-seco': [raw({ initial: 1000, tolerance: 0 }, { sieves: grad }), 'p5', 60],
  'gra-lav': [raw({ initial: 1020, washed: 1000, tolerance: 0 }, { sieves: grad }), 'loss', 20],
  'gra-betao': [raw({ initial: 1000, washed: 980, tolerance: 0 }, { sieves: fineness }), 'fineness', 5.4],
  'gra-betume': [raw({ initial: 1020, washed: 1000, tolerance: 0 }, { sieves: grad }), 'p2', 100 - 900 / 1020 * 100],
  subamostra: [raw({ total: 5000, r4: 1000, sub: 500 }, { sieves: [{ mm: 1, retained: 300 }, { mm: 0, retained: 200 }] }), 'r1', 2400],
  la: [raw({ grading: 'A', initial: 5000, final: 3850 }), 'la', 23],
  ea: [raw({}, { rows: [{ k: 50, d1: 180, d2: 150 }, { k: 50, d1: 180, d2: 170 }] }), 'ea', 55],
  agua: [read({}, { tare: '20,5', wet: '130,5', dry: '120,5' }), 'w', 10],
  azul: [raw({ fines: 50, concentration: 10, volume: 52, blank: 2 }), 'vb', 1],
  forma: [raw({ threshold: 5 }, { rows: [{ fraction: '25/20', total: 1000, flat: 100, long: 50 },
    { fraction: '20/10', total: 50, flat: 40, long: 30 }] }), 'flat', 10],
  'pe-grosso': [read({ water: 0.9971 }, hydro), 'dry', waterFactor],
  'pe-fino': [read({ water: 0.9971 }, { dry: 480, ssd: 500, bottle: 650, combined: 960 }), 'apparent', 480 * 0.9971 / 170],
  'bar-agregado': [raw({ tare: 4, fill: 14, water: 1 }, { rows: [{ mode: 'Solta', mass: 20 }, { mode: 'Compactada', mass: 22 }] }), 'compactada', 1800],
  iv: [read({}, { fraction: '75/50', v1: 20, v2: 22, diameters: '10; 20' }), 'iv.0', 12000 / (Math.PI * 9000)],
  balastro: [raw({ initial: 1000, tolerance: 0, shape: 100, long: 10, thin: 5, clean: 50, fines: 1, hom: 400, foreign: 4 }, { sieves: grad }), 'clean', 2],
  ades: [raw({ aggregate: 1000, binder: '70/100', p0: 100, p1: 0, p2: 0, p3: 0, p4: 0, exposed: 10, classification: 'A' }), 'binder', 35 * 0.16 ** 0.2],
  fragment: [raw({ initial: 1000, before: 1000, after: 1000, tolerance: 0 }, fragment), 'index', 1],
  degra: [raw({ initial: 1000, before: 1000, after: 1000, tolerance: 0 }, fragment), 'd10-after', 2],
  compact: [raw({ mold: 1000, volume: 1000, peak: 1.8, optimal: 10, coarse: 20, coarseDensity: 2.7, coarseWater: 1, scale: 1 }, { rows: points }), 'corrected-optimal', 8.2],
  ignicao: [read({ correction: 0.5 }, { basket: 1000, initial: 3000, final: 2880 }), 'binder', 5.5],
  vacuo: [read({ water: 1, correction: 6 }, { sample: 1000, filled: 2000, empty: 2600 }), 'max', 1000 / 399],
  'vacuo-sub': [read({ water: 1, correction: 0 }, { sample: 1000, filled: 1000, empty: 400 }), 'max', 2.5],
  marshall: [raw(mix, { rows: repeated(specimen) }), 'stability', 11],
  irc: [raw(mix, { dry: repeated(specimen), wet: repeated({ ...specimen, load: 8 }) }), 'irc', 80],
  'bar-betume': [read(bulk, hydro), 'rho', waterFactor],
  carote: [read({ ...bulk, reference: 2.5 }, { ...hydro, location: 'PK 10', height: 5 }), 'grade', 100 * waterFactor / 2.5],
  'cantabro-s': [raw({ max: 2.7 }, { rows: repeated(cant) }), 'wear', 10],
  'cantabro-h': [raw({ max: 2.7 }, { rows: repeated({ ...cant, conditioned: 1220, final: 1100 }) }), 'wear', 10],
};

test('cada ficha calculável tem um vetor analítico', () => {
  assert.deepEqual(Object.keys(cases).sort(), Object.keys(definitions).sort());
  for (const [id, [input, metric, expected]] of Object.entries(cases)) {
    const c = calculate(id, input);
    assert.deepEqual(c.errors, [], id);
    for (const measurement of c.results.filter(r=>typeof r.value==='number' && !r.replicate)) {
      assert.equal(metrics.resolve(id,measurement.id)?.[2],measurement.unit,[id,measurement.id].join(' '));
    }
    const value = c.results.find(r => r.id === metric)?.value;
    assert.ok(Math.abs(value - expected) < 1e-9, id + ': ' + value + ' ≠ ' + expected);
  }
});

test('dados ausentes, massas inválidas e divisões por zero não viram resultados', () => {
  for (const id of Object.keys(definitions)) assert.ok(calculate(id, {}).errors.length, id);
  assert.ok(calculate('la', raw({ grading: 'A', initial: 0, final: 0 })).errors.length);
  assert.ok(calculate('la', raw({ grading: 'A', initial: 300, final: 400 })).errors.length);
  assert.ok(calculate('gra-seco', raw({ initial: 1100, tolerance: 0 }, { sieves: grad })).errors.length);
  assert.ok(calculate('gra-seco', raw({ initial: 1000, tolerance: 0 }, { sieves: [...grad, grad[0]] })).errors.length);
  assert.ok(calculate('carote', read({ ...bulk, reference: 0 }, { ...hydro, location: 'PK 4', height: 5 })).errors.length);
});

test('limites configurados distinguem aprovação, não conformidade e incerteza', () => {
  const criterion = { metric: 'la', min: 10, max: 24, uncertainty: 2, rule: 'guard' };
  const outcome = value => assess([{ id: 'la', value }], [criterion])[0].decision;
  assert.equal(outcome(20), 'Conforme');
  assert.equal(outcome(23), 'Inconclusivo');
  assert.equal(outcome(25), 'Inconclusivo');
  assert.equal(outcome(27), 'Não conforme');
  assert.equal(assess([{ id: 'la', value: 25 }], [criterion])[0].outside, true);
  assert.equal(assess([{ id: 'la', value: 25 }], [])[0].decision, 'Sem critério');
});

test('ficha Conv ag reproduz as massas corrigidas gravadas no modelo', () => {
  const sieves = [2.36, 2, 0.84, 0.42, 0.177, 0.074, 0].map((mm, index) => ({
    mm, retained: [0, 462.7, 258.7, 118, 104.8, 92.8, 177.7][index],
  }));
  const c = calculate('subamostra', raw({ total: 12152.5, r4: 7393.9, sub: 1214.7 }, { sieves }));
  assert.deepEqual(c.errors, []);
  assert.ok(Math.abs(c.results.find(r => r.id === 'r2').value - 1812.6321066930107) < 1e-8);
  assert.ok(Math.abs(c.results.find(r => r.id === 'r0').value - 696.14161521363292) < 1e-8);
});

test('fragmentabilidade cresce quando o D10 diminui', () => {
  const grades = [10, 5, 2, 1, 0].map((mm, i) => ({
    mm, before: [0, 400, 500, 50, 50][i], after: [0, 300, 400, 200, 100][i],
  }));
  const c = calculate('fragment', raw({ initial: 1000, before: 1000, after: 1000, tolerance: 0 }, { rows: grades }));
  assert.deepEqual(c.errors, []);
  assert.equal(c.results.find(r => r.id === 'index').value, 2);
});
