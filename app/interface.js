(() => {
  'use strict';
  const S = LabStore, O = LabOutput, C = LabCalcs, E = O.escape;
  const root = document.getElementById('root'), dialog = document.getElementById('dialog');
  const defs = Object.values(C.definitions).sort((a,b)=>Number(Boolean(b.quality))-Number(Boolean(a.quality)) || a.name.localeCompare(b.name,'pt'));
  const qualityDocs = Object.values(LabQualityDocs);
  const roles = () => S.actor()?.role;
  const reviewer = () => ['Admin','Revisor'].includes(roles());
  const admin = () => roles() === 'Admin';
  const today = S.today;
  const rows = (table, order = 'updated DESC') => S.query('SELECT * FROM ' + table + ' ORDER BY ' + order);
  const record = (table, id) => S.one('SELECT * FROM ' + table + ' WHERE id=?', [id]);
  const accountOptions = () => S.query('SELECT id,name FROM accounts WHERE active=1 ORDER BY name').map(x => [x.id, x.name]);
  const inUse = (table, order, keep) => rows(table,order).filter(x=>!x.archived || x.id===keep);
  const clientOptions = keep => inUse('clients','name',keep).map(x => [x.id, x.name + (x.archived?' · Arquivado':'')]);
  const sampleOptions = keep => inUse('samples',undefined,keep).map(x => [x.id, x.code + ' · ' + x.material]);
  const eqOptions = () => inUse('equipment','name').map(x => [x.id, x.code + ' · ' + x.name]);
  const projectOptions = (client,keep) => inUse('projects','name',keep).filter(p=>!client || p.client===client)
    .map(p=>[p.id,p.code + ' · ' + p.name + (p.archived?' · Arquivada':'')]);
  const recordKinds = {samples:['Amostra','sample'],clients:['Cliente','client'],projects:['Obra','project'],
    equipment:['Equipamento','equipment'],trials:['Ensaio','trial'],reports:['Relatório','report']};
  const locationName = id => {
    const location = id ? record('locations',id) : null;
    return location ? location.kind + ' · ' + location.name : 'Por localizar';
  };
  const methods = (definitions = defs) => definitions.map(x => [x.id,x.quality ? x.name + ' · LAB-' + x.quality.id :
    x.abge ? x.name + ' · Dados S.' : x.name + ' · modelo de origem']);
  const material = LabMethodFilter.materials;
  const iconNames = {
    grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
    sample: 'M4 7h16v14H4z M3 3h18v4H3z M9 11h6',
    flask: 'M9 3h6 M10 3v6l-6 9a2 2 0 0 0 2 3h12a2 2 0 0 0 2-3l-6-9V3 M7 14h10',
    users: 'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2 M20 21v-2a4 4 0 0 0-3-4 M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M16 3a4 4 0 0 1 0 8',
    tool: 'M14 7l3 3 4-4a6 6 0 0 1-8 8l-7 7-3-3 7-7a6 6 0 0 1 8-8z',
    file: 'M5 3h9l5 5v13H5z M14 3v6h5 M8 13h8 M8 17h8',
    quality: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z M8 12l3 3 5-5',
    settings: 'M12 3l2 2 3-.3 1.2 2.7 2.8 1v3l-2.2 1.6.3 3-2.6 1.5-2.8-1-2.2 2-2.4-2-2.9 1-2.4-1.5.3-3L2 11.4v-3l2.8-1L6 4.7l3 .3z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
    plus: 'M12 5v14 M5 12h14', check: 'M5 12l4 4 10-10', clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z M12 7v5l4 2',
    chart: 'M4 4v16h17 M7 15l5-5 4 2 5-6', arrow: 'M5 12h14 M13 6l6 6-6 6',
    search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M15 15l5 5',
    sun: 'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2',
    moon: 'M20 15a8 8 0 0 1-11-11 9 9 0 1 0 11 11z',
    menu: 'M4 6h16 M4 12h16 M4 18h16', close: 'M6 6l12 12 M6 18L18 6',
    lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
    print: 'M6 8V3h12v5 M6 17H3V8h18v9h-3 M6 14h12v7H6z M17 11h1',
    download: 'M12 3v12 M7 10l5 5 5-5 M4 16v5h16v-5',
    qr: 'M3 3h6v6H3z M15 3h6v6h-6z M3 15h6v6H3z M14 14h3v3h-3z M21 14v3 M14 21h3 M19 19h2v2',
    alarm: 'M6 8a6 6 0 0 1 12 0c0 8 3 8 3 10H3c0-2 3-2 3-10 M10 21h4',
    layers: 'M12 2L2 7l10 5 10-5z M2 12l10 5 10-5 M2 17l10 5 10-5',
    logout: 'M11 3H4v18h7 M9 12h12 M16 7l5 5-5 5',
    edit: 'M4 16l-1 5 5-1L21 7l-4-4z M14 6l4 4',
    more: 'M4 12h1 M11.5 12h1 M19 12h1', archive: 'M3 4h18v4H3z M5 8v12h14V8 M10 12h4',
    trash: 'M3 6h18 M8 6V3h8v3 M6 6l1 14h10l1-14 M10 10v6 M14 10v6',
  };
  const ico = (name, cls = '') => '<svg class="icon ' + cls + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + iconNames[name] + '"/></svg>';
  const btn = (label, action, icon, kind = 'secondary', extra = '') => '<button type="button" class="btn ' + kind + '" data-action="' +
    E(action) + '" ' + extra + '>' + (icon ? ico(icon) : '') + E(label) + '</button>';
  const flag = (value, type = O.status(value)) => '<span class="flag ' + type + '">' + E(value) + '</span>';
  const text = (id, label, required = false, type = 'text') => ({ id, label, required, type });
  const select = (id, label, options, required = false) => ({ id, label, options, required, type: 'select' });
  const labelValue = (label, value) => '<div class="detail-pair"><span>' + E(label) + '</span><strong>' + E(value || '—') + '</strong></div>';
  const nav = [
    ['dashboard', 'Visão geral', 'grid', 'Operações'], ['samples', 'Amostras', 'sample', 'Operações'],
    ['trials', 'Ensaios', 'flask', 'Operações'], ['clients', 'Clientes', 'users', 'Operações'],
    ['reports', 'Relatórios', 'file', 'Gestão'], ['equipment', 'Equipamentos', 'tool', 'Gestão'],
    ['quality', 'Qualidade', 'quality', 'Gestão'], ['company','Empresa','users','Gestão'], ['settings', 'Configurações', 'settings', 'Gestão'],
  ];
  let state = { page: 'dashboard', selected: '', tab: '', filter: '', menu: false };
  let modalAction, afterClose, paper, trend = '', theme = localStorage.getItem('estrato-theme') || 'light';
  let toastTimer, activity = Date.now();
  document.documentElement.dataset.theme = theme;
  function message(copy, error = false) {
    const box = document.getElementById('notifications');
    clearTimeout(toastTimer);
    box.innerHTML = '<div class="toast ' + (error ? 'toast-error' : '') + '">' + ico(error ? 'alarm' : 'check') + '<span>' + E(copy) + '</span></div>';
    toastTimer = setTimeout(() => { box.innerHTML = ''; }, error ? 8000 : 3800);
  }
  function brand() {
    return '<div class="brand"><span class="brand-mark">' + ico('layers') + '</span><div><strong>Estrato<span> LIMS</span></strong><small>Gestão laboratorial</small></div></div>';
  }
  function navItems() {
    return ['Operações', 'Gestão'].map(group => '<div class="nav-group"><p>' + group + '</p>' +
      nav.filter(x => x[3] === group).map(([id, label, glyph]) => '<button data-action="nav:' + id + '" class="nav-item' +
        (state.page === id ? ' active' : '') + '"' + (state.page === id ? ' aria-current="page"' : '') + '>' +
        ico(glyph) + '<span>' + label + '</span>' + (state.page === id ? '<span class="nav-dot"></span>' : '') + '</button>').join('') + '</div>').join('');
  }
  function heading(title, subtitle, actions = '') {
    return '<div class="page-heading"><div><h1>' + E(title) + '</h1><p>' + E(subtitle) + '</p></div><div class="actions">' + actions + '</div></div>';
  }
  function panel(title, body, action = '', extra = '') {
    return '<section class="panel ' + extra + '"><div class="panel-head"><h2>' + E(title) + '</h2>' + action + '</div>' + body + '</section>';
  }
  function empty(icon, title, detail = '', action = '') {
    return '<div class="empty"><span class="empty-icon">' + ico(icon) + '</span><strong>' + E(title) + '</strong>' +
      (detail ? '<p>' + E(detail) + '</p>' : '') + action + '</div>';
  }
  const openButton = (group, id, title = 'Abrir') => btn(title, group + ':' + id, 'arrow', 'ghost small');
  const recordLink = (group,id,label) => btn(label,group+':'+id,null,'record-link');
  const manageButton = (table,id) => btn('Ações','record-menu:'+table+':'+id,'more','ghost small record-button','aria-haspopup="dialog"');
  const archiveFilter = () => btn(state.archive?'Ver ativos':'Ver arquivados','archive-filter','archive','secondary small',
    'aria-pressed="'+Boolean(state.archive)+'"');
  const archiveMatch = row => Boolean(row.archived)===Boolean(state.archive);
  const td = (v, cls = '') => '<td class="' + cls + '">' + v + '</td>';
  const cells = array => '<tr>' + array.map(v => td(v)).join('') + '</tr>';
  function table(headers, html, fallback) {
    return html.length ? '<div class="table-wrap"><table' + (headers.at(-1)==='Ações'?' class="record-table"':'') +
      '><thead><tr>' + headers.map(h => '<th scope="col">' + E(h) + '</th>').join('') +
      '</tr></thead><tbody>' + html.join('') + '</tbody></table></div>' : fallback;
  }
  const normalize = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const match = (...values) => normalize(state.filter).trim().split(/\s+/).every(term => values.some(v => normalize(v).includes(term)));
  function filterBar(placeholder) {
    return '<label class="search field-search">' + ico('search') + '<input id="page-filter" aria-label="Filtrar lista" placeholder="' +
      E(placeholder) + '" value="' + E(state.filter) + '"></label>';
  }
  function tabs(group, definitions) {
    return '<div class="tabs" aria-label="Secções">' + definitions.map(([id, name], i) => '<button data-action="tab:' + group + ':' + id +
      '" class="' + ((state.tab || definitions[0][0]) === id ? 'chosen' : '') + '">' + E(name) + '</button>').join('') + '</div>';
  }
  function shell() {
    if (!S.actor()) { auth(); return; }
    const active = nav.find(n => n[0] === state.page);
    const account = S.actor();
    const lab = S.settings();
    const initials = account.name.trim().split(/\s+/).slice(0, 2).map(x => x[0]).join('').toUpperCase();
    root.innerHTML = '<div class="shell' + (state.menu ? ' menu-open' : '') + '"><aside class="sidebar">' + brand() +
      '<div class="lab-name"><span class="lab-icon">' + ico('flask') + '</span><div><strong>' + E(lab.name) +
      '</strong><small>Laboratório local</small></div></div><nav>' + navItems() + '</nav><div class="sidebar-footer"><div class="local"><i></i> A trabalhar offline</div>' +
      '<div class="profile"><span class="avatar">' + E(initials) + '</span><div><strong>' + E(account.name) + '</strong><small>' + E(account.role) +
      '</small></div><button class="icon-btn" title="Bloquear sessão" aria-label="Bloquear sessão" data-action="logout">' + ico('logout') + '</button></div></div></aside>' +
      '<button class="scrim" data-action="menu" aria-label="Fechar navegação"></button><div class="workspace"><header class="topbar">' +
      '<button class="icon-btn menu-toggle" data-action="menu" aria-label="Navegação">' + ico('menu') + '</button><div class="breadcrumb">Laboratório ' +
      '<span> / </span><strong>' + E(active?.[1]) + '</strong></div><div class="top-actions">' +
      '<button class="search search-open" data-action="search">' + ico('search') + '<span>Pesquisar</span><kbd>Ctrl K</kbd></button>' +
      '<button class="icon-btn" data-action="theme" title="Mudar tema" aria-label="Mudar tema">' + ico(theme === 'light' ? 'moon' : 'sun') + '</button>' +
      '<button class="icon-btn" data-action="tracking" title="Consultar QR" aria-label="Consultar QR">' + ico('qr') + '</button></div></header>' +
      '<main id="main" class="content"></main></div></div>';
    renderPage();
  }
  function auth() {
    const first = !S.hasAccounts();
    root.innerHTML = '<div class="auth-layout"><aside class="auth-art">' + brand() +
      '<div class="auth-slogan"><span class="auth-kicker">ESTRATO LIMS</span><h1>Do provete<br>ao relatório.</h1><p>Amostras, ensaios e qualidade num laboratório digital que funciona offline.</p></div>' +
      '<div class="auth-layers"><i></i><i></i><i></i><i></i></div></aside><main class="auth-content"><div class="auth-card">' +
      '<div class="auth-mobile">' + brand() + '</div><span class="empty-icon">' + ico('lock') + '</span><h1>' +
      (first ? 'Configurar laboratório' : 'Entrar no laboratório') + '</h1><p>' +
      (first ? 'Crie o perfil administrador desta instalação.' : 'Introduza as credenciais da sua conta local.') + '</p><form id="auth-form" class="form-grid">' +
      (first ? fields([text('lab','Nome do laboratório',true), text('name','Nome do administrador',true)], {}, true) : '') +
      renderField({ ...text('login','Utilizador',true), autocomplete: 'username' }, undefined, true) +
      renderField({ ...text('password','Palavra-passe',true,'password'), autocomplete: first ? 'new-password' : 'current-password', minLength: first ? 10 : undefined }, undefined, true) +
      '<div class="form-error wide" role="alert"></div><button class="btn primary wide" type="submit">' + (first ? 'Criar instalação' : 'Entrar') +
      ico('arrow') + '</button></form>' + (first ? btn('Restaurar uma cópia', 'restore', 'download', 'ghost') : '') +
      '<div class="auth-foot"><i></i> Base de dados local</div></div></main></div>';
  }
  function sampleState(id) {
    const q = S.query('SELECT method,status FROM current_trials WHERE sample=?', [id]);
    const plan = S.query('SELECT method FROM sample_plan WHERE sample=?',[id]);
    if (!q.length) return 'Recebida';
    if (q.every(r => r.status === 'Aprovado') && plan.every(p=>q.some(r=>r.method===p.method))) return 'Concluída';
    return q.some(r => r.status === 'Em revisão') ? 'Em revisão' : 'Em ensaio';
  }
  function sampleRows(list, actions=false) {
    return list.map(s => {
      const status=s.archived?'Arquivada':sampleState(s.id);
      return cells([
        (actions?recordLink('sample',s.id,s.code):'<strong>'+E(s.code)+'</strong>')+'<small class="cell-sub">' + E(s.origin || s.project || '') + '</small>',
        E(s.material), E(s.clientName || record('clients', s.client)?.name), O.date(s.received),
        flag(status,status==='Concluída'?'good':'muted'),actions?manageButton('samples',s.id):openButton('sample',s.id),
      ]);
    });
  }
  let dashboardProject = '', dashboardPeriod = '', queueTechnician = '', queueTab = 'review', queueLimit = 5;
  function workQueue(samples,trials,day) {
    const sampleMap = new Map(samples.map(s=>[s.id,s]));
    const groupBySample = records => {
      const map = new Map();
      for (const row of records) {
        if (!map.has(row.sample)) map.set(row.sample,[]);
        map.get(row.sample).push(row);
      }
      return map;
    };
    const bySample = groupBySample(trials);
    const plans = groupBySample(S.query('SELECT sample,method FROM sample_plan'));
    const existing = new Map(S.query(`SELECT id,sample,signed FROM reports r WHERE kind='Relatório'
      AND NOT EXISTS(SELECT 1 FROM reports next WHERE next.replaces=r.id) ORDER BY signed,id`).map(r=>[r.sample,r]));
    const accounts = new Map(S.query('SELECT id,name FROM accounts').map(a=>[a.id,a.name]));
    const techMatch = id => !queueTechnician || id===queueTechnician;
    const entry = (t,action,label,deadline) => {
      const s = sampleMap.get(t.sample);
      return {title:C.definitions[t.method]?.name || t.method, detail:[s.code,s.project,accounts.get(t.technician)].filter(Boolean).join(' · '),
        deadline,action,label};
    };
    const assigned = trials.filter(t=>techMatch(t.technician));
    const reviews = assigned.filter(t=>t.status==='Em revisão').reverse()
      .map(t=>entry(t,'trial:'+t.id,reviewer()?'Rever':'Consultar',sampleMap.get(t.sample).due))
      .sort((a,b)=>(a.deadline||'9999').localeCompare(b.deadline||'9999'));
    const drafts = assigned.filter(t=>t.status==='Rascunho' && (reviewer() || t.technician===S.actor().id))
      .map(t=>entry(t,'trial-edit:'+t.id,'Continuar',sampleMap.get(t.sample).due));
    const upcoming = new Date(day+'T00:00:00Z');
    upcoming.setUTCDate(upcoming.getUTCDate()+7);
    const until=upcoming.toISOString().slice(0,10);
    const ruptures = LabConcreteOutput.entries().filter(t=>sampleMap.has(t.sample) && techMatch(t.technician))
      .flatMap(t=>t.points.filter(p=>p.strength==null && p.scheduled && p.scheduled<=until).map(p=>({
        ...entry(t,'trial:'+t.id,'Abrir',p.scheduled),title:(t.fields.sheet || t.sample_code)+' · Cubo '+p.cube,
      }))).sort((a,b)=>a.deadline.localeCompare(b.deadline));
    const reports = samples.filter(s=>techMatch(s.technician)).flatMap(s=>{
      const scope = bySample.get(s.id) || [], report=existing.get(s.id);
      if(!scope.length || !scope.every(t=>t.status==='Aprovado') ||
          !(plans.get(s.id)||[]).every(p=>scope.some(t=>t.method===p.method))) return [];
      if(report && !scope.some(t=>(t.reviewed || t.updated)>report.signed)) return [];
      return [{title:s.code,detail:[s.material,s.project,accounts.get(s.technician)].filter(Boolean).join(' · '),deadline:s.due,
        action:report?(reviewer()?'report-correct:':'report:')+report.id:'report-draft:'+s.id,
        label:report?(reviewer()?'Retificar':'Consultar'):'Preparar'}];
    }).sort((a,b)=>(a.deadline||'9999').localeCompare(b.deadline||'9999'));
    const sections = {review:['Revisões',reviews],rupture:['Roturas',ruptures],report:['Relatórios',reports],draft:['Rascunhos',drafts]};
    const list = sections[queueTab][1];
    return panel('Fila de trabalho','<div class="work-queue">'+
      '<div class="queue-controls"><div class="queue-tabs" role="group" aria-label="Tipo de tarefa">'+
      Object.entries(sections).map(([id,[title,items]])=>btn(title+' ('+items.length+')','queue:'+id,null,
        queueTab===id?'secondary':'ghost','aria-pressed="'+(queueTab===id)+'"')).join('')+'</div>'+
      renderField(select('queueTechnician','Técnico responsável',[['','Todos os técnicos'],...accounts]),queueTechnician)+'</div>'+
      (queueTab==='rupture'?'<p class="form-help">Cubos pendentes em atraso ou previstos até '+E(O.date(until))+'.</p>':'')+
      (list.length?'<ul class="queue-list">'+list.slice(0,queueLimit).map(r=>'<li><div><strong>'+E(r.title)+'</strong><small>'+E(r.detail)+
        '</small></div>'+(r.deadline?flag(O.date(r.deadline),r.deadline<day?'danger':r.deadline===day?'warning':'muted'):'')+
        btn(r.label,r.action,'arrow','ghost queue-action')+'</li>').join('')+'</ul>':empty('check','Sem tarefas nesta lista'))+
      (list.length>queueLimit?btn('Mostrar mais','queue-more','plus','ghost'):'')+'</div>');
  }
  function backupStatus() {
    const status = S.lastVerifiedBackup();
    if(!status) return {recent:false,copy:'Nenhuma cópia portátil verificada nesta instalação.'};
    const limit = Date.now()-7*86400000;
    const recent = Date.parse(status.verified)>=limit && Date.parse(status.created)>=limit;
    const format = date=>new Date(date).toLocaleString('pt-PT',{timeZone:'Africa/Luanda'});
    return {recent,copy:'Última verificação · '+format(status.verified)+
      (status.created?' · Cópia de '+format(status.created):' · Data da cópia indisponível')+
      (recent?'':' · Exporte uma cópia atualizada')};
  }
  function dashboard() {
    const start = new Date(today() + 'T00:00:00Z');
    start.setUTCDate(start.getUTCDate() - Number(dashboardPeriod));
    const from = dashboardPeriod ? start.toISOString().slice(0,10) : '';
    const samples = S.query('SELECT s.*,c.name clientName FROM samples s JOIN clients c ON c.id=s.client WHERE s.archived=0 AND (? IS NULL OR s.project_id=?) AND s.received>=? ORDER BY received DESC,updated DESC',
      [dashboardProject || null,dashboardProject,from]);
    const sampleIds = new Set(samples.map(s=>s.id));
    const trials = rows('current_trials').filter(t=>sampleIds.has(t.sample)), completed = trials.filter(t => t.status === 'Aprovado');
    const pending = trials.length - completed.length;
    const results = completed.flatMap(t => JSON.parse(t.calculation).results).filter(r=>typeof r.value==='number' && (!r.replicate || r.criterion));
    const tested = results.filter(r => r.criterion);
    const compliant = tested.filter(r => r.decision === 'Conforme').length;
    const critical = tested.filter(r => r.decision === 'Não conforme').length;
    const overdue = samples.filter(s=>s.due && s.due<today() && sampleState(s.id)!=='Concluída').length;
    const stat = (label, n, desc, icon, color) => '<section class="stat panel"><div class="stat-label"><span>' + label +
      '</span><span class="stat-icon ' + color + '">' + ico(icon) + '</span></div><strong>' + n + '</strong><small>' + desc + '</small></section>';
    const months = Array.from({ length: 6 }, (_, i) => {
      const [year, month] = today().split('-').map(Number);
      const date = new Date(Date.UTC(year, month - 6 + i, 1));
      const key = date.toISOString().slice(0, 7);
      return { label: new Intl.DateTimeFormat('pt-PT', { month: 'short', timeZone: 'UTC' }).format(date).replace('.', ''),
        samples: samples.filter(s => s.received.startsWith(key)).length,
        completed: completed.filter(t => t.reviewed?.startsWith(key)).length };
    });
    const max = Math.max(2, 2 * Math.ceil(Math.max(...months.flatMap(m => [m.samples,m.completed])) / 2));
    const bars = '<div class="chart-scale"><span>' + max + '</span><span>' + max / 2 + '</span><span>0</span></div><div class="bar-chart">' +
      months.map(m => '<div class="bar-col" title="' + E(m.label + ' · ' + m.samples + ' amostras, ' + m.completed + ' aprovações') + '"><div class="bar-pair"><i style="height:' +
        (m.samples ? Math.max(3,m.samples / max * 100) : 0) + '%"></i><i style="height:' + (m.completed ? Math.max(3,m.completed / max * 100) : 0) +
        '%"></i></div><span>' + E(m.label) + '</span></div>').join('') + '</div>';
    const techs = rows('accounts','name').map(a=>({name:a.name,total:trials.filter(t=>t.technician===a.id).length,
      done:completed.filter(t=>t.technician===a.id).length})).filter(a=>a.total).sort((a,b)=>b.done-a.done || b.total-a.total).slice(0,5);
    const alerts = inUse('equipment').filter(e=>e.status==='Em serviço').flatMap(e=>S.equipmentChecks(e)).filter(c=>c.tone!=='good');
    const openIssues = S.one("SELECT COUNT(*) n FROM issues WHERE status<>'Encerrada'").n;
    const percent = tested.length ? Math.round(100 * compliant / tested.length) : null;
    const qInfo = '<div class="indicator"><div class="dial" style="--percent:' + (percent ?? 0) + '%"><span>' + (percent === null ? '—' : percent + '%') +
      '</span></div><div><strong>Taxa de conformidade</strong><small>' + tested.length + ' resultados avaliados</small></div></div>' +
      '<div class="quality-counts"><div>Conformes <b>' + compliant + '</b></div><div>Não conformes <b>' + critical +
      '</b></div><div>Inconclusivos <b>' + (tested.length-compliant-critical) + '</b></div><div>Sem critério <b>' + (results.length-tested.length) +
      '</b></div><div>Ocorrências abertas <b>' + openIssues + '</b></div></div>';
    const work = '<div class="quality-counts"><div>Amostras em atraso <b>' + overdue +
      '</b></div><div>Ensaios à espera de revisão <b>' + trials.filter(t=>t.status==='Em revisão').length +
      '</b></div><div>Controlos de equipamento em alerta <b>' + alerts.length + '</b></div></div>';
    const backup = admin() ? backupStatus() : null;
    return heading('Visão geral', new Intl.DateTimeFormat('pt-PT', { dateStyle: 'full', timeZone: 'Africa/Luanda' }).format(new Date()),
      '<div class="dashboard-shortcuts">'+btn('Registar amostra', 'new:samples', 'plus', 'primary')+
      btn('Ler QR','tracking','qr')+btn('Continuar rascunho','queue:draft', 'edit')+'</div>') +
      (backup && !backup.recent ? '<div class="panel backup-alert"><div>'+ico('alarm')+'<span>'+E(backup.copy)+
      '</span></div>'+btn('Cópias de segurança','nav:settings','arrow','ghost')+'</div>' : '')+
      '<div class="form-grid dashboard-filters">' +
      renderField(select('dashboardProject','Obra',[['','Todas as obras'],...projectOptions()]),dashboardProject) +
      renderField(select('dashboardPeriod','Receção',[['','Todo o período'],['30','Últimos 30 dias'],['90','Últimos 90 dias'],['365','Últimos 365 dias']]),dashboardPeriod) + '</div>' +
      workQueue(samples,trials,today())+'<div class="stats">' + stat('Amostras recebidas', samples.length, 'Receções ativas', 'sample', 'teal') +
      stat('Ensaios em andamento', pending, 'Rascunho e revisão', 'clock', 'blue') +
      stat('Ensaios concluídos', completed.length, 'Aprovados tecnicamente', 'check', 'green') +
      stat('Relatórios emitidos', S.query('SELECT sample FROM reports').filter(r=>sampleIds.has(r.sample)).length,'Documentos assinados', 'file', 'violet') + '</div>' +
      panel('A acompanhar',work,btn('Alertas de equipamento','tab:equipment:alerts','alarm','ghost small')) +
      '<div class="dash-grid">' + panel('Atividade mensal', '<div class="chart-caption"><span>Últimos 6 meses</span><div><i></i> Amostras <i></i> Aprovações</div></div><div class="chart">' + bars + '</div>') +
      panel('Indicadores de qualidade', qInfo, btn('Ver qualidade','nav:quality','arrow','ghost small')) + '</div>' +
      '<div class="dash-grid">' + panel('Amostras recentes', table(['Código','Material','Cliente','Receção','Estado',''], sampleRows(samples.slice(0, 5)),
        empty('sample','Primeira amostra','Registe uma receção para iniciar a rastreabilidade.', btn('Registar amostra','new:samples','plus','secondary small'))),
      btn('Todas','nav:samples','arrow','ghost small')) + panel('Produtividade técnica', techs.length ?
        '<div class="technicians">' + techs.map(t => '<div><strong>' + E(t.name) + '</strong><span>' + t.done + ' / ' + t.total +
          '</span><progress max="' + t.total + '" value="' + t.done + '"></progress></div>').join('') + '</div>' :
        empty('users','Sem execuções registadas','O painel compara ensaios atribuídos com aprovações.')) + '</div>';
  }
  function samplesPage() {
    if (state.selected) return sampleDetail(state.selected);
    const list = S.query('SELECT s.*,c.name clientName FROM samples s JOIN clients c ON c.id=s.client ORDER BY received DESC,updated DESC')
      .filter(s => archiveMatch(s) && match(s.code, s.clientName, s.material, s.project, s.origin, s.description));
    return heading('Amostras', 'Receção, identificação e histórico de ensaios.',
      archiveFilter()+btn('Resumo ABGE em PDF','abge-register','file','ghost') + btn('Nova amostra','new:samples','plus','primary')) + filterBar('Filtrar por código, cliente, obra…') +
      panel(state.archive?'Amostras arquivadas':'Registo de amostras', table(['Código','Material','Cliente','Receção','Estado','Ações'], sampleRows(list,true),
        empty('sample','Sem amostras','Registe uma amostra ou ajuste o filtro.')));
  }
  function sampleDetail(id) {
    const s = record('samples', id);
    const client = record('clients', s.client);
    const trials = S.query('SELECT t.*,NOT EXISTS (SELECT 1 FROM current_trials v WHERE v.id=t.id) superseded FROM trials t WHERE t.sample=? ORDER BY t.performed DESC,t.updated DESC', [id]);
    const reports = S.query('SELECT * FROM reports WHERE sample=? ORDER BY signed DESC', [id]);
    const pending = S.query('SELECT method FROM sample_plan WHERE sample=?',[id]).filter(p=>!trials.some(t=>t.method===p.method));
    return btn('Amostras','nav:samples',null,'ghost small back') + heading(s.code, s.description || s.material,
      btn('Etiqueta QR','label:' + id,'qr') + manageButton('samples',id) + (!s.archived?btn('Editar','edit:samples:' + id,'edit'):'') +
      (isAbge(s) ? btn('Dados S. · ABGE','abge:' + id,'sample','primary') : '') +
      (!s.archived?btn('Adicionar ensaio','trial-new:' + id,'plus',isAbge(s) ? 'secondary' : 'primary'):'')) +
      '<div class="detail-grid">' + panel('Rastreabilidade','<div class="pairs">' +
        [['Cliente',client?.name],['Material',s.material],['Origem',s.origin],['Projeto',s.project],['Receção',O.date(s.received)],['Prazo',s.due && O.date(s.due)],
          ['Colheita',O.date(s.collected)],['Responsável',record('accounts',s.technician)?.name],['Estado',s.archived?'Arquivada':sampleState(s.id)],['Observações',s.notes]]
          .map(x => labelValue(...x)).join('') + '</div>') +
      panel('Etiqueta da amostra','<div class="label-preview">' + O.qr('ESTRATO:A:' + s.code) + '<strong>' + E(s.code) +
        '</strong><small>' + E(s.material) + '</small></div>') + '</div>' +
      panel('Ensaios da amostra', trialTable(trials), s.archived?'':btn('Relatório da amostra','report-draft:' + id,'file','ghost small')) +
      (!s.archived && pending.length ? panel('Por iniciar', '<div class="settings-box">' + pending.map(p=>'<div class="actions">' +
        '<span>' + E(C.definitions[p.method]?.name || p.method) + '</span>' + btn('Abrir ficha','method-trial:' + p.method,'flask','ghost small') + '</div>').join('') + '</div>',
        btn('Criar rascunhos do plano','plan-start:' + id,'plus','ghost small')) : '') +
      panel('Histórico de emissão', reportTable(reports));
  }
  function trialTable(list) {
    return table(['Ensaio','Amostra','Técnico','Execução','Estado','Ações'], list.map(t => cells([
      recordLink('trial',t.id,C.definitions[t.method]?.name||t.method), E(record('samples',t.sample)?.code),
      E(record('accounts',t.technician)?.name), O.date(t.performed), flag(t.superseded?'Substituído':t.status), manageButton('trials',t.id),
    ])), empty('flask','Sem ensaios nesta lista'));
  }
  function trialsPage() {
    const contents = tabs('trials',[['list','Execução'],['catalog','Catálogo de métodos'],['lab5','Programa LAB_5'],['gama','Gamadensímetro'],['concrete','Betonagens']]);
    if(state.tab==='concrete') {
      const list=LabConcreteOutput.entries().filter(e=>match(e.fields.sheet,e.fields.class,e.fields.structure,e.fields.element,e.sample_code,e.project,e.status));
      return heading('Controlo de betonagens','Registe a betonagem, acompanhe as roturas e emita os boletins.',[
        btn('Rebentamentos','concrete-export:rupture','file'),btn('Conformidade','concrete-export:conformity','file'),
        btn('Resumo QASS','concrete-export:qass','file'),btn('Nova betonagem','method-trial:'+LabConcrete.method,'plus','primary'),
      ].join(''))+contents+filterBar('Filtrar por betonagem, classe, obra ou amostra…')+
        panel('Betonagens',table(['Betonagem','Amostra / obra','Classe e estrutura','Colheita','Roturas','Próxima data','Estado','Ações'],list.map(e=>{
          const tested=e.points.filter(p=>p.strength!=null).length;
          const next=e.points.filter(p=>p.strength==null && p.scheduled).map(p=>p.scheduled).sort()[0];
          return cells([recordLink('trial',e.id,e.fields.sheet||'Rascunho'),E([e.sample_code,e.project].filter(Boolean).join(' · ')),
            E([e.fields.class,e.fields.structure].filter(Boolean).join(' · ')),O.date(e.fields.collected),
            E(tested+' / '+e.points.length),next?flag(O.date(next),next<today()?'danger':'warning'):'—',
            flag(e.status),manageButton('trials',e.id)]);
        }),empty('flask','Sem betonagens registadas')));
    }
    if(state.tab==='gama') {
      const list=S.query('SELECT t.* FROM current_trials t JOIN samples s ON s.id=t.sample WHERE s.archived=0 AND t.method=? ORDER BY t.performed DESC,t.updated DESC',[O.gamaMethod])
        .filter(t=>{const f=JSON.parse(t.readings).fields;return match(f.sheet,f.location,f.layer,record('samples',t.sample)?.code,t.status);});
      return heading('Controlo de compactação','Folhas de campo Mod.002, pontos e resumo mensal.',
        btn('Resumo mensal','gama-month','file')+btn('Nova ficha','method-trial:'+O.gamaMethod,'plus','primary'))+contents+
        filterBar('Filtrar por folha, amostra ou local…')+
        panel('Folhas de campo',table(['Folha','Amostra','Local e camada','Data','Pontos','Estado','Ações'],list.map(t=>{
          const {fields,groups}=JSON.parse(t.readings);
          return cells([recordLink('trial',t.id,fields.sheet||'Rascunho'),E(record('samples',t.sample)?.code),E([fields.location,fields.layer].filter(Boolean).join(' · ')),
            O.date(t.performed),groups.points?.length || 0,flag(t.status),manageButton('trials',t.id)]);
        }),empty('flask','Sem fichas de gamadensímetro')));
    }
    if (state.tab === 'lab5') {
      const references = qualityDocs.filter(d=>match(d.code,d.title,d.standards,d.forms.join(' ')));
      const mapped = new Set(defs.filter(d=>d.quality).map(d=>d.quality.id));
      const list = references.map(d=>cells([
        '<strong>LAB-' + E(d.id) + '</strong><small class="cell-sub">Rev. ' + E(d.revision) + '</small>',
        E(d.title), E(d.standards || 'Procedimento interno'), E(d.forms.map(f=>'Mod. '+f).join(' · ') || '—'),
        flag(mapped.has(d.id)?'Ficha digital':'Referência documental',mapped.has(d.id)?'good':'muted'),
        openButton('lab5-doc',d.id,'Consultar'),
      ]));
      return heading('Programa Qualidade LAB_5',qualityDocs.length + ' procedimentos inventariados · ' + mapped.size + ' com ficha digital',
        btn('Exportar matriz','lab5-export','download')) + contents +
        filterBar('Pesquisar por código, norma, procedimento ou impresso…') +
        panel('Procedimentos de ensaio',table(['Código','Procedimento','Referência citada','Impressos','Cobertura',''],list,
          empty('search','Nenhum procedimento corresponde ao filtro')));
    }
    if (state.tab === 'catalog') {
      const cards = defs.filter(d => match(d.name,d.family,d.reference,d.source)).map(d => {
        const m = S.methodApproval(d.id);
        return '<section class="method-card panel"><span class="stat-icon ' + (d.family.startsWith('Mistura') ? 'violet' : 'teal') + '">' + ico('flask') +
          '</span><small>' + E(d.family + (d.quality ? ' · LAB-' + d.quality.id : ' · Modelo de origem')) +
          '</small><h3>' + E(d.name) + '</h3><p>' + E(m?.reference || d.reference) + '</p><div class="method-foot">' +
          flag(m ? 'Método aprovado' : 'Validação pendente', m ? 'good' : 'warning') + openButton('method',d.id,'Detalhes') + '</div></section>';
      }).join('');
      return heading('Ensaios', 'Métodos, procedimentos e cálculo de resultados.', btn('Novo ensaio','trial-new','plus','primary')) + contents +
        filterBar('Pesquisar métodos e referências…') + '<div class="method-grid">' + (cards || empty('search','Sem métodos para este filtro')) + '</div>';
    }
    const list = S.query('SELECT t.*,s.code sample_code FROM current_trials t JOIN samples s ON s.id=t.sample WHERE s.archived=0 ORDER BY t.updated DESC')
      .filter(t => match(C.definitions[t.method]?.name,t.status,t.sample_code,record('accounts',t.technician)?.name));
    return heading('Ensaios', 'Dados brutos, resultados automáticos e revisão técnica.', btn('Novo ensaio','trial-new','plus','primary')) +
      contents + filterBar('Filtrar por ensaio, amostra, técnico ou estado…') + panel('Registo de ensaios', trialTable(list));
  }
  function reportsPage() {
    const list = rows('reports','signed DESC').filter(r => match(r.code,r.kind,record('samples',r.sample)?.code));
    return heading('Relatórios', 'Boletins A4, fichas de ensaio e verificação local.',
      btn('Verificar QR','tracking','qr') + btn('Novo relatório','report-new','plus','primary')) +
      filterBar('Filtrar por documento ou amostra…') + panel('Documentos assinados', reportTable(list));
  }
  function reportTable(list) {
    return table(['Documento','Tipo','Amostra','Emissão','Responsável','Ações'], list.map(r => cells([
      recordLink('report',r.id,r.code), E(r.kind), E(record('samples',r.sample)?.code), O.date(r.signed),
      E(JSON.parse(r.snapshot).signer), manageButton('reports',r.id),
    ])), empty('file','Sem documentos emitidos','As emissões assinadas aparecem aqui.'));
  }
  function clientsPage() {
    const sections = tabs('clients',[['clients','Clientes'],['projects','Obras']]);
    if (state.tab === 'projects') {
      const list = rows('projects','name').filter(p=>archiveMatch(p)&&match(p.code,p.name,p.contract,record('clients',p.client)?.name));
      return heading('Obras','Contratos, limites e planos de ensaio.',archiveFilter()+(reviewer() ? btn('Nova obra','new:projects','plus','primary') : '')) +
        sections + filterBar('Filtrar por obra, contrato ou cliente…') + panel(state.archive?'Obras arquivadas':'Obras',table(['Código','Obra','Cliente','Contrato','Ações'],list.map(p=>cells([
          recordLink('project',p.id,p.code),E(p.name),E(record('clients',p.client)?.name),E(p.contract || '—'),manageButton('projects',p.id),
        ])),empty('file','Sem obras')));
    }
    const list = rows('clients','name').filter(c => archiveMatch(c)&&match(c.name,c.kind,c.tax,c.contact,c.email,c.phone,c.address));
    return heading('Clientes', 'Empresas, particulares e histórico de amostras.', archiveFilter()+btn('Novo cliente','new:clients','plus','primary')) +
      sections + filterBar('Filtrar por nome, contacto ou NIF…') +
      panel(state.archive?'Clientes arquivados':'Carteira de clientes', table(['Nome','Tipo','Contacto','NIF','Amostras','Ações'], list.map(c => cells([
        recordLink('client',c.id,c.name), E(c.kind), E(c.contact || c.email || c.phone || '—'), E(c.tax || '—'),
        S.one('SELECT COUNT(*) n FROM samples WHERE client=?',[c.id]).n, manageButton('clients',c.id),
      ])),empty('users','Sem clientes nesta lista')));
  }
  function equipmentPage() {
    const sections = tabs('equipment',[['inventory','Inventário'],['alerts','Alertas'],['locations','Locais']]);
    if (state.tab === 'locations') {
      const list = rows('locations','kind,name').filter(l=>match(l.name,l.kind));
      return heading('Locais de equipamento','Laboratórios e obras da empresa.',reviewer() ? btn('Novo local','new:locations','plus','primary') : '') +
        sections + filterBar('Filtrar locais…') + panel('Locais',table(['Tipo','Local','Equipamentos',''],list.map(l=>cells([
          E(l.kind),E(l.name),S.one('SELECT COUNT(*) n FROM equipment WHERE location=?',[l.id]).n,
          reviewer() ? btn('Editar','edit:locations:' + l.id,'edit','ghost small') : '',
        ])),empty('tool','Sem locais registados')));
    }
    const alerts = state.tab === 'alerts';
    const list = rows('equipment').filter(e => (alerts?!e.archived:archiveMatch(e)) && match(e.code,e.name,e.model,e.serial,e.status,locationName(e.location)));
    const inventory = list.map(e=>[e,S.equipmentChecks(e)]).filter(([e,checks])=>!alerts ||
      (e.status === 'Em serviço' && checks.some(check=>check.tone!=='good')));
    return heading('Equipamentos','Inventário, calibrações, verificações e certificados.',
      (alerts?'':archiveFilter())+(reviewer() ? btn('Novo equipamento','new:equipment','plus','primary') : '')) + sections +
      filterBar('Filtrar por local, código, nome ou série…') + panel(alerts ? 'Controlos a acompanhar' : state.archive?'Equipamentos arquivados':'Inventário',
      table(['Código','Equipamento','Local','Estado','Validades','Ações'],inventory.map(([e,checks])=>cells([
        recordLink('equipment',e.id,e.code), '<strong>' + E(e.name) + '</strong><small class="cell-sub">' + E(e.serial || e.model || '') + '</small>',
        E(locationName(e.location)),e.archived?flag('Arquivado'):flag(e.status,e.status === 'Em serviço' ? 'good' : 'warning'),
        checks.map(c=>'<small class="cell-sub">' + E(c.kind) + ' · ' + E(c.event?.due ? O.date(c.event.due) : '—') + '</small>' + flag(c.status,c.tone)).join(''),
        manageButton('equipment',e.id),
      ])),empty('tool',alerts ? 'Sem alertas nesta lista' : 'Sem equipamentos nesta lista')));
  }
  function trendSection() {
    const measurements = S.query(`SELECT t.method,t.performed,t.protocol,t.calculation,s.code FROM current_trials t JOIN samples s ON s.id=t.sample
      WHERE s.archived=0 AND t.status='Aprovado' ORDER BY t.performed,t.id`).flatMap(t => {
        const p = JSON.parse(t.protocol);
        return JSON.parse(t.calculation).results.filter(r => typeof r.value === 'number' && !r.replicate).map(r => ({
          key:JSON.stringify([t.method,r.id,p.version,p.engine,r.unit]), method:C.definitions[t.method].name, revision:p.version,
          date:t.performed, code:t.code, ...r,
        }));
      });
    if (!measurements.length) return panel('Tendências por métrica',empty('chart','Sem séries de ensaios aprovados'));
    const options = [...new Map(measurements.map(r=>[r.key,r])).values()].map(r=>[r.key,r.method + ' · ' + r.label + ' · rev. ' + r.revision]);
    const selected = options.some(o=>o[0]===trend) ? trend : options[0][0];
    const list = measurements.filter(r=>r.key===selected), values = list.map(r=>r.value).sort((a,b)=>a-b);
    const average = values.reduce((a,b)=>a+b,0)/values.length;
    const middle = Math.floor(values.length/2);
    const median = values.length % 2 ? values[middle] : (values[middle-1]+values[middle])/2;
    const sd = values.length > 1 ? Math.sqrt(values.reduce((a,b)=>a+(b-average)**2,0)/(values.length-1)) : null;
    const unit = list[0].unit || '';
    const data = [['Medições',values.length],['Média',O.fmt(average,3)+' '+unit],['Mediana',O.fmt(median,3)+' '+unit],
      ['Desvio padrão amostral',sd==null ? '—' : O.fmt(sd,3)+' '+unit],['Mínimo',O.fmt(values[0],3)+' '+unit],
      ['Máximo',O.fmt(values.at(-1),3)+' '+unit]];
    return panel('Tendências por métrica','<div class="settings-box">' +
      renderField({ ...select('trend','Série · método, métrica, versão e unidade',options,true) },selected) +
      O.plot({x:'Sequência cronológica',y:list[0].label+(unit?' ('+unit+')':''),series:[{name:'Medições aprovadas',
        points:list.map((r,i)=>[i+1,r.value])}]}) + '</div><div class="pairs">' +
      data.map(([k,v])=>labelValue(k,String(v))).join('') + '</div>' +
      table(['Sequência','Data','Amostra','Resultado','Avaliação'],list.map((r,i)=>cells([
        i+1,O.date(r.date),E(r.code),E(O.fmt(r.value,r.decimals)+' '+unit),flag(r.decision),
      ]))));
  }
  function qualityPage() {
    const is = state.tab || 'issues';
    const actions = is === 'issues' ? btn('Nova ocorrência','new:issues','plus','primary') : is === 'criteria' && reviewer() ?
      btn('Novo critério','new:specifications','plus','primary') : is === 'docs' && reviewer() ?
      btn('Novo documento','new:documents','plus','primary') : is === 'audit' ? btn('Verificar integridade','audit-check','quality') : '';
    let body;
    if (is === 'trends') {
      body = trendSection();
    } else if (is === 'criteria') {
      const list = rows('specifications').filter(r => match(r.metric,r.material,r.source,C.definitions[r.method]?.name));
      body = panel('Especificações e regras de decisão', table(['Método / métrica','Âmbito','Limites','Referência','Estado',''], list.map(r => cells([
        '<strong>' + E(C.definitions[r.method]?.name) + '</strong><small class="cell-sub">' + E(r.metric) + '</small>',
        E([r.client && record('clients',r.client)?.name,r.project_id && record('projects',r.project_id)?.name,r.material].filter(Boolean).join(' · ') || 'Geral'),
        E([r.min != null ? '≥ ' + O.fmt(r.min) : '',r.max != null ? '≤ ' + O.fmt(r.max) : ''].filter(Boolean).join(' · ')),
        E(r.source + ' · ' + r.revision),!LabMetrics.resolve(r.method,r.metric) ? flag('Métrica por rever','warning') :
          flag(r.active ? 'Ativo' : 'Inativo',r.active ? 'good' : 'muted'),
        reviewer() ? btn('Editar','edit:specifications:' + r.id,'edit','ghost small') : '',
      ])),empty('quality','Sem critérios configurados','Associe limites controlados a uma métrica do método.')));
    } else if (is === 'docs') {
      const list = rows('documents').filter(r => match(r.code,r.name,r.kind,r.revision));
      body = panel('Documentos controlados', table(['Código','Documento','Tipo','Revisão',''], list.map(r => cells([
        '<strong>' + E(r.code) + '</strong>', E(r.name), E(r.kind), E(r.revision), openButton('document',r.id),
      ])),empty('file','Sem documentos registados')));
    } else if (is === 'validation') {
      const established=new Map(S.query('SELECT id,updated FROM methods').map(row=>[row.id,row.updated]));
      const checks=new Map();
      const seen=new Set();
      for(const check of S.query(`SELECT v.method,v.engine,v.trial,v.metric,v.passed,t.protocol FROM method_checks v
        JOIN current_trials t ON t.id=v.trial WHERE t.status='Aprovado' ORDER BY v.checked DESC,v.id DESC`)) {
        if(check.engine!==C.definitions[check.method]?.version || JSON.parse(check.protocol).approval!==established.get(check.method)) continue;
        const key=JSON.stringify([check.trial,check.metric]);
        if(seen.has(key)) continue;
        seen.add(key);
        const total=checks.get(check.method)||{pass:0,fail:0};
        total[check.passed?'pass':'fail']++;
        checks.set(check.method,total);
      }
      const priority=d=>d.abge || d.id===O.gamaMethod || d.id===LabConcrete.method;
      const list=defs.filter(d=>match(d.name,d.id,d.reference,d.source))
        .sort((a,b)=>Number(Boolean(priority(b)))-Number(Boolean(priority(a))));
      body=panel('Homologação dos ensaios','<p class="settings-box form-help">Compare cada ensaio aprovado com um resultado independente na mesma unidade. Os totais mostram a última comparação por ensaio e métrica na versão em vigor.</p>'+
        table(['Método','Aprovação local','Dentro da tolerância','Fora da tolerância','Ações'],list.map(d=>{
          const approved=S.methodApproval(d.id), verification=approved && checks.get(d.id);
          return cells([recordLink('method',d.id,d.name)+'<small class="cell-sub">'+E(d.reference)+'</small>',
            flag(approved?'Versão '+approved.version:'Pendente',approved?'good':'warning'),E(verification?.pass??0),
            verification?.fail?flag(String(verification.fail),'danger'):'0',btn('Consultar','method:'+d.id,'arrow','ghost small record-button')]);
        }),empty('quality','Sem métodos para este filtro')));
    } else if (is === 'pdf-models') {
      const list=Object.entries(LabPdfForms.models).filter(([id,name])=>match(id,name));
      body=panel('Conferência dos impressos A4',table(['Impresso','Revisão','Estado','Ações'],list.map(([id,name])=>{
        const approval=S.pdfApproval(id);
        return cells([recordLink('pdf-model',id,name),E(LabPdfForms.revision),
          flag(approval?.accepted?'Aprovado':'Conferência pendente',approval?.accepted?'good':'warning'),
          btn('Ver conferência','pdf-model:'+id,'file','ghost small record-button')]);
      }),empty('file','Sem modelos para este filtro')));
    } else if (is === 'audit') {
      const list = S.query('SELECT a.*,u.name FROM audit a LEFT JOIN accounts u ON u.id=a.actor ORDER BY seq DESC LIMIT 250')
        .filter(r => match(r.entity,r.action,r.name,r.date));
      body = panel('Trilho de auditoria', table(['Data e hora','Conta','Entidade','Ação',''], list.map(r => cells([
        E(new Date(r.date).toLocaleString('pt-PT',{timeZone:'Africa/Luanda'})), E(r.name || 'Sistema'), E(auditLabel(r.entity)), E(r.action),
        openButton('audit',r.id,'Detalhes'),
      ])),empty('quality','Sem eventos para este filtro')));
    } else {
      const list = rows('issues').filter(r => match(r.code,r.name,r.severity,r.status,r.action));
      body = panel('Ocorrências e ações corretivas', table(['Código','Ocorrência','Severidade','Estado','Prazo',''], list.map(r => cells([
        '<strong>' + E(r.code) + '</strong>', E(r.name), flag(r.severity,r.severity === 'Alta' ? 'danger' : 'muted'),
        flag(r.status,r.status === 'Encerrada' ? 'good' : 'warning'), O.date(r.due), btn('Editar','edit:issues:' + r.id,'edit','ghost small'),
      ])),empty('quality','Sem ocorrências registadas')));
    }
    return heading('Qualidade','Ocorrências, documentação controlada e rastreabilidade ISO/IEC 17025.',actions) +
      tabs('quality',[['issues','Ocorrências'],['criteria','Limites'],['trends','Tendências'],['docs','Documentos'],['validation','Homologação'],['pdf-models','Modelos PDF'],['audit','Auditoria']]) +
      (is === 'trends' ? '' : filterBar('Filtrar registos…')) + body;
  }
  function auditLabel(t) {
    return ({ accounts:'Contas',clients:'Clientes',samples:'Amostras',equipment:'Equipamentos',equipment_events:'Calibração / manutenção',
      documents:'Documentos',methods:'Métodos',method_checks:'Comparações de referência','pdf-models':'Modelos PDF',
      specifications:'Limites de ensaio',trials:'Ensaios',reports:'Relatórios',issues:'Qualidade',backup:'Cópias',meta:'Configuração' })[t] || t;
  }
  function settingsPage() {
    const lab = S.settings();
    const accounts = rows('accounts','name').map(S.publicAccount);
    const lastBackup = backupStatus();
    return heading('Configurações','Identidade do laboratório, contas e cópias de segurança.') +
      '<div class="detail-grid">' + panel('Identidade do laboratório','<div class="pairs">' + labelValue('Laboratório',lab.name) +
      labelValue('Endereço',lab.address) + labelValue('Contacto',lab.contact) + labelValue('Logotipo',lab.logo ? 'Configurado' : 'Identidade Estrato') + '</div>',
      admin() ? btn('Editar','lab-edit','edit','ghost small') : '') +
      panel('Cópias de segurança','<div class="settings-box"><p>Cópia local diária na primeira gravação, cifrada para este dispositivo.</p>' +
        '<p>' + E(lastBackup.copy) + '</p>' +
        '<p>Guarde a cópia portátil fora deste equipamento. Verificar uma cópia mantém a base atual aberta.</p><div class="actions">' +
        (admin() ? btn('Exportar cópia','backup','download') + btn('Verificar ficheiro','backup-check','quality')+
          btn('Restaurar','restore','clock','ghost') : '') + '</div></div>') + '</div>' +
      (admin() ? panel('Contas e perfis',table(['Nome','Utilizador','Cargo','Perfil','Estado',''],accounts.map(x => cells([
        '<strong>' + E(x.name) + '</strong>', E(x.login), E(x.title || '—'), E(x.role), flag(x.active ? 'Ativo' : 'Inativo', x.active ? 'good' : 'muted'),
        btn('Editar','account:' + x.id,'edit','ghost small'),
      ]))),btn('Nova conta','account','plus','ghost small')) : '') +
      panel('Exportação de atividade','<div class="settings-box"><p>Guarde o inventário de amostras, ensaios e decisões num ficheiro Excel.</p>' +
        btn('Exportar mapa Excel','activity-xlsx','download') + '</div>');
  }
  function renderPage() {
    document.getElementById('main').innerHTML = ({ dashboard, samples:samplesPage, trials:trialsPage, clients:clientsPage,
      equipment:equipmentPage, reports:reportsPage, quality:qualityPage, company:companyPage, settings:settingsPage })[state.page]();
  }
  function navigate(page, selected = '', tab = '') {
    state = { page, selected, tab, filter: '', menu: false };
    shell();
    window.scrollTo(0,0);
  }
  function renderField(spec, current, wide = false) {
    const { id, label } = spec;
    const value = current ?? spec.default ?? '';
    const required = spec.required ? ' required' : '';
    const attrs = ' name="' + E(id) + '"' + required + (spec.readonly ? ' readonly' : '');
    const type = spec.type || 'text';
    let input;
    if (type === 'select') {
      input = '<select' + attrs + '><option value="">Selecionar…</option>' + spec.options.map(opt => {
        const [key, name] = Array.isArray(opt) ? opt : [opt,opt];
        return '<option value="' + E(key) + '"' + (String(value) === String(key) ? ' selected' : '') + '>' + E(name) + '</option>';
      }).join('') + '</select>';
    } else if (type === 'textarea') input = '<textarea rows="3"' + attrs + '>' + E(value) + '</textarea>';
    else if (type === 'checkbox') return '<label class="checkbox wide"><input type="checkbox"' + attrs + (value ? ' checked' : '') + '> ' + E(label) + '</label>';
    else input = '<input type="' + E(type === 'decimal' ? 'text' : type) + '"' + attrs +
      (type !== 'file' ? ' value="' + E(value) + '"' : '') + (type === 'decimal' ? ' inputmode="decimal"' : '') +
      (spec.minLength ? ' minlength="' + spec.minLength + '"' : '') + (spec.accept ? ' accept="' + E(spec.accept) + '"' : '') +
      (spec.autocomplete ? ' autocomplete="' + E(spec.autocomplete) + '"' : '') + (type === 'text' || type === 'email' || type === 'tel' ? ' maxlength="300"' : '') + '>';
    return '<label class="field' + (wide || spec.wide || type === 'textarea' ? ' wide' : '') + '"><span>' + E(label) +
      (spec.unit ? ' <small>' + E(spec.unit) + '</small>' : '') + (spec.required ? '<b> *</b>' : '') + '</span>' + input + '</label>';
  }
  function fields(list, data, wide = false) { return list.map(s => renderField(s,data?.[s.id],wide)).join(''); }
  function formData(form) {
    const data = {};
    for (const [k,v] of new FormData(form)) data[k] = typeof v === 'string' ? v.trim() : v;
    for (const x of form.querySelectorAll('input[type=checkbox]')) data[x.name] = x.checked;
    for (const x of form.querySelectorAll('input[type=password]')) data[x.name] = x.value;
    return data;
  }
  function show(title, content, mode = '', cleanup = null) {
    if (dialog.open) {
      const previous = afterClose;
      afterClose = null;
      if (previous) previous();
    }
    modalAction = null;
    afterClose = cleanup;
    dialog.className = mode;
    dialog.setAttribute('aria-labelledby','dialog-title');
    dialog.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + E(title) + '</h2><button type="button" class="icon-btn" data-action="close" aria-label="Fechar">' +
      ico('close') + '</button></div><div class="dialog-body">' + content + '</div>';
    if (!dialog.open) dialog.showModal();
    dialog.querySelector('.dialog-body').scrollTop = 0;
  }
  function modalForm(title, list, data, work, opts = {}) {
    show(title,'<form id="modal-form" class="form-grid">' + (opts.pre || '') + fields(list,data) + (opts.after || '') +
      '<div class="form-error wide" role="alert"></div><div class="dialog-actions wide">' + btn('Cancelar','close',null,'ghost') +
      '<button type="submit" class="btn ' + (opts.danger?'destructive':'primary') + '">' + E(opts.submit || 'Guardar') + '</button></div></form>',opts.mode || '');
    modalAction = work;
  }
  const file = (id, label, accept) => ({ id, label, accept, type:'file', wide:true });
  async function contents(value, limit = 3 * 1024 * 1024) {
    if (!value?.size) return null;
    if (value.size > limit) throw new Error('O ficheiro ultrapassa o limite de ' + Math.round(limit / 1024 / 1024) + ' MB.');
    return new Uint8Array(await value.arrayBuffer());
  }
  async function attachment(value, previous) {
    const content = await contents(value);
    if (!content) return previous || '';
    return JSON.stringify({ name:value.name, mime:value.type || 'application/octet-stream', content:S.b64(content) });
  }
  const tx = (id,label,req) => text(id,label,req,'textarea');
  const dt = (id,label,req) => text(id,label,req,'date');
  function identity(table,row) {
    if(table==='trials') return [record('samples',row.sample)?.code,C.definitions[row.method]?.name||row.method,O.date(row.performed)].filter(Boolean).join(' · ');
    return [...new Set([row.code,row.name].filter(Boolean))].join(' · ');
  }
  function lifecycleMenu(table,id) {
    const kind=recordKinds[table], row=kind&&record(table,id);
    if(!row) throw new Error('O registo já não existe.');
    const actions=table==='reports'?null:S.recordActions(table,id);
    const buttons=[btn('Abrir '+kind[0].toLowerCase(),kind[1]+':'+id,'arrow')];
    if(table==='reports') {
      if(reviewer() && !record('samples',row.sample)?.archived && !S.one('SELECT id FROM reports WHERE replaces=?',[id])) {
        buttons.push(btn('Retificar relatório','report-correct:'+id,'edit'));
      }
    } else {
      if(actions.edit) buttons.push(btn(table==='trials'?'Editar leituras':'Editar '+kind[0].toLowerCase(),
        table==='trials'?'trial-edit:'+id:'edit:'+table+':'+id,'edit'));
      if(actions.review) buttons.push(btn('Devolver à execução','return-trial:'+id,'arrow'));
      if(actions.correct && !actions.successor) buttons.push(btn('Iniciar correção','trial-correct:'+id,'edit'));
      if(actions.successor) buttons.push(btn('Abrir correção','trial:'+actions.successor.id,'arrow'));
      if(actions.archive) buttons.push(btn('Arquivar','record-archive:'+table+':'+id,'archive'));
      if(actions.restore) buttons.push(btn('Reativar','record-restore:'+table+':'+id,'archive'));
      if(actions.remove) buttons.push(btn(table==='trials'?'Eliminar rascunho':'Eliminar '+kind[0].toLowerCase(),
        'record-remove:'+table+':'+id,'trash','destructive'));
    }
    show('Ações · '+kind[0],'<p class="record-identity">'+E(identity(table,row))+'</p>'+
      (actions?.links.length && table!=='trials' ? '<p class="form-help">Registos associados · '+E(actions.links.map(x=>x.label+' '+x.count).join(' · '))+'</p>':'')+
      '<div class="record-action-list">'+buttons.join('')+'</div>','record-dialog');
  }
  function confirmLifecycle(action,table,id) {
    const kind=recordKinds[table], row=kind&&record(table,id);
    if(!row) throw new Error('O registo já não existe.');
    const allowed=S.recordActions(table,id);
    if(!allowed[action]) throw new Error('A ação está indisponível para este registo.');
    const labels={
      remove:['Eliminar','A eliminação é definitiva. O motivo ficará registado na auditoria.','Registo eliminado.'],
      archive:['Arquivar','O registo ficará disponível em Ver arquivados e pode ser reativado.','Registo arquivado.'],
      restore:['Reativar','O registo voltará a aparecer nas listas ativas.','Registo reativado.'],
    };
    const [label,description,done]=labels[action];
    modalForm(label+' '+kind[0].toLowerCase(),[tx('reason','Motivo',true)],{},async v=>{
      await S.changeRecord(table,id,action,v.reason);
      if(table==='trials') { clearTimeout(autosaveTimers.get(id)); autosaveTimers.delete(id); }
      dialog.close();
      if(table==='samples' && state.selected===id) navigate('samples');
      else renderPage();
      message(done);
    },{pre:'<div class="wide"><p class="record-identity">'+E(identity(table,row))+'</p><p class="form-help">'+E(description)+'</p></div>',
      submit:label,danger:action==='remove'});
  }
  const companyImages = [['logo','Logótipo'],['signatureImage','Imagem da assinatura'],['stamp','Carimbo institucional']];
  const companyFields = [
    text('name','Nome da empresa',true),text('nif','NIF'),text('address','Endereço'),text('city','Cidade'),
    text('province','Província'),text('country','País'),text('phone','Telefone',false,'tel'),text('mobile','Telemóvel',false,'tel'),
    text('email','E-mail',false,'email'),text('website','Website'),text('technicalLead','Responsável técnico'),
    text('technicalTitle','Cargo do responsável técnico'),text('license','Número da licença'),text('laboratoryNumber','Número do laboratório'),
  ];
  function companyPreview(lab) {
    return '<div class="institution-preview"><div class="institution-brand"><div><strong>' + E(lab.name) + '</strong><p>' +
      E(O.companyAddress(lab)) + '</p><p>' + E(O.companyContacts(lab)) + '</p><p>' + E(O.companyRegistry(lab)) +
      '</p></div>' + (O.asset(lab.logo) ? '<img alt="Logótipo" src="' + E(lab.logo) + '">' : '') +
      '</div><div class="institution-sign"><div>' + (O.asset(lab.signatureImage) ? '<img alt="Assinatura" src="' + E(lab.signatureImage) + '">' : '') +
      '<strong>' + E(lab.technicalLead || 'Responsável técnico') + '</strong><p>' + E(lab.technicalTitle) + '</p></div>' +
      (O.asset(lab.stamp) ? '<img alt="Carimbo" src="' + E(lab.stamp) + '">' : '') + '</div></div>';
  }
  function companyPage() {
    const lab=S.settings();
    return heading('Empresa','Identificação institucional dos boletins e fichas A4.') + '<div class="detail-grid">' +
      (admin() ? panel('Dados da empresa','<form id="company-form" class="form-grid company-form">' + fields(companyFields,lab) +
        companyImages.map(([id,label])=>'<div class="company-upload wide">' +
          renderField(file(id,label + ' · PNG ou JPEG até 1 MB','image/png,image/jpeg'),'') +
          renderField(text('clear.'+id,'Remover ' + label.toLowerCase(),false,'checkbox'),false) + '</div>').join('') +
        '<div class="form-error wide" role="alert"></div><div class="actions wide"><button type="submit" class="btn primary">Guardar agora</button>' +
        '<span class="form-help" id="company-status" role="status">Gravação automática</span></div></form>') :
        panel('Dados da empresa',companyPreview(lab))) +
      (admin() ? panel('Pré-visualização','<div id="company-preview">' + companyPreview(lab) + '</div>') : '') + '</div>';
  }
  let companyTimer, companyEdit = 0;
  async function companyInput(form, immediate=false) {
    clearTimeout(companyTimer);
    const generation=++companyEdit, status=form.querySelector('#company-status'), error=form.querySelector('.form-error');
    error.textContent='';
    try {
      const values=formData(form), previous=S.settings();
      const lab=Object.fromEntries(companyFields.map(x=>[x.id,values[x.id]||'']));
      for(const [id,label] of companyImages) {
        const image=values[id];
        if(image?.size) {
          if(!['image/png','image/jpeg'].includes(image.type)) throw new Error(label + ' deve ser PNG ou JPEG.');
          const bytes=await contents(image,1024*1024);
          const pixels=await createImageBitmap(image);
          const tooLarge= pixels.width>5000 || pixels.height>5000;
          pixels.close();
          if(tooLarge) throw new Error(label + ' excede as dimensões permitidas.');
          lab[id]='data:'+image.type+';base64,'+S.b64(bytes);
        } else lab[id]=values['clear.'+id] ? '' : previous[id] || '';
      }
      if(generation!==companyEdit) return;
      const preview=document.getElementById('company-preview');
      if(preview) preview.innerHTML=companyPreview(lab);
      if(!form.checkValidity()) { status.textContent='Complete os campos obrigatórios'; return; }
      status.textContent='A guardar…';
      const save=async()=>{
        if(generation!==companyEdit || !admin()) return;
        try { await S.settingsSave(lab); if(generation===companyEdit) status.textContent='Dados guardados'; }
        catch(e){if(generation===companyEdit) error.textContent=e.message;}
      };
      if(immediate) await save(); else companyTimer=setTimeout(save,500);
    } catch(e){if(generation===companyEdit) error.textContent=e.message;}
  }
  const isAbge = sample => ['tout-venant','tout venant','abge'].includes(normalize(sample?.material).trim());
  function showAbge(sampleId) {
    const s=record('samples',sampleId), info=S.abgeInfo(sampleId);
    if(!isAbge(s)) throw new Error('Dados S. está disponível para amostras Tout-venant.');
    const trials=S.query("SELECT * FROM current_trials WHERE sample=? AND method LIKE 'abge-%' ORDER BY updated DESC",[sampleId]);
    const tableRows=LabAbge.methods.map(id=>{
      const d=C.definitions[id], trial=trials.find(t=>t.method===id);
      const calculation=trial ? JSON.parse(trial.calculation) : null;
      return cells([E(d.abge.sheet),'<strong>' + E(d.name) + '</strong>',
        trial ? flag(trial.status) : flag('Por iniciar'),calculation?.results.length ?
          E(calculation.results.slice(0,2).map(r=>O.fmt(r.value,r.decimals)+' '+r.unit).join(' · ')) : '—',
        s.archived?(trial?openButton('trial',trial.id):''):btn(trial?'Abrir':'Lançar','abge-trial:'+sampleId+':'+id,'arrow','ghost small')]);
    });
    show('Dados S. · ' + s.code,'<div class="pairs">' +
      [['Cliente',record('clients',s.client)?.name],['Obra',s.project],['Origem',s.origin],['Material',s.material],
        ['Aplicação',info.application],['Faixa',info.lane],['Dist. ao eixo',info.offset],['Profundidade',info.depth]].map(x=>labelValue(...x)).join('') +
      '</div><div class="actions modal-section">'+(!s.archived?btn('Identificação e classificação','abge-info:'+sampleId,'edit')+
      btn('Resumo e relatório','report-draft:'+sampleId,'file'):'') + btn('Ficha de identificação','abge-ident:'+sampleId,'file')+'</div>' +
      table(['Folha','Ensaio','Estado','Resultados',''],tableRows,''),'large');
  }
  function abgeInfoDialog(sample) {
    modalForm('Identificação ABGE',[text('lane','Faixa'),text('offset','Distância ao eixo (m)',false,'decimal'),
      text('depth','Profundidade (m)',false,'decimal'),select('application','Aplicação',['Base','Sub-Base','Sub-Leito','Aterro','Caracterização']),
      text('plant','Central'),text('roadClass','Classe rodoviária · LNEC E 240'),text('pavement','Comportamento sob o pavimento'),
      text('unified','Classe unificada · ASTM D2487'),text('satcc','Classe SATCC · TRH 4 / TRH 14')],
      S.abgeInfo(sample),async values=>{await S.saveAbgeInfo(sample,values);showAbge(sample);});
  }
  function openAbgeTrial(sample,method) {
    const sampleRow=record('samples',sample);
    if(!isAbge(sampleRow) || sampleRow.archived || !C.definitions[method]?.abge) throw new Error('Ficha ABGE indisponível.');
    const saved=S.one('SELECT * FROM current_trials WHERE sample=? AND method=? ORDER BY updated DESC LIMIT 1',[sample,method]);
    if(saved && (saved.status!=='Rascunho' || (!reviewer() && saved.technician!==S.actor().id))) { trialDetail(saved.id); return; }
    const source={};
    for(const row of S.query("SELECT method,readings,calculation FROM current_trials WHERE sample=? AND method LIKE 'abge-%' ORDER BY updated DESC",[sample])) {
      if(!source[row.method]) source[row.method]={...JSON.parse(row.calculation),readings:JSON.parse(row.readings)};
    }
    trialDraft=saved ? {...saved,readings:JSON.parse(saved.readings)} :
      {id:crypto.randomUUID(),sample,method,performed:today(),technician:S.actor().id,readings:S.blankReadings(C.definitions[method])};
    trialDraft.readings=LabAbge.linked(method,trialDraft.readings,source);
    trialEditor();
  }
  function editor(tableName,id,context) {
    const existing = id ? record(tableName,id) : {};
    if(id && (!existing || existing.archived)) throw new Error('Selecione um registo ativo para edição.');
    const f = {
      clients: ['Cliente',[text('name','Nome / firma',true),select('kind','Tipo',['Empresa','Particular'],true),
        text('tax','NIF'),text('contact','Pessoa de contacto'),text('phone','Telefone',false,'tel'),text('email','Email',false,'email'),
        tx('address','Endereço'),tx('notes','Observações')],{kind:'Empresa'}],
      projects: ['Obra',[text('code','Código (automático se vazio)'),text('name','Nome da obra',true),
        select('client','Cliente',clientOptions(existing.client),true),text('contract','Contrato / especificação')],{client:context}],
      work_plan: ['Ensaio do plano',[select('project_id','Obra',projectOptions(),true),select('material','Material',material,true),
        select('method','Método',methods(),true),text('active','Incluir nas próximas receções',false,'checkbox')],
        {project_id:context,active:true}],
      samples: ['Amostra',[{...text('code','Código (automático se vazio)'),readonly:Boolean(id)},select('client','Cliente',clientOptions(existing.client),true),
        select('material','Material',material,true),select('technician','Responsável',accountOptions(),true),text('origin','Origem / local de colheita'),
        select('project_id','Obra cadastrada',projectOptions(existing.client || context,existing.project_id)),text('project','Designação livre da obra'),
        dt('received','Data de receção',true),dt('collected','Data de colheita'),dt('due','Prazo de entrega'),tx('description','Descrição'),tx('notes','Observações')],
        {received:today(),technician:S.actor().id,client:context}],
      locations: ['Local de equipamento',[text('name','Nome do local',true),select('kind','Tipo',['Laboratório','Obra'],true)],{kind:'Laboratório'}],
      equipment: ['Equipamento',[text('code','Código (automático se vazio)'),text('name','Nome',true),text('model','Marca / modelo'),text('serial','Número de série'),
        select('location','Local',rows('locations','kind,name').map(l=>[l.id,l.kind + ' · ' + l.name])),
        select('status','Estado',['Em serviço','Fora de serviço','Em manutenção'],true),
        select('controls','Controlos previstos',['Ambas','Calibração','Verificação','Nenhuma'],true),
        text('alert_days','Antecedência do aviso em dias',true,'number'),tx('notes','Observações')],{status:'Em serviço',controls:'Ambas',alert_days:30}],
      equipment_events: ['Evento de equipamento',[select('equipment','Equipamento',eqOptions(),true),select('kind','Tipo',['Calibração','Manutenção','Verificação'],true),
        dt('date','Data',true),dt('due','Válido até / próxima intervenção'),text('reference','Certificado ou registo'),
        select('decision','Validação',['Pendente','Aprovada','Reprovada']),tx('notes','Observações'),
        file('file','Certificado / anexo até 3 MB','.pdf,.png,.jpg,.jpeg')],{equipment:context,kind:'Calibração',date:today(),decision:'Pendente'}],
      documents: ['Documento controlado',[text('code','Código (automático se vazio)'),text('name','Título',true),
        select('kind','Tipo',['Procedimento','Norma','Certificado','Instrução','Outro'],true),text('revision','Revisão',true),
        tx('notes','Resumo e alterações'),file('file','Ficheiro até 3 MB','.pdf,.png,.jpg,.jpeg,.xlsx,.docx')],{kind:'Procedimento'}],
      issues: ['Ocorrência',[text('code','Código (automático se vazio)'),text('name','Descrição breve',true),select('sample','Amostra',sampleOptions(existing.sample)),
        select('severity','Severidade',['Baixa','Média','Alta'],true),select('status','Estado',['Aberta','Em tratamento','Encerrada'],true),
        select('owner','Responsável',accountOptions()),dt('due','Prazo'),tx('action','Causa, ação corretiva e evidência')],
        {sample:context,status:'Aberta',severity:'Média',owner:S.actor().id}],
      specifications: ['Critério de conformidade',[select('method','Método',methods(),true),select('metric','Métrica e unidade',[],true),
        text('metricCustom','Código da malha ou da linha'),select('client','Cliente (opcional)',clientOptions(existing.client)),
        select('project_id','Obra (opcional)',projectOptions(existing.client || context?.client,existing.project_id)),select('material','Material (opcional)',material),
        text('min','Limite inferior',false,'decimal'),text('max','Limite superior',false,'decimal'),
        select('rule','Regra de decisão',[['simple','Aceitação simples'],['guard','Intervalo protegido por incerteza']],true),
        text('uncertainty','Incerteza expandida (unidade da métrica)',false,'decimal'),
        text('source','Fonte contratual ou normativa',true),text('revision','Revisão da fonte',true),
        text('active','Ativar critério',false,'checkbox')],{method:context,rule:'simple',active:true}],
    }[tableName];
    if (!f) return;
    if (tableName === 'samples' && !clientOptions(existing.client).length) {
      show('Registar amostra',empty('users','Associe um cliente à amostra','Crie o primeiro cliente para continuar.',btn('Novo cliente','new:clients','plus','primary')));
      return;
    }
    modalForm(f[0],f[1],{...f[2],...existing},async value => {
      if (tableName === 'equipment_events' || tableName === 'documents') value.file = await attachment(value.file,existing.file);
      if (tableName === 'specifications' && value.metric === 'sieve') value.metric = value.metricCustom?.toLowerCase().replace(',','.');
      for (const key of Object.keys(value)) if (value[key] === '') value[key] = null;
      const saved = await S.save(tableName,{...value,id:id || undefined});
      dialog.close();
      message('Registo guardado.');
      if (tableName === 'samples') navigate('samples',saved);
      else if (tableName === 'equipment_events') { navigate('equipment'); equipmentDetail(value.equipment); }
      else if (tableName === 'clients') navigate('clients');
      else if (tableName === 'equipment') navigate('equipment');
      else if (tableName === 'locations') navigate('equipment','','locations');
      else if (tableName === 'projects' || tableName === 'work_plan') {
        navigate('clients','','projects');
        projectDetail(tableName === 'projects' ? saved : value.project_id);
      }
      else navigate('quality','',tableName === 'documents' ? 'docs' : tableName === 'specifications' ? 'criteria' : 'issues');
    });
    const form = dialog.querySelector('#modal-form');
    const project = form.elements.namedItem('project_id'), client = form.elements.namedItem('client');
    if (project && client) {
      const refreshProjects = () => {
        const chosen = project.value;
        project.replaceChildren(new Option('Selecionar…',''), ...projectOptions(client.value,existing.project_id).map(([id,label])=>new Option(label,id)));
        if (Array.from(project.options).some(option=>option.value===chosen)) project.value = chosen;
      };
      client.addEventListener('input',refreshProjects);
      client.addEventListener('change',refreshProjects);
    }
    if (tableName === 'specifications') {
      const method = form.elements.namedItem('method'), picker = form.elements.namedItem('metric');
      const custom = form.elements.namedItem('metricCustom');
      const showCustom = () => {
        custom.closest('label').hidden = picker.value !== 'sieve';
        custom.required = picker.value === 'sieve';
      };
      const refreshMetrics = (chosen = picker.value) => {
        const entries = LabMetrics.options(method.value);
        picker.replaceChildren(new Option('Selecionar…',''), ...entries.map(([code,label,unit])=>
          new Option(label + (unit ? ' · ' + unit : '') + ' (' + code + ')',code)));
        if (LabMetrics.hasCustom(method.value)) picker.add(new Option('Outra malha ou linha','sieve'));
        if (entries.some(([code])=>code===chosen)) picker.value = chosen;
        else if (LabMetrics.resolve(method.value,chosen)) { picker.value = 'sieve'; custom.value = chosen; }
        showCustom();
      };
      method.addEventListener('input',()=>refreshMetrics());
      method.addEventListener('change',()=>refreshMetrics());
      picker.addEventListener('change',showCustom);
      refreshMetrics(existing.metric);
    }
  }
  function clientDetail(id) {
    const r = record('clients',id);
    const list = S.query('SELECT * FROM samples WHERE client=? ORDER BY received DESC',[id]);
    show(r.name,'<div class="pairs">' + [['Tipo',r.kind],['NIF',r.tax],['Contacto',r.contact],['Email',r.email],['Telefone',r.phone],
      ['Endereço',r.address],['Observações',r.notes]].map(x=>labelValue(...x)).join('') + '</div><div class="actions modal-section">' +
      manageButton('clients',id)+(r.archived?flag('Arquivado'):btn('Editar cliente','edit:clients:' + id,'edit') +
      btn('Nova amostra','new:samples:' + id,'plus','primary')) + '</div><h3>Amostras</h3>' +
      table(['Código','Material','Cliente','Receção','Estado',''],sampleRows(list),empty('sample','Sem amostras associadas')),'large');
  }
  function equipmentDetail(id) {
    const r = record('equipment',id);
    const list = S.query('SELECT * FROM equipment_events WHERE equipment=? ORDER BY date DESC,updated DESC',[id]);
    show(r.code + ' · ' + r.name,'<div class="pairs">' + [['Local',locationName(r.location)],['Marca/modelo',r.model],['Série',r.serial],
      ['Estado',r.status],['Antecedência do aviso',r.alert_days + ' dias'],['Observações',r.notes]]
      .map(x=>labelValue(...x)).join('') + '</div><div class="actions modal-section">' + manageButton('equipment',id)+(r.archived?flag('Arquivado'):'')+
      (reviewer() && !r.archived ? btn('Editar','edit:equipment:' + id,'edit') +
      btn('Adicionar evento','new:equipment_events:' + id,'plus','primary') : '') + '</div><div class="pairs">' +
      S.equipmentChecks(r).map(c=>labelValue(c.kind,c.status + (c.event?.due ? ' · ' + O.date(c.event.due) : ''))).join('') + '</div><h3>Histórico</h3>' +
      table(['Tipo','Data','Validade','Certificado','Validação',''],list.map(e=>cells([E(e.kind),O.date(e.date),O.date(e.due),E(e.reference || '—'),
        E([e.decision,e.validator && record('accounts',e.validator)?.name].filter(Boolean).join(' · ') || '—'),
        (e.file ? btn('Ficheiro','attachment:equipment_events:' + e.id,'download','ghost small') : '') +
        (reviewer() && !r.archived ? btn('Editar','edit:equipment_events:' + e.id,'edit','ghost small') : '')])),empty('tool','Sem calibrações ou manutenções')),'large');
  }
  function projectDetail(id) {
    const project = record('projects',id);
    const plan = S.query('SELECT * FROM work_plan WHERE project_id=? ORDER BY material,method',[id]);
    show(project.code + ' · ' + project.name,'<div class="pairs">' + labelValue('Cliente',record('clients',project.client)?.name) +
      labelValue('Contrato',project.contract) + '</div><div class="actions modal-section">' +
      manageButton('projects',id)+(project.archived?flag('Arquivada'):'')+
      (reviewer() && !project.archived ? btn('Editar obra','edit:projects:' + id,'edit') + btn('Adicionar ao plano','new:work_plan:' + id,'plus','primary') : '') +
      '</div><h3>Plano por material</h3>' + table(['Material','Método','Estado',''],plan.map(p=>cells([
        E(p.material),E(C.definitions[p.method]?.name),flag(p.active ? 'Ativo' : 'Inativo'),
        reviewer() && !project.archived ? btn('Editar','edit:work_plan:' + p.id,'edit','ghost small') : '',
      ])),empty('flask','Sem ensaios planeados')),'large');
  }
  function methodDetail(id) {
    const d = C.definitions[id], m = S.methodApproval(id);
    const q = d.quality;
    const checks = S.query(`SELECT v.*,s.code,t.status,t.protocol,a.name reviewer_name FROM method_checks v
      JOIN trials t ON t.id=v.trial JOIN samples s ON s.id=t.sample JOIN accounts a ON a.id=v.reviewer
      WHERE v.method=? ORDER BY v.checked DESC,v.id DESC LIMIT 20`,[id]);
    const current=v=>v.status==='Aprovado' && v.engine===d.version && S.latestTrial(v.trial)===v.trial && !!m &&
      JSON.parse(v.protocol).approval===m.updated;
    show(d.name,'<div class="pairs">' + labelValue(q ? 'Procedimento LAB_5' : 'Origem no modelo',q?.code || d.source) +
      labelValue(q ? 'Referência normativa associada' : 'Referência do modelo',d.reference) +
      (q ? labelValue('Revisão do PO',q.revision + ' · ' + O.date(q.published)) + labelValue('Impresso de referência',q.form) +
        labelValue('Localização do cálculo',q.pages) : '') +
      labelValue('Motor de cálculo',d.version) + labelValue('Revisão aprovada',m?.version) + '</div><div class="method-sheet"><h3>Procedimento</h3><p>' +
      E(m?.procedure || d.procedure) + '</p><h3>Cálculo</h3><p>' + E(d.formula) + '</p>' +
      (q?.note ? '<p class="inline-alert">' + E(q.note) + '</p>' : '') +
      (m ? '<h3>Evidência</h3><p>' + E(m.evidence) + '</p>' : '<p class="inline-alert">Validação pendente nesta instalação.</p>') +
      '<p class="form-help">Para homologar a revisão, registe comparações com leituras reais, incluindo resultados próximos do limite. Indique a fonte e a edição da norma na evidência.</p></div><div class="actions">' +
      (reviewer() ? btn(m ? 'Atualizar aprovação' : 'Aprovar versão','approve-method:' + id,'quality','primary') +
      btn('Adicionar limite','new:specifications:' + id,'plus') : '') +
      (q ? btn('Procedimento de origem','lab5-doc:' + q.id,'file') : '') + btn('Abrir ensaio','method-trial:' + id,'flask') +
      '</div><h3>Comparações com referência</h3>' + table(['Amostra','Métrica','Medido / referência','Tolerância','Fonte e revisão','Estado'],
        checks.map(v=>cells([E(v.code),E(v.label),E(O.fmt(v.measured,6) + ' / ' + O.fmt(v.expected,6) + ' ' + v.unit),
          E(O.fmt(v.tolerance,6)+' '+v.unit),E(v.reference+' · '+v.reviewer_name+' · '+O.date(v.checked.slice(0,10))+' · motor '+v.engine),
          flag(v.passed?'Dentro da tolerância':'Fora da tolerância',v.passed?'good':'danger')+
            (current(v)?'':'<small class="cell-sub">Comparação histórica</small>')])),
        empty('quality','Sem comparações registadas','Abra um ensaio aprovado para comparar um resultado.')),'large');
  }
  function pdfModelDetail(id) {
    const name=LabPdfForms.models[id];
    if(!Object.hasOwn(LabPdfForms.models,id)) return;
    const approval=S.pdfApproval(id);
    show(name,'<div class="pairs">'+labelValue('Revisão do impresso',LabPdfForms.revision)+
      labelValue('Conferência',approval?.accepted?'Aprovado':'Pendente')+labelValue('Revisto por',approval?.reviewer)+
      labelValue('Data',approval?O.date(approval.date.slice(0,10)):'')+'</div>'+
      (approval?'<p class="record-note">'+E(approval.evidence)+'</p>':'')+
      '<p class="form-help">Compare o PDF com o anexo, imprima em A4 a 100% e verifique cabeçalho, tabelas, rodapé, assinaturas e paginação.</p>'+
      (reviewer()?'<div class="actions">'+btn('Registar aprovação','pdf-model-review:'+id,'quality','primary')+
        (approval?.accepted?btn('Revogar aprovação','pdf-model-review:'+id+':revoke','archive','ghost'):'')+'</div>':''));
  }
  function pdfModelReview(id,accepted) {
    if(!reviewer() || !Object.hasOwn(LabPdfForms.models,id)) return;
    modalForm(accepted?'Aprovar impresso A4':'Revogar aprovação do impresso',[
      tx('evidence',accepted?'Identificação da prova e resultado da conferência':'Motivo da revogação',true),
      ...(accepted?[text('confirmed','Conferi a prova em A4 com o impresso de referência',true,'checkbox')]:[]),
    ],{},async v=>{
      if(accepted && !v.confirmed) throw new Error('Confirme a conferência da prova A4.');
      await S.reviewPdfModel(id,{accepted,evidence:v.evidence});
      shell();pdfModelDetail(id);message(accepted?'Aprovação registada.':'Aprovação revogada.');
    },{pre:'<p class="form-help wide">'+E(LabPdfForms.models[id]+' · revisão '+LabPdfForms.revision)+'</p>'});
  }
  function qualityDocument(id) {
    const d = LabQualityDocs[id];
    const list = defs.filter(x=>x.quality?.id===id);
    show(d.title,'<div class="pairs">' + labelValue('Código',d.code) + labelValue('Revisão do procedimento',d.revision + ' · ' + O.date(d.published)) +
      labelValue('Referência citada no procedimento',d.standards || 'Procedimento interno') +
      labelValue('Impressos associados',d.forms.map(x=>'Mod. '+x).join(' · ')) +
      labelValue('Documento original',d.pages + ' páginas · Procedimentos Ensaio') + '</div>' +
      (d.note ? '<p class="inline-alert">' + E(d.note) + '</p>' : '') +
      (list.length ? '<h3>Fichas digitais</h3><div class="actions">' +
        list.map(x=>btn(x.name,'method:'+x.id,'arrow')).join('') + '</div>' :
        '<p class="form-help">Consulte o procedimento controlado e o impresso original para executar e registar este ensaio.</p>'),'large');
  }
  function reviewMethod(id) {
    const d = C.definitions[id], m = record('methods',id);
    const q = d.quality;
    modalForm('Aprovar versão de método',[{...text('reference',q||d.abge?'Referência associada à ficha':'Referência e edição verificadas',true),readonly:Boolean(q||d.abge)},
      text('version','Revisão interna da aprovação',true),tx('procedure','Procedimento controlado ou referência documental',true),
      tx('evidence',q?'Edição verificada da norma e evidência de comparação dos resultados':'Evidência de validação e comparação de resultados',true)],
      {reference:d.reference,procedure:d.procedure,...m,...(q ? {reference:d.reference} : {})}, async values => {
        await S.save('methods',{id,...values});
        message('Versão do método aprovada.'); methodDetail(id);
      },{pre:q?'<p class="form-help wide">' + E(q.code + ' · rev. ' + q.revision + ' · ' + q.form) + '</p>' +
        (q.note?'<p class="inline-alert wide">' + E(q.note) + '</p>':''):''});
  }
  const definitionField = (f, name) => ({ ...f, id:name, type:f.type === 'number' ? 'decimal' : f.type, required:false });
  let trialDraft;
  const autosaveTimers = new Map();
  function trialChooser(sample, method) {
    const samples = sampleOptions();
    if (!samples.length) {
      show('Novo ensaio',empty('sample','Registe uma amostra primeiro','O ensaio fica associado à receção do material.',btn('Nova amostra','new:samples','plus','primary')));
      return;
    }
    modalForm('Selecionar ensaio',[select('sample','Amostra',samples,true),select('method','Método',[],true)],
      {sample}, async value => {
        const readings=S.blankReadings(C.definitions[value.method]);
        if(value.method===LabConcrete.method) {
          const selected=record('samples',value.sample);
          readings.fields.collected=selected.collected||selected.received;
        }
        trialDraft = {...value,id:crypto.randomUUID(),performed:today(),technician:S.actor().id,readings};
        trialEditor();
      },{submit:'Abrir ficha',after:'<div class="wide" hidden><button type="button" id="trial-catalog-toggle" class="btn ghost small" ' +
        'aria-controls="trial-method">Mostrar todos os ensaios</button></div>'});

    const form = dialog.querySelector('#modal-form');
    const sampleField = form.elements.namedItem('sample'), methodField = form.elements.namedItem('method');
    const toggle = form.querySelector('#trial-catalog-toggle');
    methodField.id = 'trial-method';
    let currentSample, recommended, showAll;
    function updateMethods(selected) {
      const list = currentSample ? (showAll ? defs : recommended) : [];
      const prompt = currentSample ? 'Selecionar…' : 'Selecione primeiro a amostra';
      methodField.replaceChildren(new Option(prompt,''), ...methods(list).map(([id,name]) => new Option(name,id)));
      methodField.value = list.some(x => x.id === selected) ? selected : '';
      methodField.disabled = !currentSample;
      toggle.parentElement.hidden = !recommended?.length;
      toggle.textContent = showAll ? 'Mostrar só os recomendados' : 'Mostrar todos os ensaios';
    }
    function updateSample() {
      if (currentSample === sampleField.value) return;
      const selected = currentSample ? methodField.value : method;
      currentSample = sampleField.value;
      recommended = currentSample ? LabMethodFilter.recommended(defs, record('samples',currentSample)?.material) : null;
      showAll = !recommended?.length || Boolean(method && selected === method && !recommended.some(x => x.id === method));
      updateMethods(selected);
    }
    toggle.addEventListener('click',() => {
      showAll = !showAll;
      updateMethods(methodField.value);
    });
    sampleField.addEventListener('input',updateSample);
    sampleField.addEventListener('change',updateSample);
    updateSample();
  }
  function trialEditor() {
    const draft = trialDraft, d = C.definitions[draft.method];
    const sample = record('samples',draft.sample), m = S.methodApproval(draft.method);
    const concrete = draft.method===LabConcrete.method;
    const core = [dt('performed',concrete?'Data do registo':'Data de execução',true),select('technician','Técnico',accountOptions(),true),
      tx('preparation','Fração ensaiada e preparação'),tx('observations','Observações')];
    const skeleton = '<form id="trial-form"><div class="trial-intro"><div><strong>' + E(sample.code + ' · ' + sample.material) + '</strong><p>' +
      E(m?.procedure || d.procedure) + '</p><small>' + E(d.formula) + '</small>' +
      (d.quality ? '<small>' + E(d.source + ' · ' + d.reference) + '</small>' : '') + '</div>' +
      flag(m ? 'Método aprovado' : 'Validação pendente',m ? 'good' : 'warning') + '</div>' +
      '<div class="form-grid">' + fields(core,draft) + d.fields.map(f=>renderField(definitionField(f,'f.'+f.id),draft.readings.fields[f.id])).join('') + '</div>' +
      d.groups.map(g => '<section class="repeat"><div class="repeat-title"><h3>' + E(g.label) + '</h3>' +
        (g.max===g.count ? '' : btn(concrete?'Adicionar cubo':'Adicionar linha','trial-add:' + g.id,'plus','ghost small')) + '</div>' +
        draft.readings.groups[g.id].map((r,i)=>'<div class="repeat-row"><span class="row-number">' + (i+1) + '</span><div class="repeat-fields">' +
          g.fields.map(f=>renderField(definitionField(f,'g.'+g.id+'.'+i+'.'+f.id),r[f.id])).join('') + '</div>' +
          (g.max===g.count ? '' : '<button type="button" class="icon-btn" data-action="trial-remove:' + E(g.id) + ':' + i + '" aria-label="Remover linha ' + (i+1) + '">' + ico('close') + '</button>') + '</div>').join('') +
        '</section>').join('') + '<div id="live-result" aria-live="polite"></div><div id="trial-save-status" class="form-help" role="status"></div>' +
      '<div class="form-error" role="alert"></div><div class="dialog-actions">' +
      '<button type="submit" class="btn secondary" name="intent" value="draft">Guardar rascunho</button>' +
      '<button type="submit" class="btn primary" name="intent" value="submit">Enviar para revisão</button></div></form>';
    show(d.name,skeleton,'large');
    live();
  }
  function getTrialDraft() {
    const form = document.getElementById('trial-form');
    if (!form) return trialDraft;
    const x = formData(form), d = C.definitions[trialDraft.method];
    const readings = { fields:{},groups:{} };
    for (const f of d.fields) readings.fields[f.id]=x['f.'+f.id] || '';
    for (const g of d.groups) readings.groups[g.id]=trialDraft.readings.groups[g.id].map((r,i)=>Object.fromEntries(
      g.fields.map(f=>[f.id,x['g.'+g.id+'.'+i+'.'+f.id] || ''])));
    return { ...trialDraft,readings,performed:x.performed,technician:x.technician,preparation:x.preparation,observations:x.observations };
  }
  function live() {
    const target = document.getElementById('live-result');
    if (!target) return;
    const data = getTrialDraft();
    const c = C.calculate(data.method,data.readings);
    const criteria = S.criteria(data.method,record('samples',data.sample));
    const results = C.assess(c.results,criteria);
    target.innerHTML = '<h3>Resultados em tempo real</h3>' + (c.errors.length ?
      '<div class="inline-alert">' + E(c.errors.slice(0,4).join(' ') + (c.errors.length > 4 ? ' Mais ' + (c.errors.length - 4) + ' campos a completar.' : '')) +
      '</div>' : (c.warnings||[]).map(w=>'<p class="inline-alert">'+E(w)+'</p>').join('') +
      O.resultsTable(results) + O.plot(c.plot,criteria) + '<details><summary>Códigos de métricas</summary><dl class="report-meta">' +
      results.map(r=>'<dt>' + E(r.id) + '</dt><dd>' + E(r.label) + '</dd>').join('') + '</dl></details>');
  }
  function scheduleTrialSave() {
    const draft = getTrialDraft(), actor = S.actor()?.id;
    if (!draft?.performed || !draft.technician) return;
    clearTimeout(autosaveTimers.get(draft.id));
    const status = document.getElementById('trial-save-status');
    if (status) status.textContent = 'A guardar rascunho…';
    autosaveTimers.set(draft.id,setTimeout(async () => {
      autosaveTimers.delete(draft.id);
      if (S.actor()?.id !== actor) return;
      try {
        await S.trialSave(draft);
        if (status?.isConnected) status.textContent = 'Rascunho guardado automaticamente';
        else if (!dialog.open) renderPage();
      } catch (error) {
        if (status?.isConnected) status.textContent = error.message;
        else if (S.actor()?.id === actor) message(error.message,true);
      }
    },950));
  }
  function trialDetail(id) {
    const t = record('trials',id), d = C.definitions[t.method], c = JSON.parse(t.calculation), p = JSON.parse(t.protocol);
    const access=S.recordActions('trials',id), sample=record('samples',t.sample);
    const edits=access.edit, review=access.review, superseded=access.successor?.status==='Aprovado';
    const correction=t.replaces && S.one("SELECT change FROM audit WHERE entity='trials' AND record=? AND action='Correção iniciada' LIMIT 1",[id]);
    const canApprove = review && (!S.settings().separateReview || S.actor().id !== t.technician);
    const bad = c.results.some(r=>r.outside || r.decision === 'Não conforme');
    const cubes=t.method===LabConcrete.method ? LabConcreteOutput.cubeTable({readings:JSON.parse(t.readings),calculation:c}) : null;
    show(d.name,'<div class="trial-intro"><div><strong>' + E(sample?.code) + '</strong><p>' + E(p.reference + ' · ' + O.date(t.performed)) +
      '</p><small>' + E(p.formula) + '</small></div>' + flag(superseded?'Substituído':t.status) + '</div>' +
      (correction?'<p class="record-note"><strong>Motivo da correção</strong> · '+E(JSON.parse(correction.change).motivo)+'</p>':'')+
      (c.errors.length ? '<p class="inline-alert">' + E(c.errors.slice(0,5).join(' ')) + '</p>' : '') +
      (c.warnings||[]).map(w=>'<p class="inline-alert">'+E(w)+'</p>').join('') +
      (cubes?.rows.length ? table(cubes.headers,cubes.rows.map(row=>cells(row.map(E)))) : '') +
      O.resultsTable(c.results) + O.plot(c.plot,c.results.map(r=>r.criterion).filter(Boolean)) +
      (c.results.length ? '<details><summary>Códigos de métricas</summary><dl class="report-meta">' + c.results.map(r=>'<dt>' + E(r.id) +
        '</dt><dd>' + E(r.label) + '</dd>').join('') + '</dl></details>' : '') +
      (t.preparation ? '<p class="record-note">' + E(t.preparation) + '</p>' : '') +
      (t.observations ? '<p class="record-note">' + E(t.observations) + '</p>' : '') + '<div class="actions modal-section">' +
      manageButton('trials',id)+(edits ? btn('Editar leituras','trial-edit:' + id,'edit','primary') : '') +
      (!superseded && !sample.archived ? btn('Ficha A4','report-draft:' + t.sample + ':' + id,'file') : '') +
      (t.replaces?btn('Abrir versão anterior','trial:'+t.replaces,'arrow','ghost'):'')+
      (access.successor?btn('Abrir correção','trial:'+access.successor.id,'arrow','ghost'):'')+
      (reviewer() && t.status==='Aprovado' && c.results.some(r=>typeof r.value==='number') ? btn('Comparar com referência','trial-reference:' + id,'quality','ghost') : '') +
      (review ? btn('Devolver','return-trial:' + id,'arrow') : '') +
      (canApprove ? btn('Aprovar','approve-trial:' + id,'check','primary') : '') +
      (bad ? btn('Registar não conformidade','new:issues:' + t.sample,'alarm') : '') + '</div>','large');
  }
  function reportDraft(sample,trial,replacement) {
    const s = record('samples',sample);
    const original = replacement ? JSON.parse(replacement.snapshot) : null;
    const isGama=trial && record('trials',trial)?.method===O.gamaMethod;
    modalForm(trial ? 'Preparar ficha A4' : 'Preparar relatório A4',[
      tx('observations','Observações'),tx('conclusion','Conclusão'),
      ...(isGama ? [text('fiscalization','Fiscalização'),text('gaugeModel','Marca / modelo no boletim (opcional)'),
        text('gaugeReference','N.º de série / identificação no boletim (opcional)')] : []),
      ...(replacement ? [tx('correction','Motivo da retificação',true)] : [])],{...original?.details,correction:''},async details => {
      const data = O.snapshot(sample,trial,details,true);
      showPaper(data,null,replacement);
    },{submit:'Pré-visualizar',pre:'<div class="trial-intro wide"><strong>' + E(s.code + ' · ' + s.material) + '</strong></div>'});
  }
  function showPaper(data,row,replacement) {
    const content = O.report(replacement ? {...data,replacesCode:replacement.code} : data,row);
    const successor = row && S.one('SELECT code FROM reports WHERE replaces=?',[row.id]);
    const revised=row && data.trials.some(t=>S.latestTrial(t.id)!==t.id);
    const identification = data.kind==='Identificação';
    const ready = !identification && data.trials.length && data.trials.every(t=>t.status === 'Aprovado') && (data.kind==='Ficha' ||
      S.query('SELECT method FROM sample_plan WHERE sample=?',[data.sample.id]).every(p=>data.trials.some(t=>t.method===p.method)));
    const name = (row?.code || data.sample.code + (identification ? '-identificacao' : '-rascunho')) + '.pdf';
    const model=row ? data.pdfModel : LabPdfForms.describe(data);
    const modelLabel=model ? model.name+' · rev. '+model.revision : 'Modelo da emissão arquivada';
    const modelApproved=model && (row ? model.approved : S.pdfApproval(model.id)?.accepted);
    show(identification ? 'Identificação A4' : data.kind === 'Ficha' ? 'Ficha A4' : 'Relatório A4','<div class="report-toolbar">' +
      btn('Guardar PDF','pdf','download') + btn('Imprimir','print','print') + (identification ? '' : btn('Exportar Excel','report-xlsx','download')) +
      (!row && ready && reviewer() ? btn('Assinar e emitir','sign','quality','primary') : '') +
      (row && !successor && reviewer() && !record('samples',row.sample)?.archived ? btn('Retificar','report-correct:' + row.id,'edit','ghost') : '') +
      (successor ? flag('Retificado por ' + successor.code,'warning') : '') +
      (!successor && revised ? flag('Resultados revistos · retificação pendente','warning') : '') +
      '</div><div class="pdf-model-caption"><span>'+E(modelLabel)+'</span>'+
      (model && model.id!=='generic' ? flag(modelApproved?'Conferência A4 aprovada':'Conferência A4 pendente',modelApproved?'good':'warning') :
        model?.id==='generic' ? flag('Sem impresso de referência','muted') : '')+
      (!row && model?.id!=='generic'?btn('Ver conferência','pdf-model:'+model.id,'quality','ghost small'):'')+
      '</div><div class="preview-paper">' + content + '</div>','report-dialog');
    paper = { data,row,name,replacement };
    const current=paper, root=document.getElementById('print-root');
    root.innerHTML = content;
    const target=dialog.querySelector('.preview-paper');
    current.preview=(async()=>{
      const bytes=row ? await S.archivedPdf(row) : await LabPdf.generate(replacement ? {...data,replacesCode:replacement.code}:data,'');
      return bytes && paper===current && await LabPdfPreview.render(bytes,target,root,()=>paper===current);
    })().catch(()=>false);
    afterClose = () => { paper = null; document.getElementById('print-root').innerHTML=''; };
  }
  function concreteExport(kind) {
    const choices=LabConcreteOutput.projects(), conformity=kind==='conformity';
    const labels={rupture:'Controlo de rebentamento',conformity:'Controlo de conformidade do betão',qass:'Resumo QASS'};
    const dateLabel=conformity?'colheita':'rotura prevista';
    modalForm(labels[kind],[select('project','Obra',choices,conformity),
      dt('from','Início · '+dateLabel),dt('to','Fim · '+dateLabel),
      ...(conformity ? [text('class','Tipo ou classe de betão',true),text('fck','fck cúbica (MPa)',true,'decimal'),
        text('mean','Usar a média dos cubos a 28 dias por betonagem',false,'checkbox'),tx('observations','Observações e referência contratual')] :
        kind==='rupture' ? [text('completed','Incluir cubos já ensaiados',false,'checkbox')] : []),
      select('format','Formato',[['pdf','PDF A4'],['xlsx','Excel']],true)],{format:'pdf'},async values=>{
      const data=LabConcreteOutput.exportData(kind,values), file='Betao-'+kind;
      if(values.format==='pdf') await S.saveFile(file+'.pdf','application/pdf',await LabPdf.generate(data,''));
      else await S.saveFile(file+'.xlsx',O.excelMime,LabConcreteOutput.workbook(data));
    },{submit:'Exportar',pre:conformity?'<p class="form-help wide">Inclui fichas aprovadas e cubos com 28 dias reais. A classe deve corresponder à registada na betonagem.</p>':''});
  }
  function labelPaper(id) {
    const s = record('samples',id);
    const content = '<article class="paper label-paper"><div>' + O.qr('ESTRATO:A:' + s.code,6) + '</div><div><strong>' + E(s.code) +
      '</strong><p>' + E(s.material) + '</p><p>' + E(s.origin || '') + '</p><p>Receção · ' + O.date(s.received) + '</p></div></article>';
    show('Etiqueta QR','<div class="report-toolbar">' + btn('Guardar PDF','pdf','download') + btn('Imprimir','print','print') + '</div>' +
      '<div class="preview-paper">' + content + '</div>','large');
    paper = { name:s.code + '-etiqueta.pdf' };
    document.getElementById('print-root').innerHTML=content;
    afterClose = () => { paper=null; document.getElementById('print-root').innerHTML=''; };
  }
  function tracking() {
    modalForm('Consultar código ou QR',[text('token','Código da amostra, do relatório ou texto lido do QR',true)],{},async value => {
      const raw = value.token.trim(), seg = raw.split(':');
      const code = seg[0] === 'ESTRATO' ? seg[2] : raw;
      const s = seg[1] !== 'R' && S.one('SELECT id FROM samples WHERE code=? COLLATE NOCASE',[code]);
      if (s) { dialog.close(); navigate('samples',s.id); return; }
      const report = await S.verifyReport(code,seg[1] === 'R' ? seg[3] : '');
      if (!report) throw new Error('Código não encontrado neste arquivo local.');
      if (!report.ok) throw new Error('A assinatura ou o resumo criptográfico são inválidos.');
      message('Documento e assinatura verificados.');
      showPaper(JSON.parse(report.row.snapshot),report.row);
    },{submit:'Consultar',after:'<div class="wide qr-tools"><div class="actions">' +
      '<button type="button" class="btn secondary" id="qr-camera">Ler pela câmara</button>' +
      '<label class="btn ghost qr-file">Ler imagem<input type="file" id="qr-image" accept="image/*"></label></div>' +
      '<video id="qr-video" muted playsinline hidden></video><p id="qr-status" class="form-help" role="status"></p></div>'});
    const form = dialog.querySelector('#modal-form'), video = form.querySelector('#qr-video'), status = form.querySelector('#qr-status');
    const cameraButton = form.querySelector('#qr-camera'), image = form.querySelector('#qr-image');
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d',{willReadFrequently:true});
    let stream, timer, closed = false, generation = 0;
    function stop() {
      generation++;
      clearInterval(timer);
      stream?.getTracks().forEach(track=>track.stop());
      stream = null;
      video.srcObject = null;
      video.hidden = true;
      cameraButton.textContent = 'Ler pela câmara';
    }
    function decode(source,width,height,limit) {
      const scale = Math.min(1,limit/Math.max(width,height));
      canvas.width = Math.max(1,Math.round(width*scale));
      canvas.height = Math.max(1,Math.round(height*scale));
      ctx.drawImage(source,0,0,canvas.width,canvas.height);
      const frame = ctx.getImageData(0,0,canvas.width,canvas.height);
      return globalThis.jsQR(frame.data,frame.width,frame.height,{inversionAttempts:'attemptBoth'})?.data;
    }
    function found(token) {
      stop();
      form.elements.namedItem('token').value = token;
      form.requestSubmit();
    }
    cameraButton.addEventListener('click',async()=>{
      if (stream) { stop(); return; }
      const attempt = ++generation;
      cameraButton.disabled = true;
      status.textContent = '';
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Câmara indisponível. Selecione uma imagem ou introduza o código.');
        const active = await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'}}});
        if (closed || attempt!==generation) { active.getTracks().forEach(track=>track.stop()); return; }
        stream = active;
        video.srcObject = active;
        video.hidden = false;
        await video.play();
        if (closed || attempt!==generation) return;
        cameraButton.textContent = 'Parar câmara';
        timer = setInterval(()=>{
          if (!video.videoWidth) return;
          const token = decode(video,video.videoWidth,video.videoHeight,700);
          if (token) found(token);
        },240);
      } catch (error) {
        stop();
        status.textContent = error.name==='NotAllowedError' ? 'Acesso à câmara não autorizado. Pode selecionar uma imagem.' : error.message;
      } finally { cameraButton.disabled = false; }
    });
    image.addEventListener('change',async()=>{
      if (!image.files[0]) return;
      stop();
      try {
        const bitmap = await createImageBitmap(image.files[0]);
        let token;
        try { token = decode(bitmap,bitmap.width,bitmap.height,1500); }
        finally { bitmap.close(); }
        if (closed) return;
        if (token) found(token);
        else status.textContent = 'Nenhum código QR legível na imagem.';
      } catch { if (!closed) status.textContent = 'Não foi possível ler a imagem.'; }
      finally { image.value=''; }
    });
    const onVisibility = ()=>{ if (document.hidden && stream) stop(); };
    document.addEventListener('visibilitychange',onVisibility);
    afterClose = ()=>{
      closed = true;
      stop();
      document.removeEventListener('visibilitychange',onVisibility);
    };
  }
  const searchLimit = 8;
  function searchResults(query) {
    const words = normalize(query).trim().split(/\s+/).filter(Boolean);
    const target = document.getElementById('search-results');
    if (!target) return;
    if (!words.length) { target.innerHTML = '<p class="form-help">Pesquise amostras, clientes, documentos, equipamentos ou métodos.</p>'; return; }
    const sets = [
      ['Amostra','sample',rows('samples').map(r=>[r.id,r.code,r.material,r.project,r.origin,r.description])],
      ['Cliente','client',rows('clients').map(r=>[r.id,r.name,r.kind,r.tax,r.phone,r.email])],
      ['Equipamento','equipment',rows('equipment').map(r=>[r.id,r.name,r.code,r.serial,r.model])],
      ['Método','method',defs.map(r=>[r.id,r.name,r.family,r.reference,r.source])],
      ['Programa LAB_5','lab5-doc',qualityDocs.map(d=>[d.id,d.title,d.code,d.standards,d.forms.join(' ')])],
      ['Documento','document',rows('documents').map(r=>[r.id,r.name,r.code,r.kind])],
      ['Relatório','report',rows('reports','signed DESC').map(r=>[r.id,r.code,r.kind,record('samples',r.sample)?.code])],
    ];
    target.innerHTML = sets.map(([label,action,list]) => list.filter(r=>words.every(w=>normalize(r.slice(1).join(' ')).includes(w)))
      .slice(0,searchLimit).map(r=>'<button class="search-result" data-action="' + action + ':' + E(r[0]) + '"><div><small>' + E(label) +
        '</small><strong>' + E(r[1]) + '</strong></div>' + ico('arrow') + '</button>').join('')).join('') || empty('search','Nenhum registo encontrado');
  }
  function globalSearch() {
    show('Pesquisa global','<label class="search field-search modal-search">' + ico('search') +
      '<input id="global-search" placeholder="Código, nome ou palavra-chave" aria-label="Pesquisa global" autofocus></label><div id="search-results"></div>');
    searchResults('');
    document.getElementById('global-search').focus();
  }
  function fileDownload(data) {
    if (!data) return;
    const f = JSON.parse(data);
    return S.saveFile(f.name,f.mime,S.bytes(f.content));
  }
  function backupDialog(mode = 'export') {
    const title={export:'Exportar cópia portátil',verify:'Verificar cópia portátil',restore:'Restaurar cópia portátil'}[mode];
    const summary=info=>'<div class="pairs wide">'+labelValue('Laboratório',info.laboratory)+labelValue('Amostras',String(info.samples))+
      labelValue('Boletins verificados',String(info.reports))+labelValue('PDFs verificados',String(info.pdfs))+'</div>';
    modalForm(title,
      [...(mode!=='export' ? [{...file('archive','Cópia .estrato','.estrato,application/octet-stream'),required:true}] : []),
        {...text('password','Palavra-passe da cópia',true,'password'),minLength:10}],{},
      async v => {
        if (mode === 'export') {
          if (await S.exportBackup(v.password)) {
            dialog.close();shell();message('Cópia portátil verificada e exportada.');
          }
        } else {
          const content = await contents(v.archive,S.backupLimit);
          if (!content) throw new Error('Selecione uma cópia portátil.');
          const info = await S.inspectBackup(content,v.password,mode==='verify');
          if (mode==='verify') {
            shell();show('Cópia verificada',summary(info)+
              '<p class="form-help">Verificados o SQLite, a cadeia de auditoria e as assinaturas dos documentos arquivados.</p>');
            return;
          }
          modalForm('Confirmar restauração',[text('confirm','Substituir o arquivo local desta instalação',true,'checkbox')],{},async confirmed=>{
            if (!confirmed.confirm) throw new Error('Confirme a substituição do arquivo local.');
            await S.restore(content,v.password);
            dialog.close();navigate('dashboard');message('Cópia restaurada. Entre com as credenciais do arquivo.');
          },{pre:summary(info),submit:'Restaurar'});
        }
      },{submit:mode==='export' ? 'Gerar cópia' : 'Verificar cópia'});
  }
  function accountEditor(id) {
    const current = id && S.publicAccount(record('accounts',id));
    modalForm('Conta de acesso',[text('name','Nome',true),text('login','Utilizador',true),text('title','Cargo'),
      select('role','Perfil',['Admin','Revisor','Técnico'],true),
      {...text('password',id ? 'Nova palavra-passe (opcional)' : 'Palavra-passe',!id,'password'),minLength:10,autocomplete:'new-password'},
      text('active','Conta ativa',false,'checkbox')],current || {role:'Técnico',active:true},async v => {
        await S.accountSave({...v,id});dialog.close();shell();message('Conta guardada.');
      });
  }
  async function action(key) {
    const [a,b,c] = key.split(':');
    if (a === 'close') { dialog.close(); return; }
    if (a === 'restore' && (!S.hasAccounts() || admin())) { backupDialog('restore'); return; }
    if (!S.actor()) return;
    switch (a) {
      case 'theme':
        theme = theme === 'light' ? 'dark' : 'light';
        localStorage.setItem('estrato-theme',theme);
        document.documentElement.dataset.theme=theme; shell(); break;
      case 'menu': state.menu=!state.menu; shell(); break;
      case 'nav': if (dialog.open) dialog.close(); navigate(b); break;
      case 'queue':
        queueTab=b;queueLimit=5;renderPage();
        document.querySelector('.queue-tabs [aria-pressed="true"]')?.focus();break;
      case 'queue-more': queueLimit+=5;renderPage();document.querySelector('[data-action="queue-more"]')?.focus();break;
      case 'tab': navigate(b,'',c); break;
      case 'archive-filter': state.archive=!state.archive;renderPage();document.querySelector('[data-action="archive-filter"]')?.focus();break;
      case 'record-menu': lifecycleMenu(b,c); break;
      case 'record-remove': case 'record-archive': case 'record-restore': confirmLifecycle(a.slice(7),b,c);break;
      case 'sample': if (dialog.open) dialog.close(); navigate('samples',b); break;
      case 'new': editor(b,null,c); break;
      case 'edit': editor(b,c); break;
      case 'client': clientDetail(b); break;
      case 'project': projectDetail(b); break;
      case 'abge': showAbge(b); break;
      case 'abge-info': abgeInfoDialog(b); break;
      case 'abge-trial': openAbgeTrial(b,c); break;
      case 'abge-ident': showPaper(O.identification(b),null); break;
      case 'abge-register': await S.saveFile('Resumo-amostras-ABGE-'+today()+'.pdf','application/pdf',
        await LabPdf.generate(O.abgeRegister(),''));break;
      case 'equipment': equipmentDetail(b); break;
      case 'method': methodDetail(b); break;
      case 'pdf-model': pdfModelDetail(b);break;
      case 'pdf-model-review': pdfModelReview(b,c!=='revoke');break;
      case 'method-trial': trialChooser(state.page==='samples' ? state.selected : '',b); break;
      case 'lab5-doc': qualityDocument(b); break;
      case 'lab5-export': {
        const spreadsheet = O.workbook([{name:'Programa LAB_5', rows:[
          ['Procedimento','Título','Revisão','Data','Referência citada','Impressos','Fichas digitais','Observações'],
          ...qualityDocs.map(d=>[d.code,d.title,d.revision,d.published,d.standards,
            d.forms.map(f=>'Mod. '+f).join(' / '),defs.filter(x=>x.quality?.id===d.id).map(x=>x.name).join(' / '),d.note]),
        ]}]);
        await S.saveFile('Estrato-Programa-LAB_5.xlsx',O.excelMime,spreadsheet);
        break;
      }
      case 'approve-method': reviewMethod(b); break;
      case 'document': {
        const r=record('documents',b);
        show(r.name,'<div class="pairs">' + [['Código',r.code],['Tipo',r.kind],['Revisão',r.revision],['Observações',r.notes]].map(x=>labelValue(...x)).join('') +
          '</div><div class="actions modal-section">' + (r.file ? btn('Guardar ficheiro','attachment:documents:' + b,'download') : '') +
          (reviewer() ? btn('Editar','edit:documents:' + b,'edit') : '') + '</div>'); break;
      }
      case 'attachment': await fileDownload(record(b,c)?.file); break;
      case 'audit': {
        const r=record('audit',b);
        show('Evento de auditoria','<div class="pairs">' + labelValue('Ação',r.action) + labelValue('Entidade',auditLabel(r.entity)) +
          labelValue('Registo',r.record) + labelValue('Integridade',r.hash) + '</div><pre class="audit-diff">' +
          E(JSON.stringify(JSON.parse(r.change),null,2)) + '</pre>','large'); break;
      }
      case 'audit-check': {
        const audit=await S.verifyAudit();message(audit.ok ? 'Cadeia de auditoria íntegra.' : 'Divergência no evento ' + audit.seq + '.',!audit.ok);break;
      }
      case 'trial-new': trialChooser(b); break;
      case 'concrete-export': concreteExport(b); break;
      case 'gama-month':
        modalForm('Resumo mensal · Gamadensímetro',[text('month','Mês',true,'month'),select('project','Obra',projectOptions()),
          select('format','Formato',[['pdf','PDF A4'],['xlsx','Excel']],true)],{month:today().slice(0,7),format:'pdf'},async v=>{
          const data=O.gamaMonthly(v.month,v.project), filename='Gamadensimetro-'+v.month;
          if(v.format==='xlsx') await S.saveFile(filename+'.xlsx',O.excelMime,O.workbook([{
            name:'Resumo Mensal',rows:[data.register.headers,...data.register.rows],
          }]));
          else await S.saveFile(filename+'.pdf','application/pdf',await LabPdf.generate(data,''));
        },{submit:'Exportar'});
        break;
      case 'plan-start': {
        const count=await S.startPlan(b);
        navigate('samples',b);
        message(count ? count + ' rascunhos criados.' : 'Os ensaios do plano já foram iniciados.');
        break;
      }
      case 'trial': trialDetail(b); break;
      case 'trial-reference': {
        const trial = record('trials',b);
        const metrics = JSON.parse(trial.calculation).results.filter(r=>typeof r.value==='number')
          .map(r=>[r.id,r.label + ' · ' + O.fmt(r.value,6) + ' ' + r.unit]);
        modalForm('Comparar com referência',[select('metric','Resultado a comparar',metrics,true),
          text('expected','Valor de referência na mesma unidade',true,'decimal'),text('tolerance','Tolerância absoluta',true,'decimal'),
          tx('reference','Certificado, resultado independente ou referência documental',true)],{},async v=>{
          const passed = await S.checkReference(b,v);
          methodDetail(trial.method);
          message(passed ? 'Comparação guardada dentro da tolerância.' : 'Comparação guardada fora da tolerância.',!passed);
        },{submit:'Registar comparação'});
        break;
      }
      case 'trial-edit': {
        if(!S.recordActions('trials',b).edit) throw new Error('O ensaio está protegido contra edição.');
        const v=record('trials',b);trialDraft={...v,readings:JSON.parse(v.readings)};trialEditor();break;
      }
      case 'trial-correct': {
        const current=record('trials',b);
        modalForm('Iniciar correção',[tx('reason','Motivo da correção',true)],{},async values=>{
          const id=await S.correctTrial(b,values.reason);
          const draft=record('trials',id);
          trialDraft={...draft,readings:JSON.parse(draft.readings)};
          shell();trialEditor();message('Foi criada uma nova versão para revisão.');
        },{pre:'<div class="wide"><p class="record-identity">'+E(identity('trials',current))+
          '</p><p class="form-help">A versão anterior permanece no histórico. A nova versão entra em vigor após a aprovação.</p></div>',submit:'Criar rascunho'});
        break;
      }
      case 'trial-add':
      case 'trial-remove': {
        trialDraft=getTrialDraft();
        const r=trialDraft.readings.groups[b];
        if (a==='trial-add') {
          const shared=trialDraft.method===O.gamaMethod && b==='points' ? ['referenceSample','referenceDensity','optimum','depth'] :
            trialDraft.method===LabConcrete.method && b==='cubes' ? ['age','series','area'] : [];
          const last=shared.length ? r.at(-1) : null;
          r.push(last ? Object.fromEntries(shared.map(key=>[key,last[key]])) : {});
        } else r.splice(Number(c),1);
        const old=dialog.querySelector('.dialog-body').scrollTop;
        trialEditor();dialog.querySelector('.dialog-body').scrollTop=old;scheduleTrialSave();break;
      }
      case 'approve-trial':
      case 'return-trial':
        modalForm(a==='approve-trial' ? 'Aprovação técnica' : 'Devolver à execução',
          [tx('reason',a==='approve-trial' ? 'Nota de revisão' : 'Motivo da devolução',a==='return-trial')],{},async v=>{
            await S.review(b,a==='approve-trial',v.reason);shell();trialDetail(b);message(a==='approve-trial' ? 'Ensaio aprovado.' : 'Ensaio devolvido.');
          },{submit:a==='approve-trial' ? 'Confirmar aprovação' : 'Devolver'});break;
      case 'report-new':
        modalForm('Escolher amostra',[select('sample','Amostra',sampleOptions(),true)],{},async v=>reportDraft(v.sample),{submit:'Continuar'});break;
      case 'report-draft': reportDraft(b,c);break;
      case 'report-correct': {
        const r=record('reports',b), data=JSON.parse(r.snapshot);
        reportDraft(r.sample,r.kind==='Ficha' ? S.latestTrial(data.trials[0].id) : '',r);
        break;
      }
      case 'report': {
        const r=record('reports',b), v=await S.verifyReport(r.code);
        if (!v?.ok) throw new Error('O documento não passou a verificação criptográfica.');
        showPaper(JSON.parse(r.snapshot),r);break;
      }
      case 'label': labelPaper(b);break;
      case 'sign': {
        const {data,replacement}=paper;
        const approved=O.snapshot(data.sample.id,data.kind==='Ficha' ? data.trials[0].id : '',data.details);
        const r=await S.issueReport(approved,replacement?.id);shell();showPaper(JSON.parse(r.snapshot),r);message('Documento e PDF arquivados.');break;
      }
      case 'pdf': {
        const current = paper;
        const pdf = current.row ? await S.archivedPdf(current.row) : null;
        if (pdf) await S.saveFile(current.name,'application/pdf',pdf);
        else if (!current.row && current.data) await S.saveFile(current.name,'application/pdf',await LabPdf.generate(current.data,''));
        else await S.host(S.platform==='preview' ? 'print' : 'pdf',{name:current.name});
        break;
      }
      case 'print': {
        const current=paper;
        await current.preview;
        if(paper===current) await S.host('print',{name:current.name,landscape:current.data?.kind==='Ficha' &&
          [O.gamaMethod,LabConcrete.method].includes(current.data.trials[0]?.method)});
        break;
      }
      case 'report-xlsx': await S.saveFile(paper.name.replace(/\.pdf$/i,'.xlsx'),O.excelMime,O.excelReport(paper.data));break;
      case 'activity-xlsx': {
        const trials=S.query(`SELECT t.*,EXISTS (
          SELECT 1 FROM trials revised WHERE revised.replaces=t.id AND revised.status='Aprovado'
        ) superseded FROM trials t ORDER BY updated DESC`);
        const d=O.workbook([{name:'Amostras',rows:[['Código','Cliente','Material','Origem','Receção','Estado'],
          ...rows('samples').map(r=>[r.code,record('clients',r.client)?.name,r.material,r.origin,r.received,r.archived?'Arquivada':sampleState(r.id)])]},
        {name:'Ensaios',rows:[['Amostra','Método','Técnico','Data','Estado','Métrica','Valor','Unidade','Decisão'],
          ...trials.flatMap(t=>{
            const {results}=JSON.parse(t.calculation);
            return (results.length?results:[{}]).map(r=>[record('samples',t.sample)?.code,C.definitions[t.method]?.name,
              record('accounts',t.technician)?.name,t.performed,t.superseded?'Substituído':t.status,r.label,r.value,r.unit,r.decision]);
          })]}]);
        await S.saveFile('Atividade-' + today() + '.xlsx',O.excelMime,d);break;
      }
      case 'account': accountEditor(b);break;
      case 'lab-edit':
        modalForm('Identidade do laboratório',[text('name','Nome',true),text('contact','Contacto'),tx('address','Endereço'),
          file('logo','Logotipo PNG ou JPEG até 1 MB','image/png,image/jpeg'),text('clear','Remover logotipo atual',false,'checkbox'),
          text('separateReview','Exigir um revisor diferente do técnico do ensaio',false,'checkbox')],
          {...S.settings(),logo:''},async data=>{
            const raw=await contents(data.logo,1024*1024);
            if(raw && !['image/png','image/jpeg'].includes(data.logo.type)) throw new Error('Escolha uma imagem PNG ou JPEG.');
            await S.settingsSave({...S.settings(),name:data.name,address:data.address,contact:data.contact,separateReview:data.separateReview,
              logo:raw ? 'data:' + data.logo.type + ';base64,' + S.b64(raw) : data.clear ? '' : S.settings().logo});
            dialog.close();shell();message('Identidade atualizada.');
          });break;
      case 'backup': backupDialog();break;
      case 'backup-check': if(admin()) backupDialog('verify');break;
      case 'tracking': tracking();break;
      case 'search': globalSearch();break;
      case 'logout': if(dialog.open)dialog.close();S.logout();navigate('dashboard');break;
    }
  }
  document.addEventListener('click',async e=>{
    const button=e.target.closest('[data-action]');
    if(!button || button.disabled)return;
    button.disabled=true;
    try { await action(button.dataset.action); } catch(err) { message(err.message || 'Falha na operação.',true); }
    finally { button.disabled=false; }
  });
  document.addEventListener('submit',async e=>{
    if(e.target.id==='company-form') { e.preventDefault();await companyInput(e.target,true);return; }
    if(!['auth-form','modal-form','trial-form'].includes(e.target.id))return;
    e.preventDefault();
    const form=e.target, buttons=[...form.querySelectorAll('button')];
    if(form.dataset.busy)return;
    form.dataset.busy='true'; buttons.forEach(b=>b.disabled=true);
    const error=form.querySelector('.form-error');
    if(error) error.textContent='';
    try {
      if(form.id==='auth-form') {
        const d=formData(form);
        if(S.hasAccounts())await S.login(d.login,d.password);else await S.setup(d);
        activity=Date.now();navigate('dashboard');
      } else if(form.id==='trial-form') {
        clearTimeout(autosaveTimers.get(trialDraft.id));
        autosaveTimers.delete(trialDraft.id);
        trialDraft=getTrialDraft();
        const id=await S.trialSave(trialDraft,e.submitter?.value==='submit');
        shell();trialDetail(id);message(e.submitter?.value==='submit'?'Enviado para revisão.':'Rascunho guardado.');
      } else if(modalAction) await modalAction(formData(form));
    } catch(err) { if(error)error.textContent=err.message;else message(err.message,true); }
    finally { delete form.dataset.busy; buttons.forEach(b=>b.disabled=false); }
  });
  document.addEventListener('input',e=>{
    const company=e.target.closest('#company-form');
    if(company) { companyInput(company);return; }
    if(e.target.id==='page-filter') {
      const value=e.target.value, pos=e.target.selectionStart;
      state.filter=value;renderPage();
      const next=document.getElementById('page-filter');next?.focus();next?.setSelectionRange(pos,pos);
    }
    if(e.target.id==='global-search')searchResults(e.target.value);
    if(e.target.closest('#trial-form')) { live();scheduleTrialSave(); }
  });
  document.addEventListener('change',e=>{
    if(e.target.name==='trend') { trend=e.target.value;renderPage(); }
    const dashboardFilter=e.target.name;
    if(dashboardFilter==='dashboardProject') dashboardProject=e.target.value;
    else if(dashboardFilter==='dashboardPeriod') dashboardPeriod=e.target.value;
    else if(dashboardFilter==='queueTechnician') queueTechnician=e.target.value;
    else return;
    queueLimit=5;renderPage();document.querySelector('select[name="'+dashboardFilter+'"]')?.focus();
  });
  dialog.addEventListener('close',()=>{
    if (dialog.open) return;
    const cleanup=afterClose;afterClose=null;
    if(cleanup)cleanup();
  });
  document.addEventListener('keydown',e=>{
    activity=Date.now();
    if(S.actor()&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();globalSearch();}
  });
  document.addEventListener('pointerdown',()=>{activity=Date.now();});
  setInterval(()=>{if(S.actor()&&Date.now()-activity>15*60*1000)action('logout');},30000);
  S.init().then(shell).catch(error=>{
    root.innerHTML='<div class="boot boot-error">' + ico('alarm') + '<strong>Não foi possível abrir o arquivo local.</strong><p>' +
      E(error.message) + '</p></div>';
  });
})();
