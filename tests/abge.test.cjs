const { test } = require('node:test');
const assert = require('node:assert/strict');
const Abge = require('../app/abge.js');
const { calculate, definitions } = require('../app/lab5-calcs.js');
const Metrics = require('../app/metrics.js');
const { recommended } = require('../app/method-filter.js');

const readings = (fields = {}, groups = {}) => ({fields,groups});
const capsule = (tare,wet,dry) => ({tare,wet,dry});
const aggregate = readings({initial:11479.5,washed:10614.2,fine:71.6},{sieves:[0,438.9,1461.4,1612.9,1706.7,1320.1,1238.3,422.7,1020.5,1463.8]
  .map((retained,i)=>({retained,mm:Abge.sieves[i]}))});
const proctor = readings({mold:4934,volume:2319},{rows:[
  {full:7337,...capsule(63.92,405.25,384.56)},{full:7552,...capsule(63.36,425.45,399.05)},
  {full:7369,...capsule(62.82,405.51,371.8)},{full:7280,...capsule(82.75,268.5,248.2)},
]});
const la = readings({grading:'A',balls:6254,initial:5004.6,final:3582});
const cbrLoads = [
  [0,2.49,5.31,8.34,11.93,13.78,16.07,17.85,19.75,22.54,24.86],
  [0,2.03,5.28,7.4,9.29,10.92,12.67,14.37,16.08,19.62,21.41],
  [0,1.82,2.94,4.51,6.53,7.94,9.27,10.56,11.47,12.78,14.24],
];
const specimen = (mold,full,day4,weights,i) => ({mold,volume:2319,base:8416.9,full,day0:0,day4,...weights,
  ...Object.fromEntries(cbrLoads[i].map((x,j)=>['load'+j,x]))});
const cases = [
  ['gran', aggregate, {gm:2.44852127705911,balance:101.24308550024,'p0.075':6.91841979180278}],
  ['ea',readings({temperature:24},{rows:[{l1:124,l2:72},{l1:127,l2:73}]}),{ea:57.7724155448311}],
  ['limites',readings({state:definitions['abge-limites'].fields[0].options[0]},{liquid:[
    {blows:17,...capsule(17.59,29.52,26.44)},{blows:23,...capsule(17.95,30.44,27.41)},{blows:33,...capsule(18.13,29.75,27.09)},
  ],plastic:[capsule(7.38,11.28,10.5),capsule(7.37,11.93,11.02)]}),{liquid:31.8774226965801,plastic:24.9657534246575,plasticity:6.91166927192256}],
  ['lam',readings({initial:11479.5},{rows:[438.9,438.9,1461.4,1612.9,1706.7,1320.1,1238.3,422.7,1020.5]
    .map((total,i)=>({total,selected:[0,0,2,3,4,5,0,0,8][i],fraction:'F'+i}))}),{mass:8359.9,selected:22,lam:22*100/8359.9}],
  ['alon',readings({}, {rows:[1461.4,1612.9,1706.7,1320.1,0,0].map((total,i)=>({total,selected:0,fraction:'F'+i}))}),{mass:6101.1,alon:0}],
  ['proctor',proctor,{peak:1047.94452452663,optimal:8.10546940246649}],
  ['grossos',readings({temperature:19},{rows:[{ssd:4290.3,basket:830.8,immersed:3485.6,dry:4267.2}]}),
    {apparent:2.64225532126023,ssd:2.61903730969123,dry:2.60493578722103,abs:0.541338582677174}],
  ['correcao',readings({retained:45.4714926608302,peak:1047.94452452663,optimal:8.10546940246649,
    apparent:2.64225532126023,abs:0.541338582677174}),{'corrected-peak':1389.24119720602,'corrected-optimal':4.6659462118904}],
  ['cbr',readings({peak:1047.94452452663},{specimens:[
    specimen('13',11885,0.42,capsule(63.91,299.1,281.61),0),
    specimen('15',11213,1.22,capsule(63.37,339.03,318.25),1),
    specimen('14',10966,1.70,capsule(62.84,296.46,277.79),2),
  ]}),{'dry.1':1384.30070420434,'swell.1':0.330708661417323,'cbr-1-2.54':89.4034772182254,'cbr-1-5.08':98.6710631494804}],
  ['la',la,{la:(5004.6-3582)*100/5004.6}],
  ['acv',readings({full:10250,base:8452,retained:1175}),{sample:1798,passing:623,acv:623*100/1798}],
];
test('reproduz os resultados calculáveis dos 11 ensaios ABGE',()=>{
  assert.equal(cases.length,Abge.methods.length);
  for(const [name,input,expected] of cases) {
    const calculation=calculate('abge-'+name,input);
    assert.deepEqual(calculation.errors,[],name);
    for(const [key,value] of Object.entries(expected)) {
      assert.ok(Math.abs(calculation.results.find(r=>r.id===key).value-value)<1e-8,name+' '+key);
    }
  }
});
test('liga a correção aos três ensaios de origem e protege as entradas manuais',()=>{
  const source=Object.fromEntries(cases.filter(([id])=>['gran','proctor','grossos'].includes(id))
    .map(([id,input])=>['abge-'+id,{readings:input,...calculate('abge-'+id,input)}]));
  const data=Abge.linked('abge-correcao',readings({optimal:'8,2'}),source);
  assert.equal(data.fields.optimal,'8,2');
  assert.ok(Math.abs(data.fields.retained-45.4714926608302)<1e-8);
  assert.deepEqual(calculate('abge-correcao',data).errors,[]);
});
test('separa as recomendações ABGE e rejeita entradas físicas incompatíveis',()=>{
  const defs=Object.values(definitions);
  const ids = material=>recommended(defs,material).filter(x=>x.abge).map(x=>x.id);
  assert.deepEqual(ids('Tout-venant'),Abge.methods);
  assert.deepEqual(ids('Solo'),[]);
  assert.deepEqual(Metrics.resolve('abge-gran','p4.75'),['p4.75','Passado acumulado · 4.75 mm','%']);
  assert.equal(Metrics.resolve('abge-gran','p4.76'),null);
  assert.equal(calculate('abge-la',readings({grading:'A',initial:5000,final:5010})).results.length,0);
  assert.equal(calculate('abge-ea',readings({temperature:24},{rows:[{l1:0,l2:0},{l1:100,l2:80}]})).results.length,0);
});
