(() => {
  'use strict';
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  const now = () => new Date().toISOString();
  const uid = () => crypto.randomUUID();
  const b64 = bytes => {
    let s = '';
    for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return btoa(s);
  };
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const binaryDigest = async value => b64(new Uint8Array(await crypto.subtle.digest('SHA-256',value)));
  const digest = value => binaryDigest(encoder.encode(value));
  const keyFrom = async (password, salt, usages) => {
    const raw = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000 }, raw,
      { name: 'AES-GCM', length: 256 }, false, usages);
  };
  async function passwordHash(password, salt) {
    const raw = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const hash = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: bytes(salt), iterations: 600000, hash: 'SHA-256' }, raw, 256);
    return b64(new Uint8Array(hash));
  }
  function equal(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }
  const pending = new Map();
  const android = globalThis.EstratoAndroid;
  const windows = globalThis.chrome?.webview;
  function receive(message) {
    const req = pending.get(message.id);
    if (!req) return;
    pending.delete(message.id);
    if (message.error) req.reject(new Error(message.error)); else req.resolve(message.value);
  }
  globalThis.estratoResponse = receive;
  windows?.addEventListener('message', e => receive(e.data));
  async function host(action, data) {
    if (android || windows) {
      return new Promise((resolve, reject) => {
        const id = uid();
        pending.set(id, { resolve, reject });
        try {
          if (android) android.dispatch(JSON.stringify({ id, action, data }));
          else windows.postMessage({ id, action, data });
        } catch (error) { pending.delete(id); reject(error); }
      });
    }
    if (action === 'read') return localStorage.getItem('estrato-preview');
    if (action === 'persist') { localStorage.setItem('estrato-preview', data); return true; }
    if (action === 'print') { window.print(); return true; }
    if (action === 'save') {
      const a = document.createElement('a');
      a.download = data.name;
      const url = URL.createObjectURL(new Blob([bytes(data.content)], { type: data.mime }));
      a.href = url;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      return true;
    }
    throw new Error('Comando indisponível neste ambiente.');
  }
  const transferSize = (windows ? 1024 : 256) * 1024;
  const maximumTransfer = 128 * 1024 * 1024;
  async function readVault() {
    if (!android && !windows) {
      const stored = await host('read');
      return stored ? bytes(stored) : undefined;
    }
    const length = await host('vault-open');
    if (!length) return undefined;
    try {
      if (length > maximumTransfer) throw new Error('O arquivo excede o limite de recuperação desta versão.');
      const data = new Uint8Array(length);
      for (let offset = 0; offset < length; offset += transferSize) {
        const part = bytes(await host('vault-read',offset));
        if (part.length !== Math.min(transferSize,length-offset)) throw new Error('O arquivo foi recebido incompleto.');
        data.set(part,offset);
      }
      return data;
    } finally { await host('vault-close'); }
  }
  async function upload(data, destination) {
    if (data.length > maximumTransfer) throw new Error('O ficheiro excede 128 MB.');
    const transfer = uid();
    await host('upload-open',{transfer,length:data.length});
    try {
      for (let offset = 0; offset < data.length; offset += transferSize) {
        const content = b64(data.subarray(offset,offset+transferSize));
        await host('upload-part',{transfer,content});
      }
      return await host(destination ? 'upload-save' : 'upload-vault',{transfer,...destination});
    } catch (error) {
      await host('upload-close',transfer);
      throw error;
    }
  }
  const persist = data => (android || windows) && data.length>transferSize ? upload(data) : host('persist',b64(data));
  const saveFile = (name,mime,content) => (android || windows) && content.length > transferSize ?
    upload(content,{name,mime}) : host('save',{name,mime,content:b64(content)});
  const schema = `
    PRAGMA foreign_keys=ON;
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, login TEXT NOT NULL UNIQUE COLLATE NOCASE,
      name TEXT NOT NULL, title TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('Admin','Revisor','Técnico')),
      salt TEXT NOT NULL, hash TEXT NOT NULL, active INTEGER NOT NULL, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS clients (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT NOT NULL,
      tax TEXT, contact TEXT, email TEXT, phone TEXT, address TEXT, notes TEXT, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS samples (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, client TEXT NOT NULL REFERENCES clients,
      material TEXT NOT NULL, description TEXT, project TEXT, origin TEXT, received TEXT NOT NULL,
      collected TEXT, technician TEXT NOT NULL REFERENCES accounts, notes TEXT, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS equipment (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      model TEXT, serial TEXT, status TEXT NOT NULL, notes TEXT, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS equipment_events (id TEXT PRIMARY KEY, equipment TEXT NOT NULL REFERENCES equipment,
      kind TEXT NOT NULL, date TEXT NOT NULL, due TEXT, reference TEXT, notes TEXT, file TEXT, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS documents (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      revision TEXT NOT NULL, kind TEXT NOT NULL, notes TEXT, file TEXT, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS methods (id TEXT PRIMARY KEY, reference TEXT NOT NULL, procedure TEXT NOT NULL,
      version TEXT NOT NULL, evidence TEXT NOT NULL, reviewer TEXT NOT NULL REFERENCES accounts, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS specifications (id TEXT PRIMARY KEY, method TEXT NOT NULL, client TEXT REFERENCES clients,
      material TEXT, metric TEXT NOT NULL, min REAL, max REAL, rule TEXT NOT NULL, uncertainty REAL NOT NULL,
      source TEXT NOT NULL, revision TEXT NOT NULL, active INTEGER NOT NULL, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS trials (id TEXT PRIMARY KEY, sample TEXT NOT NULL REFERENCES samples,
      method TEXT NOT NULL, technician TEXT NOT NULL REFERENCES accounts, equipment TEXT REFERENCES equipment,
      performed TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('Rascunho','Em revisão','Aprovado')),
      readings TEXT NOT NULL, calculation TEXT NOT NULL, protocol TEXT NOT NULL, observations TEXT, reviewer TEXT REFERENCES accounts,
      reviewed TEXT, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE,
      sample TEXT NOT NULL REFERENCES samples, kind TEXT NOT NULL, snapshot TEXT NOT NULL,
      signature TEXT NOT NULL, digest TEXT NOT NULL, signed TEXT NOT NULL, actor TEXT NOT NULL REFERENCES accounts);
    CREATE TABLE IF NOT EXISTS issues (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, sample TEXT REFERENCES samples,
      name TEXT NOT NULL, severity TEXT NOT NULL, status TEXT NOT NULL, owner TEXT REFERENCES accounts,
      due TEXT, action TEXT, updated TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS audit (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, actor TEXT NOT NULL,
      date TEXT NOT NULL, entity TEXT NOT NULL, record TEXT NOT NULL, action TEXT NOT NULL, change TEXT NOT NULL,
      previous TEXT NOT NULL, hash TEXT NOT NULL);
    CREATE INDEX IF NOT EXISTS samples_client ON samples(client);
    CREATE INDEX IF NOT EXISTS trials_sample ON trials(sample);
    CREATE INDEX IF NOT EXISTS events_equipment ON equipment_events(equipment,date);
    CREATE INDEX IF NOT EXISTS reports_sample ON reports(sample);`;
  const revision2 = `
    CREATE TABLE projects (id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, client TEXT NOT NULL REFERENCES clients,
      name TEXT NOT NULL, contract TEXT, updated TEXT NOT NULL);
    CREATE TABLE locations (id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE, kind TEXT NOT NULL, updated TEXT NOT NULL,
      UNIQUE(kind,name));
    ALTER TABLE equipment ADD COLUMN location TEXT REFERENCES locations;
    ALTER TABLE equipment ADD COLUMN alert_days INTEGER NOT NULL DEFAULT 30;
    ALTER TABLE equipment ADD COLUMN controls TEXT NOT NULL DEFAULT 'Ambas';
    ALTER TABLE equipment_events ADD COLUMN decision TEXT;
    ALTER TABLE equipment_events ADD COLUMN validator TEXT REFERENCES accounts;
    ALTER TABLE samples ADD COLUMN project_id TEXT REFERENCES projects;
    ALTER TABLE samples ADD COLUMN due TEXT;
    ALTER TABLE specifications ADD COLUMN project_id TEXT REFERENCES projects;
    ALTER TABLE trials ADD COLUMN preparation TEXT;
    ALTER TABLE reports ADD COLUMN replaces TEXT REFERENCES reports;
    CREATE UNIQUE INDEX report_replacement ON reports(replaces) WHERE replaces IS NOT NULL;
    CREATE TABLE report_files (report TEXT PRIMARY KEY REFERENCES reports, content TEXT NOT NULL, digest TEXT NOT NULL, signature TEXT NOT NULL);
    CREATE TABLE work_plan (id TEXT PRIMARY KEY, project_id TEXT NOT NULL REFERENCES projects, material TEXT NOT NULL,
      method TEXT NOT NULL, active INTEGER NOT NULL, updated TEXT NOT NULL, UNIQUE(project_id,material,method));
    CREATE TABLE sample_plan (sample TEXT NOT NULL REFERENCES samples, method TEXT NOT NULL, PRIMARY KEY(sample,method));
    CREATE TABLE method_checks (id TEXT PRIMARY KEY, trial TEXT NOT NULL REFERENCES trials, method TEXT NOT NULL,
      engine TEXT NOT NULL, metric TEXT NOT NULL, label TEXT NOT NULL, unit TEXT NOT NULL, measured REAL NOT NULL,
      expected REAL NOT NULL, tolerance REAL NOT NULL, reference TEXT NOT NULL, passed INTEGER NOT NULL,
      reviewer TEXT NOT NULL REFERENCES accounts, checked TEXT NOT NULL);
    CREATE INDEX samples_project ON samples(project_id);
    CREATE INDEX equipment_location ON equipment(location);
    CREATE INDEX specifications_project ON specifications(project_id,method);
    PRAGMA user_version=2;`;
  const revision3 = `
    ALTER TABLE clients ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1));
    ALTER TABLE projects ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1));
    ALTER TABLE samples ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1));
    ALTER TABLE equipment ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1));
    ALTER TABLE trials ADD COLUMN replaces TEXT REFERENCES trials;
    CREATE UNIQUE INDEX trial_replacement ON trials(replaces) WHERE replaces IS NOT NULL;
    CREATE VIEW current_trials AS SELECT t.* FROM trials t WHERE NOT EXISTS (
      SELECT 1 FROM trials successor WHERE successor.replaces=t.id AND successor.status='Aprovado');
    CREATE INDEX audit_record_action ON audit(entity,record,action);
    PRAGMA user_version=3;`;
  let SQL, db, durable, actor = null, queue = Promise.resolve(), attempts = 0, nextLogin = 0;
  const query = (sql, args = [], source = db) => {
    const stmt = source.prepare(sql);
    try {
      stmt.bind(args.map(x => x === undefined ? null : x));
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      return rows;
    } finally { stmt.free(); }
  };
  const one = (sql, args, source) => query(sql, args, source)[0];
  function read(sql, args) {
    if (!/^\s*SELECT\b/i.test(sql) && !/^\s*PRAGMA\s+user_version\s*;?\s*$/i.test(sql)) throw new Error('A consulta é apenas de leitura.');
    return query(sql,args);
  }
  const get = key => one('SELECT value FROM meta WHERE key=?', [key])?.value;
  const set = (key, value) => db.run('INSERT INTO meta VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [key, value]);
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Luanda', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const role = () => actor?.role;
  const requireRole = (...roles) => { if (!roles.includes(role())) throw new Error('O seu perfil não pode executar esta operação.'); };
  const publicAccount = ({ hash, salt, ...account }) => account;
  const publicRow = (table, row) => row && (table === 'accounts' ? publicAccount(row) : row);
  const changes = (before, after) => Object.fromEntries(Object.keys(after).filter(k => before?.[k] !== after[k]).map(k => {
    if (['file','logo','signatureImage','stamp'].includes(k)) return [k, { alterado: true }];
    return [k, { antes: before?.[k] ?? null, depois: after[k] }];
  }));
  const sequence = (key, prefix) => {
    const year = today().slice(0, 4);
    const k = 'seq-' + key + '-' + year;
    const value = Number(get(k) || 0) + 1;
    set(k, String(value));
    return prefix + '-' + year.slice(2) + '-' + String(value).padStart(5, '0');
  };
  async function log(table, id, action, change, who = actor?.id || 'sistema') {
    const previous = one('SELECT hash FROM audit ORDER BY seq DESC LIMIT 1')?.hash || '';
    const entry = [uid(), who, now(), table, id, action, JSON.stringify(change), previous];
    db.run('INSERT INTO audit (id,actor,date,entity,record,action,change,previous,hash) VALUES (?,?,?,?,?,?,?,?,?)',
      [...entry, await digest(JSON.stringify(entry))]);
  }
  const configure = () => db.run('PRAGMA foreign_keys=ON');
  function open(binary) {
    const candidate = new SQL.Database(binary);
    try {
      const version = candidate.exec('PRAGMA user_version')[0].values[0][0];
      if (binary && (![1, 2, 3].includes(version) ||
          candidate.exec('PRAGMA quick_check')[0].values[0][0] !== 'ok')) throw new Error('Base incompatível ou danificada.');
      candidate.run('PRAGMA foreign_keys=ON');
      if (version < 3) {
        candidate.run('BEGIN;');
        if (!binary) candidate.run(schema);
        if (version < 2) candidate.run(revision2);
        candidate.run(revision3);
        candidate.run('COMMIT;');
      }
    } catch (error) { candidate.close(); throw error; }
    return candidate;
  }
  async function atomic(work) {
    const operation = queue.then(async () => {
      configure();
      db.run('BEGIN IMMEDIATE');
      let committed = false;
      try {
        const value = await work();
        db.run('COMMIT');
        committed = true;
        const data = db.export();
        configure();
        await persist(data);
        durable = data;
        return value;
      } catch (error) {
        if (committed) {
          db.close();
          db = open(durable);
        } else db.run('ROLLBACK');
        throw error;
      }
    });
    queue = operation.catch(() => {});
    return operation;
  }
  async function init() {
    SQL = await initSqlJs({ locateFile: file => 'vendor/' + file });
    db = open(await readVault());
    durable = db.export();
    configure();
  }
  function passwordValidation(password) {
    if (typeof password !== 'string' || password.length < 10 || password.length > 200) throw new Error('Use de 10 a 200 caracteres na palavra-passe.');
  }
  async function credentials(password) {
    passwordValidation(password);
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    return { salt, hash: await passwordHash(password, salt) };
  }
  async function setup(data) {
    if (one('SELECT id FROM accounts LIMIT 1')) throw new Error('A instalação já foi configurada.');
    if (!data.name?.trim() || !data.lab?.trim() || !data.login?.trim()) throw new Error('Preencha o laboratório e o administrador.');
    const auth = await credentials(data.password);
    const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const priv = JSON.stringify(await crypto.subtle.exportKey('jwk', keys.privateKey));
    const pub = JSON.stringify(await crypto.subtle.exportKey('jwk', keys.publicKey));
    const user = await atomic(async () => {
      if (one('SELECT id FROM accounts LIMIT 1')) throw new Error('A instalação já foi configurada.');
      const user = { id: uid(), login: data.login.trim(), name: data.name.trim(), title: 'Administrador',
        role: 'Admin', ...auth, active: 1, updated: now() };
      db.run('INSERT INTO accounts VALUES (?,?,?,?,?,?,?,?,?)', Object.values(user));
      set('settings', JSON.stringify({ name: data.lab.trim(), address: '', contact: '', logo: '' }));
      set('site', uid());
      set('signing-secret', priv);
      set('signing-public', pub);
      await log('accounts', user.id, 'Configuração inicial', publicAccount(user), user.id);
      return user;
    });
    actor = publicAccount(user);
  }
  async function login(login, password) {
    if (Date.now() < nextLogin) throw new Error('Aguarde alguns segundos antes de tentar novamente.');
    const row = one('SELECT * FROM accounts WHERE login=? COLLATE NOCASE AND active=1', [login.trim()]);
    const salt = row?.salt || 'AAAAAAAAAAAAAAAAAAAAAA==';
    const hash = await passwordHash(password, salt);
    if (!row || !equal(row.hash, hash)) {
      attempts++;
      nextLogin = Date.now() + Math.min(30000, Math.max(0, attempts - 2) * 2000);
      throw new Error('Credenciais inválidas.');
    }
    attempts = 0;
    nextLogin = 0;
    await atomic(() => log('accounts', row.id, 'Início de sessão', {}, row.id));
    actor = publicAccount(row);
  }
  const tables = {
    clients: { fields: 'name kind tax contact email phone address notes', roles: ['Admin', 'Revisor', 'Técnico'] },
    projects: { fields: 'code client name contract', roles: ['Admin', 'Revisor'], prefix: 'OB' },
    work_plan: { fields: 'project_id material method active', roles: ['Admin', 'Revisor'] },
    samples: { fields: 'code client material description project project_id due origin received collected technician notes', roles: ['Admin', 'Revisor', 'Técnico'], prefix: 'AM' },
    locations: { fields: 'name kind', roles: ['Admin', 'Revisor'] },
    equipment: { fields: 'code name model serial status notes location alert_days controls', roles: ['Admin', 'Revisor'], prefix: 'EQ' },
    equipment_events: { fields: 'equipment kind date due reference notes file decision', roles: ['Admin', 'Revisor'] },
    documents: { fields: 'code name revision kind notes file', roles: ['Admin', 'Revisor'], prefix: 'DOC' },
    methods: { fields: 'reference procedure version evidence', roles: ['Admin', 'Revisor'] },
    specifications: { fields: 'method client material metric min max rule uncertainty source revision active project_id', roles: ['Admin', 'Revisor'] },
    issues: { fields: 'code sample name severity status owner due action', roles: ['Admin', 'Revisor', 'Técnico'], prefix: 'NC' },
  };
  const archiveDependencies = {
    clients: [['samples','client','Amostras'],['projects','client','Obras'],['specifications','client','Critérios']],
    projects: [['samples','project_id','Amostras'],['work_plan','project_id','Plano de ensaios'],['specifications','project_id','Critérios']],
    samples: [['trials','sample','Ensaios'],['reports','sample','Relatórios'],['issues','sample','Ocorrências']],
    equipment: [['equipment_events','equipment','Eventos de equipamento'],['trials','equipment','Ensaios históricos']],
    trials: [['method_checks','trial','Comparações de referência'],['trials','replaces','Correções']],
  };
  const isReviewer = () => ['Admin','Revisor'].includes(role());
  const administrativeRecord = table => Object.hasOwn(archiveDependencies,table) && table!=='trials';
  const archived = (table,id) => id && Boolean(one('SELECT archived FROM '+table+' WHERE id=?',[id])?.archived);
  function recordActions(table,id) {
    if(!Object.hasOwn(archiveDependencies,table)) throw new Error('Registo desconhecido.');
    const row=one('SELECT * FROM '+table+' WHERE id=?',[id]);
    if(!row) throw new Error('O registo já não existe.');
    const links=archiveDependencies[table].flatMap(([target,column,label])=>{
      const count=one('SELECT COUNT(*) count FROM '+target+' WHERE '+column+'=?',[id]).count;
      return count ? [{label,count}] : [];
    });
    if(table==='trials') {
      const blocked=archived('samples',row.sample);
      const edit=!blocked && row.status==='Rascunho' && (isReviewer() || row.technician===actor?.id);
      if(edit) {
        const count=query('SELECT snapshot FROM reports WHERE sample=?',[row.sample])
          .filter(r=>JSON.parse(r.snapshot).trials?.some(t=>t.id===id)).length;
        if(count) links.push({label:'Relatórios',count});
      }
      return {edit,remove:edit&&!links.length,links,review:!blocked&&isReviewer()&&row.status==='Em revisão',
        successor:one('SELECT id,status FROM trials WHERE replaces=?',[id]),
        correct:!blocked&&isReviewer()&&row.status==='Aprovado'};
    }
    return {links,edit:!row.archived && tables[table].roles.includes(role()),
      remove:isReviewer()&&!row.archived&&!links.length,archive:isReviewer()&&!row.archived,restore:isReviewer()&&Boolean(row.archived)};
  }
  function denyRecreation(table,id) {
    if(one("SELECT seq FROM audit WHERE entity=? AND record=? AND action='Eliminação' LIMIT 1",[table,id])) {
      throw new Error('O registo foi eliminado. Abra um novo formulário.');
    }
  }
  async function changeRecord(table,id,action,reason) {
    requireRole('Admin','Revisor','Técnico');
    if(!['remove','archive','restore'].includes(action) || typeof reason!=='string' || !reason.trim() || reason.length>2000) {
      throw new Error('Indique um motivo válido até 2000 caracteres.');
    }
    return atomic(async()=>{
      const access=recordActions(table,id);
      if(!access[action]) throw new Error(access.links.length && action==='remove' ?
        'O registo tem dados associados. Consulte as ligações antes de continuar.' : 'O seu perfil ou o estado do registo impede esta operação.');
      const row=one('SELECT * FROM '+table+' WHERE id=?',[id]);
      const summary={motivo:reason.trim(),codigo:row.code||row.name||row.method};
      if(action==='remove') {
        if(table==='samples') {
          db.run('DELETE FROM sample_plan WHERE sample=?',[id]);
          db.run('DELETE FROM meta WHERE key=?',['abge-info:'+id]);
        }
        db.run('DELETE FROM '+table+' WHERE id=?',[id]);
        await log(table,id,'Eliminação',summary);
      } else {
        db.run('UPDATE '+table+' SET archived=?,updated=? WHERE id=?',[action==='archive'?1:0,now(),id]);
        await log(table,id,action==='archive'?'Arquivo':'Reativação',summary);
      }
    });
  }
  function latestTrial(id) {
    let trial=id, next;
    while((next=one("SELECT id FROM trials WHERE replaces=? AND status='Aprovado'",[trial]))) trial=next.id;
    return trial;
  }
  async function correctTrial(id,reason) {
    requireRole('Admin','Revisor');
    if(typeof reason!=='string'||!reason.trim()||reason.length>2000) throw new Error('Indique o motivo da correção até 2000 caracteres.');
    return atomic(async()=>{
      requireRole('Admin','Revisor');
      const access=recordActions('trials',id);
      if(!access.correct || access.successor) throw new Error('Este ensaio já tem uma correção ou não pode ser corrigido.');
      const trial=one('SELECT * FROM trials WHERE id=?',[id]);
      if(!LabCalcs.definitions[trial.method]) throw new Error('O método de origem já não está disponível.');
      const replacement=uid();
      upsert('trials',{...trial,id:replacement,replaces:id,equipment:null,status:'Rascunho',reviewer:null,reviewed:null,updated:now()});
      await log('trials',replacement,'Correção iniciada',{anterior:id,motivo:reason.trim()});
      return replacement;
    });
  }
  function equipmentChecks(equipment, date = today()) {
    const types = equipment.controls === 'Ambas' ? ['Calibração','Verificação'] : [equipment.controls];
    return types.filter(kind => kind !== 'Nenhuma').map(kind => {
      const event = one('SELECT * FROM equipment_events WHERE equipment=? AND kind=? AND date<=? ORDER BY date DESC,updated DESC,id DESC LIMIT 1',
        [equipment.id,kind,date]);
      const days = event?.due ? (Date.parse(event.due) - Date.parse(date)) / 86400000 : null;
      let status = 'Válida', tone = 'good';
      if (!event) { status = 'Sem registo'; tone = 'warning'; }
      else if (event.decision === 'Reprovada') { status = 'Reprovada'; tone = 'danger'; }
      else if (days !== null && days < 0) { status = 'Vencida'; tone = 'danger'; }
      else if (event.decision !== 'Aprovada' || days === null) { status = 'Por validar'; tone = 'warning'; }
      else if (days <= equipment.alert_days) { status = days === 0 ? 'Vence hoje' : 'Vence em ' + days + ' d'; tone = 'warning'; }
      return { kind,event,status,tone };
    });
  }
  const approvalContext = definition => JSON.stringify({ version:definition.version, quality:definition.quality, abge:definition.abge });
  function methodApproval(id) {
    const row = one('SELECT * FROM methods WHERE id=?', [id]);
    const definition = LabCalcs.definitions[id];
    if (!row || !definition) return;
    if ((definition.quality || definition.abge) && (row.reference !== definition.reference || get('approval-context:' + id) !== approvalContext(definition))) return;
    return row;
  }
  async function save(table, data) {
    const meta = tables[table];
    if (!meta) throw new Error('Registo desconhecido.');
    requireRole(...meta.roles);
    return atomic(async () => {
      requireRole(...meta.roles);
      const id = data.id || uid();
      const before = one('SELECT * FROM ' + table + ' WHERE id=?', [id]);
      if(administrativeRecord(table)) {
        if(!before) denyRecreation(table,id);
        if(before?.archived) throw new Error('Reative o registo antes de o editar.');
      }
      const row = { id };
      for (const field of meta.fields.split(' ')) row[field] = data[field] ?? null;
      for (const [field,target] of [['client','clients'],['project_id','projects'],['equipment','equipment'],['sample','samples']]) {
        if(row[field]!==before?.[field] && archived(target,row[field])) throw new Error('Selecione um registo ativo para esta associação.');
      }
      if (meta.prefix && !row.code) {
        do { row.code = sequence(table, meta.prefix); }
        while (one('SELECT id FROM ' + table + ' WHERE code=?', [row.code]));
      }
      if (table === 'methods') {
        const definition = LabCalcs.definitions[id];
        if (!definition || ![row.reference,row.procedure,row.version,row.evidence].every(x=>typeof x==='string' && x.trim())) {
          throw new Error('Complete a ficha de aprovação do método.');
        }
        if ((definition.quality || definition.abge) && row.reference !== definition.reference) {
          throw new Error('A referência está vinculada à variante de cálculo. Registe a edição verificada na evidência.');
        }
        row.reviewer = actor.id;
        if (definition.quality || definition.abge) set('approval-context:' + id, approvalContext(definition));
      }
      if (table === 'equipment_events') {
        if(archived('equipment',row.equipment)) throw new Error('Reative o equipamento antes de registar eventos.');
        if (!['Calibração','Verificação','Manutenção'].includes(row.kind) || !row.date) throw new Error('Indique o tipo e a data do evento.');
        if (row.due && row.date > row.due) throw new Error('A validade deve ser igual ou posterior à data do evento.');
        if (row.kind !== 'Manutenção') {
          row.decision ||= 'Pendente';
          if (!['Pendente','Aprovada','Reprovada'].includes(row.decision)) throw new Error('Selecione um resultado de validação.');
          if (row.decision !== 'Pendente' && (!row.reference || (row.decision === 'Aprovada' && !row.due))) {
            throw new Error('Indique a referência do certificado ou registo e a validade quando aprovar.');
          }
          row.validator = row.decision === 'Pendente' ? null : actor.id;
        } else { row.decision = null; row.validator = null; }
      }
      if (table === 'locations' && (!row.name?.trim() || !['Laboratório','Obra'].includes(row.kind))) {
        throw new Error('Indique o nome e o tipo do local.');
      }
      if (table === 'equipment') {
        row.alert_days = row.alert_days == null ? 30 : Number(row.alert_days);
        row.controls ||= 'Ambas';
        if (!Number.isInteger(row.alert_days) || row.alert_days < 1 || row.alert_days > 365 ||
            !['Ambas','Calibração','Verificação','Nenhuma'].includes(row.controls)) {
          throw new Error('Selecione os controlos e indique de 1 a 365 dias para o aviso.');
        }
      }
      if (table === 'projects' && before && row.client !== before.client &&
          one('SELECT id FROM samples WHERE project_id=? LIMIT 1',[id])) {
        throw new Error('O cliente da obra está fixado pelas amostras registadas.');
      }
      if (table === 'work_plan') {
        if (!row.project_id || !row.material || !LabCalcs.definitions[row.method]) throw new Error('Selecione a obra, o material e o método.');
        if(archived('projects',row.project_id)) throw new Error('Reative a obra antes de editar o plano.');
        row.active = row.active ? 1 : 0;
      }
      if (table === 'samples') {
        if (row.project_id) {
          const project = one('SELECT * FROM projects WHERE id=?',[row.project_id]);
          if (project?.client !== row.client) throw new Error('Selecione uma obra do cliente da amostra.');
          row.project = project.name;
        }
        if (row.due && row.due < row.received) throw new Error('O prazo deve ser igual ou posterior à receção.');
        if (row.collected && row.collected > row.received) throw new Error('A colheita não pode ser posterior à receção.');
        row.code = row.code.toUpperCase();
        if (!/^[A-Z0-9][A-Z0-9._/-]{0,63}$/.test(row.code)) throw new Error('Use até 64 letras, algarismos, pontos, barras, hífen ou sublinhado no código.');
        if (before && row.code !== before.code) throw new Error('O código de rastreabilidade foi fixado na receção.');
        if (before && ['client','project_id','material','received','collected'].some(k => before[k] !== row[k]) &&
          one("SELECT id FROM trials WHERE sample=? AND status<>'Rascunho' LIMIT 1", [id])) {
          throw new Error('Cliente, obra, material e datas da amostra estão fixados pelos ensaios em revisão ou aprovados.');
        }
      }
      if (table === 'specifications') {
        if (row.project_id) {
          const project = one('SELECT * FROM projects WHERE id=?',[row.project_id]);
          if (!project || (row.client && row.client !== project.client)) throw new Error('A obra deve pertencer ao cliente selecionado.');
          row.client = project.client;
        }
        row.min = row.min == null || row.min === '' ? null : LabCalcs.number(row.min);
        row.max = row.max == null || row.max === '' ? null : LabCalcs.number(row.max);
        row.uncertainty = row.rule === 'guard' ? LabCalcs.number(row.uncertainty) : 0;
        row.active = row.active ? 1 : 0;
        if (!LabMetrics.resolve(row.method,row.metric) || !row.source || !row.revision ||
          !['simple', 'guard'].includes(row.rule) || !Number.isFinite(row.uncertainty) || row.uncertainty < 0 ||
          [row.min, row.max].every(x => x == null) || [row.min, row.max].some(x => x != null && !Number.isFinite(x)) ||
          (row.min != null && row.max != null && row.min > row.max)) throw new Error('Verifique a métrica, os limites, a regra e a fonte.');
        if (row.active && one(`SELECT id FROM specifications WHERE id<>? AND active=1 AND method=? AND metric=? AND client IS ? AND material IS ? AND project_id IS ?`,
          [id, row.method, row.metric, row.client, row.material, row.project_id])) throw new Error('Já existe um critério ativo com o mesmo âmbito e métrica.');
      }
      row.updated = now();
      upsert(table, row);
      if (table === 'samples' && (!before || before.project_id !== row.project_id || before.material !== row.material)) {
        db.run('DELETE FROM sample_plan WHERE sample=?',[id]);
        db.run('INSERT INTO sample_plan SELECT ?,method FROM work_plan WHERE project_id=? AND material=? AND active=1',
          [id,row.project_id,row.material]);
      }
      await log(table, id, before ? 'Alteração' : 'Criação', changes(before, row));
      return id;
    });
  }
  function upsert(table, row) {
    const fields = Object.keys(row);
    db.run('INSERT INTO ' + table + ' (' + fields.join(',') + ') VALUES (' + fields.map(() => '?').join(',') +
      ') ON CONFLICT(id) DO UPDATE SET ' + fields.slice(1).map(k => k + '=excluded.' + k).join(','), fields.map(k => row[k]));
  }
  async function accountSave(data) {
    requireRole('Admin');
    if (!data.name || !data.login || !['Admin', 'Revisor', 'Técnico'].includes(data.role)) throw new Error('Complete o perfil.');
    const auth = data.password ? await credentials(data.password) : null;
    const self = await atomic(async () => {
      requireRole('Admin');
      const id = data.id || uid();
      const before = one('SELECT * FROM accounts WHERE id=?', [id]);
      if (!before && !auth) throw new Error('Defina uma palavra-passe inicial.');
      if (actor.id === id && (!data.active || data.role !== 'Admin')) throw new Error('Mantenha o administrador da sessão ativo.');
      const row = { id, login: data.login.trim(), name: data.name.trim(), title: data.title || '',
        role: data.role, ...(auth || { salt: before.salt, hash: before.hash }), active: data.active ? 1 : 0, updated: now() };
      upsert('accounts', row);
      await log('accounts', id, before ? 'Alteração' : 'Criação', { ...changes(publicRow('accounts', before), publicAccount(row)), credenciaisAlteradas: Boolean(auth) });
      return id === actor.id ? publicAccount(row) : null;
    });
    if (self) actor = self;
  }
  function criteria(method, sample) {
    const rows = query(`SELECT * FROM specifications WHERE method=? AND active=1
       AND (client IS NULL OR client=?) AND (material IS NULL OR material=?) AND (project_id IS NULL OR project_id=?)
       ORDER BY (project_id IS NOT NULL) DESC,(client IS NOT NULL)+(material IS NOT NULL) DESC,(client IS NOT NULL) DESC,updated DESC,id DESC`,
    [method, sample.client, sample.material, sample.project_id]);
    const valid = rows.filter(row => LabMetrics.resolve(method,row.metric)).map(({project_id,...row}) => project_id ? {...row,project_id} : row);
    return valid.filter((row, i) => valid.findIndex(r => r.metric === row.metric) === i);
  }
  async function trialSave(data, submit = false) {
    requireRole('Admin', 'Revisor', 'Técnico');
    return atomic(async () => {
      requireRole('Admin', 'Revisor', 'Técnico');
      const sample = one('SELECT * FROM samples WHERE id=?', [data.sample]);
      const definition = LabCalcs.definitions[data.method];
      const technician = one('SELECT id FROM accounts WHERE id=? AND active=1', [data.technician]);
      if (!sample || !definition || !technician || !data.performed) throw new Error('Indique a amostra, o método, o técnico e a data.');
      if(sample.archived) throw new Error('Reative a amostra antes de alterar os ensaios.');
      if (data.performed < (sample.collected || sample.received)) throw new Error('A execução deve ser posterior à colheita ou receção.');
      if (role() === 'Técnico' && actor.id !== technician.id) throw new Error('Atribua o ensaio à sua conta.');
      const id = data.id || uid();
      const before = one('SELECT * FROM trials WHERE id=?', [id]);
      if (before && (before.status !== 'Rascunho' || (role() === 'Técnico' && before.technician !== actor.id))) throw new Error('Este registo está protegido.');
      if (before && (before.sample!==sample.id || before.method!==data.method)) throw new Error('A amostra e o método do ensaio são fixos.');
      if (!before) denyRecreation('trials',id);
      const calculated = LabCalcs.calculate(data.method, data.readings);
      if (data.method===LabConcrete.method && data.readings.fields.collected && data.readings.fields.collected > data.performed) {
        throw new Error('A data do registo deve ser igual ou posterior à colheita da betonagem.');
      }
      const method = methodApproval(data.method);
      const protocol = { reference: method?.reference || definition.reference, version: method?.version || '',
        engine: definition.version, formula: definition.formula, source: definition.source,
        procedure: method?.procedure || definition.procedure, evidence: method?.evidence || '', approval: method?.updated || '',
        ...(definition.quality ? { quality: definition.quality } : {}),
        ...(definition.abge ? { abge:definition.abge } : {}),
        ...(before?.equipment ? { equipment:JSON.parse(before.protocol).equipment } : {}) };
      const calculation = { ...calculated, results: LabCalcs.assess(calculated.results, criteria(data.method, sample)) };
      if (submit) {
        if (calculation.errors.length) throw new Error('Resolva os erros de cálculo antes de enviar para revisão.');
        if (data.method===LabConcrete.method && calculated.pending) throw new Error('Conclua as roturas pendentes antes de enviar para revisão.');
        if (!method) throw new Error('O método precisa de aprovação documentada no catálogo.');
      }
      const row = { id, sample: sample.id, method: data.method, technician: technician.id, equipment: before?.equipment || null,
        performed: data.performed, status: submit ? 'Em revisão' : 'Rascunho', readings: JSON.stringify(data.readings),
        calculation: JSON.stringify(calculation), protocol: JSON.stringify(protocol), observations: data.observations || '',
        preparation: data.preparation || '',
        reviewer: null, reviewed: null, updated: now() };
      upsert('trials', row);
      await log('trials', id, submit ? 'Enviado para revisão' : before ? 'Alteração' : 'Criação', changes(before, row));
      return id;
    });
  }
  function blankReadings(definition) {
    return {fields:{},groups:Object.fromEntries(definition.groups.map(g=>[g.id,g.initial.length ?
      g.initial.map(values=>({...values})) : Array.from({length:g.count},()=>({}))]))};
  }
  async function startPlan(sampleId) {
    requireRole('Admin','Revisor','Técnico');
    return atomic(async()=>{
      requireRole('Admin','Revisor','Técnico');
      const sample = one('SELECT * FROM samples WHERE id=?',[sampleId]);
      if (!sample || sample.archived) throw new Error('Selecione uma amostra ativa.');
      const pending = query(`SELECT method FROM sample_plan p WHERE sample=?
        AND NOT EXISTS (SELECT 1 FROM trials t WHERE t.sample=p.sample AND t.method=p.method) ORDER BY method`,[sampleId]);
      for (const {method} of pending) {
        const def = LabCalcs.definitions[method];
        const readings = blankReadings(def);
        const id=uid(), updated=now();
        const row = {id,sample:sampleId,method,technician:actor.id,equipment:null,performed:today(),status:'Rascunho',
          readings:JSON.stringify(readings),calculation:JSON.stringify(LabCalcs.calculate(method,readings)),
          protocol:JSON.stringify({reference:def.reference,formula:def.formula,source:def.source,procedure:def.procedure,engine:def.version,
            ...(def.quality ? {quality:def.quality} : {})}),observations:'',preparation:'',reviewer:null,reviewed:null,updated};
        upsert('trials',row);
        await log('trials',id,'Rascunho criado pelo plano',{sample:sample.code,method});
      }
      return pending.length;
    });
  }
  async function review(id, approve, reason) {
    requireRole('Admin', 'Revisor');
    return atomic(async () => {
      requireRole('Admin', 'Revisor');
      const row = one('SELECT * FROM trials WHERE id=?', [id]);
      if (!row || row.status !== 'Em revisão') throw new Error('O ensaio precisa de estar em revisão.');
      if(archived('samples',row.sample)) throw new Error('Reative a amostra antes de rever os ensaios.');
      if (approve) {
        if (JSON.parse(get('settings')).separateReview && row.technician === actor.id) {
          throw new Error('Este ensaio deve ser aprovado por outro revisor.');
        }
        const approved = methodApproval(row.method);
        const protocol = JSON.parse(row.protocol);
        if (approved?.updated !== protocol.approval) throw new Error('A versão do método mudou. Devolva o ensaio para recalcular.');
        const current = LabCalcs.definitions[row.method];
        if (protocol.quality && (current?.version !== protocol.engine || JSON.stringify(current?.quality) !== JSON.stringify(protocol.quality))) {
          throw new Error('A ficha LAB_5 foi atualizada. Devolva o ensaio para recalcular com a nova referência.');
        }
        if (protocol.abge && (current?.version!==protocol.engine || JSON.stringify(current.abge)!==JSON.stringify(protocol.abge))) {
          throw new Error('A ficha ABGE foi atualizada. Devolva o ensaio para recalcular.');
        }
        const results = JSON.parse(row.calculation).results;
        const checked = LabCalcs.assess(results, criteria(row.method, one('SELECT * FROM samples WHERE id=?', [row.sample])));
        if (results.some((r, i) => JSON.stringify(r.criterion) !== JSON.stringify(checked[i].criterion))) {
          throw new Error('Os critérios aplicáveis mudaram. Devolva o ensaio para recalcular.');
        }
      } else if (!reason?.trim()) throw new Error('Indique o motivo da devolução.');
      const updated = now();
      const status = approve ? 'Aprovado' : 'Rascunho';
      db.run('UPDATE trials SET status=?,reviewer=?,reviewed=?,updated=? WHERE id=?', [status, actor.id, updated, updated, id]);
      await log('trials', id, approve ? 'Aprovação técnica' : 'Devolução', { status, motivo: reason || '' });
    });
  }
  async function checkReference(trialId, data) {
    requireRole('Admin','Revisor');
    return atomic(async()=>{
      requireRole('Admin','Revisor');
      const trial = one('SELECT * FROM trials WHERE id=?',[trialId]);
      if (!trial || trial.status!=='Aprovado') throw new Error('A comparação exige um ensaio aprovado com resultados fixos.');
      const measurement = JSON.parse(trial.calculation).results.find(r=>r.id===data.metric);
      const expected=LabCalcs.number(data.expected), tolerance=LabCalcs.number(data.tolerance);
      if (!Number.isFinite(measurement?.value) || !Number.isFinite(expected) || !Number.isFinite(tolerance) || tolerance<0 ||
          !data.reference?.trim()) throw new Error('Indique a métrica, o resultado de referência, a tolerância e a evidência.');
      const difference = Math.abs(measurement.value-expected);
      const row = { id:uid(),trial:trial.id,method:trial.method,engine:JSON.parse(trial.protocol).engine,
        metric:measurement.id,label:measurement.label,unit:measurement.unit || '',measured:measurement.value,expected,tolerance,
        reference:data.reference.trim(),passed:difference<=tolerance ? 1 : 0,reviewer:actor.id,checked:now() };
      upsert('method_checks',row);
      await log('method_checks',row.id,'Comparação de referência',row);
      return row.passed;
    });
  }
  function pdfApproval(id) {
    return JSON.parse(get('pdf-approval:'+LabPdfForms.revision+':'+id) || 'null');
  }
  async function reviewPdfModel(id,record) {
    return atomic(async()=>{
      requireRole('Admin','Revisor');
      if (!Object.hasOwn(LabPdfForms.models,id)) throw new Error('O modelo não tem um impresso de referência.');
      if (typeof record.evidence!=='string' || !record.evidence.trim() || record.evidence.length>1000 ||
          ![true,false].includes(record.accepted)) throw new Error('Registe a evidência da conferência em A4.');
      const previous=pdfApproval(id);
      if (!record.accepted && !previous?.accepted) throw new Error('Este modelo não tem aprovação ativa.');
      const approval={accepted:record.accepted,evidence:record.evidence.trim(),
        reviewer:actor.name,date:now()};
      set('pdf-approval:'+LabPdfForms.revision+':'+id,JSON.stringify(approval));
      await log('pdf-models',id,approval.accepted?'Modelo A4 aprovado':'Aprovação A4 revogada',
        {...approval,revision:LabPdfForms.revision});
    });
  }
  async function settingsSave(settings) {
    requireRole('Admin');
    if (!settings.name?.trim()) throw new Error('Indique o nome do laboratório.');
    await atomic(async () => {
      requireRole('Admin');
      const before = JSON.parse(get('settings'));
      const after={...before,...settings};
      if (!Object.keys(changes(before,after)).length) return;
      set('settings', JSON.stringify(after));
      await log('meta', 'settings', 'Alteração', changes(before, after));
    });
  }
  const abgeInfo = sample => JSON.parse(get('abge-info:' + sample) || '{}');
  async function saveAbgeInfo(sample, data) {
    requireRole('Admin','Revisor','Técnico');
    await atomic(async()=>{
      requireRole('Admin','Revisor','Técnico');
      if (!one('SELECT id FROM samples WHERE id=? AND archived=0',[sample])) throw new Error('Selecione uma amostra ativa.');
      const before=abgeInfo(sample);
      const keys=['lane','offset','depth','application','plant','roadClass','pavement','unified','satcc'];
      const after=Object.fromEntries(keys.map(k=>[k,String(data[k]??'').trim()]));
      if (['offset','depth'].some(k=>after[k]!==''&&!Number.isFinite(LabCalcs.number(after[k]))) ||
          (after.depth!==''&&LabCalcs.number(after.depth)<0)) throw new Error('Confira a distância ao eixo e a profundidade.');
      set('abge-info:' + sample,JSON.stringify(after));
      await log('samples',sample,'Dados S. ABGE',changes(before,after));
    });
  }
  async function issueReport(snapshot, replacementId = '') {
    requireRole('Admin', 'Revisor');
    return atomic(async () => {
      requireRole('Admin', 'Revisor');
      if(!['Ficha','Relatório'].includes(snapshot.kind) || (snapshot.kind==='Ficha' && !snapshot.trials?.[0]?.id)) {
        throw new Error('Selecione um documento válido para emissão.');
      }
      snapshot=LabOutput.snapshot(snapshot.sample.id,snapshot.kind==='Ficha'?snapshot.trials[0].id:'',snapshot.details);
      const source = replacementId ? one('SELECT * FROM reports WHERE id=?',[replacementId]) : null;
      if (replacementId && (!source || source.sample !== snapshot.sample.id || source.kind !== snapshot.kind ||
          (snapshot.kind === 'Ficha' && latestTrial(JSON.parse(source.snapshot).trials[0].id) !== snapshot.trials[0].id) ||
          one('SELECT id FROM reports WHERE replaces=?',[replacementId]) || !snapshot.details.correction?.trim())) {
        throw new Error('A retificação precisa do mesmo âmbito, de um motivo e de um boletim que ainda esteja em vigor.');
      }
      const id = uid(), code = sequence('reports', snapshot.kind === 'Ficha' ? 'FE' : 'RL'), signed = now();
      const model = LabPdfForms.describe(snapshot);
      const data = { ...snapshot, code, signed, signer: actor.name, signerTitle: actor.title, site: get('site'),
        pdfModel:{...model,approved:Boolean(pdfApproval(model.id)?.accepted)},
        ...(source ? { replacesCode:source.code } : {}) };
      const json = JSON.stringify(data);
      const h = await digest(json);
      const key = await crypto.subtle.importKey('jwk', JSON.parse(get('signing-secret')), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
      const signature = b64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, encoder.encode(json))));
      const file = await LabPdf.generate(data,h), fileHash = await binaryDigest(file);
      const fileSignature = b64(new Uint8Array(await crypto.subtle.sign({ name:'ECDSA',hash:'SHA-256' },key,encoder.encode(h + ':' + fileHash))));
      const row = { id, code, sample: snapshot.sample.id, kind: snapshot.kind, snapshot: json,
        signature, digest: h, signed, actor: actor.id, replaces:source?.id || null };
      db.run('INSERT INTO reports VALUES (?,?,?,?,?,?,?,?,?,?)', Object.values(row));
      db.run('INSERT INTO report_files VALUES (?,?,?,?)',[id,b64(file),fileHash,fileSignature]);
      await log('reports', id, source ? 'Retificação assinada' : 'Emissão assinada', { code, digest:h, pdf:fileHash, anterior:source?.code || '' });
      return row;
    });
  }
  async function archivedPdf(row, source = db, publicKey) {
    const file = one('SELECT * FROM report_files WHERE report=?',[row.id],source);
    if (!file) return null;
    const content = bytes(file.content);
    const key = publicKey || await verificationKey(source);
    if (file.digest !== await binaryDigest(content) || !await crypto.subtle.verify({ name:'ECDSA',hash:'SHA-256' },key,
      bytes(file.signature),encoder.encode(row.digest + ':' + file.digest))) throw new Error('O PDF arquivado não passou a verificação de integridade.');
    return content;
  }
  async function verifyReport(code, hash) {
    const row = one('SELECT * FROM reports WHERE code=? COLLATE NOCASE', [code]);
    if (!row) return null;
    const ok = (!hash || hash === row.digest) && await reportSignature(row,await verificationKey(db));
    return { row, ok };
  }
  const verificationKey = source => crypto.subtle.importKey('jwk',
    JSON.parse(one("SELECT value FROM meta WHERE key='signing-public'",[],source).value),
    {name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  const reportSignature = async (row,key) => row.digest === await digest(row.snapshot) &&
    await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,bytes(row.signature),encoder.encode(row.snapshot));
  async function verifyAudit(source = db) {
    let previous = '';
    for (const e of query('SELECT * FROM audit ORDER BY seq',[],source)) {
      const hash = await digest(JSON.stringify([e.id, e.actor, e.date, e.entity, e.record, e.action, e.change, e.previous]));
      if (e.previous !== previous || e.hash !== hash) return { ok: false, seq: e.seq };
      previous = hash;
    }
    return { ok: true };
  }
  async function backup(password) {
    requireRole('Admin');
    passwordValidation(password);
    await atomic(() => {
      requireRole('Admin');
      return log('backup', get('site'), 'Cópia portátil', {});
    });
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await keyFrom(password, salt, ['encrypt']);
    await queue;
    requireRole('Admin');
    const raw = durable;
    if (4 * Math.ceil((raw.length+16)/3) + 128 > backupLimit) throw new Error('A base excede a capacidade da cópia portátil.');
    const encrypted = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: encoder.encode('ESTRATO-1') }, key, raw);
    return encoder.encode(JSON.stringify({ format: 'ESTRATO-1', salt: b64(salt), iv: b64(iv), data: b64(new Uint8Array(encrypted)) }));
  }
  async function recordVerifiedBackup(info) {
    requireRole('Admin');
    await atomic(async()=>{
      requireRole('Admin');
      if (info.site !== get('site')) return;
      set('verified-backup',JSON.stringify({verified:now(),created:info.created}));
      await log('backup',get('site'),'Cópia portátil verificada',
        {created:info.created,samples:info.samples,reports:info.reports,pdfs:info.pdfs});
    });
  }
  async function exportBackup(password) {
    const content = await backup(password);
    const info = await inspectBackup(content,password);
    requireRole('Admin');
    if (!await saveFile('Estrato-' + today() + '.estrato','application/octet-stream',content)) return false;
    await recordVerifiedBackup(info);
    return true;
  }
  const backupLimit = 128 * 1024 * 1024;
  async function decryptBackup(content,password) {
    if (hasAccounts()) requireRole('Admin');
    passwordValidation(password);
    if (!(content instanceof Uint8Array) || content.length>backupLimit) throw new Error('A cópia portátil excede o tamanho suportado.');
    let parsed;
    try { parsed = JSON.parse(decoder.decode(content)); } catch { throw new Error('Formato de cópia incompatível.'); }
    if (parsed?.format !== 'ESTRATO-1' || typeof parsed.data!=='string' || typeof parsed.salt!=='string' ||
        typeof parsed.iv!=='string' || parsed.salt.length!==24 || parsed.iv.length!==16) throw new Error('Formato de cópia incompatível.');
    const key = await keyFrom(password, bytes(parsed.salt), ['decrypt']);
    let data;
    try {
      data = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes(parsed.iv),
        additionalData: encoder.encode('ESTRATO-1') }, key, bytes(parsed.data)));
    } catch { throw new Error('Palavra-passe inválida ou cópia danificada.'); }
    const candidate = open(data);
    try {
      if (candidate.exec('PRAGMA foreign_key_check').length) throw new Error('A cópia contém vínculos inválidos.');
      const audit = await verifyAudit(candidate);
      if (!audit.ok) throw new Error('A cadeia de auditoria da cópia diverge no evento ' + audit.seq + '.');
      const reports = query('SELECT id,code,digest,snapshot,signature FROM reports',[],candidate);
      const site = one("SELECT value FROM meta WHERE key='site'",[],candidate)?.value;
      if (!site || !one("SELECT 1 FROM accounts WHERE role='Admin' AND active=1 LIMIT 1",[],candidate)) {
        throw new Error('A cópia não contém uma instalação com administração ativa.');
      }
      const key = await verificationKey(candidate);
      const expected = new Set(query(`SELECT record,change FROM audit WHERE entity='reports'
        AND action IN ('Emissão assinada','Retificação assinada')`,[],candidate)
        .filter(e=>JSON.parse(e.change).pdf).map(e=>e.record));
      let pdfs = 0;
      for (const row of reports) {
        if (!await reportSignature(row,key)) throw new Error('Falhou a assinatura do boletim ' + row.code + '.');
        if (await archivedPdf(row,candidate,key)) pdfs++;
        else if (expected.has(row.id)) throw new Error('Falta o PDF arquivado do boletim ' + row.code + '.');
      }
      const lab = one("SELECT value FROM meta WHERE key='settings'",[],candidate)?.value;
      const created = one("SELECT date FROM audit WHERE entity='backup' AND action='Cópia portátil' ORDER BY seq DESC LIMIT 1",[],candidate)?.date || null;
      return { candidate,info:{ site,created,laboratory:lab ? JSON.parse(lab).name : '',
        samples:one('SELECT COUNT(*) n FROM samples',[],candidate).n,reports:reports.length,pdfs } };
    } catch (error) { candidate.close(); throw error; }
  }
  async function inspectBackup(content,password,recordVerification = false) {
    const {candidate,info} = await decryptBackup(content,password);
    try {
      if (hasAccounts()) requireRole('Admin');
      if (recordVerification) await recordVerifiedBackup(info);
      return info;
    } finally { candidate.close(); }
  }
  async function restore(content, password) {
    if (hasAccounts()) requireRole('Admin');
    const {candidate} = await decryptBackup(content,password);
    const operation = queue.then(async () => {
      try {
        if (hasAccounts()) requireRole('Admin');
        candidate.run("DELETE FROM meta WHERE key='verified-backup'");
        const data = candidate.export();
        await persist(data);
        db.close();
        db = candidate;
        configure();
        durable = data;
        actor = null;
      } catch (error) { candidate.close(); throw error; }
    });
    queue = operation.catch(()=>{});
    await operation;
  }
  const hasAccounts = () => Boolean(one('SELECT id FROM accounts LIMIT 1'));
  globalThis.LabStore = { init, hasAccounts, setup, login, logout: () => { actor = null; }, actor: () => actor && {...actor},
    save, accountSave, trialSave, startPlan, blankReadings, review, checkReference, query:read, one:(sql,args)=>read(sql,args)[0],
    recordActions, changeRecord, correctTrial, latestTrial, settingsSave, settings: () => JSON.parse(get('settings') || '{}'),
    issueReport, verifyReport, archivedPdf, verifyAudit, criteria, methodApproval, backup, inspectBackup, restore, today, host, b64, bytes, encoder, publicAccount, equipmentChecks,
    exportBackup, backupLimit,lastVerifiedBackup:()=>JSON.parse(get('verified-backup') || 'null'), abgeInfo, saveAbgeInfo,pdfApproval,reviewPdfModel,
    saveFile, platform: android ? 'android' : windows ? 'windows' : 'preview' };
})();
