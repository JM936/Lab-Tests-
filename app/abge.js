(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const C = node ? require('./lab5-calcs.js') : root.LabCalcs;
  const {n,t,pct,mass,group,result,sum,avg,requireValue:check,percent,moisture} = C.builders;
  const sieves = [75,53,37.5,26.5,19,13.2,4.75,2,0.425,0.075];
  const penetrations = [0,0.635,1.27,1.905,2.54,3.175,3.81,4.445,5.08,7.62,10.16];
  const losAngelesTable = [
    ['75,0','63,0','','','','','2500 + 50','',''],
    ['63,0','50,0','','','','','2500 + 50','',''],
    ['50,0','37,5','','','','','5000 + 50','5000 + 50',''],
    ['37,5','25,0','1250 + 25','','','','','5000 + 25','5000 + 25'],
    ['25,0','19,0','1250 + 25','','','','','','5000 + 25'],
    ['19,0','12,5','1250 + 10','2500 + 10','','','','',''],
    ['12,5','9,5','1250 + 10','2500 + 10','','','','',''],
    ['9,5','6,35','','','2500 + 10','','','',''],
    ['6,35','4,75','','','2500 + 10','','','',''],
    ['4,75','2,36','','','','5000 + 10','','',''],
    ['Total (g)','','5000 + 10','5000 + 10','5000 + 10','5000 + 10','10000 + 100','10000 + 75','10000 + 50'],
    ['Esferas','Quant.','12','11','8','5','12','12','12'],
    ['Esferas','Massa (g)','5000 + 25','4584 + 25','3330 + 20','2500 + 15','5000 + 25','5000 + 25','5000 + 25'],
    ['Rotações','','500','500','500','500','1000','1000','1000'],
  ];
  const methods = [];
  const exact = (id,label,fields,count,initial=[])=>({...group(id,label,fields,count,initial),max:count});
  const optional = (id,label,unit,max)=>n(id,label,unit,0,max,true);
  const choice = (id,label,options)=>({id,label,type:'select',options});
  const capsule = [mass('tare','Cápsula vazia'),mass('wet','Cápsula + material húmido'),mass('dry','Cápsula + material seco')];
  const signed = (id,label,unit)=>n(id,label,unit,-100000);
  const values = x=>x.map(c=>[c.id,c.value]);
  const assertOrder = (a,b,message)=>check(a>=b,message);
  function add(key,name,sheet,reference,form,formula,fields,groups,compute) {
    const id='abge-'+key;
    methods.push(id);
    C.register({id,name,family:'Tout-venant · ABGE',version:'1.4.0',abge:{sheet,form},
      source:'Caracterização ABGE · ' + sheet,reference,procedure:'Ficha da série ABGE. Recolha as leituras na página Dados S. e confira o procedimento controlado.',
      formula,fields,groups,compute});
  }
  function replicate(rows,fn) {
    const each = rows.map(fn);
    const details = each.flatMap((r,i)=>r.map(x=>({...x,id:x.id+'.'+(i+1),label:'Provete '+(i+1)+' · '+x.label,replicate:true})));
    return [...each[0].map((x,i)=>({...x,value:avg(each.map(m=>m[i].value))})),...details];
  }
  add('gran','Análise granulométrica ABGE','A.G.','LAB-012 · TMH 1 B4','017',
    'Perda = M1 − M2. Fundo = perda + M3. Passado acumulado = 100 − 100 × Σ retidos / M1. GM = (300 − Σ passados dos três peneiros finais) / 100.',
    [mass('initial','M1 · Massa seca inicial'),optional('washed','M2 · Massa após lavagem (vazio calcula Σ retidos e M3)','g'),
      mass('fine','M3 · Massa do fundo após lavagem')],
    [exact('sieves','Massas retidas',[n('mm','Peneiro','mm'),mass('retained','Massa retida')],sieves.length,sieves.map(mm=>({mm})))],
    (v,g)=>{
      const washed=v.washed ?? (sum(g.sieves.map(x=>x.retained))+v.fine);
      check(v.initial>0 && washed>0 && washed<=v.initial,'M1 e M2 devem ser positivas e M2 não pode superar M1.');
      check(g.sieves.every((x,i)=>x.mm===sieves[i]),'Use a série e a ordem de peneiros indicadas em Dados S.');
      const retained=sum(g.sieves.map(x=>x.retained));
      check(retained<=v.initial,'A massa retida nos peneiros não pode superar M1.');
      let acc=0;
      const points=g.sieves.map(r=>({mm:r.mm,partial:100*r.retained/v.initial,acc:100*(acc+=r.retained)/v.initial}));
      const gm=(300-sum(points.slice(-3).map(r=>100-r.acc)))/100;
      const loss=v.initial-washed, base=loss+v.fine;
      const balance=100*(retained+base)/v.initial;
      return {warnings:Math.abs(balance-100)>1 ? ['O balanço de massa ultrapassa 1 ponto percentual de diferença. Confira as pesagens antes de aprovar.'] : [],
        results:[result('gm','Módulo granular',gm,''),result('loss','Perda na lavagem',loss,'g',1),result('pan','Fundo',base,'g',1),
        result('balance','Balanço total de massa',balance,'%',2),result('gravel','Cascalho',points[6].acc),result('fines','Silte e argila',100-points[9].acc),
        result('sand','Areia',points[9].acc-points[6].acc),
        ...points.flatMap(r=>[result('p'+r.mm,'Passado acumulado · '+r.mm+' mm',100-r.acc,'%',1),
          result('r'+r.mm,'Retido acumulado · '+r.mm+' mm',r.acc,'%',1)])],
        plot:{x:'Malha (mm)',y:'Passado (%)',log:true,series:[{name:'Amostra',points:points.map(r=>[r.mm,100-r.acc])}]}};
    });
  add('ea','Equivalente de areia · ABGE','EA','LAB-003 · TMH 1 B19 / ASTM D2419','012',
    'EAᵢ = 100 × L2 / L1. Resultado = média das determinações.',
    [n('temperature','Temperatura do ensaio','°C',0,60)],
    [group('rows','Provetes',[n('l1','L1 · Altura da suspensão','mm'),n('l2','L2 · Altura da areia','mm')],2)],
    (v,g)=>replicate(g.rows,r=>{
      check(r.l1>0 && r.l2<=r.l1,'L1 deve ser positivo e a leitura L2 não pode superar L1.');
      return [result('ea','Equivalente de areia',100*r.l2/r.l1,'%',1)];
    }));
  add('limites','Índice de plasticidade e retração · ABGE','Limites','LAB-002 · TMH 1 A2/A3/A4','013',
    'w = 100 × (húmida − seca) / (seca − tara). LL = média de w × (golpes/25)^0,12. LP = média de w. IP = LL − LP.',
    [choice('state','Plasticidade',['Plástico','Não plástico','Não plástico · desliza']),
      optional('shrink','Retração linear registada','%',100)],
    [group('liquid','Limite de liquidez',[t('capsule','Identificação da cápsula',true),n('blows','Número de golpes',''),...capsule],0),
      group('plastic','Limite de plasticidade',[t('capsule','Identificação da cápsula',true),...capsule],0)],
    (v,g)=>{
      const shrink=v.shrink==null ? [] : [result('shrinkage','Retração linear',v.shrink,'%',1)];
      check(Boolean(v.state),'Selecione a condição de plasticidade.');
      if(v.state!=='Plástico') return [result('state','Plasticidade',v.state,''),...shrink];
      check(g.liquid.length>=1 && g.plastic.length>=2,'Indique pelo menos um ponto de liquidez e dois provetes de plasticidade.');
      for(const r of g.liquid) check(Number.isInteger(r.blows) && r.blows>=15 && r.blows<=35,'O número de golpes deve estar entre 15 e 35.');
      const w=g.liquid.map(r=>moisture(r)), ll=avg(w.map((value,i)=>value*(g.liquid[i].blows/25)**0.12));
      const lp=avg(g.plastic.map(moisture));
      check(ll>=lp,'O limite de liquidez não pode ser inferior ao de plasticidade.');
      return {results:[result('liquid','Limite de liquidez',ll,'%',1),result('plastic','Limite de plasticidade',lp,'%',1),
        result('plasticity','Índice de plasticidade',ll-lp,'p.p.',1),...shrink],
        plot:{x:'Golpes',y:'Teor em água (%)',log:false,series:[{name:'Liquidez',points:g.liquid.map((r,i)=>[r.blows,w[i]])}]}};
    });
  const flakinessFractions=['75–63','63–53','53–37,5','37,5–26,5','26,5–19','19–13,2','13,2–9,5','9,5–6,7','6,7–4,75'];
  const elongationFractions=['50–37,5','37,5–28','28–20','20–14','14–10','10–6,3'];
  function shape(key,name,sheet,ref,form,fractions,filtered) {
    add(key,name,sheet,ref,form,
      (filtered ? 'Frações com mais de 5% de M1 entram na massa de referência. ' : '') + 'Índice = 100 × Σ M2 / Σ M1 elegível.',
      filtered ? [mass('initial','Massa inicial da granulometria')] : [],
      [exact('rows','Frações',[t('fraction','Fração (mm)'),mass('total','M1 · Massa da fração'),mass('selected','M2 · Massa selecionada')],
        fractions.length,fractions.map(fraction=>({fraction})))],
      (v,g)=>{
        if(filtered) check(v.initial>0,'Indique a massa M1 da granulometria.');
        for(const r of g.rows) assertOrder(r.total,r.selected,'A massa selecionada não pode superar a massa da fração.');
        const included=g.rows.filter(r=>!filtered || r.total>v.initial*0.05);
        const base=sum(included.map(r=>r.total)), selected=sum(included.map(r=>r.selected));
        return [result('mass','Massa elegível',base,'g',1),result('selected','Massa selecionada',selected,'g',1),
          result(key,key==='lam'?'Índice de lamelação':'Índice de alongamento',percent(selected,base,'Massa elegível'),'%',1)];
      });
  }
  shape('lam','Índice de lamelação · ABGE','I Lam','LAB-014 · TMH 1 B3','019',flakinessFractions,true);
  shape('alon','Índice de alongamento · ABGE','I Alon','LAB-046 · BS 812 / LNEC','070',elongationFractions,false);
  // The helpers Grau3/Grau4 interpolate four/five measured points, then take the maximum on the measured interval.
  function polynomial(points) {
    let terms=[0];
    points.forEach(([x,y],i)=>{
      let factor=y, p=[1];
      points.forEach(([other],j)=>{
        if(i===j) return;
        factor/=x-other;
        const next=Array(p.length+1).fill(0);
        p.forEach((value,k)=>{next[k]-=other*value;next[k+1]+=value;});
        p=next;
      });
      terms=Array.from({length:points.length},(_,j)=>(terms[j]||0)+p[j]*factor);
    });
    const evalAt=(arr,x)=>arr.reduceRight((v,c)=>v*x+c,0);
    const derivative=terms.slice(1).map((c,i)=>c*(i+1));
    const min=points[0][0], max=points.at(-1)[0];
    const candidates=[min,max];
    for(let i=0;i<256;i++) {
      let a=min+(max-min)*i/256,b=min+(max-min)*(i+1)/256;
      if(evalAt(derivative,a)<0 || evalAt(derivative,b)>0) continue;
      for(let j=0;j<42;j++) { const mid=(a+b)/2; if(evalAt(derivative,mid)>0) a=mid; else b=mid; }
      candidates.push((a+b)/2);
    }
    const at=candidates.sort((a,b)=>evalAt(terms,b)-evalAt(terms,a))[0];
    return {at,peak:evalAt(terms,at),curve:Array.from({length:41},(_,i)=>{
      const x=min+(max-min)*i/40;return [x,evalAt(terms,x)];
    })};
  }
  add('proctor','Compactação Proctor · ABGE','Proctor / Grau3 / Grau4','LAB-006 · TMH 1 A7','014',
    'ρ seca = 1000 × (molde cheio − tara) / [V × (1 + w/100)]. Máximo interpolado pelas folhas Grau3/Grau4 ou par de valores confirmado pelo técnico.',
    [mass('mold','Tara do molde'),n('volume','Volume do molde','cm³'),
      optional('peak','Baridade seca máxima confirmada','kg/m³'),optional('optimal','Teor ótimo confirmado','%',100)],
    [group('rows','Pontos de compactação',[t('tray','Tabuleiro',true),mass('full','Molde + material húmido'),...capsule],4)],
    (v,g)=>{
      check(v.volume>0 && g.rows.length>=4 && g.rows.length<=5,'Registe quatro ou cinco determinações e um volume positivo.');
      const points=g.rows.map(r=>{
        check(r.full>v.mold,'A massa do molde com material deve superar a tara.');
        const w=moisture(r);return [w,1000*(r.full-v.mold)/(v.volume*(1+w/100))];
      }).sort((a,b)=>a[0]-b[0]);
      check(points.every((p,i)=>i===0||p[0]-points[i-1][0]>0.00001),'Os pontos devem ter teores em água distintos.');
      const fit=polynomial(points);
      check((v.peak==null)===(v.optimal==null),'Indique os dois valores confirmados ou deixe ambos para cálculo automático.');
      check(v.peak==null || v.peak>0,'A baridade de referência deve ser positiva.');
      return {results:[result('peak','Baridade seca máxima',v.peak??fit.peak,'kg/m³',0),result('optimal','Teor ótimo em água',v.optimal??fit.at,'%',1),
        ...points.flatMap(([w,d],i)=>[result('w.'+(i+1),'Ponto '+(i+1)+' · Teor em água',w,'%',1),
          result('dry.'+(i+1),'Ponto '+(i+1)+' · Baridade seca',d,'kg/m³',0)])],
        plot:{x:'Teor em água (%)',y:'Baridade seca (kg/m³)',series:[{name:'Curva',points:fit.curve},{name:'Medições',points}]}};
    });
  const waterK=[0.9997,0.9996,0.9995,0.9994,0.9993,0.9991,0.999,0.9988,0.9986,0.9984,0.9982,
    0.998,0.9978,0.9976,0.9973,0.9971,0.9968,0.9965,0.9963,0.996,0.9957,0.9954];
  add('grossos','Massa volúmica e absorção · retido #4,75 mm · ABGE','P Esp.>4','LAB-015 · TMH 1 B14','021',
    'Imersa = cesto cheio − cesto vazio. ρ impermeável = K × seca/(seca − imersa). ρ SSD = K × SSD/(SSD − imersa). Absorção = 100 × (SSD − seca)/seca.',
    [n('temperature','Temperatura da água','°C',10,31),optional('factor','Fator K confirmado (opcional)','g/cm³',1.01)],
    [group('rows','Determinações',[mass('ssd','Massa saturada de superfície seca'),mass('basket','Cesto imerso'),
      mass('immersed','Cesto + material imersos'),mass('dry','Massa seca')],1)],
    (v,g)=>replicate(g.rows,r=>{
      const k=v.factor ?? waterK[Math.floor(v.temperature)-10];
      const net=r.immersed-r.basket;
      check(k>0 && net>0 && r.dry>net && r.ssd>=r.dry,'Confira a tara do cesto e a ordem das massas seca, saturada e imersa.');
      return [result('apparent','Massa volúmica impermeável',k*r.dry/(r.dry-net),'g/cm³',3),
        result('ssd','Massa volúmica saturada',k*r.ssd/(r.ssd-net),'g/cm³',3),
        result('dry','Massa volúmica seca',k*r.dry/(r.ssd-net),'g/cm³',3),
        result('abs','Absorção de água',100*(r.ssd-r.dry)/r.dry,'%',1)];
    }));
  const correctionFactors=[0.99,0.98,0.97,0.96,0.95,0.94,0.92,0.89,0.86,0.83];
  add('correcao','Correção dos grossos · ABGE','correcção (2)','LAB-006 · Método JAE','009',
    'K da tabela AP:AQ. ρ corrigida = 100 / [R19/(1000×ρ grossos) + P19/(K×ρ Proctor)]. w corrigido = (P19×w + R19×absorção)/100.',
    [pct('retained','Retido acumulado no peneiro de 19 mm'),n('peak','Baridade seca máxima Proctor','kg/m³'),
      pct('optimal','Teor ótimo em água'),n('apparent','Massa volúmica impermeável','g/cm³'),pct('abs','Absorção de água'),
      optional('gravel','Retido a 4,75 mm (para vazios)','%',100),optional('gravelDensity','Massa volúmica grossa','g/cm³'),
      optional('fineDensity','Massa volúmica fina','g/cm³')],[],
    v=>{
      const mass=Math.round(v.retained);
      check(mass>=1 && mass<=70 && v.peak>0 && v.apparent>0,'A tabela do impresso cobre de 1% a 70% de retido. Informe densidades positivas.');
      const k=mass<=20 ? 1 : correctionFactors[Math.floor((mass-21)/5)];
      const passing=100-v.retained, dry=100/(v.retained/(1000*v.apparent)+passing/(k*v.peak));
      const extra=v.gravel==null || !v.gravelDensity || !v.fineDensity ? [] : [
        result('voids','Índice de vazios',100*((v.gravel*v.gravelDensity+(100-v.gravel)*v.fineDensity)/100/(dry/1000)-1),'%',2)];
      return [result('factor','Fator de correção',k,'',2),result('corrected-peak','Baridade seca máxima corrigida',dry,'kg/m³',0),
        result('corrected-optimal','Teor ótimo corrigido',(passing*v.optimal+v.retained*v.abs)/100,'%',1),...extra];
    });
  add('cbr','Determinação do CBR · ABGE','CBR PrensaVJT','LAB-007 · TMH 1 A8','008',
    'Compactação = 100 × ρ seca / ρ ref. Expansão = 100 × (leitura final − inicial) / 127. CBR = 100 × carga / carga padrão em 2,54; 5,08; 7,62 mm.',
    [n('peak','Baridade seca máxima de referência','kg/m³')],
    [exact('specimens','Moldes, embebição e penetração',[
      t('mold','Molde'),n('volume','Volume do molde','cm³'),mass('base','Molde + base'),mass('full','Molde + material húmido'),...capsule,
      optional('soaked','Molde + material após embebição','g'),optional('soakedTare','Cápsula após ensaio · tara','g'),
      optional('soakedWet','Cápsula + material húmido depois','g'),optional('soakedDry','Cápsula + material seco depois','g'),
      ...Array.from({length:5},(_,i)=>i===0||i===4?signed('day'+i,'Embebição · dia '+(i+1),'mm'):optional('day'+i,'Embebição · dia '+(i+1),'mm')),
      ...penetrations.map((p,i)=>i===0?optional('load'+i,'Carga a '+p+' mm','kN'):n('load'+i,'Carga a '+p+' mm','kN')),
      ...[2,5,7].map(i=>optional('corrected'+i,'Carga corrigida a '+({2:'2,54',5:'5,08',7:'7,62'})[i]+' mm','kN')),
    ],3)],
    (v,g)=>{
      check(v.peak>0,'Introduza a baridade de referência do Proctor.');
      let results=[],series=[];
      for(const [i,r] of g.specimens.entries()){
        check(r.volume>0 && r.full>r.base && r.day4>=r.day0,'Confira volume, tara do molde e leituras de expansão.');
        const moistureBefore=moisture(r);
        const dry=1000*(r.full-r.base)/(r.volume*(1+moistureBefore/100));
        const optionalMass=[r.soaked,r.soakedTare,r.soakedWet,r.soakedDry];
        const soaked=optionalMass.some(x=>x!=null);
        if(soaked) check(optionalMass.every(x=>x!=null)&&r.soaked>r.base,'Complete as quatro massas após embebição.');
        const moistureAfter=soaked ? moisture({tare:r.soakedTare,wet:r.soakedWet,dry:r.soakedDry}) : null;
        const dryAfter=soaked ? 1000*(r.soaked-r.base)/(r.volume*(1+moistureAfter/100)) : null;
        const tag=i+1, label='Molde '+tag+' · ';
        results.push(result('dry.'+tag,label+'Baridade seca',dry,'kg/m³',1),result('w.'+tag,label+'Teor em água',moistureBefore,'%',1),
          result('compact.'+tag,label+'Compactação relativa',100*dry/v.peak,'%',1),
          result('swell.'+tag,label+'Expansão',100*(r.day4-r.day0)/127,'%',2));
        if(soaked) results.push(result('dry-soaked.'+tag,label+'Baridade seca pós-embebição',dryAfter,'kg/m³',1),
          result('w-soaked.'+tag,label+'Água pós-embebição',moistureAfter,'%',1),
          result('compact-soaked.'+tag,label+'Compactação pós-embebição',100*dryAfter/v.peak,'%',1));
        const loads=penetrations.map((p,j)=>[p,r['load'+j]??0]);
        series.push({name:'Molde '+tag,points:loads});
        for(const [mm,id,standard] of [[2.54,2,13.344],[5.08,5,20.016],[7.62,7,25.354]]){
          const load=r['corrected'+id]??loads.find(p=>p[0]===mm)[1];
          results.push(result('cbr-'+tag+'-'+mm,label+'CBR a '+mm+' mm',100*load/standard,'%',1));
        }
      }
      return {results,plot:{x:'Penetração (mm)',y:'Carga (kN)',series}};
    });
  add('la','Desgaste Los Angeles · ABGE','L.A.','LAB-005 · LNEC E 237','050',
    'LA (%) = 100 × (M1 − M2) / M1.',
    [choice('grading','Composição granulométrica',['A','B','C','D','E','F','G']),optional('balls','Massa das esferas','g'),
      mass('initial','M1 · Massa inicial'),mass('final','M2 · Massa retida')],[],
    v=>{
      check(Boolean(v.grading),'Selecione a composição granulométrica.');
      assertOrder(v.initial,v.final,'A massa retida não pode superar a inicial.');
      return [result('la','Desgaste Los Angeles',percent(v.initial-v.final,v.initial,'Massa inicial'),'%',1)];
    });
  add('acv','Esmagamento do agregado (ACV) · ABGE','ACV (2)','LAB-013 · TMH 1 B1','022',
    'M3 = M1 − M2. M4 = M3 − M5. ACV = 100 × M4 / M3.',
    [mass('full','M1 · Molde, base e agregado'),mass('base','M2 · Molde e base'),mass('retained','M5 · Massa retida no peneiro')],[],
    v=>{
      const sample=v.full-v.base;
      check(sample>0 && v.retained<=sample,'Confira a massa líquida do agregado e a retenção no peneiro.');
      return [result('sample','Massa líquida da amostra',sample,'g',1),result('passing','Massa que passa no peneiro',sample-v.retained,'g',1),
        result('acv','Valor de esmagamento ACV',100*(sample-v.retained)/sample,'%',1)];
    });
  function linked(method, readings, source) {
    const f=readings.fields;
    const byMethod=Object.fromEntries(Object.entries(source).map(([id,result])=>[id,Object.fromEntries(values(result.results || []))]));
    const gran=byMethod['abge-gran'], proctor=byMethod['abge-proctor'], grossos=byMethod['abge-grossos'];
    const granRaw=source['abge-gran']?.readings;
    const links=({
      'abge-lam':{initial:granRaw?.fields.initial},
      'abge-correcao':{retained:gran?.['r19'],gravel:gran?.gravel,peak:proctor?.peak,optimal:proctor?.optimal,
        apparent:grossos?.apparent,abs:grossos?.abs},
      'abge-cbr':{peak:proctor?.peak},
    })[method] || {};
    const complete={...f};
    for(const [id,value] of Object.entries(links)) if ((complete[id]==='' || complete[id]==null) && value!=null) complete[id]=value;
    return {...readings,fields:complete};
  }
  const api={methods,sieves,linked,losAngelesTable};
  if(node) module.exports=api; else root.LabAbge=api;
})(globalThis);
