((root) => {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const calc = node ? require('./calcs.js') : root.LabCalcs;
  const {n,t,group,result,avg,requireValue:check}=calc.builders;
  const method='betonagem';
  const form='INF.INT-HSEQ.LAB-004.0';
  const conformityForm='INF.INT-HSEQ.LAB-078.0';
  const day=86400000;
  function readDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return NaN;
    const date=new Date(value);
    return Number.isFinite(+date) && date.toISOString().slice(0,10)===value ? +date : NaN;
  }
  function plannedDate(collected,age) {
    const start=readDate(collected);
    return Number.isFinite(start) && Number.isInteger(+age) && +age>0 && +age<=3650 ?
      new Date(start+Number(age)*day).toISOString().slice(0,10) : '';
  }
  const dateField=(id,label,optional=false)=>({...t(id,label,optional),type:'date'});
  function seriesKey(p) {
    return JSON.stringify([Number(p.age),String(p.series||'').trim().toLowerCase()]);
  }
  function bySeries(points) {
    const series=new Map();
    for (const p of points) {
      const key=seriesKey(p);
      if(!series.has(key)) series.set(key,[]);
      series.get(key).push(p);
    }
    return [...series.values()];
  }
  function completeSeries(rows) {
    return rows.every(p=>p.strength!=null && p.actualAge===rows[0].actualAge);
  }
  function compute(v,{cubes}) {
    check(Number.isFinite(readDate(v.collected)),'Indique uma data de colheita válida.');
    check(!v.time || /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(v.time),'Indique uma hora válida.');
    check(v.volume==null || v.volume>0,'O volume deve ser positivo.');
    check(v.slump==null || v.slumpUnit,'Indique a unidade do abaixamento.');
    const slump=v.slump==null ? null : v.slump*(v.slumpUnit==='cm' ? 10 : 1);
    check(slump==null || slump<=300,'O abaixamento convertido deve estar entre 0 e 300 mm.');
    check(new Set(cubes.map(p=>p.cube.toLowerCase())).size===cubes.length,'Os números dos cubos devem ser distintos.');
    const results=slump==null ? [] : [result('slump','Abaixamento registado',slump,'mm',1)];
    const points=cubes.map((p,i)=>{
      const label='Cubo '+p.cube;
      check(Number.isInteger(p.age) && p.area>0,label+': indique idade inteira e área positiva.');
      check(p.weight==null || p.weight>0,label+': o peso deve ser positivo.');
      check(p.load==null || p.load>0,label+': a carga deve ser positiva.');
      check(p.load==null || (p.tested && p.weight!=null),label+': indique a data real e o peso para registar a carga.');
      check(!p.tested || p.load!=null,label+': indique a carga de rotura para registar a data real.');
      const tested=p.tested ? readDate(p.tested) : null;
      check(tested==null || (Number.isFinite(tested) && tested>=readDate(v.collected)),label+': a data real deve ser igual ou posterior à colheita.');
      const actualAge=tested==null ? null : (tested-readDate(v.collected))/day;
      const strength=p.load==null ? null : 1000*p.load/p.area;
      if(strength!=null) results.push({...result('strength.'+(i+1),label+' · resistência',strength,'MPa',2),
        ...(actualAge===p.age ? {criterionMetric:'strength-'+p.age} : {})});
      return {...p,strength,actualAge,scheduled:plannedDate(v.collected,p.age)};
    });
    const series=bySeries(points);
    for(const [i,rows] of series.entries()) {
      if(!completeSeries(rows)) continue;
      const {age,series:id}=rows[0],label='Média · '+age+' dias'+(id?' · série '+id:'');
      results.push({...result('mean.'+(i+1),label,avg(rows.map(r=>r.strength)),'MPa',2),
        ...(rows[0].actualAge===age ? {criterionMetric:'mean-'+age} : {})});
    }
    const pending=points.filter(p=>p.strength==null).length;
    const warnings=pending ? [pending+' cubo(s) com rotura pendente. Guarde a betonagem como rascunho até concluir os ensaios.'] : [];
    const late=points.filter(p=>p.actualAge!=null && p.actualAge!==p.age).length;
    if(late) warnings.push(late+' cubo(s) ensaiados com idade real diferente da idade prevista.');
    return {results,points,pending,warnings};
  }
  calc.register({
    id:method, name:'Controlo de betonagens', family:'Betão e pré-fabricados', version:'1.6.0',
    source:'Dados betão P; CONT. BET L21:L32 e N21:N32 · '+form,
    reference:'Programa LAB_5 · LAB-032/034/035 · TMH 1 D1 e D3',
    procedure:'Registe a betonagem, os cubos e as idades previstas. Depois de cada rotura, registe a data real, o peso em kg e a carga em kN.',
    formula:'Rc (MPa) = 1000 × carga (kN) / área (mm²). Média = média das resistências da série da mesma idade. Abatimento (mm) = cm × 10 quando registado em cm.',
    fields:[t('sheet','Betonagem n.º'),t('class','Tipo ou classe de betão'),t('structure','Identificação da estrutura'),
      t('element','Elemento a betonar'),dateField('collected','Data de colheita'),
      {...t('time','Hora de colheita',true),type:'time'},n('temperature','Temperatura ambiente','°C',-30,80,true),
      n('volume','Volume','m³',0,undefined,true),n('slump','Abatimento medido','',0,300,true),
      {id:'slumpUnit',label:'Unidade do abatimento',type:'select',options:['mm','cm'],optional:true,default:'mm'}],
    groups:[group('cubes','Cubos',[
      t('cube','Cubo n.º'),n('age','Idade prevista','dias',1,3650),t('series','Série na mesma idade',true),
      n('area','Área carregada','mm²'),dateField('tested','Data real de ensaio',true),
      n('weight','Peso','kg',0,undefined,true),n('load','Carga de rotura','kN',0,undefined,true),
    ],1,[{age:7,area:22500}])],compute,
  });

  // Coefficients transcribed from the supplied workbook, Conformidade C55:E64 and K55:M67.
  const lnec = [[1.37,3],[1.77,3],[1.72,3],[1.67,3],[1.62,4],[1.58,4],[1.55,4],[1.52,4],[1.50,4],[1.48,4]];
  const satcc = [[0.5,3.9],[1.1,4.2],[1.4,4.5],[1.7,4.7],[1.9,4.9],[2.1,5],[2.2,5.2],
    [2.3,5.3],[2.4,5.4],[2.5,5.5],[2.6,5.6],[2.7,5.7],[2.7,5.8]];
  function conformity(values,fck) {
    const size=values.length;
    check(Number.isFinite(fck) && fck>0,'Indique a resistência característica cúbica em MPa.');
    check(values.every(value=>Number.isFinite(value)&&value>0),'Todas as resistências devem ser positivas.');
    const mean=size ? avg(values) : null, min=size ? Math.min(...values) : null;
    const deviation=size>1 ? Math.sqrt(values.reduce((s,x)=>s+(x-mean)**2,0)/(size-1)) : null;
    function compare(label,minCount,coefficients) {
      const coeff=coefficients[size-minCount];
      if(!coeff) return {label,range:minCount+'–15',status:'Fora da faixa de amostragem do modelo'};
      const [a,b]=coeff,meanLimit=fck+(minCount===6 ? a*deviation : a),minLimit=fck-b;
      return {label,a,b,meanLimit,minLimit,
        status:mean>=meanLimit && min>=minLimit ? 'Satisfaz o modelo' : 'Não satisfaz o modelo'};
    }
    return {size,mean,min,deviation,fck,rules:[compare('E 266 · modelo do anexo',6,lnec),
      compare('SATCC 7205 · modelo do anexo',3,satcc)]};
  }
  const api={method,form,conformityForm,plannedDate,bySeries,completeSeries,conformity};
  if(node) module.exports=api;
  else root.LabConcrete=api;
})(globalThis);
