(() => {
  'use strict';
  const S = LabStore;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const xml = value => escape(String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, ''));
  const fmt = (x, digits = 2) => typeof x === 'number' ? new Intl.NumberFormat('pt-PT', { maximumFractionDigits: digits, useGrouping: false }).format(x) : String(x ?? '');
  const date = text => text ? text.slice(0, 10).split('-').reverse().join('/') : '—';
  const get = (table, id) => S.one('SELECT * FROM ' + table + ' WHERE id=?', [id]);
  const status = x => x === 'Não conforme' ? 'danger' : x === 'Inconclusivo' ? 'warning' : x === 'Conforme' || x === 'Aprovado' ? 'good' : 'muted';
  const asset = file => file?.startsWith('data:image/png;base64,') || file?.startsWith('data:image/jpeg;base64,') ? file : '';
  const companyAddress = lab => [lab.address,lab.city,lab.province,lab.country].filter(Boolean).join(' · ');
  const companyContacts = lab => [lab.phone,lab.mobile,lab.email,lab.website].filter(Boolean).join(' · ') || lab.contact || '';
  const companyRegistry = lab => [lab.nif && 'NIF ' + lab.nif,lab.license && 'Licença ' + lab.license,
    lab.laboratoryNumber && 'Laboratório n.º ' + lab.laboratoryNumber].filter(Boolean).join(' · ');
  function qr(content, size = 4) {
    const code = qrcode(0, 'M');
    code.addData(content, 'Byte');
    code.make();
    return '<img class="qr" alt="Código QR" src="' + code.createDataURL(size, size * 4) + '">';
  }
  function plot(plot, criteria = []) {
    if (!plot?.series.length) return '';
    const all = plot.series.flatMap(s => s.points);
    const limits = criteria.filter(c => /^p\d/.test(c.metric)).map(c => ({ x: Number(c.metric.slice(1)), min: c.min, max: c.max }))
      .filter(c => c.x > 0 && Number.isFinite(c.x) && all.some(p => Math.abs(p[0] - c.x) < 1e-9)).sort((a, b) => a.x - b.x);
    const series = [...plot.series];
    for (const [key, name] of [['min', 'Limite inferior'], ['max', 'Limite superior']]) {
      const points = limits.filter(c => c[key] != null).map(c => [c.x, c[key]]);
      if (points.length) series.push({ name, points, limit: true });
    }
    const xVal = x => plot.log ? Math.log10(x) : x;
    const xx = all.map(p => xVal(p[0])), yy = series.flatMap(s => s.points.map(p => p[1]));
    const loX = Math.min(...xx), hiX = Math.max(...xx);
    const loY = plot.log ? Math.min(0, ...yy) : Math.min(...yy), hiY = plot.log ? Math.max(100, ...yy) : Math.max(...yy);
    const x = v => 65 + 540 * (xVal(v) - loX) / (hiX - loX || 1);
    const y = v => 158 - 133 * (v - loY) / (hiY - loY || 1);
    const palette = ['#168475', '#6b62a9', '#b37421', '#2560a0'];
    const grid = Array.from({ length: 6 }, (_, i) => {
      const v = loY + (hiY - loY) * i / 5;
      const xv = loX + (hiX - loX) * i / 5;
      const xp = plot.log ? 10 ** xv : xv;
      return '<line x1="65" x2="606" y1="' + y(v) + '" y2="' + y(v) + '" class="gridline"/><text x="56" y="' + (y(v) + 4) +
        '" text-anchor="end">' + escape(fmt(v, 3)) + '</text><text y="180" x="' + x(xp) + '" text-anchor="middle">' + escape(fmt(xp, 2)) + '</text>';
    }).join('');
    const curves = series.map((s, i) => {
      const color = s.limit ? '#8b6a49' : palette[i % palette.length];
      const points = [...s.points].sort((a, b) => a[0] - b[0]);
      return '<polyline fill="none" stroke="' + color + '" stroke-width="2.8"' + (s.limit ? ' stroke-dasharray="5 5"' : '') +
        ' points="' + points.map(p => x(p[0]) + ',' + y(p[1])).join(' ') + '"/>' +
        points.map(p => '<circle cx="' + x(p[0]) + '" cy="' + y(p[1]) + '" r="3" fill="' + color + '"/>').join('');
    }).join('');
    return '<figure class="plot"><svg viewBox="0 0 650 206" role="img" aria-label="' + escape(plot.y + ' por ' + plot.x) + '">' +
      '<text x="65" y="12">' + escape(plot.y) + '</text>' + grid + curves +
      '<text x="335" y="202" text-anchor="middle">' + escape(plot.x) + '</text></svg><figcaption>' +
      series.map((s, i) => '<span><i style="background:' + (s.limit ? '#8b6a49' : palette[i % palette.length]) + '"></i>' + escape(s.name) + '</span>').join('') + '</figcaption></figure>';
  }
  function resultsTable(results, compact = false) {
    if (!results?.length) return '';
    return '<div class="table-wrap"><table class="result-table"><thead><tr><th>Resultado</th><th>Valor</th><th>Unidade</th><th>Limite</th><th>Avaliação</th></tr></thead><tbody>' +
      results.filter(r => !compact || !r.replicate || r.criterion).map(r => {
        const c = r.criterion;
        const limits = c ? [c.min == null ? '' : '≥ ' + fmt(c.min), c.max == null ? '' : '≤ ' + fmt(c.max),
          c.rule === 'guard' ? 'U ' + fmt(c.uncertainty) : ''].filter(Boolean).join(' · ') : '—';
        return '<tr><td>' + escape(r.label) + '</td><td><strong>' + escape(fmt(r.value, r.decimals)) + '</strong></td><td>' + escape(r.unit || '—') +
          '</td><td>' + escape(limits) + '</td><td><span class="flag ' + status(r.decision) + '">' + escape(r.decision) + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function raw(trial, skippedGroups = []) {
    const def = trial.definition || LabCalcs.definitions[trial.method], input = trial.readings;
    const top = def.fields.filter(f => input.fields[f.id] !== undefined && input.fields[f.id] !== '')
      .map(f => '<dt>' + escape(f.label) + '</dt><dd>' + escape(input.fields[f.id]) + ' ' + escape(f.unit) + '</dd>').join('');
    return (top ? '<dl class="report-meta">' + top + '</dl>' : '') + def.groups.filter(g=>!skippedGroups.includes(g.id)).map(g => {
      const rows = input.groups[g.id] || [];
      if (!rows.length) return '';
      return '<h5>' + escape(g.label) + '</h5><div class="table-wrap"><table><thead><tr>' +
        g.fields.map(f => '<th>' + escape(f.label + (f.unit ? ' (' + f.unit + ')' : '')) + '</th>').join('') +
        '</tr></thead><tbody>' + rows.map(r => '<tr>' + g.fields.map(f => '<td>' + escape(r[f.id] ?? '—') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
    }).join('');
  }
  function snapshot(sampleId, trialId, details, draft = false) {
    const sample = get('samples', sampleId);
    if (!sample) throw new Error('Amostra não encontrada.');
    if(!draft && sample.archived) throw new Error('Reative a amostra antes de emitir documentos.');
    const trials = S.query('SELECT * FROM current_trials WHERE sample=? ORDER BY performed,id', [sampleId]).filter(t => !trialId || t.id === trialId);
    if (!trials.length || (!draft && trials.some(t => t.status !== 'Aprovado'))) throw new Error('A emissão exige ensaios aprovados no âmbito escolhido.');
    if (!draft && !trialId && S.query('SELECT method FROM sample_plan WHERE sample=?',[sampleId]).some(p=>!trials.some(t=>t.method===p.method))) {
      throw new Error('Conclua os ensaios previstos no plano antes de emitir o relatório da amostra.');
    }
    const client = get('clients', sample.client);
    return {
      kind: trialId ? 'Ficha' : 'Relatório', lab: S.settings(), sample, client, details, identification:S.abgeInfo(sampleId),
      project:sample.project_id ? get('projects',sample.project_id) : null,
      trials: trials.map(t => {
        const protocol = JSON.parse(t.protocol);
        const { name,fields,groups } = LabCalcs.definitions[t.method];
        const fieldLabel = ({id,label,unit,type}) => ({id,label,unit,type});
        const {equipment,...trial} = t;
        const {equipment:historical,...method} = protocol;
        return { ...trial, technicianName: get('accounts', t.technician)?.name,
          reviewerName: t.reviewer ? get('accounts', t.reviewer)?.name : '',
          definition:{name,fields:fields.map(fieldLabel),groups:groups.map(g=>({id:g.id,label:g.label,fields:g.fields.map(fieldLabel)}))},
          readings: JSON.parse(t.readings), calculation: JSON.parse(t.calculation), protocol:method };
      }),
    };
  }
  function identification(sampleId) {
    const sample=get('samples',sampleId);
    if(!sample) throw new Error('Amostra não encontrada.');
    return {kind:'Identificação',lab:S.settings(),sample,client:get('clients',sample.client),details:{observations:sample.notes},
      identification:S.abgeInfo(sampleId),project:sample.project_id ? get('projects',sample.project_id) : null,
      tests:S.query('SELECT method,status FROM current_trials WHERE sample=? ORDER BY method',[sampleId])
        .map(r=>({name:LabCalcs.definitions[r.method]?.name || r.method,status:r.status})),trials:[]};
  }
  function abgeRegister() {
    const records=S.query(`SELECT s.*, c.name client_name FROM samples s JOIN clients c ON c.id=s.client
      WHERE s.archived=0 AND lower(s.material) IN ('tout-venant','tout venant','abge') ORDER BY s.received DESC,s.code`);
    const trialRows=S.query("SELECT sample,method,calculation FROM current_trials WHERE status='Aprovado' AND method LIKE 'abge-%' ORDER BY updated DESC");
    const columns=[
      ['GM','abge-gran','gm'],['EA (%)','abge-ea','ea'],['LL (%)','abge-limites','liquid'],['IP','abge-limites','plasticity'],
      ['Proctor (kg/m³)','abge-proctor','peak'],['w ótima (%)','abge-proctor','optimal'],['CBR 2,54 (%)','abge-cbr','cbr-1-2.54'],
      ['LA (%)','abge-la','la'],['ACV (%)','abge-acv','acv'],
    ];
    const readings=sample=>{
      const byMethod=new Map();
      for(const t of trialRows.filter(t=>t.sample===sample.id)) {
        if(!byMethod.has(t.method)) byMethod.set(t.method,JSON.parse(t.calculation).results);
      }
      return (method,id)=>byMethod.get(method)?.find(r=>r.id===id);
    };
    const projects=[...new Set(records.map(s=>s.project).filter(Boolean))];
    const templateRows=records.map(sample=>{
      const info=S.abgeInfo(sample.id), find=readings(sample);
      const r=(method,id,divisor=1)=>{const r=find('abge-'+method,id);return r?fmt(r.value/divisor,Math.max(r.decimals,divisor===1?0:3)):'';};
      return [date(sample.collected||sample.received),sample.code,sample.origin,info.offset,
        ...[75,63,53,37.5,26.5,19,13.2,4.75,2,0.425,0.075].map(mm=>r('gran','p'+mm)),
        r('gran','gm'),...['liquid','plastic','plasticity'].map(k=>r('limites',k)),
        r('proctor','peak',1000),r('proctor','optimal'),'','','',r('cbr','swell.1'),info.roadClass,info.unified,
      ];
    });
    return {kind:'Mapa ABGE',code:'Resumo ABGE',lab:S.settings(),sample:{code:'ABGE',received:S.today()},client:{name:'Vários clientes'},
      details:{},trials:[],register:{work:projects.length===1?projects[0]:'Várias obras',templateRows,
        headers:['Amostra','Receção','Obra / origem',...columns.map(c=>c[0])],rows:records.map(sample=>{
        const find=readings(sample);
        return [sample.code,date(sample.received),[sample.project,sample.origin].filter(Boolean).join(' · '),...columns.map(([,method,metric])=>{
          const r=find(method,metric);
          return r ? fmt(r.value,r.decimals) : '—';
        })];
      })}};
  }
  const gamaMethod = 'lab5-gamadensimetro';
  const gamaHeaders = ['Ensaio n.º','PK (km)','Faixa','Dist. eixo (m)','Amostra ref.','Baridade seca máx. (g/cm³)',
    'Teor ótimo (%)','Prof. (mm)','Baridade húmida (g/cm³)','Teor em água (%)','Baridade seca (g/cm³)','Grau de compactação (%)'];
  function gamaTable(trial) {
    const values = Object.fromEntries(trial.calculation.results.map(r=>[r.id,r]));
    const measure = (value,digits,fixed=0) => {
      const numeric=LabCalcs.number(value);
      return Number.isFinite(numeric) ? new Intl.NumberFormat('pt-PT',{minimumFractionDigits:fixed,maximumFractionDigits:digits,useGrouping:false}).format(numeric) : '';
    };
    const reading = (name,index)=>{
      const result=values[name+'.'+index];
      return result ? measure(result.value,result.decimals,3) : '';
    };
    return {headers:gamaHeaders, rows:(trial.readings.groups.points || []).map((p,i)=>[
      p.point,p.pk,p.lane,measure(p.offset,3),p.referenceSample,measure(p.referenceDensity,3,3),
      measure(p.optimum,2),measure(p.depth,2),reading('wet',i+1),measure(p.moisture,2),reading('dry',i+1),measure(p.degree,2),
    ])};
  }
  function gamaMonthly(month, project = '') {
    if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw new Error('Selecione o mês do resumo.');
    const entries=S.query(`SELECT t.performed,t.readings,s.material,s.project FROM current_trials t JOIN samples s ON t.sample=s.id
      WHERE s.archived=0 AND t.method=? AND t.status='Aprovado' AND substr(t.performed,1,7)=? AND (?='' OR s.project_id=?)
      ORDER BY t.performed,t.id`,[gamaMethod,month,project,project]);
    const register={headers:['Folha n.º','Data','Ensaio','Local','Camada','Material','Obra'],weights:[18,22,34,55,34,30,76],rows:entries.map(row=>{
      const f=JSON.parse(row.readings).fields;
      return [f.sheet,date(row.performed),'Gamadensímetro',f.location,f.layer,row.material,row.project];
    })};
    return {kind:'Resumo mensal · Gamadensímetro',code:'LAB-010 · '+month,lab:S.settings(),sample:{code:'LAB-010',received:S.today()},
      client:{name:''},details:{},trials:[],register};
  }
  function report(data, row) {
    const { lab, sample, client, kind, details, trials } = data;
    const isGama = kind === 'Ficha' && trials[0]?.method === gamaMethod;
    const isConcrete = kind === 'Ficha' && trials[0]?.method === LabConcrete.method;
    const draft = !row;
    const title = kind === 'Identificação' ? 'Identificação da amostra' : kind === 'Ficha' ?
      (trials[0]?.definition?.name || 'Ficha de ensaio') : 'Resumo da amostra · relatório de ensaios';
    const code = data.code || 'Pré-visualização';
    const token = row ? 'ESTRATO:R:' + code + ':' + row.digest : 'ESTRATO:A:' + sample.code;
    const items = [
      ['Amostra', sample.code], ['Cliente', client.name], ['Contacto', [client.contact, client.email, client.phone].filter(Boolean).join(' · ')],
      ['Endereço', client.address], ['Projeto / obra', sample.project], ['Contrato',data.project?.contract], ['Material', sample.material], ['Origem', sample.origin],
      ['Receção', date(sample.received)], ['Colheita', sample.collected ? date(sample.collected) : ''], ['Descrição', sample.description],
      ['Faixa',data.identification?.lane],['Dist. ao eixo',data.identification?.offset],['Profundidade',data.identification?.depth],
      ['Aplicação',data.identification?.application],['Central',data.identification?.plant],
    ];
    return '<article class="paper form-paper' + (isGama ? ' gama-paper' : isConcrete ? ' concrete-paper' : '') + '"><header class="paper-head"><div class="paper-title"><h1>' + escape(title) +
      '</h1><p>' + escape(trials.length===1 ? trials[0].protocol.reference : code) + '</p><p>' + escape(lab.name) +
      '</p></div>' + (asset(lab.logo) ? '<img class="paper-logo" alt="Logótipo" src="' + escape(lab.logo) + '">' : '') + '</header>' +
      '<p class="paper-company">' + escape([companyAddress(lab),companyContacts(lab),companyRegistry(lab)].filter(Boolean).join(' · ')) + '</p>' +
      '<p class="paper-method">' + (draft && kind!=='Identificação' ? 'RASCUNHO · USO INTERNO' : escape(code)) + '</p>' +
      (data.replacesCode ? '<p>Retifica ' + escape(data.replacesCode) + ' · ' + escape(details.correction) + '</p>' : '') +
      '<dl class="report-meta">' + items.filter(x => x[1]).map(x => '<dt>' + escape(x[0]) + '</dt><dd>' + escape(x[1]) + '</dd>').join('') + '</dl>' +
      (data.tests ? '<h3>Ensaios registados</h3><table><thead><tr><th>Ensaio</th><th>Estado</th></tr></thead><tbody>' +
        data.tests.map(x=>'<tr><td>'+escape(x.name)+'</td><td>'+escape(x.status)+'</td></tr>').join('')+'</tbody></table>' : '') +
      trials.map(t => {
        const def = t.definition || LabCalcs.definitions[t.method], c = t.calculation;
        const limits = c.results.map(r => r.criterion).filter(Boolean);
        const references = [...new Set(limits.map(s => s.source + ' · rev. ' + s.revision +
          ' · ' + (s.rule === 'guard' ? 'Intervalo com incerteza' : 'Aceitação simples')))];
        const q = t.protocol.quality;
        const fieldTable=t.method===gamaMethod ? gamaTable(t) : t.method===LabConcrete.method ? LabConcreteOutput.cubeTable(t) : null;
        const pointTable=fieldTable ? '<div class="table-wrap"><table><thead><tr>'+fieldTable.headers.map(x=>'<th>'+escape(x)+'</th>').join('')+
          '</tr></thead><tbody>'+fieldTable.rows.map(r=>'<tr>'+r.map(x=>'<td>'+escape(x||x===0?x:'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>' : '';
        return '<section class="paper-trial"><h2>' + escape(def.name) + '</h2><p class="paper-method">' +
          escape(t.protocol.reference + (t.protocol.version ? ' · rev. ' + t.protocol.version : '') +
          ' · ' + date(t.performed) + ' · motor ' + t.protocol.engine) + '</p>' +
          (q ? '<p class="paper-method">' + escape('Programa Qualidade LAB_5 · ' + q.code + ' · rev. ' + q.revision +
            ' de ' + date(q.published) + ' · ' + q.form + ' · ' + q.pages) + '</p>' : '') +
          (t.protocol.abge ? '<p class="paper-method">' + escape('Dados S. · '+t.protocol.abge.sheet+' · INF.INT-HSEQ.LAB-'+t.protocol.abge.form+'.0') + '</p>' : '') +
          '<p>' +
          escape(t.protocol.procedure || def.procedure) + '</p>' +
          (t.equipmentData ? '<p>Equipamento ' + escape(t.equipmentData.code + ' · ' + t.equipmentData.name) +
            (t.calibration ? ' · certificado ' + escape(t.calibration.reference) + ' · válido até ' + date(t.calibration.due) : '') + '</p>' : '') +
          (t.preparation ? '<p>Fração ensaiada e preparação · ' + escape(t.preparation) + '</p>' : '') +
          (kind === 'Ficha' ? '<h3>Dados brutos</h3>' + raw(t,fieldTable ? ['points','cubes'] : []) + pointTable + '<h3>Cálculo</h3><p>' + escape(t.protocol.formula) + '</p>' +
            (q?.note ? '<p class="paper-method">' + escape(q.note) + '</p>' : '') : '') +
          '<h3>Resultados</h3>' + (c.errors.length ? '<p>' + escape(c.errors.join(' ')) + '</p>' : '') +
          (c.warnings||[]).map(w=>'<p class="paper-method">'+escape(w)+'</p>').join('') +
          resultsTable(c.results, kind !== 'Ficha') + plot(c.plot, limits) +
          (references.length ? '<p>Critérios aplicados · ' + escape(references.join(' / ')) + '</p>' : '') +
          (t.observations ? '<p><strong>Observações do ensaio</strong><br>' + escape(t.observations) + '</p>' : '') +
          '<p class="paper-method">Execução · ' + escape(t.technicianName || '—') + ' &nbsp; Revisão · ' +
          escape(t.reviewerName || '—') + (t.reviewed ? ' · ' + date(t.reviewed) : '') + '</p></section>';
      }).join('') +
      (data.identification?.roadClass || data.identification?.unified || data.identification?.satcc || data.identification?.pavement ?
        '<dl class="report-meta">' + [['Classificação rodoviária',data.identification.roadClass],['Comportamento',data.identification.pavement],
          ['Classificação unificada',data.identification.unified],['Classificação SATCC',data.identification.satcc]].filter(x=>x[1])
          .map(x=>'<dt>'+escape(x[0])+'</dt><dd>'+escape(x[1])+'</dd>').join('')+'</dl>' : '') +
      '<section class="form-observations"><strong>Observações</strong><p>' + escape(details.observations || '—') + '</p>' +
      (details.conclusion ? '<p><strong>Conclusão</strong> · ' + escape(details.conclusion) + '</p>' : '') + '</section>' +
      '<footer class="paper-sign"><div><strong>Ensaiou</strong><p>' +
      escape([...new Set(trials.map(t=>t.technicianName).filter(Boolean))].join(' · ') || '—') +
      '</p></div><div><strong>Verificou</strong><p>' +
      escape([...new Set(trials.map(t=>t.reviewerName).filter(Boolean))].join(' · ') || data.signer || '—') + '</p><small>' +
      escape([lab.technicalLead,lab.technicalTitle].filter(Boolean).join(' · ')) + '</small>' +
      (row ? '<p>' + escape('Emitido em ' + date(data.signed) + ' · ' + data.signer) + '</p>' +
        [lab.signatureImage,lab.stamp].filter(asset).map(src=>'<img class="paper-seal" alt="" src="'+escape(src)+'">').join('') : '') +
      '</div>' + (isGama ? '<div><strong>Fiscalização</strong><p>' + escape(details.fiscalization || '—') +
        '</p></div>' : '') + '</footer><div class="form-footer">' + qr(token,2) + '<span>' + escape(code) + '</span><span>' +
      escape(lab.website || lab.name) + '</span></div></article>';
  }

  function excelCell(value) {
    if (typeof value === 'number' && Number.isFinite(value)) return '<c><v>' + value + '</v></c>';
    return '<c t="inlineStr"><is><t xml:space="preserve">' + xml(value) + '</t></is></c>';
  }
  function workbook(sheets) {
    const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
    const rns = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const pns = 'http://schemas.openxmlformats.org/package/2006/relationships';
    const type = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const files = {
      '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="' + type + 'sheet.main+xml"/>' +
        sheets.map((s, i) => '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="' + type + 'worksheet+xml"/>').join('') + '</Types>',
      '_rels/.rels': '<Relationships xmlns="' + pns + '"><Relationship Id="rId1" Type="' + rns + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': '<workbook xmlns="' + ns + '" xmlns:r="' + rns + '"><sheets>' +
        sheets.map((s, i) => '<sheet name="' + xml(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') + '</sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships xmlns="' + pns + '">' +
        sheets.map((s, i) => '<Relationship Id="rId' + (i + 1) + '" Type="' + rns + '/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>').join('') + '</Relationships>',
    };
    sheets.forEach((s, i) => {
      files['xl/worksheets/sheet' + (i + 1) + '.xml'] = '<worksheet xmlns="' + ns + '"><sheetData>' +
        s.rows.map((r, j) => '<row r="' + (j + 1) + '">' + r.map(excelCell).join('') + '</row>').join('') + '</sheetData></worksheet>';
    });
    return fflate.zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, S.encoder.encode('<?xml version="1.0" encoding="UTF-8"?>' + v)])));
  }
  function excelReport(data) {
    const rawValue = (field, value) => field.type === 'number' && Number.isFinite(LabCalcs.number(value)) ? LabCalcs.number(value) : value;
    return workbook([
      { name: 'Identificação', rows: [['Documento', data.code || 'Rascunho'], ['Laboratório', data.lab.name], ['Cliente', data.client.name],
        ['Amostra', data.sample.code], ['Material', data.sample.material], ['Projeto', data.sample.project], ['Origem', data.sample.origin],
        ['Receção', date(data.sample.received)], ['Observações', data.details.observations], ['Conclusão', data.details.conclusion], ['Responsável', data.signer]] },
      { name: 'Resultados', rows: [['Ensaio', 'Data', 'Métrica', 'Resultado', 'Unidade', 'Avaliação', 'Mínimo', 'Máximo', 'Referência', 'Revisão interna',
        'Procedimento LAB_5', 'Revisão do PO', 'Data do PO', 'Impresso', 'Localização no PO','Fonte do limite','Revisão do limite','Regra','Incerteza expandida'],
        ...data.trials.flatMap(t => t.calculation.results.map(r => [(t.definition || LabCalcs.definitions[t.method]).name, date(t.performed), r.label, r.value, r.unit,
          r.decision, r.criterion?.min, r.criterion?.max, t.protocol.reference, t.protocol.version, t.protocol.quality?.code,
          t.protocol.quality?.revision, t.protocol.quality?.published, t.protocol.quality?.form, t.protocol.quality?.pages,
          r.criterion?.source,r.criterion?.revision,r.criterion ? (r.criterion.rule==='guard' ? 'Intervalo com incerteza' : 'Aceitação simples') : '',
          r.criterion?.rule==='guard' ? r.criterion.uncertainty : '']))] },
      { name: 'Dados brutos', rows: [['Ensaio', 'Grupo', 'Linha', 'Campo', 'Valor', 'Unidade'], ...data.trials.flatMap(t => {
        const d = t.definition || LabCalcs.definitions[t.method];
        return [...d.fields.map(f => [d.name, 'Cabeçalho', '', f.label, rawValue(f,t.readings.fields[f.id]), f.unit]),
          ...d.groups.flatMap(g => (t.readings.groups[g.id] || []).flatMap((r, i) => g.fields.map(f => [d.name, g.label, i + 1, f.label, rawValue(f,r[f.id]), f.unit])))];
      })] },
    ]);
  }
  globalThis.LabOutput = { escape, fmt, date, status, asset, companyAddress, companyContacts, companyRegistry, qr, plot, resultsTable, snapshot, identification, abgeRegister,
    gamaMethod, gamaMonthly, gamaTable, report, workbook, excelReport,
    excelMime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
})();
