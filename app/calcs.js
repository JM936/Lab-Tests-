(function (root) {
  'use strict';
  const definitions = {};
  function register(definition) {
    if (Object.prototype.hasOwnProperty.call(definitions, definition.id)) throw new Error('Código de método duplicado: ' + definition.id);
    definitions[definition.id] = definition;
  }
  const add = (id, name, family, source, reference, procedure, formula, fields, groups, compute) => {
    register({ id, name, family, source, reference, procedure, formula, fields, groups, compute, version: '1.0.0' });
  };
  const n = (id, label, unit, min = 0, max, optional = false) => ({ id, label, unit, min, max, optional, type: 'number' });
  const t = (id, label, optional = false) => ({ id, label, optional, type: 'text' });
  const group = (id, label, fields, count = 1, initial = []) => ({ id, label, fields, count, initial });
  const pct = (id, label, optional = false) => n(id, label, '%', 0, 100, optional);
  const mass = (id, label) => n(id, label, 'g');
  const result = (id, label, value, unit = '%', decimals = 2) => ({ id, label, value, unit, decimals });
  const sum = xs => xs.reduce((a, b) => a + b, 0);
  const avg = xs => sum(xs) / xs.length;
  const requireValue = (ok, message) => { if (!ok) throw new Error(message); };
  const div = (a, b, label) => {
    requireValue(b > 0, label + ' deve ser superior a zero.');
    return a / b;
  };
  const percent = (a, b, label) => 100 * div(a, b, label);
  const mean = (id, label, rows, unit, digits) => result(id, label, avg(rows), unit, digits);
  const A = 'Agregados e solos';
  const B = 'Misturas betuminosas';
  const grain = [76.2, 50.8, 38.1, 31.5, 25.4, 19.1, 16, 12.7, 9.52, 6.8, 4.76, 2.36, 2, 0.84, 0.42, 0.177, 0.074, 0];
  const concrete = [76.2, 50.8, 38.1, 25.4, 19.1, 16, 12.7, 9.52, 6.3, 4.76, 2.36, 1.25, 0.63, 0.315, 0.16, 0.074, 0];
  const asphalt = [...grain.slice(0, 12), 1.18, 0.6, 0.3, 0.15, 0.075, 0];
  const sieveFields = [n('mm', 'Malha (0 = fundo)', 'mm'), mass('retained', 'Massa retida')];
  const sieveGroup = sizes => group('sieves', 'Pesagem por peneiro', sieveFields, 2, sizes.map(mm => ({ mm })));
  const tolerance = pct('tolerance', 'Tolerância de balanço de massa');

  function curve(rows, initial, washed, allowed) {
    requireValue(initial > 0 && washed > 0 && washed <= initial, 'Verifique as massas inicial e seca após lavagem.');
    const sorted = [...rows].sort((a, b) => b.mm - a.mm);
    requireValue(new Set(sorted.map(r => r.mm)).size === sorted.length, 'Use cada malha apenas uma vez.');
    requireValue(sorted.at(-1).mm === 0, 'Registe a massa retida no fundo (malha 0).');
    const measured = sum(sorted.map(r => r.retained));
    const discrepancy = percent(Math.abs(washed - measured), washed, 'Massa seca de referência');
    requireValue(discrepancy <= allowed + 1e-9, 'Balanço de massa fora da tolerância informada.');
    let retained = 0;
    const points = sorted.map(r => {
      retained += r.retained;
      return { ...r, passing: 100 - percent(retained, initial, 'Massa inicial') };
    });
    return { points, discrepancy, loss: initial - washed };
  }
  function diameter(points, target) {
    const measured = points.filter(p => p.mm > 0);
    for (let i = 0; i < measured.length; i++) {
      const a = measured[i];
      if (Math.abs(a.passing - target) < 1e-9) return a.mm;
      const b = measured[i + 1];
      if (b && a.passing > target && b.passing < target) {
        return a.mm + (b.mm - a.mm) * (target - a.passing) / (b.passing - a.passing);
      }
    }
    return null;
  }
  const grainMetrics = (p, prefix = '') => p.filter(r => r.mm > 0).map(r =>
    result(prefix + 'p' + r.mm, 'Passado ' + r.mm + ' mm', r.passing));
  function grainReport(id, label, family, source, ref, sizes, wash, fineness = false) {
    add(id, label, family, source, ref,
      'Registe a massa seca inicial, as massas retidas na sequência de peneiros e o fundo. Use zero nas malhas ensaiadas sem retido e remova as que não usou.',
      'Passado (%) = 100 − 100 × retido acumulado / massa inicial. Perda na lavagem = massa inicial − massa após lavagem.',
      [mass('initial', 'Massa seca inicial'), ...(wash ? [mass('washed', 'Massa seca após lavagem')] : []), tolerance],
      [sieveGroup(sizes)], (v, g) => {
        const c = curve(g.sieves, v.initial, wash ? v.washed : v.initial, v.tolerance);
        const results = [result('balance', 'Diferença no balanço', c.discrepancy), ...grainMetrics(c.points)];
        if (wash) results.push(result('loss', 'Perda na lavagem', c.loss, 'g'));
        if (fineness) {
          const series = [76.2, 38.1, 19.1, 9.52, 4.76, 2.36, 1.25, 0.63, 0.315, 0.16];
          if (series.every(mm => c.points.some(r => r.mm === mm))) {
            const fm = sum(series.map(mm => 100 - c.points.find(r => r.mm === mm).passing)) / 100;
            results.unshift(result('fineness', 'Módulo de finura', fm, ''));
          }
        }
        const d10 = diameter(c.points, 10), d30 = diameter(c.points, 30), d60 = diameter(c.points, 60);
        if (d10 && d30 && d60) results.push(result('cu', 'Coeficiente de uniformidade', d60 / d10, ''), result('cc', 'Coeficiente de curvatura', d30 ** 2 / (d10 * d60), ''));
        return { results, plot: { x: 'Malha (mm)', y: 'Passado (%)', log: true, series: [{ name: 'Amostra', points: c.points.filter(r => r.mm > 0).map(r => [r.mm, r.passing]) }] } };
      });
  }
  grainReport('gra-seco', 'Granulometria sem lavagem', A, 'AG.Agreg · AG.Grafíco', 'LNEC E 233', grain, false);
  grainReport('gra-lav', 'Granulometria com lavagem', A, 'AG.Agreg · AG.Grafíco', 'JAE S:8', grain, true);
  grainReport('gra-betao', 'Granulometria para betões', A, 'AGbetoes · AgGrafbetoes', 'NP 1379', concrete, true, true);
  grainReport('gra-betume', 'Granulometria de mistura betuminosa', B, 'Agranulo · AgGraf', 'JAE S:8', asphalt, true);
  add('subamostra', 'Conversão de subamostra granulométrica', A, 'Conv ag', 'Procedimento do modelo',
    'Registe as massas da amostra total, do retido no n.º 4 e da fração reduzida submetida aos peneiros.',
    'Retido equivalente = retido medido × (massa total − retido n.º 4) / massa ensaiada.',
    [mass('total', 'Massa total'), mass('r4', 'Retido no n.º 4'), mass('sub', 'Massa ensaiada')], [sieveGroup([4.76, 2.36, 0])],
    (v, g) => {
      requireValue(v.total > v.r4 && v.sub <= v.total - v.r4, 'Verifique a massa da fração passante e da subamostra.');
      requireValue(sum(g.sieves.map(r => r.retained)) <= v.sub + 1e-9, 'A soma dos retidos excede a massa da subamostra.');
      requireValue(new Set(g.sieves.map(r => r.mm)).size === g.sieves.length, 'Use cada malha apenas uma vez.');
      const factor = div(v.total - v.r4, v.sub, 'Massa ensaiada');
      return [result('factor', 'Fator de conversão', factor, '', 4), ...g.sieves.map(r => result('r' + r.mm, 'Retido equivalente ' + (r.mm || 'fundo'), r.retained * factor, 'g'))];
    });
  function replicateResults(rows, groupName) {
    const metrics = rows[0].map((x, i) => mean(x.id, x.label + ' · média', rows.map(r => r[i].value), x.unit, x.decimals));
    const details = rows.flatMap((row, i) => row.map(x => ({ ...x, id: x.id + '.' + (i + 1),
      label: groupName + ' ' + (i + 1) + ' · ' + x.label, replicate: true })));
    return [...metrics, ...details];
  }
  function replicates(id, name, family, source, ref, procedure, formula, fields, cols, fn, count = 1, groupName = 'Provetes') {
    add(id, name, family, source, ref, procedure, formula, fields, [group('rows', groupName, cols, count)],
      (v, g) => replicateResults(g.rows.map((r, i) => fn(r, v, i)), groupName));
  }
  add('la', 'Desgaste Los Angeles', A, 'LA!K32:K34', 'LNEC E 237',
    'Identifique a composição ensaiada. Pese antes do desgaste e determine a massa final retida conforme o procedimento aprovado.',
    'LA (%) = 100 × (massa inicial − massa final) / massa inicial.',
    [t('grading', 'Composição granulométrica'), mass('initial', 'Massa inicial'), mass('final', 'Massa final')], [],
    v => {
      requireValue(v.final <= v.initial, 'A massa final excede a inicial.');
      return [result('la', 'Desgaste Los Angeles', percent(v.initial - v.final, v.initial, 'Massa inicial'))];
    });
  replicates('ea', 'Equivalente de areia', A, 'e.a.!E15:G21', 'LNEC E 199',
    'Registe a constante do aparelho e as duas leituras de cada determinação na proveta de 380 mm.',
    'h1 = 380 − d1. h2 = d2 − k. EA (%) = 100 × h2 / h1.', [],
    [n('k', 'Constante k', 'mm'), n('d1', 'Leitura d1', 'mm'), n('d2', 'Leitura d2', 'mm')],
    r => {
      const h1 = 380 - r.d1, h2 = r.d2 - r.k;
      requireValue(h2 >= 0 && h2 <= h1, 'As alturas da areia e da suspensão são incompatíveis.');
      return [result('ea', 'Equivalente de areia', percent(h2, h1, 'Altura da suspensão'), '%', 1)];
    }, 2, 'Determinação');
  const capsule = [mass('tare', 'Cápsula'), mass('wet', 'Cápsula + solo húmido'), mass('dry', 'Cápsula + solo seco')];
  function moisture(r) {
    requireValue(r.wet >= r.dry && r.dry > r.tare, 'Ordem esperada de massas: húmida ≥ seca > cápsula.');
    return percent(r.wet - r.dry, r.dry - r.tare, 'Massa de solo seco');
  }
  replicates('agua', 'Teor em água natural', A, 'TH!H15:J21', 'NP 84', 'Registe as massas da cápsula vazia, com solo húmido e com solo seco.',
    'w (%) = 100 × (m húmida − m seca) / (m seca − tara).', [], capsule,
    r => [result('w', 'Teor em água', moisture(r), '%', 1)], 1, 'Cápsula');
  add('azul', 'Azul de metileno', A, 'VB!F11:F21', 'NF P18-592',
    'Introduza a massa seca de finos efetivamente ensaiada, a concentração e os volumes do ponto final e da correção aprovada.',
    'VB (g/100 g) = 100 × concentração (g/L) × (V − V branco) / (1 000 × massa seca de finos).',
    [mass('fines', 'Massa seca de finos'), n('concentration', 'Concentração da solução', 'g/L'),
      n('volume', 'Volume no ponto final', 'mL'), n('blank', 'Volume de correção (0 se ausente)', 'mL')], [],
    v => {
      requireValue(v.volume >= v.blank && v.concentration > 0, 'Verifique o volume corrigido e a concentração.');
      return [result('vb', 'Valor de azul de metileno', percent(v.concentration * (v.volume - v.blank) / 1000, v.fines, 'Massa de finos'), 'g/100 g')];
    });
  add('forma', 'Lamelação e alongamento', A, 'IA-LAM!C15:O28', 'BS 812, secções 105.1/105.2',
    'Pese as frações e as porções selecionadas nos medidores. Confirme o limiar de inclusão no procedimento aprovado.',
    'Índice (%) = 100 × soma das massas classificadas / soma das massas retidas nas frações elegíveis.',
    [pct('threshold', 'Excluir frações até este limiar')], [group('rows', 'Frações granulométricas',
      [t('fraction', 'Fração'), mass('total', 'Massa retida'), mass('flat', 'Lamelares'), mass('long', 'Alongadas')])],
    (v, g) => {
      const total = sum(g.rows.map(r => r.total));
      requireValue(total > 0, 'A massa total deve ser superior a zero.');
      requireValue(g.rows.every(r => r.flat <= r.total && r.long <= r.total), 'As porções classificadas devem caber na massa da fração.');
      const rows = g.rows.filter(r => 100 * r.total / total > v.threshold);
      const base = sum(rows.map(r => r.total));
      return [result('flat', 'Índice de lamelação', percent(sum(rows.map(r => r.flat)), base, 'Massa elegível')),
        result('long', 'Índice de alongamento', percent(sum(rows.map(r => r.long)), base, 'Massa elegível'))];
    });
  const water = n('water', 'Massa volúmica da água', 'g/cm³', 0.95, 1.01);
  const waterTemp = n('temp', 'Temperatura da água', '°C', 0, 100, true);
  const hydro = [mass('dry', 'Massa seca'), mass('ssd', 'Massa saturada superfície seca'), mass('immersed', 'Massa imersa')];
  function density(r, factor) {
    requireValue(r.ssd >= r.dry && r.dry > r.immersed, 'Ordem esperada de massas: saturada ≥ seca > imersa.');
    return div(r.dry * factor, r.ssd - r.immersed, 'Massa de água deslocada');
  }
  function absorption(r) { return percent(r.ssd - r.dry, r.dry, 'Massa seca'); }
  replicates('pe-grosso', 'Massa volúmica e absorção · grossos', A, 'pe!E14:K23', 'ASTM C127',
    'Pese a fração seca, saturada com superfície seca e imersa, registando a densidade da água aplicável.',
    'ρ seca = ρ água × A / (B − C). ρ aparente = ρ água × A / (A − C). Absorção = 100 × (B − A) / A.',
    [water, waterTemp], hydro, (r, v) => [
      result('dry', 'Massa volúmica seca', density(r, v.water), 'g/cm³', 3),
      result('apparent', 'Massa volúmica aparente', div(r.dry * v.water, r.dry - r.immersed, 'Massa seca menos imersa'), 'g/cm³', 3),
      result('ssd', 'Massa volúmica saturada', div(r.ssd * v.water, r.ssd - r.immersed, 'Massa de água deslocada'), 'g/cm³', 3),
      result('abs', 'Absorção de água', absorption(r))]);
  replicates('pe-fino', 'Massa volúmica e absorção · finos', A, 'pe!D29:K33', 'ASTM C128',
    'Pese a amostra seca e saturada com superfície seca, o balão cheio de água e o balão com água mais amostra.',
    'ρ seca = ρ água × A / (B + S − C). ρ aparente = ρ água × A / (B + A − C). Absorção = 100 × (S − A) / A.',
    [water, waterTemp], [mass('dry', 'Massa seca A'), mass('ssd', 'Massa saturada S'), mass('bottle', 'Balão + água B'), mass('combined', 'Balão + água + amostra C')],
    (r, v) => {
      requireValue(r.ssd >= r.dry && r.combined >= r.bottle && r.bottle > 0, 'Verifique as massas secas, saturadas e do balão.');
      const displacement = r.bottle + r.ssd - r.combined;
      return [result('dry', 'Massa volúmica seca', div(r.dry * v.water, displacement, 'Água deslocada'), 'g/cm³', 3),
        result('apparent', 'Massa volúmica aparente', div(r.dry * v.water, r.bottle + r.dry - r.combined, 'Água deslocada aparente'), 'g/cm³', 3),
        result('ssd', 'Massa volúmica saturada', div(r.ssd * v.water, displacement, 'Água deslocada'), 'g/cm³', 3),
        result('abs', 'Absorção de água', absorption(r))];
    });
  add('bar-agregado', 'Baridade solta e compactada', A, 'baridades!F16:I24', 'NP 955',
    'Calibre o recipiente por pesagem com água. Indique o modo solto ou compactado em cada repetição.',
    'V (m³) = (massa com água − tara) / (1 000 × ρ água). Baridade (kg/m³) = (massa cheia − tara) / V.',
    [n('tare', 'Recipiente vazio', 'kg'), n('fill', 'Recipiente cheio de água', 'kg'), water, waterTemp],
    [group('rows', 'Repetições', [{ id: 'mode', label: 'Modo', type: 'select', options: ['Solta', 'Compactada'] }, n('mass', 'Recipiente + agregado', 'kg')])],
    (v, g) => {
      const volume = (v.fill - v.tare) / (v.water * 1000);
      requireValue(volume > 0 && g.rows.every(r => r.mass > v.tare), 'As massas cheias devem ser superiores à tara.');
      const results = [result('v', 'Volume do recipiente', volume, 'm³', 6)];
      for (const mode of ['Solta', 'Compactada']) {
        const rows = g.rows.filter(r => r.mode === mode);
        if (rows.length) results.push(mean(mode.toLowerCase(), 'Baridade ' + mode.toLowerCase(), rows.map(r => (r.mass - v.tare) / volume), 'kg/m³', 0));
      }
      return results;
    });
  add('iv', 'Índice volumétrico', A, 'IVmedições · IVolum!F19:I25', 'LNEC E 223',
    'Introduza volumes em cm³ e os diâmetros em mm, separados por espaço ou ponto e vírgula. Use vírgula ou ponto decimal.',
    'SV = Σ(π d³ / 6 000). IV = (V2 − V1) / SV.', [],
    [group('rows', 'Frações', [t('fraction', 'Fração'), n('v1', 'Volume de água V1', 'cm³'),
      n('v2', 'Volume com agregado V2', 'cm³'), t('diameters', 'Diâmetros (mm)')])],
    (v, g) => g.rows.flatMap((r, index) => {
      const diameters = r.diameters.trim().split(/[;\s]+/).map(number);
      requireValue(diameters.every(x => Number.isFinite(x) && x > 0) && r.v2 > r.v1, 'Verifique os diâmetros e os volumes da fração ' + r.fraction + '.');
      const sv = sum(diameters.map(d => Math.PI * d ** 3 / 6000));
      return [result('sv.' + index, r.fraction + ' · Volume equivalente', sv, 'cm³', 3), result('iv.' + index, r.fraction + ' · Índice volumétrico', (r.v2 - r.v1) / sv, '', 3)];
    }));
  add('balastro', 'Caracterização de balastro normal', A, 'BALASTRO · FUSOS', 'IT/DIF/01',
    'Registe a série granulométrica e as massas de cada classificação de forma, limpeza e homogeneidade.',
    'Retido acumulado (%) = 100 × massa retida acumulada / massa da série. Índices (%) = 100 × massa da classe / massa do provete.',
    [mass('initial', 'Massa inicial da granulometria'), tolerance, mass('shape', 'Massa analisada para forma'),
      mass('long', 'Elementos > 90 mm'), mass('thin', 'Espessura < 16 mm'),
      mass('clean', 'Massa analisada para limpeza'), mass('fines', 'Impurezas 0–2 mm'),
      mass('hom', 'Massa analisada para homogeneidade'), mass('foreign', 'Produtos estranhos')],
    [sieveGroup([80, 63, 50, 37.5, 25, 16, 0])],
    (v, g) => {
      requireValue(v.long <= v.shape && v.thin <= v.shape && v.fines <= v.clean && v.foreign <= v.hom, 'Uma massa de classe excede o provete correspondente.');
      const c = curve(g.sieves, v.initial, v.initial, v.tolerance);
      const metrics = c.points.filter(r => r.mm > 0).map(r =>
        result('r' + r.mm, 'Retido acumulado ' + r.mm + ' mm', 100 - r.passing));
      return [...metrics, result('long', 'Elementos compridos', percent(v.long, v.shape, 'Provete de forma')),
        result('thin', 'Elementos finos', percent(v.thin, v.shape, 'Provete de forma')),
        result('clean', 'Impurezas', percent(v.fines, v.clean, 'Provete de limpeza')),
        result('hom', 'Produtos estranhos', percent(v.foreign, v.hom, 'Provete de homogeneidade'))];
    });
  const adhesionFields = ['> 3/8″', '3/8″ – n.º 4', 'n.º 4 – n.º 10', 'n.º 10 – n.º 200', '< n.º 200'];
  add('ades', 'Adesividade betume–inerte', A, 'adesividadebetume-inerte!F16:L19', 'JAE P.9-53',
    'Registe a composição, as condições do ensaio e a avaliação visual conforme o método controlado.',
    'S = Σ(coeficiente × percentagem / 100). Massa de ligante = 0,035 × S^0,2 × massa do agregado.',
    [mass('aggregate', 'Massa de agregado'), t('binder', 'Tipo de betume'),
      ...adhesionFields.map((label, i) => pct('p' + i, 'Fração ' + label)), pct('exposed', 'Superfície exposta'), t('classification', 'Classificação observada')], [],
    v => {
      const classes = adhesionFields.map((_, i) => v['p' + i]);
      requireValue(Math.abs(sum(classes) - 100) <= 0.1 && v.aggregate > 0, 'As frações devem somar 100% e a massa deve ser positiva.');
      const s = sum(classes.map((p, i) => p * [0.16, 0.33, 0.71, 5, 135][i] / 100));
      return [result('binder', 'Massa de ligante', 0.035 * s ** 0.2 * v.aggregate, 'g'),
        result('exposed', 'Superfície exposta', v.exposed), result('class', 'Classificação visual', v.classification, '')];
    });
  for (const [id, name, source, ref] of [['fragment', 'Fragmentabilidade', 'fragment!AT25:BD25 · H58', 'NF P94-066'],
    ['degra', 'Degradabilidade', 'degra!AT25:BD25 · H58', 'NF P94-067']]) {
    add(id, name, A, source, ref,
      'Registe os retidos antes e após o ensaio. A série deve abranger os 10% passados nos dois estados.',
      'Coeficiente = D10 antes / D10 após. D10 é interpolado linearmente entre malhas adjacentes.',
      [mass('initial', 'Massa seca inicial'), mass('before', 'Massa seca antes (após lavagem, se aplicável)'),
        mass('after', 'Massa seca depois (após lavagem, se aplicável)'), tolerance],
      [group('rows', 'Peneiros', [n('mm', 'Malha (0 = fundo)', 'mm'), mass('before', 'Retido antes'), mass('after', 'Retido depois')], 2)],
      (v, g) => {
        const before = curve(g.rows.map(r => ({ mm: r.mm, retained: r.before })), v.initial, v.before, v.tolerance);
        const after = curve(g.rows.map(r => ({ mm: r.mm, retained: r.after })), v.initial, v.after, v.tolerance);
        const d1 = diameter(before.points, 10), d2 = diameter(after.points, 10);
        requireValue(d1 && d2, 'Os dados não delimitam D10 antes e depois.');
        return { results: [result('index', 'Coeficiente de ' + name.toLowerCase(), d1 / d2, '', 3),
          result('d10-before', 'D10 antes', d1, 'mm', 3), result('d10-after', 'D10 depois', d2, 'mm', 3)],
        plot: { x: 'Malha (mm)', y: 'Passado (%)', log: true, series: [before, after].map((c, i) =>
          ({ name: i ? 'Depois' : 'Antes', points: c.points.filter(r => r.mm > 0).map(r => [r.mm, r.passing]) })) } };
      });
  }
  add('compact', 'Compactação de agregados', A, 'compac.AGREG · comGraf', 'LNEC E 197',
    'Use no mínimo três teores de água. O pico quadrático requer um ponto medido em cada lado. Pode registar o máximo e teor ótimo determinados pelo técnico.',
    'ρ húmida = (massa cheia − tara) / V. ρ seca = ρ húmida / (1 + w/100). Pico pelo vértice da parábola local.',
    [mass('mold', 'Tara do molde'), n('volume', 'Volume do molde', 'cm³'),
      n('peak', 'Baridade máxima determinada pelo técnico', 'g/cm³', 0, undefined, true),
      n('optimal', 'Teor ótimo determinado pelo técnico', '%', 0, undefined, true),
      pct('coarse', 'Fração grossa para correção', true), n('coarseDensity', 'Massa volúmica dos grossos', 'g/cm³', 0, undefined, true),
      n('coarseWater', 'Teor de água dos grossos', '%', 0, undefined, true),
      n('scale', 'Fator aprovado da fração fina', '', 0, undefined, true)],
    [group('rows', 'Pontos de compactação', [mass('full', 'Molde + solo húmido'), ...capsule,
      n('blows', 'Pancadas', '', 0, undefined, true)], 3)],
    (v, g) => {
      const series = new Map();
      for (const r of g.rows) {
        requireValue(r.full > v.mold, 'A massa cheia do molde deve exceder a tara.');
        const wet = div(r.full - v.mold, v.volume, 'Volume do molde');
        const w = moisture(r);
        const points = series.get(r.blows ?? 'Referência') || [];
        points.push([w, wet / (1 + w / 100)]);
        series.set(r.blows ?? 'Referência', points);
      }
      const points = [...series.values()][0].sort((a, b) => a[0] - b[0]);
      requireValue(points.length >= 3 && new Set(points.map(p => p[0])).size === points.length, 'São necessários três teores de água distintos na primeira série.');
      let peak = v.peak, optimal = v.optimal;
      requireValue((peak == null) === (optimal == null), 'Introduza ambos os valores determinados pelo técnico.');
      if (peak == null) {
        const i = points.indexOf(points.reduce((best, p) => p[1] > best[1] ? p : best));
        requireValue(i > 0 && i < points.length - 1, 'O máximo medido está na extremidade. Adicione um ponto ou registe o pico determinado.');
        const [[x1, y1], [x2, y2], [x3, y3]] = points.slice(i - 1, i + 2);
        const m1 = (y2 - y1) / (x2 - x1), m2 = (y3 - y2) / (x3 - x2);
        const a = (m2 - m1) / (x3 - x1), b = m1 - a * (x1 + x2);
        optimal = -b / (2 * a);
        requireValue(a < 0 && optimal >= x1 && optimal <= x3, 'O pico estimado ficou fora da zona ensaiada.');
        peak = y2 + a * (optimal ** 2 - x2 ** 2) + b * (optimal - x2);
      }
      requireValue(peak > 0, 'A baridade máxima deve ser superior a zero.');
      const results = [result('peak', 'Baridade seca máxima', peak, 'g/cm³', 3), result('optimal', 'Teor ótimo de água', optimal, '%', 1),
        result('method', 'Origem do pico', v.peak == null ? 'Estimativa quadrática' : 'Determinação técnica', '')];
      if (v.coarse > 0) {
        requireValue(v.coarseDensity > 0 && v.coarseWater != null && v.scale > 0, 'Complete os parâmetros da correção de grossos.');
        results.push(result('corrected-peak', 'Baridade seca máxima corrigida', 100 / (v.coarse / v.coarseDensity + (100 - v.coarse) / (peak * v.scale)), 'g/cm³', 3),
          result('corrected-optimal', 'Teor ótimo corrigido', (optimal * (100 - v.coarse) + v.coarseWater * v.coarse) / 100));
      }
      return { results, plot: { x: 'Teor em água (%)', y: 'Baridade seca (g/cm³)', series: [...series].map(([k, p]) =>
        ({ name: k === 'Referência' ? k : k + ' pancadas', points: p.sort((a, b) => a[0] - b[0]) })) } };
    });
  replicates('ignicao', 'Teor de betume por ignição', B, 'Inceneração!F12:I20', 'ASTM D6307',
    'Use pesagens do cesto e da mistura seca. Introduza o fator aprovado de correção em pontos percentuais.',
    'Betume (%) = 100 × (P2 − P3) / (P2 − P1) − correção. Teor sobre inerte = perda corrigida / massa mineral × 100.',
    [n('correction', 'Correção da ignição', 'p.p.', -100, 100)],
    [mass('basket', 'Cesto vazio P1'), mass('initial', 'Cesto + mistura seca P2'), mass('final', 'Cesto + agregado P3')],
    (r, v) => {
      requireValue(r.initial >= r.final && r.final > r.basket, 'Ordem esperada: inicial ≥ final > cesto.');
      const initial = r.initial - r.basket;
      const raw = 100 * (r.initial - r.final) / initial;
      const binder = raw - v.correction;
      requireValue(binder >= 0 && binder < 100, 'O teor corrigido ficou fora do intervalo físico.');
      return [result('binder', 'Teor de betume', binder, '%', 2), result('raw', 'Perda por ignição', raw),
        result('mineral', 'Teor sobre inerte', 100 * binder / (100 - binder))];
    });
  for (const [id, name, source, submerged] of [
    ['vacuo', 'Picnómetro de vácuo · pesagem em ar', 'PicVacuo!F14:I26', false],
    ['vacuo-sub', 'Picnómetro de vácuo · pesagem submersa', 'PicVacuo2!F14:I26', true]]) {
    replicates(id, name, B, source, 'ASTM D2041/D2041M',
      'Registe as pesagens da variante escolhida, a densidade da água e a correção aprovada baseada em 6 000 g (zero quando inaplicável).',
      'ρ máxima = ρ água × massa seca / (massa de água deslocada − correção × massa seca / 6 000).',
      [water, waterTemp, n('correction', 'Correção para 6 000 g', 'g', -6000, 6000)], submerged ?
        [mass('sample', 'Massa seca da mistura'), mass('filled', 'Picnómetro com amostra imerso'), mass('empty', 'Picnómetro vazio imerso')] :
        [mass('sample', 'Massa seca da mistura'), mass('filled', 'Picnómetro com água'), mass('empty', 'Picnómetro com mistura e água')],
      (r, v) => {
        requireValue(r.sample > 0 && r.filled > 0 && r.empty > 0, 'As pesagens do picnómetro devem ser positivas.');
        const displacement = r.sample + (submerged ? r.empty - r.filled : r.filled - r.empty);
        return [result('max', 'Baridade máxima teórica', div(r.sample * v.water,
          displacement - v.correction * r.sample / 6000, 'Água deslocada corrigida'), 'g/cm³', 3)];
      });
  }
  function volumetrics(rho, max, binder, binderDensity) {
    requireValue(max >= rho, 'A baridade máxima teórica ficou abaixo da baridade do provete.');
    const porosity = percent(max - rho, max, 'Baridade máxima teórica');
    const volumeBinder = div(rho * binder, binderDensity, 'Baridade do ligante');
    return [result('porosity', 'Porosidade', porosity), result('tvb', 'Teor volumétrico de betume', volumeBinder),
      result('vma', 'Vazios do agregado mineral', porosity + volumeBinder),
      result('saturation', 'Grau de saturação em betume', percent(volumeBinder, porosity + volumeBinder, 'Volume de vazios'))];
  }
  const marshallFields = [water, waterTemp, n('max', 'Baridade máxima teórica', 'g/cm³'), pct('binder', 'Teor de betume'),
    n('binderDensity', 'Massa volúmica do betume', 'g/cm³')];
  const marshallCols = [...hydro, n('load', 'Carga medida', 'kN'), n('correction', 'Fator de correção de estabilidade', ''),
    n('flow', 'Deformação', 'mm'), n('height', 'Altura do provete', 'mm', 0, undefined, true)];
  function load(r) {
    requireValue(r.load > 0 && r.correction > 0, 'A carga e o fator de correção devem ser positivos.');
    return r.load * r.correction;
  }
  replicates('marshall', 'Ensaio Marshall', B, 'MARSHALL!F11:Q27', 'NP 142',
    'Registe as massas e cargas dos provetes e o fator aprovado para a altura ou volume. Confirme os valores provenientes da ignição e do picnómetro.',
    'ρ = ρ água × seca / (saturada − imersa). Estabilidade = carga × fator. VMA = porosidade + teor volumétrico.',
    marshallFields, marshallCols, (r, v) => {
      const rho = density(r, v.water), stability = load(r);
      return [result('density', 'Baridade compactada', rho, 'g/cm³', 3), ...volumetrics(rho, v.max, v.binder, v.binderDensity),
        result('stability', 'Estabilidade corrigida', stability, 'kN'), result('stability-kgf', 'Estabilidade corrigida', stability * 1000 / 9.80665, 'kgf'),
        result('flow', 'Deformação', r.flow, 'mm', 1)];
    }, 3);
  add('irc', 'Índice de resistência conservada', B, 'irc!F11:Q20', 'Procedimento do modelo',
    'Registe provetes de referência e condicionados, com cargas e correções de cada grupo.',
    'IRC (%) = 100 × média da estabilidade condicionada / média da estabilidade de referência. Perda = 100 − IRC.',
    marshallFields, [group('dry', 'Referência', marshallCols, 3), group('wet', 'Condicionados', marshallCols, 3)],
    (v, g) => {
      const results = [];
      const stability = ['dry', 'wet'].map((id, i) => {
        const label = i ? 'Condicionados' : 'Referência';
        const rho = avg(g[id].map(r => density(r, v.water)));
        const loadAvg = avg(g[id].map(load));
        results.push(result(id + '.rho', 'Baridade média · ' + label, rho, 'g/cm³', 3),
          result(id + '.load', 'Estabilidade média · ' + label, loadAvg, 'kN'),
          result(id + '.flow', 'Deformação média · ' + label, avg(g[id].map(r => r.flow)), 'mm', 1),
          ...volumetrics(rho, v.max, v.binder, v.binderDensity).map(x => ({ ...x, id: id + '.' + x.id, label: x.label + ' · ' + label })));
        return loadAvg;
      });
      const irc = 100 * stability[1] / stability[0];
      return [result('irc', 'Resistência conservada', irc), result('loss', 'Perda de resistência', 100 - irc), ...results];
    });
  const refDensity = n('reference', 'Baridade de referência da produção', 'g/cm³');
  const ratio = n('factor', 'Fator de correção aprovado', '', 0);
  replicates('bar-betume', 'Baridade de mistura compactada', B, 'BarMistBetCompactada!F15:K21', 'ASTM D2726/D2726M',
    'Faça as pesagens hidrostáticas do provete e registe a densidade de referência aplicável.',
    'ρ = (massa seca / (massa saturada − massa imersa)) × ρ água × fator aprovado.',
    [water, waterTemp, ratio], hydro, (r, v) => {
      requireValue(v.factor > 0, 'O fator de correção deve ser positivo.');
      return [result('rho', 'Baridade compactada', density(r, v.water * v.factor), 'g/cm³', 3)];
    });
  replicates('carote', 'Grau de compactação de carotes', B, 'CAROTES!F24:O41', 'Procedimento do modelo',
    'Identifique a localização e espessura de cada carote e a baridade de referência da mistura.',
    'ρ carote = massa seca × ρ água × fator / (massa saturada − massa imersa). Compactação (%) = 100 × ρ carote / ρ referência.',
    [water, waterTemp, ratio, refDensity], [t('location', 'Localização'), n('height', 'Espessura', 'cm'), ...hydro],
    (r, v) => {
      requireValue(v.factor > 0 && r.height > 0, 'Espessura e fator de correção devem ser positivos.');
      const rho = density(r, v.water * v.factor);
      return [result('rho', 'Baridade do carote', rho, 'g/cm³', 3), result('grade', 'Grau de compactação', percent(rho, v.reference, 'Baridade de referência'))];
    });
  for (const wet of [false, true]) {
    replicates(wet ? 'cantabro-h' : 'cantabro-s', 'Cantabro ' + (wet ? 'húmido' : 'seco'), B,
      wet ? 'CANTABRO!D26:Q34' : 'CANTABRO!E13:P21', wet ? 'NLT 362/363 · confirmar edição' : 'NLT 352',
      'Registe as dimensões, a massa inicial e a massa remanescente. Para a variante húmida, registe também a massa condicionada.',
      'Desgaste (%) = 100 × (inicial − final corrigida) / inicial. ρ = massa inicial / volume cilíndrico.',
      [n('max', 'Baridade máxima teórica', 'g/cm³'), pct('binder', 'Teor de betume', true)],
      [n('diameter', 'Diâmetro', 'cm'), n('height', 'Altura', 'cm'), mass('initial', 'Massa inicial'),
        ...(wet ? [mass('conditioned', 'Massa condicionada')] : []), mass('final', 'Massa final'),
        n('temp', 'Temperatura de ensaio', '°C', 0, 100, true)],
      (r, v) => {
        const final = r.final - (wet ? r.conditioned - r.initial : 0);
        requireValue(final >= 0 && final <= r.initial && (!wet || r.conditioned >= r.initial), 'Verifique a massa final após correção do condicionamento.');
        const rho = div(r.initial, Math.PI * r.diameter ** 2 / 4 * r.height, 'Volume do provete');
        requireValue(rho > 0 && rho <= v.max, 'A baridade geométrica deve ser positiva e inferior ou igual à máxima.');
        return [result('wear', 'Desgaste Cantabro', percent(r.initial - final, r.initial, 'Massa inicial')),
          result('rho', 'Baridade geométrica', rho, 'g/cm³', 3), result('porosity', 'Porosidade', percent(v.max - rho, v.max, 'Baridade máxima'))];
      }, 3);
  }

  function number(value) {
    if (typeof value === 'number') return value;
    if (typeof value !== 'string' || !/^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(value.trim())) return NaN;
    return Number(value.trim().replace(',', '.'));
  }
  function parseFields(fields, data, label, errors) {
    const parsed = {};
    for (const field of fields) {
      const value = data?.[field.id];
      const title = label + field.label;
      if (value == null || String(value).trim() === '') {
        if (!field.optional) errors.push(title + ' é obrigatório.');
        continue;
      }
      if (field.type === 'number') {
        const x = number(value);
        if (!Number.isFinite(x) || x < (field.min ?? -Infinity) || x > (field.max ?? Infinity)) errors.push(title + ' tem um valor fora do intervalo.');
        else parsed[field.id] = x;
      } else if (field.options && !field.options.includes(value)) errors.push(title + ' tem uma opção inválida.');
      else parsed[field.id] = String(value).trim();
    }
    return parsed;
  }
  function calculate(id, input) {
    const definition = definitions[id];
    if (!definition) return { results: [], errors: ['Método desconhecido.'] };
    const errors = [];
    const fields = parseFields(definition.fields, input?.fields, '', errors);
    const groups = {};
    for (const group of definition.groups) {
      const rows = input?.groups?.[group.id] || [];
      if (group.count === group.max && rows.length !== group.count) errors.push(group.label + ' requer exatamente ' + group.count + ' registo(s).');
      else if (rows.length < group.count) errors.push(group.label + ' requer pelo menos ' + group.count + ' registo(s).');
      groups[group.id] = rows.map((row, i) => parseFields(group.fields, row, group.label + ' ' + (i + 1) + ' · ', errors));
    }
    if (errors.length) return { results: [], errors };
    try {
      const calculation = definition.compute(fields, groups);
      const data = Array.isArray(calculation) ? { results: calculation } : calculation;
      requireValue(data.results.every(r => typeof r.value === 'string' || Number.isFinite(r.value)), 'O cálculo produziu um valor indefinido.');
      return { ...data, errors };
    } catch (error) {
      return { results: [], errors: [error.message] };
    }
  }
  function assess(results, criteria) {
    return results.map(({ criterion, outside: previousOutside, decision, ...r }) => {
      const c = criteria.find(c => c.metric === r.id) || (r.criterionMetric && criteria.find(c => c.metric === r.criterionMetric));
      if (!c || typeof r.value !== 'number') return { ...r, decision: 'Sem critério' };
      const u = c.rule === 'guard' ? c.uncertainty : 0;
      const below = c.min != null && r.value + u < c.min;
      const above = c.max != null && r.value - u > c.max;
      const lower = c.min != null && r.value - u < c.min;
      const upper = c.max != null && r.value + u > c.max;
      const outside = (c.min != null && r.value < c.min) || (c.max != null && r.value > c.max);
      return { ...r, criterion: c, outside, decision: below || above ? 'Não conforme' : lower || upper ? 'Inconclusivo' : 'Conforme' };
    });
  }
  const api = { definitions, calculate, assess, number, register, builders: {
    n, t, group, pct, mass, result, sum, avg, requireValue, div, percent, replicateResults, curve, sieveGroup,
    capsule, moisture, hydro, density, absorption,
  } };
  if (typeof module !== 'undefined') module.exports = api;
  else root.LabCalcs = api;
})(globalThis);
