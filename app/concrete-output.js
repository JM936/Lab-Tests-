(() => {
  'use strict';
  const S=LabStore,O=LabOutput,C=LabConcrete;
  const classes=value=>String(value||'').normalize('NFKC').replace(/\s+/g,'').toUpperCase();
  function entries() {
    return S.query(`SELECT t.*,s.code sample_code,s.project,s.project_id,s.client FROM current_trials t
      JOIN samples s ON s.id=t.sample WHERE s.archived=0 AND t.method=? ORDER BY t.performed DESC,t.updated DESC`,[C.method]).map(row=>{
      const {fields,groups}=JSON.parse(row.readings), calculation=JSON.parse(row.calculation);
      const measured=new Map((calculation.points||[]).map(p=>[p.cube,p]));
      const points=(groups.cubes||[]).filter(p=>p.cube).map(p=>measured.get(String(p.cube).trim())||
        {...p,scheduled:C.plannedDate(fields.collected,p.age)});
      const scope=row.project_id || (row.project ? JSON.stringify([row.client,row.project]) : '');
      return {...row,fields,points,scope};
    });
  }
  function projects() {
    return [...new Map(entries().filter(r=>r.scope).map(r=>[r.scope,r.project])).entries()]
      .sort((a,b)=>a[1].localeCompare(b[1],'pt'));
  }
  function inPeriod(date,{from,to}) {
    return Boolean(date && (!from||date>=from) && (!to||date<=to));
  }
  function status(p,today) {
    if(p.strength!=null) return 'Ensaiado';
    if(!p.scheduled) return 'Sem data';
    return p.scheduled<today ? 'Em atraso' : p.scheduled===today ? 'Previsto hoje' : 'Agendado';
  }
  function cubeTable(trial) {
    const top=trial.readings.fields;
    const points=trial.calculation.points || (trial.readings.groups.cubes||[]).filter(p=>p.cube).map(p=>({...p,scheduled:C.plannedDate(top.collected,p.age)}));
    const averages=new Map();
    for(const rows of C.bySeries(points)) {
      if(C.completeSeries(rows)) averages.set(rows[0],rows.reduce((s,p)=>s+p.strength,0)/rows.length);
    }
    return {
      headers:['Cubo n.º','Colheita','Ensaio previsto','Ensaio real','Idade prev. / real (d)','Série','Área (mm²)','Peso (kg)','Carga (kN)','Rc (MPa)','Média (MPa)'],
      weights:[19,24,25,25,28,17,27,23,25,29,27],
      rows:points.map(p=>[p.cube,O.date(top.collected),O.date(p.scheduled),p.tested?O.date(p.tested):'',
        p.age+' / '+(p.actualAge??'—'),p.series,LabCalcs.number(p.area)||'',p.weight==null?'':O.fmt(p.weight,3),p.load==null?'':O.fmt(p.load,3),
        p.strength==null?'':O.fmt(p.strength,2),averages.has(p)?O.fmt(averages.get(p),2):'']),
    };
  }
  function exportData(kind,options) {
    const {project,from,to}=options;
    if(from && to && from>to) throw new Error('A data inicial deve ser anterior ou igual à data final.');
    const concrete=entries().filter(e=>!project||e.scope===project);
    const scope=project ? concrete[0]?.project : 'Todas as obras';
    const period=[from&&O.date(from),to&&O.date(to)].filter(Boolean).join(' a ');
    const title={rupture:'Controlo de rebentamento',qass:'Resumo QASS',conformity:'Controlo de conformidade do betão'}[kind];
    const day=S.today();
    const data={kind:title,code:kind==='conformity'?C.conformityForm:title,lab:S.settings(),
      client:{name:''},sample:{code:title,received:day},trials:[],details:{},
      register:{orientation:kind==='conformity'?'landscape':'portrait',scope:[scope,period].filter(Boolean).join(' · '),
        work:project?scope:'',date:day}};
    const output=data.register;
    if(kind==='rupture') {
      const rows=concrete.flatMap(e=>e.points.filter(p=>inPeriod(p.scheduled,options) && (options.completed||p.strength==null))
        .map(p=>({e,p}))).sort((a,b)=>a.p.scheduled.localeCompare(b.p.scheduled));
      Object.assign(output,{headers:['Cubo','Colheita','Idade (d)','Data prevista','Peso (kg)','Carga (kN)','Rc (MPa)','Estado'],
        weights:[18,28,18,28,19,19,21,30],digits:{6:2},rows:rows.map(({e,p})=>[
          p.cube,O.date(e.fields.collected),p.age,O.date(p.scheduled),p.weight??'',p.load??'',p.strength,status(p,day),...(!project?[e.project]:[]),
        ])});
    } else if(kind==='qass') {
      const rows=concrete.flatMap(e=>C.bySeries(e.points).filter(ps=>inPeriod(ps[0].scheduled,options)).map(ps=>({e,ps})));
      rows.sort((a,b)=>a.ps[0].scheduled.localeCompare(b.ps[0].scheduled));
      Object.assign(output,{headers:['Betonagem','Idade (d)','Colheita','Rotura prevista','Data real','Estrutura','Elemento','Tipo de betão','Cubos ensaiados'],
        weights:[23,17,22,26,23,38,37,28,25], rows:rows.map(({e,ps})=>{
          const {age,scheduled,series}=ps[0], tested=ps.filter(p=>p.strength!=null);
          const dates=[...new Set(tested.map(p=>p.tested))].sort().map(O.date);
          return [e.fields.sheet+(series?' / '+series:''),age,O.date(e.fields.collected),O.date(scheduled),dates.join(', '),
            e.fields.structure,e.fields.element,e.fields.class,tested.length+'/'+ps.length,...(!project?[e.project]:[])];
        })});
    } else {
      if(!project || !classes(options.class)) throw new Error('Selecione a obra e indique a classe de betão.');
      const matching=concrete.filter(e=>e.status==='Aprovado' && classes(e.fields.class)===classes(options.class) && inPeriod(e.fields.collected,options));
      const selected=matching.flatMap(e=>{
        const cubes=e.points.filter(p=>+p.age===28 && p.actualAge===28 && p.strength!=null);
        if(!cubes.length) return [];
        const chosen=options.mean ? cubes : cubes.slice(0,1);
        return [{e,cubes:chosen,strength:chosen.reduce((s,p)=>s+p.strength,0)/chosen.length}];
      }).sort((a,b)=>a.e.fields.collected.localeCompare(b.e.fields.collected)||String(a.e.fields.sheet).localeCompare(String(b.e.fields.sheet),'pt',{numeric:true}));
      const stats=C.conformity(selected.map(row=>row.strength),LabCalcs.number(options.fck));
      const basis=options.mean ? 'Média dos cubos a 28 dias por betonagem' : 'Primeiro cubo registado a 28 dias por betonagem';
      Object.assign(output,{scope:[output.scope,options.class].filter(Boolean).join(' · '),concreteClass:options.class,prepared:S.actor()?.name,
        subtitle:basis,headers:['Cubo(s) n.º','Betonagem','Colheita','Ensaio','Idade (d)','Área (mm²)','Peso (kg)','Carga (kN)','Rc (MPa)'],
        weights:[34,25,30,30,18,25,25,25,27],digits:{8:2},rows:selected.map(({e,cubes,strength})=>{
          const one=cubes.length===1?cubes[0]:null;
          return [cubes.map(p=>p.cube).join(', '),e.fields.sheet,O.date(e.fields.collected),O.date(cubes[0].tested),
            28,one?.area,one?.weight,one?.load,strength];
        }),
        sections:[
          {headers:['n','fck cúbica (MPa)','Média (MPa)','Desvio padrão amostral (MPa)','Mínimo (MPa)'],
            digits:{2:3,3:3,4:3},rows:[[stats.size,stats.fck,stats.mean,stats.deviation,stats.min]]},
          {headers:['Critério','λ / ΔA','K / ΔB','Limite média (MPa)','Limite mínimo (MPa)','Decisão'],
            weights:[55,24,24,34,34,82],digits:{1:2,2:2,3:3,4:3},rows:stats.rules.map(r=>[
              r.label,r.a,r.b,r.meanLimit,r.minLimit,
              r.a==null?r.status+' ('+r.range+')':r.status,
            ])},
          {headers:['Preparou','Verificação técnica'],rows:[[[S.actor()?.name,O.date(day)].filter(Boolean).join(' · '),'']]},
        ],note:['Compare os critérios com a edição e a classe especificadas no contrato. O boletim é uma avaliação dos resultados selecionados.',
          matching.length!==selected.length ? (matching.length-selected.length)+' betonagem(ns) sem cubos com 28 dias reais foram excluídas.' : '',
          options.observations].filter(Boolean).join(' ')});
    }
    if(!project && kind!=='conformity') {
      output.headers.push('Obra');
      output.weights.push(29);
    }
    return data;
  }
  function workbook(data) {
    const reg=data.register;
    const sheets=[{name:data.kind.slice(0,31),rows:[[reg.scope],...(reg.subtitle?[[reg.subtitle]]:[]),reg.headers,...reg.rows]}];
    for(const [i,section] of (reg.sections||[]).entries()) sheets.push({name:['Estatísticas','Critérios','Responsáveis'][i],rows:[section.headers,...section.rows]});
    if(reg.note) sheets.push({name:'Observações',rows:[[reg.note]]});
    return O.workbook(sheets);
  }
  globalThis.LabConcreteOutput={entries,projects,cubeTable,exportData,workbook};
})();
