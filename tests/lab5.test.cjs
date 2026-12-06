const { test } = require('node:test');
const assert = require('node:assert/strict');
const { calculate, assess, definitions } = require('../app/lab5-calcs.js');
const documents = require('../app/lab5-catalog.js');
require('../app/concrete.js');
const { materials, recommended } = require('../app/method-filter.js');
const metrics = require('../app/metrics.js');

test('recomenda fichas por material e distingue as variantes de granulometria', () => {
  const catalog = Object.values(definitions);
  const methods = material => recommended(catalog, material).map(d => d.id);
  const expected = {
    Solo: { present:['lab5-gr-solo','lab5-proctor','lab5-cbr','lab5-agua','lab5-gamadensimetro'], absent:['la','lab5-la','lab5-gr-abge','lab5-marshall'] },
    Agregado: { present:['lab5-gr-ag','la','lab5-la','lab5-lam'], absent:['lab5-gr-abge','lab5-gr-solo','lab5-marshall'] },
    'Tout-venant': { present:['lab5-gr-abge','lab5-proctor','lab5-cbr','lab5-la','lab5-gamadensimetro'], absent:['lab5-gr-solo','lab5-gr-aco','lab5-marshall'] },
    'Mistura betuminosa': { present:['lab5-gr-aco','lab5-marshall','lab5-ignicao'], absent:['lab5-la','lab5-proctor','lab5-penetracao','lab5-gamadensimetro'] },
    Areia: { present:['lab5-fino','lab5-ea'], absent:['lab5-la'] },
    Balastro: { present:['balastro','lab5-la'], absent:['lab5-fino'] },
    Carote: { present:['lab5-carote-satcc','lab5-ucs-carote'], absent:['lab5-proctor'] },
    'Betão': { present:['betonagem','lab5-compressao','lab5-slump'], absent:['lab5-proctor','lab5-la'] },
  };
  assert.deepEqual(new Set(materials), new Set([...Object.keys(expected), 'Outro']));
  for (const [material,{present,absent}] of Object.entries(expected)) {
    const ids = methods(material);
    for (const id of present) assert.ok(ids.includes(id), material + ' deve sugerir ' + id);
    for (const id of absent) assert.ok(!ids.includes(id), material + ' deve omitir ' + id);
  }
  assert.deepEqual(methods(' Tout venant '), methods('Tout-venant'));
  assert.deepEqual(methods('ABGE'), methods('Tout-venant'));
  assert.deepEqual(methods('Betuminosa'), methods('Mistura betuminosa'));
  assert.equal(recommended(catalog, 'Outro'), null);
  assert.equal(recommended(catalog, 'Material histórico'), null);
});

const raw = (fields = {}, groups = {}) => ({ fields, groups });
const rows = (fields, ...measurements) => raw(fields, { rows: measurements });
const three = value => Array.from({length:3},()=>({...value}));
const mass = { dry: 1190, ssd: 1210, immersed: 710 };
const specimen = { ...mass, location:'PK 1', height:5, bmt:2.5, voids:4, reference:2.4 };
const capsule = w => ({ tare:20, dry:120, wet:120+w });
const reads = [ { load:12,flow:3 },{ load:9,flow:2 },{ load:9,flow:5 } ];
const curve = {
  sieves: [
    { mm: 4.75, retained: 100 },{ mm: 2.36, retained: 200 },{ mm: 0.425, retained: 500 },
    { mm: 0.075, retained: 150 },{ mm: 0, retained: 30 },
  ],
};
const total = { initial:1000, washed:980, tolerance:0 };
const cbr = ['100% (MDD)','95% (NRB)','90% (Proctor)'].map(effort=>({
  effort,dryDensity:1800,first:127,last:128,p254:6.672,p508:10.008,p762:12.677,
}));
const temp = { temperature:20 };
const pre = { specimen:'P1', load:500, area:22500 };
const absorption = rows({}, { specimen:'P1',ssd:1060,dry:1000 });
const gamaHeader = { sheet:'26',location:'Local de teste',layer:'Base',density1Count:2283 };
const gamaPoints = [
  ['82','E','4,7','99'],['83','D','4,9','100,8'],['84','C','4,1','102,6'],
].map(([point,lane,moisture,degree])=>({point,lane,moisture,degree,referenceSample:'REF-TEST',referenceDensity:'2,398',optimum:'3,3',depth:150}));
const qualified = {
  gamadensimetro: [raw(gamaHeader,{points:gamaPoints}),'wet.1',2.48559894],
  'class-solo': [raw({ passing:55,liquid:50,plasticity:20,road:'A-6' }),'gi',9],
  'garrafa-areia': [raw({ temperature:20,mold:1000,moldWater:1998.23,sandMold:1600,
    point:'PK 20',depth:140,ringStart:200,ringEnd:50,ringRecovered:125,holeStart:5000,holeEnd:3250,
    wet:2000,dry:1840,reference:2000 }),'grade',92],
  ea: [rows(temp,{ l1:200,l2:110 },{ l1:200,l2:100 }),'ea',52.5],
  agua: [rows({},capsule(10)),'w',10],
  la: [raw({ grading:'A',initial:5000,final:3850 }),'la',23],
  'gr-solo': [raw({ initial:1000,coarse:700,fine:100,fineRetained:60,tolerance:0 },{
    sieves:[{ mm:2,retained:400 },{ mm:0.425,retained:300 }],
  }),'gm',1.98],
  'gr-ag': [raw(total,curve),'p2.36',70],
  'gr-abge': [raw(total,curve),'gm',2.05],
  'gr-aco': [raw(total,curve),'loss',20],
  proctor: [rows({ mold:1000,volume:1000,peak:1850,optimal:10 },
    { full:2800,...capsule(5) },{ full:3000,...capsule(9) },
    { full:3000,...capsule(11) },{ full:2950,...capsule(14) }),'dry.2',2000/1.09],
  'proctor-grossos': [raw({ coarse:30,dry:2000,optimal:10,density:2.65,absorption:2,factor:0.98 }),'peak',
    100/(30/2650+70/1960)],
  atterberg: [raw({ shrinkBlows:25,shrinkage:10 },{ liquid:[
    { blows:15,...capsule(31) },{ blows:25,...capsule(28) },{ blows:35,...capsule(26) }],
    plastic:[capsule(15),capsule(17)] }),'shrinkage',6.7],
  cbr: [rows({},...cbr),'cbr-2-5.08',50],
  acv: [rows({ mode:'Seco' },{ initial:3000,passing:600 }),'acv',20],
  lam: [rows({ initial:900 },{ fraction:'25/19',total:400,passing:30 },{ fraction:'19/13,2',total:500,passing:60 }),'flakiness',10],
  grosso: [rows(temp,{ ...mass,basket:100,full:810 }),'dry',1190/500*0.9982],
  fino: [rows(temp,{ a:480,e:100,b:600,c:960,d:650 }),'abs',100*20/480],
  fact: [raw({}, { dry:[{ load:100,initial:1000,passing:50 },{ load:200,initial:1000,passing:150 }],
    wet:[{ load:60,initial:1000,passing:50 },{ load:120,initial:1000,passing:150 }] }),'ratio',60],
  bac: [rows({}, { ...mass,temperature:20,height:6.4 }),'rho',1190/500*1.0011617],
  bmt: [rows({}, { a:100,b:1100,d:2000,c:2600,temperature:20 }),'max',1000/400*1.0011617],
  marshall: [rows({},...reads),'stiffness',3],
  irc: [raw({}, { reference:reads,conditioned:three({ load:8,flow:4 }) }),'irc',80],
  'centrifuga-fluxo': [rows({}, { sample:1000,cup:150,cupFull:180,aggregate:910 }),'binder',6],
  'centrifuga-copo': [rows({}, { tare:300,pre:1300,post:1240 }),'binder',6],
  refluxo: [rows({}, { a:100,b:200,apre:600,bpre:700,apost:570,bpost:670 }),'binder',6],
  'anel-bola': [raw({ ball1:52.3,ball2:52.6 }),'softening',52.5],
  penetracao: [rows({ temperature:25,seconds:5,weight:100 },{ penetration:50 },{ penetration:51 },{ penetration:53 }),'penetration',154/3],
  'densidade-betume': [rows(temp,{ m1:100,m2:150,m3:120,m4:150.5 }),'density',20/19.5],
  'carote-satcc': [rows({},specimen),'grade',100*2.38/(2.5*0.93)],
  'carote-alt': [rows({},specimen),'grade',100*2.38/2.4],
  ignicao: [rows({}, { p1:1500,c:200,p3:1610,cf:0.5 }),'binder',5.5],
  ades: [raw({ aggregate:1000,binder:'Ligante de teste',a:100,b:0,c:0,d:0,e:0,exposed24:8,classification:'Aceitável' }),
    'binder',35*0.17**0.2],
  along: [rows({}, { fraction:'25/19',total:750,long:150 },{ fraction:'19/13,2',total:250,long:30 }),'elongation',18],
  organica: [rows({}, { tare:100,initial:140,final:138 }),'organic',5],
  granel: [rows({ tare:3,water:10,waterDensity:1000,particle:2.5,absorption:2 },{ mode:'Solto',full:18 }),'loose-void',100*(2495-1500)/2495],
  'betao-fresco': [raw({ vessel:0.01,tare:5,full:29,batch:1200,cement:200,absolute:0.48 }),'air',4],
  compressao: [rows({ age:28 },pre),'strength',22],
  slump: [raw({ slump:78 }),'slump',80],
  'abs-053': [absorption,'abs',6],
  'abs-056': [absorption,'abs',6],
  'abs-064': [absorption,'abs',6],
  'diametral-tubo': [rows({}, { specimen:'T1',load:100,bars:2,length:2,factor:1 }),'resistance',51],
  'flexao-prisma': [rows({ mode:'Dois pontos' },{ specimen:'P1',width:100,height:100,span:300,load:20 }),'flexure',6],
  'blocos-compressao': [rows({}, { ...pre,conditioning:'Imerso',shape:0.9 }),'normalized',24],
  'densidade-particulas': [rows({}, { e:100,d:500,t1:20,tx:20,a:100,c:560 }),'density',2.5],
  ucs: [rows({ age:7 },{ specimen:'1',load:18.24 }),'ucs',1000],
  'ucs-carote': [rows({ age:7 },{ specimen:'1',diameter:100,load:20 }),'ucs',2550],
  'taxa-emulsao': [rows({ density:1.1 },{ width:0.5,length:0.5,tare:1,full:1.275 }),'litres',1],
  'taxa-agregado': [rows({}, { width:0.5,length:0.5,tare:1,full:2 }),'rate',4],
  dcp: [rows({}, { blows:0,depth:0 },{ blows:10,depth:100 }),'cbr-1',22],
  esclerometro: [rows({ equipment:'EQ-1',temperature:23 },...Array.from({length:9},(_,i)=>({ reading:30+i }))),
    'index',34],
  'cbr-campo': [raw({ a:6.672,b:10.008,c:12.677 }),'cbr-7.62',50],
  compactacao: [rows({ reference:2000,particle:2650 },{ location:'PK 1',dry:1900 }),'grade',95],
  'pave-rotura': [rows({}, { length:100,thickness:80,load:50,tableFactor:1 }),'strength',3.98125],
  leves: [rows({ fraction:'Agregado fino · 0,300 mm' },{ light:3,sample:1000 }),'light',0.3],
  cimento: [rows({}, { specimen:'1',side:40,span:100,flexure:3,compression:64 }),'compression.1',40],
  'ar-aparente': [raw({ pair:'h1/h2',initial:5,final:1 }),'apparent-air',4],
};

test('todos os métodos LAB_5 têm identificação documental e um vetor verificável', () => {
  assert.equal(Object.keys(documents).length,70);
  const methods=Object.values(definitions).filter(d=>d.quality);
  assert.deepEqual(methods.map(d=>d.id).sort(),Object.keys(qualified).map(key=>'lab5-'+key).sort());
  for(const d of methods) {
    const po=documents[d.quality.id];
    assert.equal(d.quality.code,po.code,d.id);
    assert.equal(d.quality.revision,'00',d.id);
    const formPrefix=d.quality.id==='010' ? 'INF.INT-HSEQ.LAB-' : 'INF.INT-LAB-';
    assert.ok(po.forms.some(f=>d.quality.form===formPrefix+f+'.0'),d.id);
    assert.ok(d.quality.pages && d.reference,d.id);
    const [data,metric,expected]=qualified[d.id.slice(5)];
    const c=calculate(d.id,data);
    assert.deepEqual(c.errors,[],d.id);
    for (const measurement of c.results.filter(r=>typeof r.value==='number' && !r.replicate)) {
      assert.equal(metrics.resolve(d.id,measurement.id)?.[2],measurement.unit,[d.id,measurement.id].join(' '));
    }
    const value=c.results.find(x=>x.id===metric)?.value;
    assert.ok(Math.abs(value-expected)<1e-8,d.id+' '+metric+' '+value+' ≠ '+expected);
  }
});

test('as variantes do LAB_5 protegem contra entradas incompatíveis', () => {
  for(const [id,data] of [
    ['lab5-ea',rows(temp,{ l1:200,l2:110 })],
    ['lab5-la',raw({ grading:'E',initial:5000,final:3850 })],
    ['lab5-gr-ag',raw({...total,washed:970},curve)],
    ['lab5-fino',rows(temp,{ a:480,e:100,b:560,c:960,d:650 })],
    ['lab5-lam',rows({ initial:1000 },{ fraction:'19/13,2',total:400,passing:30 })],
    ['lab5-bac',rows({}, { ...mass,temperature:20.5,height:6.4 })],
    ['lab5-centrifuga-fluxo',rows({}, { sample:1000,cup:150,cupFull:210,aggregate:980 })],
    ['lab5-carote-satcc',rows({}, {...specimen,bmt:2.0})],
    ['lab5-cbr',rows({},...cbr.map(x=>({...x,effort:'95% (NRB)'})))],
  ]) assert.ok(calculate(id,data).errors.length,id);
});

test('Mod.002 reproduz as baridades dos três pontos e avalia limites por ponto', () => {
  const id='lab5-gamadensimetro';
  const {results,errors}=calculate(id,raw(gamaHeader,{points:gamaPoints}));
  assert.deepEqual(errors,[]);
  const expected=[
    ['dry',[2.37402,2.417184,2.460348]],
    ['wet',[2.48559894,2.535626016,2.561222268]],
    ['degree',[99,100.8,102.6]],['moisture',[4.7,4.9,4.1]],
  ];
  for (const [metric,values] of expected) values.forEach((value,index)=>{
    assert.ok(Math.abs(results.find(r=>r.id===metric+'.'+(index+1)).value-value)<1e-10);
  });
  assert.deepEqual(assess(results,[{metric:'degree',min:100},{metric:'degree.3',max:101}])
    .filter(r=>r.criterionMetric==='degree').map(r=>r.decision),['Não conforme','Conforme','Não conforme']);
  for (const [header,points] of [
    [gamaHeader,[gamaPoints[0],gamaPoints[0]]],
    [{...gamaHeader,waterDeviation:0.3},gamaPoints],
    [{...gamaHeader,density1Count:1.5},gamaPoints],
    [gamaHeader,[{...gamaPoints[0],referenceDensity:0}]],
    [gamaHeader,[{...gamaPoints[0],moisture:101}]],
  ]) assert.ok(calculate(id,raw(header,{points})).errors.length);
});

test('as fichas históricas e as duas regras para carotes conservam identidades distintas', () => {
  assert.equal(definitions.ea.reference,'LNEC E 199');
  assert.equal(definitions.la.reference,'LNEC E 237');
  assert.ok(!definitions.ea.quality);
  assert.ok(definitions['lab5-ea'].reference.includes('B19'));
  assert.notEqual(definitions['lab5-carote-satcc'].quality.form,definitions['lab5-carote-alt'].quality.form);
  assert.equal(definitions['lab5-ignicao'].reference,'EN 12697-39');
});
