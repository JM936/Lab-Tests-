(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const calc = node ? require('./calcs.js') : root.LabCalcs;
  const docs = node ? require('./lab5-catalog.js') : root.LabQualityDocs;
  const { n, t, group, pct, mass, result, sum, avg, requireValue: check, div, percent, replicateResults, curve,
    sieveGroup, capsule, moisture, hydro, density, absorption } = calc.builders;
  const soil = 'Solos';
  const aggregate = 'Agregados';
  const mix = 'Misturas betuminosas';
  const binder = 'Betumes';
  const concrete = 'Betão e pré-fabricados';

  function add(key, name, family, id, form, pages, procedure, formula, fields, groups, compute, reference) {
    const document = docs[id];
    if (!document.forms.includes(form)) throw new Error('Impresso LAB_5 desconhecido: ' + form);
    const quality = { id, code: document.code, revision: document.revision, published: document.published,
      form: (id === '010' ? 'INF.INT-HSEQ.LAB-' : 'INF.INT-LAB-') + form + '.0', pages, note: document.note };
    calc.register({ id: 'lab5-' + key, name, family, quality, version: '1.1.0', reference: reference ?? (document.standards || document.code),
      source: quality.code + ' · rev. ' + quality.revision + ' · ' + quality.form,
      procedure, formula, fields, groups, compute });
  }
  const choice = (id, label, options) => ({ id, label, options, type: 'select' });
  const exact = (id, label, fields, count) => ({ ...group(id, label, fields, count), max: count });
  const load = (id = 'load', label = 'Carga máxima') => n(id, label, 'kN');
  const height = (id = 'height', label = 'Altura') => n(id, label, 'mm');
  const temp = (id = 'temperature', label = 'Temperatura') => n(id, label, '°C', -10, 400);
  const range = (id, label, lo, hi) => n(id, label, '°C', lo, hi);
  const asReplicates = (groupId, label, fn) => (v, g) => replicateResults(g[groupId].map(row => fn(row, v)), label);
  const massLoss = (initial, final) => {
    check(initial > 0 && final <= initial, 'A massa final deve ser igual ou inferior à massa inicial positiva.');
    return initial - final;
  };
  const rounded = (x, step) => Math.round((x + Number.EPSILON) / step) * step;
  const sandWater = [0.99913,0.99897,0.99880,0.99862,0.99843,0.99823,0.99802,0.99780,
    0.99756,0.99732,0.99707,0.99681,0.99654,0.99626,0.99597,0.99567];

  add('class-solo','Classificação de solos · índice de grupo',soil,'008','015','3–4, §6.1; Mod.015 linhas 52–58',
    'Introduza os resultados da granulometria e dos limites de consistência. Registe a classe obtida na tabela controlada.',
    'IG = 0,2a + 0,005ac + 0,01bd. a = lim(arred(P0,075−35), 0, 40); b = lim(arred(P0,075−15), 0, 40); c = lim(LL−40, 0, 20); d = lim(IP−10, 0, 20).',
    [pct('passing','Passado no peneiro 0,075 mm'),pct('liquid','Limite de liquidez (0 se não plástico)'),
      pct('plasticity','Índice de plasticidade (0 se não plástico)'),t('road','Classe rodoviária LNEC conferida'),
      t('unified','Classe unificada conferida, se aplicável',true),t('satcc','Classe SATCC conferida, se aplicável',true)],[],
    v=>{
      check(v.plasticity<=v.liquid,'O índice de plasticidade não pode superar o limite de liquidez.');
      const bound = (value,limit)=>Math.max(0,Math.min(limit,value));
      const a=bound(Math.round(v.passing-35),40), b=bound(Math.round(v.passing-15),40);
      const c=bound(v.liquid-40,20), d=bound(v.plasticity-10,20);
      return [result('gi','Índice de grupo',0.2*a+0.005*a*c+0.01*b*d,'',2),result('road','Classe LNEC registada',v.road,''),
        ...(v.unified ? [result('unified','Classe unificada registada',v.unified,'')] : []),
        ...(v.satcc ? [result('satcc','Classe SATCC registada',v.satcc,'')] : [])];
    });

  add('garrafa-areia','Garrafa de areia · baridade seca in situ',soil,'009','005','5–7, §7 e quadro 1; Mod.005 E21, T19 e E34:E46',
    'Registe a preparação da areia, as massas do funil e do molde e as pesagens em obra. A baridade de referência é necessária para calcular o grau de compactação.',
    'Vm = (N−M)/ρ água. F = 1000×W/Vm. Ar = (X−Y)−Mg. w = (Z−D)−(X−Y). ρ seca = B×F/w. Compactação (%) = 100×ρ seca/ρ referência.',
    [range('temperature','Tp · Temperatura da água',15,30),mass('mold','M · Molde e vidro'),mass('moldWater','N · Molde, vidro e água'),
      mass('sandMold','W · Areia seca no molde, descontado o funil'),t('point','Localização / PK'),height('depth','P · Profundidade do buraco'),
      mass('ringStart','X · Areia antes de encher funil e anel'),mass('ringEnd','Y · Areia após encher funil e anel'),
      mass('ringRecovered','Mg · Areia retirada do anel'),mass('holeStart','Z · Areia antes de encher funil e buraco'),
      mass('holeEnd','D · Areia após encher funil e buraco'),mass('wet','A · Material húmido retirado'),
      mass('dry','B · Material seco retirado'),n('reference','Baridade seca máxima de referência','kg/m³',0,undefined,true)],[],
    v=>{
      check(Number.isInteger(v.temperature),'A tabela 1 usa temperatura em graus inteiros de 15 a 30 °C.');
      const water = sandWater[v.temperature-15];
      check(v.moldWater>v.mold && v.sandMold>0 && v.depth>0 && v.dry>0 && v.wet>=v.dry,
        'Confira as massas do molde, da areia, a massa húmida e seca e a profundidade.');
      const volume = (v.moldWater-v.mold)/water;
      const sandDensity = 1000*v.sandMold/volume;
      const ring = massLoss(v.ringStart,v.ringEnd), hole = massLoss(v.holeStart,v.holeEnd)-ring;
      check(ring>=v.ringRecovered,'A areia recolhida no anel não pode superar a massa colocada.');
      const dryDensity = div(v.dry*sandDensity,hole,'Massa de areia que encheu o buraco');
      return [result('water-density','Massa volúmica da água',water,'g/cm³',5),result('volume','Volume do molde',volume,'ml',1),
        result('sand-density','Baridade da areia',sandDensity,'kg/m³',1),result('residual','Areia residual',ring-v.ringRecovered,'g',0),
        result('sand-hole','Areia no buraco',hole,'g',0),result('dry-density','Baridade seca in situ',dryDensity,'kg/m³',1),
        ...(v.reference==null ? [] : [result('grade','Grau de compactação',percent(dryDensity,v.reference,'Baridade de referência'),'%',1)])];
    });
  const Kwater = [0.9997,0.9996,0.9995,0.9994,0.9993,0.9991,0.9990,0.9988,0.9986,0.9984,0.9982,
    0.9980,0.9978,0.9976,0.9973,0.9971,0.9968,0.9965,0.9963,0.9960,0.9957,0.9954];
  const Kasphalt = [1.0026615,1.0025664,1.0024579,1.0023369,1.0022037,1.0020586,1.0019017,1.0017333,1.0015538,
    1.0013631,1.0011617,1.0009498,1.0007275,1.0004949,1.0002524,1.0000000,0.9997381,0.9994666,0.9991860,0.9988963,
    0.9985975,0.9982902,0.9979743,0.9976500,0.9973173,0.9969766,0.9966281,0.9962716,0.9959077,0.9955362];
  function lookupTemp(value, factors) {
    check(Number.isInteger(value) && value >= 10 && value < 10 + factors.length,
      'Introduza a temperatura em graus inteiros dentro do quadro de conversão do procedimento.');
    return factors[value - 10];
  }

  add('ea','Equivalente de areia · leitura direta',aggregate,'003','012','4–5, §§6.4 e 7',
    'Use duas determinações do material passante no peneiro de 4,75 mm. Registe L1 da suspensão e L2 pelo indicador do pistão.',
    'EA (%) = 100 × L2 / L1. A ficha apresenta a média das duas determinações a 0,1%.',
    [temp()], [exact('rows','Determinações',[height('l1','L1 · Altura da suspensão'),height('l2','L2 · Leitura da areia')],2)],
    asReplicates('rows','Determinação', r => {
      check(r.l2 <= r.l1, 'A leitura L2 não pode exceder L1.');
      return [result('ea','Equivalente de areia',percent(r.l2,r.l1,'L1'), '%',1)];
    }));

  add('agua','Teor em água',soil,'004','055','2–3, §§6 e 7',
    'Registe a tara, a massa húmida e a massa seca após atingir massa constante. Guarde cada determinação separadamente.',
    'TA (%) = 100 × (massa húmida com tara − massa seca com tara) / (massa seca com tara − tara).',
    [], [group('rows','Determinações',capsule)], asReplicates('rows','Determinação',
      r => [result('w','Teor em água',moisture(r),'%',1)]));

  add('la','Desgaste Los Angeles',aggregate,'005','050','3–4, §7 e quadro 1',
    'Selecione a composição A–G do quadro 1. Registe a massa inicial seca e a massa final lavada e seca, retida a 1,68 mm.',
    'LA (%) = 100 × (M1 − M2) / M1. Apresentação ao ponto percentual inteiro.',
    [choice('grading','Composição do provete',['A','B','C','D','E','F','G']),mass('initial','M1 · Massa inicial'),mass('final','M2 · Massa final retida')], [],
    v => {
      const [target, tolerance] = { A:[5000,10], B:[5000,10], C:[5000,10], D:[5000,10], E:[10000,100], F:[10000,75], G:[10000,50] }[v.grading];
      check(Math.abs(v.initial-target) <= tolerance, 'A massa inicial está fora da tolerância da composição escolhida.');
      return [result('la','Desgaste Los Angeles',percent(massLoss(v.initial,v.final),v.initial,'M1'), '%',0)];
    });

  const standardSieves = [75,53,37.5,26.5,19,13.2,9.5,6.7,4.75,2.36,1.18,0.6,0.425,0.3,0.15,0.075,0];
  const abgeSieves = [75,53,37.5,26.5,19,13.2,4.75,2.36,0.425,0.075,0];
  const soilSieves = [75,63,53,37.5,26.5,19,13.2,4.75,2,0.425];
  function granularModulus(sizes, points) {
    const matched = sizes.map(mm=>points.find(p=>p.mm===mm));
    if (matched.every(Boolean)) return [result('gm','Módulo granular',(300-sum(matched.map(p=>p.passing)))/100,'',2)];
    return [];
  }
  add('gr-solo','Granulometria de solos · toma fina',soil,'001','006','3–5, §§6 e 7',
    'Registe M1 da amostra, M2 retida e lavada a 0,425 mm, M3 da toma fina e M4 da toma retida e seca após lavagem a 0,075 mm.',
    'Massa retida a 0,075 mm = (M1−M2)×M4/M3. GM = (300−Σ dos passados a 2; 0,425; e 0,075 mm)/100.',
    [mass('initial','M1 · Massa seca total'),mass('coarse','M2 · Massa seca da fração grossa lavada'),
      n('fine','M3 · Massa seca da toma fina','g',50,100),mass('fineRetained','M4 · Retido seco da toma'),pct('tolerance','Tolerância de balanço aprovada')],
    [sieveGroup(soilSieves)], (v,g)=>{
      const finePool=massLoss(v.initial,v.coarse);
      const fineLoss=massLoss(v.fine,v.fineRetained);
      check(v.fine<=finePool,'A massa da toma fina excede a fração fina disponível.');
      const sieves=[...g.sieves].sort((a,b)=>b.mm-a.mm);
      check(new Set(sieves.map(r=>r.mm)).size===sieves.length && sieves.at(-1).mm===0.425 && sieves.some(r=>r.mm===2),
        'Use peneiros distintos. Os peneiros de 2,00 e 0,425 mm são necessários ao módulo granular.');
      const difference=Math.abs(v.coarse-sum(sieves.map(r=>r.retained)));
      check(percent(difference,v.initial,'M1')<=v.tolerance+1e-9,'A soma dos retidos não fecha o balanço da fração grossa.');
      const restored=finePool*v.fineRetained/v.fine;
      const pan=finePool* fineLoss/v.fine;
      let accumulated=0;
      const points=sieves.map(r=>{
        accumulated+=r.retained;
        return {...r,passing:100-percent(accumulated,v.initial,'M1')};
      });
      check(points.every(p=>p.passing>=-1e-9) && percent(pan,v.initial,'M1')<=points.at(-1).passing+1e-9,
        'As frações calculadas são incompatíveis com as pesagens grossas.');
      points.push({mm:0.075,retained:restored,passing:percent(pan,v.initial,'M1')});
      return {results:[...granularModulus([2,0.425,0.075],points),result('fine-loss','Perda na lavagem da toma',fineLoss,'g',0),
        ...points.flatMap(r=>[result('p'+r.mm,'Passado acumulado · '+r.mm+' mm',r.passing,'%',1),
          result('r'+r.mm,'Retido parcial · '+r.mm+' mm',percent(r.retained,v.initial,'M1'),'%',1)])],
        plot:{x:'Malha (mm)',y:'Passado (%)',log:true,series:[{name:'Amostra',points:points.map(p=>[p.mm,p.passing])}]}};
    },'TMH 1 A1(a) · pesagem húmida com toma fina');

  for (const [key, label, family, form] of [
    ['gr-ag','Granulometria de agregados com lavagem',aggregate,'018'],
    ['gr-abge','Granulometria de ABGE com lavagem',aggregate,'017'],
    ['gr-aco','Granulometria de mistura betuminosa com lavagem',mix,'040'],
  ]) {
    add(key,label,family,'012',form,'3–5, §§6 e 7',
      'Introduza as massas inicial e pós-lavagem e o retido de cada peneiro, incluindo o fundo. Registe zero quando a malha foi usada e nada reteve.',
      'Perda na lavagem = M1 − M2. Retido parcial (%) = 100 × Mp/M1. Passado (%) = 100 − soma dos retidos parciais até à malha.',
      [mass('initial','M1 · Massa seca inicial'),mass('washed','M2 · Massa seca após lavagem'),pct('tolerance','Tolerância de balanço aprovada')],
      [sieveGroup(form==='017'?abgeSieves:standardSieves)], (v,g) => {
        const c = curve(g.sieves,v.initial,v.washed,v.tolerance);
        const sieves = c.points.filter(r=>r.mm > 0);
        check(sieves.length && sieves.every(r=>r.passing >= -1e-9), 'As massas retidas excedem a massa inicial.');
        return { results: [result('loss','Perda na lavagem',c.loss,'g',0), result('balance','Diferença de balanço',c.discrepancy,'%',1),
          ...(form==='017'?granularModulus([2.36,0.425,0.075],sieves):[]),
          ...sieves.flatMap(r=>[result('p'+r.mm,'Passado acumulado · '+r.mm+' mm',r.passing,'%',1),
            result('r'+r.mm,'Retido parcial · '+r.mm+' mm',percent(r.retained,v.initial,'M1'),'%',1)])],
          plot:{x:'Malha (mm)',y:'Passado (%)',log:true,series:[{name:'Amostra',points:sieves.map(r=>[r.mm,r.passing])}]} };
      });
  }

  add('proctor','Proctor · curva de compactação',soil,'006','014','5–7, §§7.1–7.2',
    'Registe a tara e o volume calibrado do molde. Determine o máximo e o teor ótimo na curva de compactação e registe a leitura técnica.',
    'ρ húmida = 1 000×massa líquida húmida/volume. ρ seca = ρ húmida/(1+TA/100).',
    [mass('mold','Tara do molde'),n('volume','Volume calibrado','cm³'),n('peak','Baridade seca máxima lida da curva','kg/m³'),pct('optimal','Teor ótimo lido da curva')],
    [group('rows','Pontos de compactação',[mass('full','Molde + material húmido'),...capsule],4)], (v,g)=>{
      const compiled=g.rows.map(r=>{
        const w=moisture(r);
        check(r.full>v.mold,'A massa do molde cheio deve superar a tara.');
        const wet=div(1000*(r.full-v.mold),v.volume,'Volume do molde');
        return {w,wet,dry:wet/(1+w/100)};
      }).sort((a,b)=>a.w-b.w);
      check(new Set(compiled.map(p=>p.w)).size===compiled.length,'Use teores de água distintos na mesma curva.');
      check(v.optimal>compiled[0].w && v.optimal<compiled.at(-1).w,'O teor ótimo deve estar enquadrado pelas medições.');
      check(v.peak>=Math.max(...compiled.map(p=>p.dry))-1,'O pico deve comportar as baridades secas medidas.');
      return {results:[result('peak','Baridade seca máxima',v.peak,'kg/m³',0),result('optimal','Teor ótimo em água',v.optimal,'%',1),
        ...compiled.flatMap((p,i)=>[result('wet.'+(i+1),'Ponto '+(i+1)+' · Baridade húmida',p.wet,'kg/m³',0),
          result('dry.'+(i+1),'Ponto '+(i+1)+' · Baridade seca',p.dry,'kg/m³',0)])],
        plot:{x:'Teor em água (%)',y:'Baridade seca (kg/m³)',series:[
          {name:'Medições',points:compiled.map(p=>[p.w,p.dry])},{name:'Pico lido',points:[[v.optimal,v.peak]]}]}};
    },'TMH 1 A7');

  add('proctor-grossos','Correção de grossos do Proctor',soil,'006','009','7–8, Anexo A, quadro A1 e Mod.009 O32/AF32',
    'Lance a percentagem retida a 19 mm, a massa volúmica impermeável e a absorção dos grossos e o fator n do quadro A1 confirmado pelo laboratório.',
    'ρ corrigida = 100 / (X/ρ grossos + (100−X)/(n×ρ Proctor)). TA corrigido = (TA ótimo×(100−X)+absorção×X)/100.',
    [n('coarse','X · Retido a 19 mm','%',0,70),n('dry','Baridade seca máxima da fração ensaiada','kg/m³'),
      pct('optimal','Teor ótimo da fração ensaiada'),n('density','Massa volúmica impermeável dos grossos','g/cm³'),
      pct('absorption','Absorção dos grossos'),n('factor','n · Fator aprovado do quadro A1','',0.83,1)], [], v=>{
        check(v.dry>0 && v.density>0,'As massas volúmicas precisam de ser positivas.');
        const densityKg = 1000*v.density;
        const corrected = 100/(v.coarse/densityKg+(100-v.coarse)/(v.factor*v.dry));
        return [result('peak','Baridade seca máxima corrigida',corrected,'kg/m³',0),
          result('optimal','Teor ótimo corrigido',((100-v.coarse)*v.optimal+v.coarse*v.absorption)/100,'%',1)];
      },'PO LAB-006 · Anexo A, método JAE');

  add('atterberg','Limites de Atterberg e retração',soil,'002','013','6–7, §§7 e Mod.013',
    'Registe pelo menos três determinações de liquidez, com golpes acima e abaixo de 25, e duas de plasticidade. Para retração, lance MR e os golpes da toma.',
    'LL = teor em água a 25 golpes na regressão semilogarítmica. LP = média dos teores em água. IP = LL−LP. Retração = MR×f(NG), conforme tabela.',
    [n('shrinkBlows','NG · Golpes da toma de retração','',15,35,true),
      n('shrinkage','MR · Retração medida','mm',0,undefined,true)],
    [group('liquid','Limite de liquidez',[n('blows','Número de golpes',''),...capsule],3),
      exact('plastic','Limite de plasticidade',capsule,2)], (v,g)=>{
      check(g.liquid.every(r=>Number.isInteger(r.blows) && r.blows>0),'Os golpes devem ser inteiros e positivos.');
      const xx=g.liquid.map(r=>Math.log10(r.blows)), yy=g.liquid.map(moisture);
      const x25=Math.log10(25);
      check(new Set(xx).size===xx.length && Math.min(...xx)<x25 && Math.max(...xx)>x25,'Use golpes distintos abrangendo a leitura aos 25 golpes.');
      const mx=avg(xx), my=avg(yy);
      const slope=sum(xx.map((x,i)=>(x-mx)*(yy[i]-my)))/sum(xx.map(x=>(x-mx)**2));
      check(slope<0,'A curva de liquidez precisa de descer com o número de golpes.');
      const liquid=my+slope*(x25-mx), plastic=avg(g.plastic.map(moisture));
      check(liquid>=plastic,'O limite de liquidez ficou abaixo do limite de plasticidade.');
      const results=[result('liquid','Limite de liquidez',liquid,'%',1),result('plastic','Limite de plasticidade',plastic,'%',1),
        result('plasticity','Índice de plasticidade',liquid-plastic,'p.p.',1)];
      if(v.shrinkBlows!=null || v.shrinkage!=null) {
        check(Number.isInteger(v.shrinkBlows) && v.shrinkage!=null,'Introduza MR e um número inteiro de golpes previsto na tabela.');
        const f=[0.61,0.61,0.62,0.62,0.63,0.64,0.64,0.65,0.65,0.66,0.67,0.67,0.68,0.69,0.70,0.70,0.71,0.72,0.73,0.73,0.74];
        results.push(result('shrinkage','Índice de retração',v.shrinkage*f[v.shrinkBlows-15],'%',1));
      }
      return {results,plot:{x:'Golpes',y:'Teor em água (%)',log:true,series:[
        {name:'Medições',points:g.liquid.map((r,i)=>[r.blows,yy[i]])},{name:'LL a 25 golpes',points:[[25,liquid]]}]}};
    });

  const efforts = ['100% (MDD)','95% (NRB)','90% (Proctor)'];
  const cbrFields = [choice('effort','Série nominal do PO',efforts),
    n('dryDensity','Baridade seca medida','kg/m³'),height('first','L · Altura antes da imersão'),
    height('last','K · Altura após imersão'),load('p254','Carga a 2,54 mm'),load('p508','Carga a 5,08 mm'),load('p762','Carga a 7,62 mm')];
  add('cbr','CBR · cargas corrigidas por provete',soil,'007','008','7–9, §7 e quadro 1',
    'Identifique as três energias. Introduza as cargas corrigidas da curva ou as leituras diretas quando aplicável. Registe a baridade seca e as alturas antes e após a imersão.',
    'CBR = 100×LC/CP. CP = 13,344; 20,016; 25,354 kN a 2,54; 5,08; 7,62 mm. Expansão (%) = 100×(K−L)/127.',
    [], [exact('rows','Provetes',cbrFields,3)],(v,g)=>{
      check(new Set(g.rows.map(r=>r.effort)).size===3,'Indique uma determinação de cada série de compactação.');
      const results=[];
      const series=g.rows.map(r=>{
        check(r.dryDensity>0 && r.first>0 && r.last>0,'Verifique a baridade seca e as alturas de imersão.');
        check(r.p254<=r.p508 && r.p508<=r.p762,'As cargas nas três penetrações devem ser não decrescentes.');
        const variant=r.effort;
        const code=efforts.indexOf(variant)+1;
        const points=[[2.54,r.p254,13.344],[5.08,r.p508,20.016],[7.62,r.p762,25.354]];
        results.push(...points.map(([mm,force,ref])=>result('cbr-'+code+'-'+mm,'CBR · '+variant+' · '+mm+' mm',percent(force,ref,'Carga padrão'),'%',1)),
          result('swell-'+code,'Expansão · '+variant,(r.last-r.first)*100/127,'%',2),
          result('density-'+code,'Baridade seca · '+variant,r.dryDensity,'kg/m³',0));
        return {name:variant,points:points.map(([mm,force])=>[mm,force])};
      });
      return {results,plot:{x:'Penetração (mm)',y:'Carga corrigida (kN)',series}};
    });

  add('acv','Valor de esmagamento de agregado (ACV)',aggregate,'013','022','3–5, §§6 e 7',
    'Identifique a condição do ensaio. Lance M3 antes do ensaio e M4, massa dos finos passados no peneiro de controlo.',
    'ACV (%) = 100 × M4 / M3.',
    [choice('mode','Condição',['Seco','Húmido'])],
    [group('rows','Determinações',[mass('initial','M3 · Massa ensaiada'),mass('passing','M4 · Massa passante')])],
    asReplicates('rows','Determinação', r => {
      massLoss(r.initial,r.passing);
      return [result('acv','ACV',percent(r.passing,r.initial,'M3'),'%',1)];
    }));

  add('lam','Índice de lamelação',aggregate,'014','019','3–5, §§6 e 7 e Mod.019 T37',
    'Use as frações do quadro 1. Lance o M1 independente e as massas ensaiada e que passou no calibre, por fração.',
    'IL (%) = 100 × ΣM3 / M1. M1 tem de se reconciliar com ΣM2 na precisão de 1 g.',
    [mass('initial','M1 · Total preparado das frações')],
    [group('rows','Frações',[t('fraction','Fração'),mass('total','M2 · Massa da fração'),mass('passing','M3 · Massa passada no calibre')])],
    (v,g) => {
      const reconciliation = sum(g.rows.map(r=>r.total));
      check(Math.abs(v.initial-reconciliation)<=1,'M1 e a soma das frações ensaiadas diferem mais de 1 g.');
      for(const r of g.rows)massLoss(r.total,r.passing);
      return [result('flakiness','Índice de lamelação',percent(sum(g.rows.map(r=>r.passing)),v.initial,'M1'),'%',0)];
    });

  add('grosso','Massa volúmica e absorção · retido 4,75 mm',aggregate,'015','021','3–5, §7 e quadro 1',
    'Registe o cesto imerso vazio, o cesto com o agregado e as massas do agregado seco e saturado com superfície seca.',
    'C = E − D. ρ seca = K×A/(B−C). ρ impermeável = K×A/(A−C). ρ saturada = K×B/(B−C). Absorção = 100×(B−A)/A.',
    [range('temperature','Temperatura da água',10,31)],
    [group('rows','Determinações',[mass('dry','A · Massa seca'),mass('ssd','B · Massa saturada superfície seca'),
      mass('basket','D · Cesto imerso'),mass('full','E · Cesto com material imerso')])],
    asReplicates('rows','Determinação', (r,v) => {
      const K = lookupTemp(v.temperature,Kwater);
      const h = {...r, immersed:r.full-r.basket};
      check(h.immersed >= 0,'A massa do cesto com agregado deve superar ou igualar a tara.');
      return [result('dry','Massa volúmica seca',density(h,K),'g/cm³',3),
        result('apparent','Massa volúmica do material impermeável',div(h.dry*K,h.dry-h.immersed,'A−C'),'g/cm³',3),
        result('ssd','Massa volúmica saturada',div(h.ssd*K,h.ssd-h.immersed,'B−C'),'g/cm³',3),
        result('abs','Absorção de água',absorption(h),'%',1)];
    }));

  add('fino','Massa volúmica e absorção · passado 4,75 mm',aggregate,'016','020','4–6, §7, quadro 1 e Mod.020',
    'Registe A seco, E tara, B picnómetro com agregado saturado, C com agregado e água, e D só com água.',
    'F = B − E. ρ seca = K×A/(D+F−C). ρ impermeável = K×A/(D+A−C). ρ saturada = K×F/(D+F−C). Absorção = 100×(F−A)/A.',
    [range('temperature','Temperatura da água',10,31)],
    [group('rows','Determinações',[mass('a','A · Massa seca'),mass('e','E · Picnómetro vazio'),mass('b','B · Picnómetro + agregado saturado'),
      mass('c','C · Picnómetro + agregado saturado + água'),mass('d','D · Picnómetro + água')])],
    asReplicates('rows','Determinação', (r,v) => {
      const K = lookupTemp(v.temperature,Kwater), f = r.b-r.e, displacement = r.d+f-r.c;
      check(r.a>0 && f>=r.a && r.d>r.e && r.c>r.b && r.c>=r.d,'As massas do picnómetro e do agregado são incompatíveis.');
      return [result('dry','Massa volúmica seca',div(K*r.a,displacement,'Água deslocada'),'g/cm³',3),
        result('apparent','Massa volúmica do material impermeável',div(K*r.a,r.d+r.a-r.c,'Água deslocada aparente'),'g/cm³',3),
        result('ssd','Massa volúmica saturada',div(K*f,displacement,'Água deslocada'),'g/cm³',3),
        result('abs','Absorção de água',percent(f-r.a,r.a,'A'),'%',1)];
    }));

  const factFields = [load('load','Carga aplicada'),mass('initial','Massa inicial'),mass('passing','Massa passada a 2,36 mm')];
  add('fact','Resistência 10% FACT',aggregate,'018','051','3–4, §§6 e 7',
    'Registe as cargas e os finos passados a 2,36 mm nas séries seca e húmida. Cada série deve delimitar os 10%.',
    'Finos (%) = 100 × massa passada / massa inicial. A carga para 10% é interpolada entre pontos adjacentes. Húmido/seco = 100 × cargas correspondentes.',
    [], [group('dry','Série seca',factFields,2),group('wet','Série húmida',factFields,2)], (v,g) => {
      const series = Object.entries(g).map(([id,rows])=>{
        const points = rows.map(r=>{
          massLoss(r.initial,r.passing);
          return [percent(r.passing,r.initial,'Massa inicial'),r.load];
        }).sort((a,b)=>a[1]-b[1]);
        check(points.every((p,i)=>p[1]>0 && (!i || p[1]>points[i-1][1] && p[0]>=points[i-1][0])),
          'Use cargas distintas positivas e uma série de finos não decrescente.');
        const exact = points.filter(p=>p[0]===10);
        check(exact.length<2,'Mais de uma carga produziu exatamente 10% de finos. Revise a série.');
        const i = points.findIndex(p=>p[0]>10);
        check(exact.length || i>0,'As determinações devem delimitar os 10% de finos.');
        const at10 = exact.length ? exact[0][1] :
          points[i-1][1]+(10-points[i-1][0])*(points[i][1]-points[i-1][1])/(points[i][0]-points[i-1][0]);
        return {name:id==='dry'?'Seco':'Húmido',points,at10};
      });
      const [dry,wet] = series;
      return { results:[result('dry','10% FACT seco',dry.at10,'kN',0),result('wet','10% FACT húmido',wet.at10,'kN',0),
        result('ratio','Húmido/seco',percent(wet.at10,dry.at10,'FACT seco'),'%',1)],
      plot:{x:'Finos passados a 2,36 mm (%)',y:'Carga (kN)',series} };
    });

  add('bac','Baridade aparente de mistura compactada',mix,'020','039','4–5, §7 e quadro 1',
    'Lance as massas hidrostáticas, a altura e a temperatura da água para cada provete.',
    'BAp = A/(B−C). BAC = K×BAp, com K do quadro 1. Volume (cm³) = 81,12×altura (cm).',
    [], [group('rows','Provetes',[...hydro,range('temperature','Temperatura da água',10,39),n('height','Altura do provete','cm')])],
    asReplicates('rows','Provete',r => {
      check(r.height>0,'A altura do provete deve ser positiva.');
      const bap = density(r,1), K = lookupTemp(r.temperature,Kasphalt);
      return [result('rho','Baridade aparente corrigida',bap*K,'g/cm³',3),
        result('bap','Baridade aparente medida',bap,'g/cm³',3),
        result('volume','Volume do provete',81.12*r.height,'cm³',2)];
    }), 'TMH 1 C3 · apêndice do C2 conforme PO');

  add('bmt','Baridade máxima teórica · picnómetro',mix,'021','038','3–4, §7 e Mod.038 W24',
    'Registe A picnómetro vazio, B com mistura seca, D cheio de água e C com mistura e água. Use o quadro K do impresso.',
    'BMT = K × (B − A) / ((D − A) − (C − B)).',
    [], [group('rows','Determinações',[mass('a','A · Picnómetro vazio'),mass('b','B · Picnómetro + mistura seca'),
      mass('d','D · Picnómetro + água'),mass('c','C · Picnómetro + mistura + água'),range('temperature','Temperatura da água',10,39)])],
    asReplicates('rows','Determinação',r => {
      check(r.b>r.a && r.d>r.a && r.c>r.b && r.c>=r.d,'Verifique as quatro pesagens do picnómetro.');
      return [result('max','Baridade máxima teórica',div((r.b-r.a)*lookupTemp(r.temperature,Kasphalt),(r.d-r.a)-(r.c-r.b),
        'Água deslocada'),'g/cm³',3)];
    }), 'TMH 1 C4 · cálculo principal conciliado com o Mod.038');

  const marshallFields = [load(),n('flow','Deformação','mm')];
  function marshallSummary(rows) {
    check(rows.every(r=>r.load>0 && r.flow>0),'A carga de rotura e a deformação devem ser positivas.');
    return { load:avg(rows.map(r=>r.load)), flow:avg(rows.map(r=>r.flow)) };
  }
  add('marshall','Compressão Marshall',mix,'022','029','3, §7 e Mod.029 H18/M18/O18',
    'Registe cargas de rotura e deformações dos três provetes de uma composição. As leituras devem pertencer à mesma série.',
    'Rigidez (kN/mm) = média das cargas de rotura / média das deformações.',
    [pct('binder','Teor de betume',true)], [exact('rows','Provetes',marshallFields,3)], (v,g)=>{
      const m = marshallSummary(g.rows);
      return [result('load','Carga de rotura média',m.load,'kN',1),result('flow','Deformação média',m.flow,'mm',1),
        result('stiffness','Módulo de rigidez',m.load/m.flow,'kN/mm',1)];
    });

  add('irc','Resistência conservada Marshall',mix,'023','030','3, §§6 e 7',
    'Registe três provetes em cada grupo. Identifique as leituras do grupo de referência (30 min) e do grupo condicionado (24 h).',
    'RC (%) = 100 × média da carga do grupo de 24 h / média da carga do grupo de 30 min.',
    [], [exact('reference','Grupo de referência',marshallFields,3),exact('conditioned','Grupo condicionado',marshallFields,3)],(v,g)=>{
      const ref = marshallSummary(g.reference), wet = marshallSummary(g.conditioned);
      return [result('irc','Resistência conservada',percent(wet.load,ref.load,'Carga média de referência'),'%',0),
        result('reference','Carga média · referência',ref.load,'kN',1),result('conditioned','Carga média · condicionado',wet.load,'kN',1),
        result('flow-reference','Deformação média · referência',ref.flow,'mm',1),result('flow-conditioned','Deformação média · condicionado',wet.flow,'mm',1)];
    });

  function binderMetrics(initial,mineral) {
    check(mineral>0,'A massa mineral recuperada deve ser positiva.');
    const loss = massLoss(initial,mineral);
    return [result('binder','Teor de betume',percent(loss,initial,'Massa de mistura'),'%',1),
      result('mineral','Massa mineral recuperada',mineral,'g',1),result('loss','Massa de betume por diferença',loss,'g',1)];
  }
  add('centrifuga-fluxo','Teor de betume · centrífuga de fluxo contínuo',mix,'024','043','5, §7 e Mod.043 Y19:Y23',
    'Registe a massa inicial da mistura, a massa mineral sem o filler do copo e as pesagens do copo vazio e com filler.',
    'Pf = Pcml − Pcv. Mineral total = Pasb + Pf. Betume (%) = 100×(Pa − mineral total)/Pa.',
    [], [group('rows','Determinações',[mass('sample','Pa · Massa inicial da mistura'),mass('cup','Pcv · Copo de filler vazio'),
      mass('cupFull','Pcml · Copo com filler'),mass('aggregate','Pasb · Agregado recuperado sem o filler do copo')])],
    asReplicates('rows','Determinação',r=>{
      check(r.cupFull>=r.cup,'O copo com filler não pode pesar menos que o copo vazio.');
      return binderMetrics(r.sample,r.aggregate+r.cupFull-r.cup);
    }));
  add('centrifuga-copo','Teor de betume · copo centrífugo',mix,'024','048','5, §7 e Mod.048 Y18:Y22',
    'Registe a tara de copo e filtro e as pesagens do conjunto antes e após extração e secagem.',
    'Massa da mistura = Pcfa − Pcf. Mineral = Pcfal − Pcf. Betume (%) = 100×(Pcfa − Pcfal)/(Pcfa − Pcf).',
    [], [group('rows','Determinações',[mass('tare','Pcf · Copo e filtro'),mass('pre','Pcfa · Conjunto com mistura'),
      mass('post','Pcfal · Conjunto com minerais após lavagem')])],
    asReplicates('rows','Determinação',r=>binderMetrics(r.pre-r.tare,r.post-r.tare)));
  add('refluxo','Teor de betume · refluxo',mix,'025','042','4, §7 e Mod.042',
    'Registe a tara e as massas antes e após lavagem nos dois cestos. Use as pesagens nas mesmas condições de secagem.',
    'Betume (%) = 100 × (pesa antes − pesa após) / massa inicial de mistura, somando os dois cestos após descontar as taras.',
    [], [group('rows','Determinações',[mass('a','Cesto 1 + filtro'),mass('b','Cesto 2 + filtro'),mass('apre','Cesto 1 com mistura antes'),
      mass('bpre','Cesto 2 com mistura antes'),mass('apost','Cesto 1 após extração'),mass('bpost','Cesto 2 após extração')])],
    asReplicates('rows','Determinação',r=>{
      check(r.apre>=r.apost && r.apost>=r.a && r.bpre>=r.bpost && r.bpost>=r.b,'Verifique a ordem das massas em cada cesto.');
      return binderMetrics(r.apre+r.bpre-r.a-r.b,r.apost+r.bpost-r.a-r.b);
    }));

  add('anel-bola','Ponto de amolecimento · anel e bola',binder,'026','028','4, §7',
    'Registe as duas temperaturas da mesma determinação.',
    'Ponto de amolecimento = média das duas temperaturas, arredondada ao 0,5 °C mais próximo.',
    [temp('ball1','Temperatura · esfera 1'),temp('ball2','Temperatura · esfera 2')], [],v=>
      [result('softening','Ponto de amolecimento',rounded(avg([v.ball1,v.ball2]),0.5),'°C',1)]);

  add('penetracao','Penetração de betume',binder,'027','025','4–5, §§6 e 7',
    'Registe a temperatura, a duração, a massa do conjunto e as três leituras em décimos de milímetro.',
    'Penetração = média de três leituras, expressa ao décimo de milímetro.',
    [temp(),n('seconds','Duração da penetração','s'),mass('weight','Massa do conjunto de penetração')],
    [exact('rows','Leituras',[n('penetration','Leitura (décimos de milímetro)','0,1 mm')],3)], (v,g)=>{
      check(v.seconds>0 && v.weight>0,'O tempo e a massa de ensaio devem ser positivos.');
      return [result('penetration','Penetração média',avg(g.rows.map(r=>r.penetration)),'0,1 mm',0)];
    });

  add('densidade-betume','Densidade de betume por picnómetro',binder,'028','024','3–4, §7 e Mod.024',
    'Registe o picnómetro vazio, cheio de água, com betume e com betume mais água, na condição de ensaio do PO.',
    'D = (M3−M1) / ((M2−M1) − (M4−M3)).',
    [temp()], [group('rows','Determinações',[mass('m1','M1 · Picnómetro vazio'),mass('m2','M2 · Picnómetro + água'),
      mass('m3','M3 · Picnómetro + betume'),mass('m4','M4 · Picnómetro + betume + água')])],
    asReplicates('rows','Determinação', r=>{
      check(r.m2>r.m1 && r.m3>r.m1 && r.m4>r.m3,'Verifique as massas do picnómetro.');
      return [result('density','Densidade de betume',div(r.m3-r.m1,(r.m2-r.m1)-(r.m4-r.m3),'Água deslocada'),'g/cm³',2)];
    }));

  for (const [key,label,form,satcc] of [
    ['carote-satcc','Compactação de carote · método SATCC','057',true],
    ['carote-alt','Compactação de carote · método alternativo','034',false],
  ]) {
    add(key,label,mix,'029',form,satcc?'4, §7. SATCC Série 4200, p. 4200-9':'4–5, §7, método alternativo',
      'Identifique PK/faixa e espessura. Lance a BMT e as massas do carote na condição prevista pelo impresso.',
      satcc ? 'BAc = A/(B−C). Alvo = BMT×(97−VM)/100. GC (%) = 100×BAc/alvo.'
        : 'BAc = A/(B−C). Porosidade = 100×(BMT−BAc)/BMT. GC (%) = 100×BAc/baridade dos provetes.',
      [], [group('rows','Carotes',[t('location','Localização PK/faixa'),n('height','Espessura','cm'),...hydro,n('bmt','BMT','g/cm³'),
        satcc ? n('voids','Vazios da mistura aprovada','%',0,96.9) : n('reference','Baridade dos provetes','g/cm³')])],
      asReplicates('rows','Carote',r=>{
        const rho = density(r,1);
        check(r.height>0 && r.bmt>=rho,'A espessura deve ser positiva e a BMT deve comportar a baridade aparente.');
        if (satcc) {
          const target = r.bmt*(97-r.voids)/100;
          return [result('rho','Baridade do carote',rho,'g/cm³',3),result('target','Baridade alvo SATCC',target,'g/cm³',3),
            result('grade','Grau de compactação SATCC',percent(rho,target,'Baridade alvo'),'%',1)];
        }
        return [result('rho','Baridade do carote',rho,'g/cm³',3),
          result('voids','Porosidade do carote',percent(r.bmt-rho,r.bmt,'BMT'),'%',1),
          result('grade','Grau de compactação',percent(rho,r.reference,'Baridade dos provetes'),'%',1)];
      }), satcc ? undefined : 'Método alternativo do PO LAB-029 · Mod.034');
  }

  add('ignicao','Teor de betume · incineração',mix,'066','094','3–4, §§6 e 7',
    'Lance a massa inicial seca, a tara e o conjunto após incineração. Registe o fator de calibração aprovado, em pontos percentuais.',
    'MP = P3−C. Betume (%) = 100×(P1−MP)/P1−Cf.',
    [], [group('rows','Determinações',[mass('p1','P1 · Massa inicial seca'),mass('c','C · Tara'),
      mass('p3','P3 · Conjunto após incineração'),n('cf','Cf · Fator aprovado (0 se inaplicável)','p.p.',-100,100)])],
    asReplicates('rows','Determinação',r=>{
      const mp=r.p3-r.c;
      const raw=binderMetrics(r.p1,mp);
      const corrected=raw[0].value-r.cf;
      check(corrected>=0 && corrected<100,'O teor de betume corrigido está fora do intervalo físico.');
      return [result('binder','Teor de betume corrigido',corrected,'%',1),
        result('mineral','MP · Massa após incineração',mp,'g',1),result('raw','Perda por incineração',raw[0].value,'%',1)];
    }));

  add('ades','Adesividade betume–inerte',mix,'044','041','4–5, §7, tabela 1 e Mod.041',
    'Lance a composição nas cinco frações do PO. Registe as observações de superfície e a classe verificada na tabela pelo técnico.',
    'S = Σ(K × fração). Pb = 0,035×S^(1/5)×P1, com K = 0,17; 0,33; 0,71; 5; 135.',
    [mass('aggregate','P1 · Massa da amostra'), t('binder','Tipo de betume'), pct('a','Retido a 9,5 mm'),
      pct('b','Passado 9,5 / retido 4,75 mm'),pct('c','Passado 4,75 / retido 2,36 mm'),pct('d','Passado 2,36 / retido 0,075 mm'),
      pct('e','Passado a 0,075 mm'),pct('exposed24','Superfície descoberta após 24 h'),
      pct('exposed3','Superfície descoberta após 3 h (se aplicável)',true),
      choice('classification','Classificação verificada',['Má','Medíocre','Fraca','Aceitável','Boa'])], [],v=>{
      const parts=[v.a,v.b,v.c,v.d,v.e];
      check(Math.abs(sum(parts)-100)<=0.1 && v.aggregate>0,'As cinco percentagens devem somar 100% e a massa deve ser positiva.');
      const specific=sum(parts.map((p,i)=>p*[0.17,0.33,0.71,5,135][i]/100));
      return [result('surface','Superfície específica',specific,'m²/kg',3),result('binder','Massa de betume',0.035*specific**0.2*v.aggregate,'g',2),
        result('exposed24','Superfície descoberta após 24 h',v.exposed24,'%',1),
        ...(v.exposed3!=null?[result('exposed3','Superfície descoberta após 3 h',v.exposed3,'%',1)]:[]),
        result('classification','Classe verificada',v.classification,'')];
    });

  add('along','Índice de alongamento',aggregate,'046','070','3–4, §§6 e 7',
    'Introduza a massa de cada fração ensaiada e a massa que ficou retida no calibre de alongamento.',
    'IA (%) = 100 × ΣM3 / ΣM2.',
    [], [group('rows','Frações',[t('fraction','Fração'),mass('total','M2 · Massa da fração'),mass('long','M3 · Massa alongada')])],
    (v,g)=>{
      for(const r of g.rows)massLoss(r.total,r.long);
      return [result('elongation','Índice de alongamento',percent(sum(g.rows.map(r=>r.long)),sum(g.rows.map(r=>r.total)),'ΣM2'),'%',0)];
    });

  add('organica','Matéria orgânica do solo · perda de massa',soil,'047','071','2–3, §7',
    'Lance as pesagens secas com o mesmo recipiente antes e depois do ensaio.',
    'PMO (%) = 100 × (P2 − P3) / (P2 − P1).',
    [],[group('rows','Determinações',[mass('tare','P1 · Copo vazio'),mass('initial','P2 · Copo + solo seco inicial'),mass('final','P3 · Copo + solo final seco')])],
    asReplicates('rows','Determinação',r=>{
      check(r.final>=r.tare,'A pesagem final não pode ficar abaixo da tara.');
      const dry=r.initial-r.tare;
      return [result('organic','Matéria orgânica',percent(massLoss(dry,r.final-r.tare),dry,'Massa seca inicial'),'%',1)];
    }));

  add('granel','Peso volumétrico e vazios de agregado',aggregate,'057','085','5–6, §7',
    'Registe o modo de enchimento e o recipiente com água para calibração. Lance a massa volúmica da partícula seca e a absorção do agregado.',
    'V = massa líquida de água/ρ água. M = massa líquida de agregado/V. M SSD = M×(1+A/100). Vazios = 100×(998×S−M)/(998×S).',
    [n('tare','Tara do recipiente','kg'),n('water','Massa líquida da água de calibração','kg'),
      n('waterDensity','Massa volúmica da água de calibração','kg/m³',950,1010),
      n('particle','S · Massa volúmica da partícula seca','g/cm³'),pct('absorption','A · Absorção de água')],
    [group('rows','Determinações',[choice('mode','Modo',['Solto','Compactado','Agitado']),n('full','Recipiente + agregado seco','kg')])],
    (v,g)=>{
      const volume=div(v.water,v.waterDensity,'Massa volúmica da água');
      check(volume>0 && v.particle>0,'O volume calibrado e a massa volúmica da partícula devem ser positivos.');
      const capacity=998*v.particle;
      const results=[result('v','Volume calibrado',volume,'m³',6)];
      for(const [mode,key] of [['Solto','loose'],['Compactado','compacted'],['Agitado','jigged']]){
        const measurements=g.rows.filter(r=>r.mode===mode);
        if(!measurements.length)continue;
        const masses=measurements.map(r=>(r.full-v.tare)/volume);
        check(masses.every(x=>x>0 && x<=capacity),'O peso volumétrico calculado está fora do intervalo físico.');
        const M=avg(masses);
        results.push(result(key,'Peso volumétrico · '+mode,M,'kg/m³',3),
          result(key+'-ssd','Peso volumétrico SSD · '+mode,M*(1+v.absorption/100),'kg/m³',3),
          result(key+'-void','Teor de vazios · '+mode,percent(capacity-M,capacity,'Massa volúmica da partícula'),'%',1));
      }
      return results;
    });

  add('betao-fresco','Peso volumétrico e ar no betão fresco',concrete,'058','086','5–6, §7 e Mod.086',
    'Lance o volume calibrado, as pesagens do recipiente e os dados da amassadura. O volume absoluto corresponde à soma dos volumes dos constituintes.',
    'D = (Mc−Mm)/Vc. Y = M/D. T = M/V. A (%) = 100×(T−D)/T. C = Cb/Y.',
    [n('vessel','Volume calibrado do recipiente','m³'),n('tare','Mm · Recipiente vazio','kg'),n('full','Mc · Recipiente + betão','kg'),
      n('batch','M · Massa total dos constituintes','kg'),n('cement','Cb · Massa de cimento','kg'),n('absolute','V · Volume absoluto dos constituintes','m³')], [],v=>{
      check(v.full>v.tare && v.batch>0 && v.cement<=v.batch,'Verifique as pesagens e a massa de cimento.');
      const fresh=div(v.full-v.tare,v.vessel,'Volume calibrado'), theoretical=div(v.batch,v.absolute,'Volume absoluto'), yieldValue=v.batch/fresh;
      check(theoretical>=fresh,'O peso volumétrico medido excede o teórico sem ar. Reveja os dados.');
      return [result('density','Peso volumétrico fresco',fresh,'kg/m³',3),result('theoretical','Peso volumétrico teórico',theoretical,'kg/m³',3),
        result('yield','Rendimento',yieldValue,'m³',4),result('air','Teor de ar calculado',percent(theoretical-fresh,theoretical,'Peso volumétrico teórico'),'%',1),
        result('cement','Dosagem efetiva de cimento',v.cement/yieldValue,'kg/m³',1)];
    });

  add('compressao','Resistência à compressão de betão',concrete,'034','004','2–3, §§6 e 7',
    'Registe a idade, a carga máxima em kN e a área útil carregada em mm² de cada provete.',
    'Rc (MPa) = 1 000×carga (kN)/área carregada (mm²). Expressão a 0,5 MPa.',
    [n('age','Idade dos provetes','dias')], [group('rows','Provetes',[t('specimen','Identificação'),load(),n('area','Área carregada','mm²')])],
    (v,g)=>{
      const strengths=g.rows.map(r=>{
        check(r.load>0,'A carga máxima deve ser positiva.');
        return div(1000*r.load,r.area,'Área carregada');
      });
      return [result('strength','Resistência média à compressão',rounded(avg(strengths),0.5),'MPa',1),
        ...strengths.map((strength,i)=>({...result('strength.'+(i+1),'Provete '+(i+1)+' · Resistência',rounded(strength,0.5),'MPa',1),replicate:true}))];
    });

  add('slump','Abaixamento do betão fresco',concrete,'035','046','3, §6.1',
    'Lance a diferença medida entre o topo do molde e o centro do provete.',
    'S = abaixamento medido, apresentado ao múltiplo de 5 mm mais próximo.',
    [n('slump','S · Abaixamento medido','mm',0,300)], [],v=>[result('slump','Abaixamento',rounded(v.slump,5),'mm',0)]);

  for(const [id,form,product] of [['053','081','tubos de betão'],['056','084','blocos de pavimento'],['064','092','lancis']]){
    add('abs-'+id,'Absorção de água · '+product,concrete,id,form,'3, §7',
      'Registe as massas saturada e seca nas condições de massa constante previstas para o produto.',
      'Absorção (%) = 100×(massa saturada−massa seca)/massa seca.',
      [],[group('rows','Provetes',[t('specimen','Identificação'),mass('ssd','Massa saturada'),mass('dry','Massa seca')])],
      asReplicates('rows','Provete',r=>{
        check(r.ssd>=r.dry,'A massa saturada deve ser igual ou superior à seca.');
        return [result('abs','Absorção de água',absorption(r),'%',2)];
      }));
  }

  add('diametral-tubo','Compressão diametral de tubos',concrete,'052','080','6–7, §7 e tabela 2',
    'Registe a carga aplicada, o peso efetivo das barras, o comprimento interno e o fator da montagem confirmado pela tabela.',
    'Fa (kN/m) = kb×(P+P*)/l.',
    [],[group('rows','Tubos',[t('specimen','Identificação'),load('load','P · Carga medida'),load('bars','P* · Peso efetivo das barras'),
      n('length','l · Comprimento interno','m'),n('factor','kb · Fator da tabela 2','')])],
    asReplicates('rows','Tubo',r=>{
      check(r.load>0 && r.factor>0,'A carga e o fator de montagem devem ser positivos.');
      return [result('resistance','Resistência diametral',div(r.factor*(r.load+r.bars),r.length,'Comprimento interno'),'kN/m',1)];
    }));

  add('flexao-prisma','Resistência à flexão de prismas',concrete,'069','102','4–6, §§7–8 e Mod.102 O17',
    'Selecione o esquema de carregamento. Registe a largura, a altura, o vão entre os roletes inferiores e a carga de rotura.',
    'Dois pontos: f = F·l/(d1·d2²). Um ponto central: f = 3F·l/(2·d1·d2²). Use F em N e dimensões em mm.',
    [choice('mode','Esquema de carga',['Dois pontos','Um ponto central'])],
    [group('rows','Prismas',[t('specimen','Identificação'),height('width','d1 · Largura'),height('height','d2 · Altura'),
      height('span','l · Vão inferior'),load()])],
    asReplicates('rows','Prisma',(r,v)=>{
      check(r.load>0 && r.span>0,'A carga e o vão devem ser positivos.');
      const placement=v.mode==='Um ponto central'?1.5:1;
      return [result('flexure','Resistência à flexão',div(placement*1000*r.load*r.span,r.width*r.height**2,'Produto d1·d2²'),'MPa',1)];
    }));

  add('blocos-compressao','Resistência à compressão de blocos',concrete,'059','087','5–6, §7 e tabela 2',
    'Registe a área carregada e a carga de rotura. Introduza o fator de forma confirmado para o bloco conforme a tabela do PO.',
    'f medida = F/A. f normalizada = f medida × fator de acondicionamento × fator de forma.',
    [],[group('rows','Blocos',[t('specimen','Identificação'),load(),n('area','Área carregada','mm²'),
      choice('conditioning','Acondicionamento',['Seco ao ar / 6%','Seco em estufa','Imerso']),n('shape','Fator de forma confirmado','')])],
    asReplicates('rows','Bloco',r=>{
      check(r.load>0 && r.shape>0,'A carga e o fator de forma precisam de ser positivos.');
      const base=div(1000*r.load,r.area,'Área carregada');
      const k={'Seco ao ar / 6%':1,'Seco em estufa':0.8,'Imerso':1.2}[r.conditioning];
      return [result('strength','Resistência medida',base,'MPa',1),result('normalized','Resistência normalizada',base*k*r.shape,'MPa',1)];
    }));

  add('densidade-particulas','Densidade das partículas · picnómetro',soil,'070','104','3–5, §7, quadro 1 e Mod.104',
    'Registe a tara, o picnómetro cheio de água na calibração e as pesagens do picnómetro com água e amostra no ensaio.',
    'B = (ρ água a tx / ρ água a t1)×(D−E)+E. DP = K×A/(B−(C−A)), referida à água a 20 °C.',
    [],[group('rows','Determinações',[mass('e','E · Picnómetro vazio'),mass('d','D · Picnómetro + água na calibração'),
      range('t1','t1 · Temperatura na calibração',10,31),range('tx','tx · Temperatura do ensaio',10,31),
      mass('a','A · Massa seca da amostra'),mass('c','C · Picnómetro + água + amostra')])],
    asReplicates('rows','Determinação',r=>{
      const waterAt=[0.99973,0.99963,0.99953,0.99941,0.99927,0.99913,0.99897,0.99880,0.99862,0.99843,0.99823,
        0.99802,0.99780,0.99757,0.99733,0.99708,0.99681,0.99654,0.99626,0.99598,0.99568,0.99548];
      const K=[1.002,1.001,1.001,1.001,1.001,1.001,1.001,1.001,1.000,1.000,1.000,1.000,1.000,
        0.999,0.999,0.999,0.999,0.998,0.998,0.998,0.997,0.997];
      const b=lookupTemp(r.tx,waterAt)/lookupTemp(r.t1,waterAt)*(r.d-r.e)+r.e;
      check(r.d>r.e && r.a>0 && r.c>r.e+r.a,'Verifique as pesagens do picnómetro e da amostra seca.');
      return [result('density','Densidade das partículas a 20 °C',div(lookupTemp(r.tx,K)*r.a,b-(r.c-r.a),'Água deslocada'),'',3)];
    }));

  for(const [key,label,form,cores] of [
    ['ucs','Compressão simples (UCS) · solo estabilizado','011',false],
    ['ucs-carote','Compressão simples (UCS) · carotes','010',true],
  ]) {
    add(key,label,soil,'011',form,'6–7, §7 e impresso de UCS',
      'Registe idade, identificação, diâmetro de trabalho e carga máxima de cada provete cilíndrico.',
      'UCS (kPa) = força (kN) / área (m²). Para carotes, a área é calculada pelo diâmetro medido.',
      [n('age','Idade dos provetes','dias')],[group('rows','Provetes',[t('specimen','Identificação'),
        ...(cores?[n('diameter','Diâmetro medido','mm')]:[]),load()])],
      asReplicates('rows','Provete',r=>{
        check(r.load>0,'A carga máxima deve ser positiva.');
        const area=cores ? Math.PI*(r.diameter/2000)**2 : 0.01824;
        return [result('ucs','Resistência à compressão simples',rounded(div(r.load,area,'Área da secção'),10),'kPa',0)];
      }));
  }

  for(const [key,label,id,form,emulsion] of [
    ['taxa-emulsao','Taxa de aplicação de emulsão','030','033',true],
    ['taxa-agregado','Taxa de aplicação de agregados','031','044',false],
  ]) {
    add(key,label,'Ensaios de campo',id,form,'3, §7 e impresso de campo',
      emulsion ? 'Registe a tara, a massa recolhida e a densidade da emulsão à temperatura de aplicação.'
        : 'Registe as dimensões do tabuleiro e as pesagens antes e depois da aplicação.',
      'T (kg/m²) = (massa cheia − tara)/(largura × comprimento).' + (emulsion?' TL (L/m²) = T/ρ (kg/L).':''),
      emulsion?[n('density','Densidade da emulsão na aplicação','kg/L')]:[],
      [group('rows','Pontos de aplicação',[n('width','Largura do tabuleiro','m'),n('length','Comprimento do tabuleiro','m'),
        n('tare','Tabuleiro vazio','kg'),n('full','Tabuleiro com material','kg')])],
      asReplicates('rows','Ponto',(r,v)=>{
        check(r.full>=r.tare,'A massa com material ficou abaixo da tara.');
        const rate=div(r.full-r.tare,r.width*r.length,'Área de recolha');
        return [result('rate','Taxa de aplicação',rate,'kg/m²',3),
          ...(emulsion?[result('litres','Taxa volumétrica',div(rate,v.density,'Densidade da emulsão'),'L/m²',3)]:[])];
      }));
  }

  const dcpTable = new Map([[3,110],[4,75],[5,55],[6,45],[7,35],[8,30],[9,25],[10,22],[11,20],[12,18],
    [13,16],[14,15],[15,14],[16,13],[17,12],[18,11],[19,10],[20,9],[22,8],[25,7],[28,6],[32,5],[38,4],[48,3]]);
  add('dcp','Cone dinâmico (DCP) · leitura de camada','Ensaios de campo','033','049','3–4, §7 e tabela 1',
    'Lance pancadas e profundidades acumuladas das fronteiras da camada. Use a tabela do PO para os valores coincidentes com as linhas publicadas.',
    'DN (mm/pancada) = variação da profundidade / variação das pancadas. CBR estimado por correspondência direta na tabela 1.',
    [],[group('rows','Leituras acumuladas',[n('blows','Pancadas acumuladas',''),height('depth','Profundidade acumulada')],2)],
    (v,g)=>{
      check(g.rows.every((r,i)=>Number.isInteger(r.blows) && (!i || r.blows>g.rows[i-1].blows && r.depth>=g.rows[i-1].depth)),
        'As pancadas devem ser inteiras e crescentes e as profundidades não podem diminuir.');
      const results=g.rows.slice(1).flatMap((r,i)=>{
        const prior=g.rows[i], dn=(r.depth-prior.depth)/(r.blows-prior.blows);
        const tableValue=dn>=60&&dn<=70 ? 2 : dn>80 ? 1 : dcpTable.get(dn);
        return [result('dn-'+(i+1),'Intervalo '+(i+1)+' · Índice DN',dn,'mm/pancada',2),
          ...(tableValue!=null?[result('cbr-'+(i+1),'Intervalo '+(i+1)+' · CBR estimado pela tabela',tableValue,'%',0)]:[])];
      });
      return {results,plot:{x:'Pancadas acumuladas',y:'Profundidade (mm)',series:[{name:'Camada',points:g.rows.map(r=>[r.blows,r.depth])}]}};
    });

  add('esclerometro','Índice esclerométrico',concrete,'040','062','3, §§6.2 e 7, Mod.062',
    'Registe pelo menos nove leituras na mesma zona e a referência do esclerómetro. Se apurou resistência, transcreva o valor da curva do fabricante e identifique-a.',
    'Índice = média aritmética das leituras. A resistência é transcrita da curva específica do aparelho.',
    [t('equipment','Identificação do esclerómetro'),range('temperature','Temperatura',10,35),
      t('curve','Curva de conversão identificada (se aplicável)',true),n('converted','Resistência lida da curva (se aplicável)','MPa',0,undefined,true)],
    [group('rows','Leituras',[n('reading','Índice medido','')],9)],(v,g)=>{
      check((v.converted!=null)===Boolean(v.curve),'Indique a curva associada à leitura em MPa.');
      const readings=g.rows.map(r=>r.reading);
      return [result('index','Índice esclerométrico médio',avg(readings),'',1),
        result('min','Menor leitura',Math.min(...readings),'',1),result('max','Maior leitura',Math.max(...readings),'',1),
        ...(v.converted!=null?[result('estimated','Estimativa lida da curva do fabricante',v.converted,'MPa',1)]:[])];
    });

  add('cbr-campo','CBR in situ · cargas corrigidas','Ensaios de campo','042','065','4–5, §7 e Mod.065 Y37:Y39',
    'Introduza as cargas lidas a 2,54, 5,08 e 7,62 mm após a correção de origem da curva, quando aplicável.',
    'CBR (%) = 100 × carga lida/carga padrão. Referências: 13,344; 20,016; 25,354 kN.',
    [load('a','Carga a 2,54 mm'),load('b','Carga a 5,08 mm'),load('c','Carga a 7,62 mm')], [],v=>{
      check(v.a<=v.b && v.b<=v.c,'As cargas nas três penetrações devem ser não decrescentes.');
      return [result('cbr-2.54','CBR a 2,54 mm',100*v.a/13.344,'%',1),
        result('cbr-5.08','CBR a 5,08 mm',100*v.b/20.016,'%',1),
        result('cbr-7.62','CBR a 7,62 mm',100*v.c/25.354,'%',1)];
    });

  const standardChannels = [['density1','Densidade 1'],['density2','Densidade 2'],['water','Humidade']];
  add('gamadensimetro','Controlo de compactação com gamadensímetro','Ensaios de campo','010','002',
    'Mod.002 · Dados K:L e Troxler K:N:P, linhas 14–31',
    'Registe os pontos e os valores de teor em água e grau de compactação. Use a baridade seca máxima de referência de cada ponto. As contagens e desvios da folha são informativos.',
    'Baridade seca = GC × ρ seca máxima / 100. Baridade húmida = ρ seca × (100 + w) / 100.',
    [t('sheet','Folha de campo n.º'),t('location','Local'),t('layer','Camada',true),t('pkFrom','PK inicial',true),t('pkTo','PK final',true),
      ...standardChannels.flatMap(([id,label])=>[n(id+'Count','Contagem padrão · '+label,'',0,undefined,true),
        n(id+'Deviation','Desvio · '+label,'%',-100,undefined,true)])],
    [group('points','Pontos de controlo',[t('point','Ensaio n.º'),t('pk','PK (km)',true),t('lane','Faixa',true),
      n('offset','Distância ao eixo','m',-10000,undefined,true),t('referenceSample','Amostra de referência'),
      n('referenceDensity','Baridade seca máxima','g/cm³'),n('optimum','Teor ótimo em água','%',0,100),
      n('depth','Profundidade','mm'),n('moisture','Teor em água medido','%',0,100),
      n('degree','Grau de compactação medido','%',0)],1)],
    (v,g)=>{
      for (const [id,label] of standardChannels) {
        const count=v[id+'Count'], deviation=v[id+'Deviation'];
        check(count==null || Number.isSafeInteger(count),label+': a contagem deve ser um número inteiro.');
        check(deviation==null || count!=null,label+': indique a contagem correspondente ao desvio.');
      }
      check(new Set(g.points.map(p=>p.point.toLowerCase())).size===g.points.length,'Os números dos ensaios na folha devem ser distintos.');
      return g.points.flatMap((p,i)=>{
        check(p.referenceDensity>0 && p.depth>0 && p.degree>0,'Ponto '+p.point+': indique baridade de referência, profundidade e grau positivos.');
        const dry=p.degree*p.referenceDensity/100, wet=dry*(100+p.moisture)/100;
        return [
          ['wet','Baridade húmida',wet,'g/cm³',3],['moisture','Teor em água',p.moisture,'%',1],
          ['dry','Baridade seca',dry,'g/cm³',3],['degree','Grau de compactação',p.degree,'%',1],
        ].map(([id,label,value,unit,decimals])=>({...result(id+'.'+(i+1),'Ensaio '+p.point+' · '+label,value,unit,decimals),criterionMetric:id}));
      });
    });
  add('compactacao','Compactação relativa e índice de vazios','Ensaios de campo','045','069','7–8, Anexo A e Mod.069 R15',
    'Lance as baridades secas de campo e de referência corrigida, e a massa volúmica integral das partículas já determinada.',
    'GC (%) = 100×ρ seca campo/ρ seca de referência. e (%) = 100×(ρ partículas/ρ seca campo−1).',
    [n('reference','Baridade seca de referência corrigida','kg/m³'),n('particle','Massa volúmica integral das partículas','kg/m³')],
    [group('rows','Pontos de campo',[t('location','Localização'),n('dry','Baridade seca de campo','kg/m³')])],
    asReplicates('rows','Ponto',(r,v)=>{
      check(r.dry>0 && v.particle>=r.dry,'Verifique a relação entre baridades secas e massa volúmica das partículas.');
      return [result('grade','Grau de compactação',percent(r.dry,v.reference,'Baridade de referência'),'%',1),
        result('void-ratio','Índice de vazios',100*(v.particle/r.dry-1),'%',1)];
    }));

  add('pave-rotura','Rotura de blocos de pavimento',concrete,'055','083','3–5, §7, tabela 1 e Mod.083 N17/O17',
    'Registe as dimensões médias da rotura e a carga. Até 140 mm, indique o fator k verificado na tabela 1.',
    'S = L×t. T (MPa) = 0,637×k×P/S. F (N/mm) = P/L. Use P em N.',
    [],[group('rows','Blocos',[height('length','L · Comprimento médio da rotura'),height('thickness','t · Espessura média'),
      load(),n('tableFactor','k da tabela 1 (para t ≤ 140 mm)','',0,1.3,true)])],
    asReplicates('rows','Bloco',r=>{
      check(r.load>0 && r.length>0 && r.thickness>0,'A carga e as dimensões devem ser positivas.');
      const k=r.thickness<=140 ? r.tableFactor : r.thickness>180 ? 1.3 : 1.3-30*(0.18-r.thickness/1000)**2;
      check(k>0,'Indique o fator k da tabela 1 para esta espessura.');
      const P=1000*r.load;
      return [result('strength','Resistência à rotura',0.637*k*P/(r.length*r.thickness),'MPa',2),
        result('linear-force','Carga por unidade de comprimento',P/r.length,'N/mm',1)];
    }));

  add('leves','Partículas leves nos agregados',aggregate,'062','090','4–5, §7',
    'Identifique a fração de ensaio e registe a massa seca das partículas flutuantes e a massa da tomada de ensaio retida.',
    'L (%) = 100×W1/W2.',
    [choice('fraction','Fração de ensaio',['Agregado fino · 0,300 mm','Agregado grosso · 4,75 mm'])],
    [group('rows','Determinações',[mass('light','W1 · Partículas leves secas'),mass('sample','W2 · Massa da fração ensaiada')])],
    asReplicates('rows','Determinação',r=>{
      massLoss(r.sample,r.light);
      return [result('light','Partículas leves',percent(r.light,r.sample,'W2'),'%',1)];
    }));

  add('cimento','Flexão e compressão de cimento · por provete',concrete,'065','093','5–6, §7 e Mod.093 L17/O17',
    'Registe o lado do prisma, o vão da flexão e as cargas. É uma ficha de resistências individuais por provete.',
    'Rf = 1,5×Ff×L/b³. Rc = Fc/1 600. Use forças em N e dimensões em mm.',
    [],[group('rows','Provetes',[t('specimen','Identificação'),height('side','b · Lado do prisma'),height('span','L · Vão'),
      load('flexure','Ff · Carga de flexão'),load('compression','Fc · Carga de compressão')])],
    (v,g)=>g.rows.flatMap((r,i)=>{
      check(r.span>0 && r.flexure>0 && r.compression>0,'As cargas e o vão devem ser positivos.');
      return [result('flexure.'+(i+1),'Provete '+(i+1)+' · Flexão',div(1500*r.flexure*r.span,r.side**3,'b³'),'MPa',1),
        result('compression.'+(i+1),'Provete '+(i+1)+' · Compressão',1000*r.compression/1600,'MPa',1)];
    }));

  add('ar-aparente','Teor de ar aparente · método pressiométrico',concrete,'067','095','7, §7 e Mod.095 AB30',
    'Registe as duas leituras da coluna correspondentes ao par indicado no procedimento e o par utilizado.',
    'A1 (%) = leitura inicial menos leitura final do par selecionado. O resultado é ar aparente.',
    [choice('pair','Par de leituras',['h1/h2','h3/h4']),pct('initial','Primeira leitura'),pct('final','Segunda leitura')],[],v=>{
      check(v.initial>=v.final,'A diferença de leituras selecionada ficou negativa. Reveja o par e a transcrição.');
      return [result('apparent-air','Teor de ar aparente',v.initial-v.final,'%',1)];
    });

  if (node) module.exports = calc;
})(globalThis);
