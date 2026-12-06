const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../app/concrete.js');
const {calculate}=require('../app/calcs.js');
const fields={sheet:'1',class:'C30/37 S4',structure:'Estrutura exemplo',element:'Elemento exemplo',collected:'2024-07-30',slump:16,slumpUnit:'cm'};
const cube={area:22500,weight:7.911};
const closeto=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' ≠ '+expected);

test('Dados betão conserva a resistência das células P5:P7 e as datas previstas',()=>{
  const cubes=[
    {...cube,cube:'37',age:3,load:564.1,tested:'2024-08-01'},
    {...cube,cube:'38',age:7,load:738.1,tested:'2024-08-06'},
    {...cube,cube:'39',age:7,load:723,tested:'2024-08-06'},
    {...cube,cube:'40',age:28,weight:null},
  ];
  const c=calculate(C.method,{fields,groups:{cubes}});
  assert.deepEqual(c.errors,[]);
  assert.equal(c.pending,1);
  assert.equal(c.points[0].actualAge,2);
  assert.equal(c.points[0].scheduled,'2024-08-02');
  assert.equal(c.points[3].scheduled,'2024-08-27');
  assert.equal(c.results[0].value,160);
  const expected=[25.071111111111115,32.80444444444445,32.13333333333333];
  expected.forEach((v,i)=>closeto(c.points[i].strength,v));
  closeto(c.results.find(r=>r.id==='mean.2').value,(expected[1]+expected[2])/2);
  assert.equal(c.results.find(r=>r.id==='strength.1').criterionMetric,undefined);
});

test('a ficha rejeita dados impossíveis e evita médias de idades reais diferentes',()=>{
  const first={...cube,cube:'A1',age:28,tested:'2024-08-27',load:900};
  const raw=(...cubes)=>calculate(C.method,{fields,groups:{cubes}});
  for (const cubes of [
    [first,{...first,cube:'a1'}],[{...first,area:0}],[{...first,load:null}],
    [{...first,weight:null}],[{...first,tested:'2024-08-32'}],[{...first,tested:'2024-07-29'}],
  ]) assert.ok(raw(...cubes).errors.length);
  assert.equal(C.plannedDate('2024-02-25',7),'2024-03-03');
  const mixed=raw(first,{...first,cube:'A2',tested:'2024-08-28'});
  assert.deepEqual(mixed.errors,[]);
  assert.equal(mixed.results.some(r=>r.id.startsWith('mean.')),false);
});

test('Mod.078 usa o desvio padrão amostral e os coeficientes para 15 amostras',()=>{
  const printed=[40.08,37.70,39.09,39.19,39.74,40.34,42.10,40.23,39.47,24.49,39.47,40.12,44.46,46.62,33.28];
  const c=C.conformity(printed,37);
  assert.equal(c.size,15);
  assert.equal(c.mean,39.092);
  assert.equal(c.min,24.49);
  closeto(c.deviation,4.993355871269627);
  assert.deepEqual(c.rules.map(({a,b,minLimit,status})=>[a,b,minLimit,status]),
    [[1.48,4,33,'Não satisfaz o modelo'],[2.7,5.8,31.2,'Não satisfaz o modelo']]);
  closeto(c.rules[0].meanLimit,37+1.48*c.deviation);
  closeto(c.rules[1].meanLimit,39.7);
  assert.equal(C.conformity([42,42,42],37).rules[1].status,'Satisfaz o modelo');
  assert.equal(C.conformity([42,42],37).rules.every(r=>r.a==null),true);
  assert.equal(C.conformity(Array(16).fill(42),37).rules.every(r=>r.a==null),true);
});
