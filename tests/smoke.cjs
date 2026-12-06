const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');

const repo = path.resolve(__dirname, '..');
const assets = path.join(repo, '.build', 'web');
const native = process.argv.includes('--windows');
const nativeDirectory = process.argv.find(x=>x.startsWith('--windows-dir='))?.slice('--windows-dir='.length);
const lab5 = process.argv.includes('--lab5');
const abge = process.argv.includes('--abge');
const gama = process.argv.includes('--gama');
const concrete = process.argv.includes('--concrete');
const records = process.argv.includes('--records');
const largeVault = process.argv.includes('--large-vault');
const oldArchive = process.argv.find(x=>x.startsWith('--migrate='))?.slice('--migrate='.length);
const migrationCount = Number(process.argv.find(x=>x.startsWith('--migration-count='))?.slice('--migration-count='.length) ?? 2);
const data = fs.mkdtempSync(path.join(repo, '.build', 'smoke-'));
if (oldArchive) fs.copyFileSync(oldArchive,path.join(data,'laboratorio.vault'));
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const types = { '.js': 'text/javascript', '.wasm': 'application/wasm', '.css': 'text/css', '.html': 'text/html' };

function server() {
  return http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    const name = path.resolve(assets, '.' + url.pathname);
    if (!name.startsWith(assets + path.sep) || !fs.existsSync(name) || !fs.statSync(name).isFile()) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': types[path.extname(name)] || 'application/octet-stream' });
    fs.createReadStream(name).pipe(res);
  });
}

async function port() {
  const probe = net.createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const p = probe.address().port;
  await new Promise(resolve => probe.close(resolve));
  return p;
}

class CDP {
  constructor(url) {
    this.socket = new WebSocket(url);
    this.ready = once(this.socket, 'open');
    this.index = 0;
    this.pending = new Map();
    this.errors = [];
    this.socket.addEventListener('message', e => {
      const msg = JSON.parse(e.data);
      const req = this.pending.get(msg.id);
      if (req) {
        this.pending.delete(msg.id);
        clearTimeout(req.timer);
        if (msg.error) req.reject(new Error(msg.error.message)); else req.resolve(msg.result);
      }
      if (msg.method === 'Runtime.exceptionThrown') this.errors.push(msg.params.exceptionDetails);
    });
  }
  async send(method, params = {}) {
    await this.ready;
    return new Promise((resolve, reject) => {
      const id = ++this.index;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error('Sem resposta do WebView a ' + method));
      }, largeVault && method === 'Runtime.evaluate' ? 120000 : 25000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
}
async function waitFor(fn, description, duration = 25000) {
  const end = Date.now() + duration;
  let last;
  while (Date.now() < end) {
    try { const result = await fn(); if (result) return result; }
    catch (error) { last = error; }
    await sleep(150);
  }
  throw new Error('Tempo excedido: ' + description + (last ? ' | ' + last.message : ''));
}

async function workflow(page) {
  const methodId = lab5 ? 'lab5-la' : 'la';
  const material = lab5 ? 'Solo' : 'Agregado';
  const wait = (selector, description = selector) => waitFor(() => page.eval('Boolean(document.querySelector(' + JSON.stringify(selector) + '))'), description);
  const formClosed = description=>waitFor(async()=>{
    const state=await page.eval('({closed:!document.getElementById("dialog").open,error:document.querySelector("#modal-form .form-error")?.textContent})');
    if (state.error) throw new Error(state.error);
    return state.closed;
  },description,45000);
  const clickAction = a => waitFor(() => page.eval(`(() => {
    const button = document.querySelector(${JSON.stringify('[data-action="' + a + '"]:not(:disabled)')});
    if (!button) return false;
    button.click();
    return true;
  })()`), a);
  const form = async (selector, values, button) => page.eval(`(() => {
    const form = document.querySelector(${JSON.stringify(selector)});
    for (const [key, value] of Object.entries(${JSON.stringify(values)})) {
      const field = form.elements.namedItem(key);
      if (!field) throw Error('Campo ausente: ' + key);
      if (field.type === 'checkbox') field.checked = value; else field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    form.requestSubmit(form.querySelector(${JSON.stringify(button || '[type="submit"]')}));
  })()`);
  await waitFor(async () => {
    const body = await page.eval('document.body.innerText');
    if (body.includes('Não foi possível abrir o arquivo local')) throw new Error(body);
    return body.includes('Configurar laboratório');
  }, 'arranque e SQLite');
  await form('#auth-form', { lab: 'Laboratório Exemplo', name: 'Ana Técnica', login: 'ana', password: 'Exemplo-Ana-2026!' });
  await wait('#main');
  await clickAction('nav:clients');
  await clickAction('new:clients');
  await wait('#modal-form');
  await form('#modal-form', { name: 'Cliente de Demonstração', kind: 'Empresa', email: 'exemplo@example.invalid', address: 'Luanda' });
  await waitFor(() => page.eval('LabStore.one("SELECT name FROM clients")?.name'), 'cliente guardado');
  await formClosed('formulário do cliente fechado');
  const client = await page.eval('LabStore.one("SELECT id FROM clients").id');
  if(records) {
    const fixture=await page.eval(`(async()=>{
      const S=LabStore, client=${JSON.stringify(client)}, technician=S.actor().id, performed=S.today();
      await S.save('methods',{id:'la',reference:'Referência de teste',version:'1',procedure:'Procedimento de teste',evidence:'Verificação'});
      const project=await S.save('projects',{client,name:'Obra de ensaio'});
      const sample=await S.save('samples',{client,project_id:project,material:'Agregado',received:performed,technician});
      const spare=await S.save('samples',{client,material:'Agregado',received:performed,technician});
      const equipment=await S.save('equipment',{name:'Equipamento de ensaio',status:'Em serviço'});
      const draft={sample,method:'la',technician,performed,readings:{fields:{grading:'A',initial:'5000',final:'3850'},groups:{}}};
      const unwanted=await S.trialSave(draft);
      const trial=await S.trialSave(draft,true);
      await S.review(trial,true,'Verificado');
      const original=await S.issueReport(LabOutput.snapshot(sample,trial,{observations:'Original'}));
      return {project,sample,spare,equipment,trial,unwanted,original:original.id,oldCode:original.code,draft};
    })()`);
    const {project,sample,spare,equipment,trial,unwanted,original,oldCode,draft}=fixture;
    await clickAction('nav:samples');
    await clickAction('record-menu:samples:'+spare);
    await clickAction('edit:samples:'+spare);
    await form('#modal-form',{origin:'Origem corrigida'});
    await waitFor(()=>page.eval(`LabStore.one("SELECT origin FROM samples WHERE id=?",[${JSON.stringify(spare)}]).origin==="Origem corrigida"`),'edição a partir da lista');
    await clickAction('nav:samples');
    await clickAction('record-menu:samples:'+spare);
    await clickAction('record-remove:samples:'+spare);
    await form('#modal-form',{reason:'Amostra duplicada'});
    await formClosed('eliminação confirmada');
    assert.equal(await page.eval(`!LabStore.one("SELECT id FROM samples WHERE id=?",[${JSON.stringify(spare)}])`),true);
    await clickAction('record-menu:samples:'+sample);
    assert.equal(await page.eval('!!document.querySelector("#dialog [data-action^=record-remove]")'),false);
    await clickAction('record-archive:samples:'+sample);
    await form('#modal-form',{reason:'Arquivo de demonstração'});
    await formClosed('amostra arquivada');
    assert.equal(await page.eval(`!document.querySelector('[data-action="record-menu:samples:${sample}"]')`),true);
    await clickAction('archive-filter');
    await clickAction('record-menu:samples:'+sample);
    await clickAction('record-restore:samples:'+sample);
    await form('#modal-form',{reason:'Retomar a execução'});
    await formClosed('amostra reativada');
    await clickAction('nav:trials');
    await clickAction('record-menu:trials:'+unwanted);
    await clickAction('record-remove:trials:'+unwanted);
    await form('#modal-form',{reason:'Rascunho duplicado'});
    await formClosed('rascunho eliminado');
    await clickAction('record-menu:trials:'+trial);
    await clickAction('trial-correct:'+trial);
    await form('#modal-form',{reason:'Leitura final transcrita incorretamente'});
    await wait('#trial-form');
    const revised=await page.eval(`LabStore.one("SELECT id FROM trials WHERE replaces=?",[${JSON.stringify(trial)}]).id`);
    await form('#trial-form',{'f.final':'3750'},'[value="submit"]');
    await clickAction('approve-trial:'+revised);
    await form('#modal-form',{reason:'Leitura corrigida conferida'});
    await waitFor(()=>page.eval(`LabStore.one("SELECT status FROM trials WHERE id=?",[${JSON.stringify(revised)}]).status==="Aprovado" &&
      Boolean(document.querySelector('#dialog [data-action="record-menu:trials:${revised}"]'))`),'correção aprovada e detalhe visível',45000);
    await clickAction('close');
    await clickAction('nav:reports');
    await clickAction('record-menu:reports:'+original);
    await clickAction('report-correct:'+original);
    await form('#modal-form',{correction:'Substituição do resultado aprovado'});
    await clickAction('sign');
    await waitFor(()=>page.eval('Boolean(LabStore.one("SELECT id FROM reports WHERE replaces IS NOT NULL")) && !document.querySelector("#dialog [data-action=sign]")'),'retificação assinada',45000);
    const checks=await page.eval(`(async()=>{
      const S=LabStore, old=await S.verifyReport(${JSON.stringify(oldCode)});
      const row=S.one('SELECT * FROM reports WHERE replaces=?',[${JSON.stringify(original)}]);
      const updated=await S.verifyReport(row.code), trial=${JSON.stringify(trial)}, sample=${JSON.stringify(sample)};
      const before=JSON.parse(old.row.snapshot), after=JSON.parse(updated.row.snapshot);
      const stops=async fn=>{try{await fn(); return false;}catch{return true;}};
      const prevented=await Promise.all([
        stops(()=>S.changeRecord('projects',${JSON.stringify(project)},'remove','Com amostra associada')),
        stops(()=>S.changeRecord('trials',trial,'remove','Ensaio aprovado')),
        stops(()=>S.trialSave({...(${JSON.stringify(draft)}),id:${JSON.stringify(unwanted)}})),
        stops(()=>S.query('DELETE FROM samples')),
        stops(()=>S.correctTrial(trial,'Segunda correção da mesma versão')),
      ]);
      const tech=await S.accountSave({name:'Técnico de teste',login:'tecnico',role:'Técnico',password:'Teste-Tecnico!',active:true});
      await S.login('tecnico','Teste-Tecnico!');
      S.actor().role='Admin';
      prevented.push(await stops(()=>S.changeRecord('equipment',${JSON.stringify(equipment)},'remove','Sem privilégios')));
      await S.login('ana','Exemplo-Ana-2026!');
      return {old:old.ok,corrected:updated.ok,before:before.trials[0].calculation.results[0].value,
        after:after.trials[0].calculation.results[0].value,replaced:!S.one('SELECT id FROM current_trials WHERE id=?',[trial]),
        ready:S.one('SELECT COUNT(*) n FROM current_trials WHERE sample=?',[sample]).n,
        audit:(await S.verifyAudit()).ok,prevented,files:Boolean(await S.archivedPdf(old.row))&&Boolean(await S.archivedPdf(updated.row))};
    })()`);
    assert.deepEqual(checks,{old:true,corrected:true,before:23,after:25,replaced:true,ready:1,audit:true,prevented:Array(6).fill(true),files:true});
    if(!native) {
      await page.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
      await clickAction('close');
      await clickAction('nav:samples');
      await clickAction('record-menu:samples:'+sample);
      const mobile=await page.eval(`(()=>{const grid=document.querySelector('.record-action-list');return {
        columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,
        target:grid.querySelector('button').getBoundingClientRect().height,
        overflow:document.documentElement.scrollWidth>window.innerWidth};})()`);
      assert.deepEqual(mobile,{columns:1,target:44,overflow:false});
    }
    assert.equal(page.errors.length,0,JSON.stringify(page.errors));
    console.log('Ações, correção, retificação, permissões e auditoria verificadas.');
    return;
  }
  if (concrete) {
    const method='betonagem', collected='2024-07-30', tested='2024-08-27';
    const project=await page.eval(`(async()=>{
      const d=LabCalcs.definitions.betonagem;
      await LabStore.save('methods',{id:d.id,reference:d.reference,version:'1',procedure:'Procedimento de teste',evidence:'Controlo de betonagens'});
      return LabStore.save('projects',{name:'Obra de demonstração',client:${JSON.stringify(client)}});
    })()`);
    await clickAction('nav:samples');
    await clickAction('new:samples');
    await form('#modal-form',{client,project_id:project,material:'Betão',collected});
    await formClosed('amostra de betão guardada');
    const sample=await page.eval('LabStore.one("SELECT id FROM samples").id');
    await clickAction('nav:trials');
    await clickAction('tab:trials:concrete');
    await clickAction('method-trial:'+method);
    await form('#modal-form',{sample,method});
    await wait('#trial-form');
    assert.equal(await page.eval('document.querySelector("#trial-form").elements.namedItem("f.collected").value'),collected);
    await clickAction('trial-add:cubes');
    const inputs={'f.sheet':'1','f.class':'C30/37 S4','f.structure':'Laje superior','f.element':'Canal de demonstração',
      'f.volume':'12','f.slump':'16','f.slumpUnit':'cm','f.time':'10:15','f.temperature':'29',
      'g.cubes.0.cube':'37','g.cubes.0.age':'28','g.cubes.0.tested':tested,'g.cubes.0.weight':'7,911','g.cubes.0.load':'902',
      'g.cubes.1.cube':'38','g.cubes.1.age':'28'};
    await form('#trial-form',inputs,'[value="submit"]');
    await waitFor(()=>page.eval('document.querySelector("#trial-form .form-error").textContent.includes("roturas pendentes")'),'registo pendente impede a revisão');
    await form('#trial-form',{},'[value="draft"]');
    const trial=await waitFor(()=>page.eval('LabStore.one("SELECT id FROM trials WHERE status=\'Rascunho\'")?.id'),'betonagem guardada');
    const pending=await page.eval(`LabConcreteOutput.exportData('rupture',{project:${JSON.stringify(project)}}).register.rows`);
    assert.deepEqual(pending.map(row=>[row[0],row[3],row[7]]),[['38','27/08/2024','Em atraso']]);
    await wait('#main [data-action="trial:'+trial+'"]');
    await clickAction('nav:dashboard');
    await clickAction('queue:rupture');
    assert.match(await page.eval('document.querySelector(".queue-list").textContent'),/Cubo 38/);
    assert.doesNotMatch(await page.eval('document.querySelector(".queue-list").textContent'),/Cubo 37/);
    await page.eval(`(() => {const select=document.querySelector('[name="dashboardProject"]');
      select.value=${JSON.stringify(project)};select.dispatchEvent(new Event('change',{bubbles:true}));})()`);
    await clickAction('queue:draft');
    await wait('.queue-list [data-action="trial-edit:'+trial+'"]');
    await clickAction('trial-edit:'+trial);
    await form('#trial-form',{'g.cubes.1.tested':tested,'g.cubes.1.weight':'7,950','g.cubes.1.load':'910'},'[value="submit"]');
    await clickAction('approve-trial:'+trial);
    await form('#modal-form',{reason:'Resultados conferidos'});
    await clickAction('report-draft:'+sample+':'+trial);
    await form('#modal-form',{observations:'Boletim de demonstração'});
    await clickAction('sign');
    await waitFor(()=>page.eval('Boolean(LabStore.one("SELECT report FROM report_files")) && !document.querySelector("#dialog [data-action=sign]")'),'Mod.004 emitido',45000);
    await clickAction('close');
    await clickAction('nav:trials');
    await clickAction('tab:trials:concrete');
    await clickAction('concrete-export:conformity');
    assert.match(await page.eval('document.querySelector("#dialog").innerText'),/28 dias reais/);
    await clickAction('close');
    const result=await page.eval(`(async()=>{
      const S=LabStore,O=LabConcreteOutput,project=${JSON.stringify(project)},client=${JSON.stringify(client)};
      const row=S.one('SELECT * FROM reports'), verification=await S.verifyReport(row.code,row.digest);
      const tech=S.actor().id,today=S.today(),date=${JSON.stringify(collected)},tested=${JSON.stringify(tested)};
      for(const [i,strength] of [39,42,38,41,40].entries()){
        const sample=await S.save('samples',{client,project_id:project,material:'Betão',collected:date,received:date,technician:tech});
        const t=await S.trialSave({sample,method:'betonagem',performed:today,technician:tech,readings:{
          fields:{sheet:String(i+2),class:'C 30/37 S4',structure:'Laje superior',element:'Canal de demonstração',collected:date},
          groups:{cubes:[{cube:String(i+42),age:28,area:22500,tested,weight:8,load:strength*22.5}]}}},true);
        await S.review(t,true,'Conferência de teste');
      }
      const batch=O.exportData('conformity',{project,class:'C30/37 S4',fck:'37'});
      const mean=O.exportData('conformity',{project,class:'C30/37 S4',fck:'37',mean:true});
      const dates={project,from:'2024-08-01',to:'2024-08-31',completed:true};
      const rupture=O.exportData('rupture',dates),qass=O.exportData('qass',dates);
      const full={...batch,register:{...batch.register,rows:Array.from({length:15},(_,i)=>batch.register.rows[i%6])}};
      return {verified:verification.ok,groups:qass.register.rows.length,ruptures:rupture.register.rows.length,
        representatives:batch.register.rows.length,mean:mean.register.rows[0][8],first:batch.register.rows[0][8],
        cube:S.b64(await S.archivedPdf(row)),stats:S.b64(await LabPdf.generate(batch,'')),
        rupture:S.b64(await LabPdf.generate(rupture,'')),qass:S.b64(await LabPdf.generate(qass,'')),xlsx:S.b64(O.workbook(batch)),
        full:S.b64(await LabPdf.generate(full,''))};
    })()`);
    assert.equal(result.verified,true);
    assert.equal(result.representatives,6);
    assert.equal(result.groups,6);
    assert.equal(result.ruptures,7);
    assert.ok(Math.abs(result.mean-906/22.5)<1e-10);
    assert.ok(Math.abs(result.first-902/22.5)<1e-10);
    for(const [key,name] of Object.entries({cube:'Exemplo-Controlo-Betonagens.pdf',stats:'Exemplo-Conformidade-Betao.pdf',
      rupture:'Exemplo-Rebentamentos.pdf',qass:'Exemplo-Resumo-QASS.pdf',xlsx:'Exemplo-Conformidade-Betao.xlsx',full:'Exemplo-Conformidade-15.pdf'})) {
      fs.writeFileSync(path.join(data,name),Buffer.from(result[key],'base64'));
    }
    assert.equal(page.errors.length,0,JSON.stringify(page.errors));
    console.log('Betonagens, roturas, conformidade, resumo QASS e arquivo offline conferidos.');
    return;
  }
  if (gama) {
    const method='lab5-gamadensimetro';
    await clickAction('nav:samples');
    await clickAction('new:samples');
    await form('#modal-form',{client,material:'Tout-venant',origin:'Local de demonstração',project:'Obra de demonstração'});
    await formClosed('amostra guardada');
    const sample=await page.eval('LabStore.one("SELECT id FROM samples").id');
    await page.eval(`(async()=>{
      const d=LabCalcs.definitions['lab5-gamadensimetro'];
      await LabStore.save('methods',{id:d.id,reference:d.reference,version:'1',procedure:'Procedimento demonstrativo',evidence:'Comparação com Mod.002'});
    })()`);
    await clickAction('nav:trials');
    await clickAction('tab:trials:gama');
    await clickAction('method-trial:'+method);
    await form('#modal-form',{sample,method});
    await wait('#trial-form');
    await page.eval(`(() => {
      const form=document.querySelector('#trial-form');
      for(const [key,value] of Object.entries({'g.points.0.referenceSample':'REF-TEST','g.points.0.referenceDensity':'2,398','g.points.0.optimum':'3,3','g.points.0.depth':'150'})) {
        const field=form.elements.namedItem(key);
        if(!field) throw new Error('Campo ausente: '+key);
        field.value=value;
        field.dispatchEvent(new Event('input',{bubbles:true}));
      }
    })()`);
    await clickAction('trial-add:points');
    assert.equal(await page.eval('document.querySelector("#trial-form").elements.namedItem("g.points.1.referenceDensity").value'),'2,398');
    await clickAction('trial-add:points');
    await form('#trial-form',{'f.sheet':'26','f.location':'Zona de demonstração','f.layer':'Base','f.density1Count':'2283','f.waterCount':'653',
      'g.points.0.point':'82','g.points.0.lane':'E','g.points.0.moisture':'4,7','g.points.0.degree':'99',
      'g.points.1.point':'83','g.points.1.lane':'D','g.points.1.moisture':'4,9','g.points.1.degree':'100,8',
      'g.points.2.point':'84','g.points.2.lane':'C','g.points.2.moisture':'4,1','g.points.2.degree':'102,6'},'[value="submit"]');
    const trial=await waitFor(()=>page.eval('LabStore.one("SELECT id FROM trials WHERE status=\'Em revisão\'")?.id'),'ficha para revisão');
    await clickAction('approve-trial:'+trial);
    await form('#modal-form',{reason:'Conferido com os três pontos do Mod.002'});
    await clickAction('report-draft:'+sample+':'+trial);
    await form('#modal-form',{observations:'Exemplo de impressão',fiscalization:'Fiscalização de demonstração',gaugeModel:'Modelo exemplo',gaugeReference:'TESTE-001'});
    await clickAction('sign');
    await waitFor(()=>page.eval('Boolean(LabStore.one("SELECT report FROM report_files")) && !document.querySelector("#dialog [data-action=sign]")'),'Mod.002 emitido',45000);
    const result=await page.eval(`(async()=>{
      const row=LabStore.one('SELECT * FROM reports');
      const snap=JSON.parse(row.snapshot), t=snap.trials[0];
      const monthly=LabOutput.gamaMonthly(t.performed.slice(0,7));
      const excluded=LabOutput.gamaMonthly(t.performed.slice(0,7),'outra-obra');
      const pdf=await LabStore.archivedPdf(row);
      const register=await LabPdf.generate(monthly,'');
      const extended={...snap,trials:[{...t,readings:{...t.readings,groups:{points:Array.from({length:19},(_,i)=>({...t.readings.groups.points[0],point:String(i+1)}))}}}]};
      const pages=await LabPdf.generate(extended,row.digest);
      return {wet:t.calculation.results.filter(x=>x.criterionMetric==='wet').map(x=>x.value), monthly:monthly.register.rows,
        excluded:excluded.register.rows,pdf:LabStore.b64(pdf),register:LabStore.b64(register),pages:LabStore.b64(pages),
        archived:(await LabStore.verifyReport(row.code,row.digest)).ok};
    })()`);
    assert.equal(result.archived,true);
    assert.equal(result.monthly.length,1);
    assert.equal(result.monthly[0][0],'26');
    assert.deepEqual(result.excluded,[]);
    for(const [i,expected] of [2.48559894,2.535626016,2.561222268].entries()) assert.ok(Math.abs(result.wet[i]-expected)<1e-10);
    fs.writeFileSync(path.join(data,'Ficha-gamadensimetro.pdf'),Buffer.from(result.pdf,'base64'));
    fs.writeFileSync(path.join(data,'Resumo-gamadensimetro.pdf'),Buffer.from(result.register,'base64'));
    fs.writeFileSync(path.join(data,'Paginacao-gamadensimetro.pdf'),Buffer.from(result.pages,'base64'));
    assert.equal(page.errors.length,0,JSON.stringify(page.errors));
    console.log('Mod.002, arquivo offline e resumo mensal conferidos.');
    return;
  }
  if (abge) {
    await clickAction('nav:company');
    await wait('#company-form');
    await page.eval(`(async()=>{
      const canvas=document.createElement('canvas');
      canvas.width=30;canvas.height=15;
      const context=canvas.getContext('2d');
      context.fillStyle='#267f80';context.fillRect(0,0,30,15);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
      for(const id of ['logo','signatureImage','stamp']) {
        const transfer=new DataTransfer();
        transfer.items.add(new File([blob],id+'.png',{type:'image/png'}));
        document.querySelector('#company-form [name='+id+']').files=transfer.files;
      }
    })()`);
    await form('#company-form',{name:'Estrato Laboratório de Teste',nif:'1234567890',country:'Angola',city:'Luanda',province:'Luanda',
      phone:'222 000 001',email:'laboratorio@example.invalid',website:'example.invalid',
      technicalLead:'Amélia Técnica',technicalTitle:'Diretora técnica',license:'LIC-TEST',laboratoryNumber:'LAB-TEST'});
    await waitFor(()=>page.eval('LabStore.settings().license === "LIC-TEST" && document.querySelector("#company-status").textContent==="Dados guardados"'),'dados da empresa');
    await clickAction('nav:samples');
    await clickAction('new:samples');
    await form('#modal-form',{client,material:'Tout-venant',origin:'Pedreira de teste',project:'Obra ABGE'});
    const sample=await waitFor(()=>page.eval('LabStore.one("SELECT id FROM samples")?.id'),'amostra Tout-venant');
    await clickAction('abge:'+sample);
    assert.equal(await page.eval('document.querySelectorAll("#dialog [data-action^=abge-trial]").length'),11);
    await clickAction('abge-info:'+sample);
    await form('#modal-form',{lane:'Direita',offset:'2,5',depth:'0,15',application:'Base',roadClass:'A-2-4'});
    await waitFor(()=>page.eval('document.querySelector("#dialog h2").textContent.startsWith("Dados S.")'),'identificação ABGE gravada');
    await clickAction('abge-ident:'+sample);
    assert.match(await page.eval('document.querySelector("#dialog").innerText'),/Identificação da amostra/i);
    await clickAction('close');
    await page.eval(`(async()=>{
      const d=LabCalcs.definitions['abge-la'];
      await LabStore.save('methods',{id:d.id,reference:d.reference,version:'1',procedure:'Procedimento demonstrativo',evidence:'Teste ABGE'});
    })()`);
    await clickAction('abge:'+sample);
    await clickAction('abge-trial:'+sample+':abge-la');
    await form('#trial-form',{'f.grading':'A','f.initial':'5004,6','f.final':'3582','f.balls':'6254'},'[value="submit"]');
    const trial=await waitFor(()=>page.eval('LabStore.one("SELECT id FROM trials WHERE status=\'Em revisão\'")?.id'),'Los Angeles para revisão');
    await clickAction('approve-trial:'+trial);
    await form('#modal-form',{reason:'Conferido no anexo Excel'});
    await clickAction('report-draft:'+sample+':'+trial);
    await form('#modal-form',{observations:'Exemplo de ficha ABGE'});
    await clickAction('sign');
    await waitFor(()=>page.eval('Boolean(LabStore.one("SELECT report FROM report_files")) && !document.querySelector("#dialog [data-action=sign]")'),'PDF ABGE emitido',45000);
    await waitFor(()=>page.eval('Boolean(document.querySelector(".preview-paper .pdf-pages img")?.naturalWidth && document.querySelector("#print-root .pdf-print-pages img"))'),
      'pré-visualização do PDF e imagem para impressão',45000);
    if(!native) {
      const printed=await page.send('Page.printToPDF',{preferCSSPageSize:true,printBackground:true});
      fs.writeFileSync(path.join(data,'Ficha-ABGE-impressao.pdf'),Buffer.from(printed.data,'base64'));
    }
    const result=await page.eval(`(async()=>{
      const row=LabStore.one('SELECT * FROM reports');
      const snap=JSON.parse(row.snapshot);
      const pdf=await LabStore.archivedPdf(row);
      const register=await LabPdf.generate(LabOutput.abgeRegister(),'');
      const oldName=snap.lab.name, digest=row.digest;
      await LabStore.settingsSave({name:'Empresa depois da emissão'});
      const verified=await LabStore.verifyReport(row.code,digest);
      return {lab:oldName,nif:snap.lab.nif,identified:snap.identification.lane,frozen:verified.ok&&JSON.parse(verified.row.snapshot).lab.name===oldName,
        images:['logo','signatureImage','stamp'].every(id=>snap.lab[id]?.startsWith('data:image/png;base64,')),
        value:snap.trials[0].calculation.results[0].value,pdf:LabStore.b64(pdf),register:LabStore.b64(register)};
    })()`);
    assert.equal(result.lab,'Estrato Laboratório de Teste');
    assert.equal(result.nif,'1234567890');
    assert.equal(result.identified,'Direita');
    assert.equal(result.images,true);
    assert.equal(result.frozen,true);
    assert.ok(Math.abs(result.value-(5004.6-3582)*100/5004.6)<1e-8);
    fs.writeFileSync(path.join(data,'Ficha ABGE.pdf'),Buffer.from(result.pdf,'base64'));
    fs.writeFileSync(path.join(data,'Resumo ABGE.pdf'),Buffer.from(result.register,'base64'));
    assert.equal(page.errors.length,0,JSON.stringify(page.errors));
    console.log('Dados S., Empresa e os PDFs ABGE passaram.');
    return;
  }
  const setup = await page.eval(`(async()=>{
    const S=LabStore, date=S.today(), client=${JSON.stringify(client)};
    const project=await S.save('projects',{client,name:'Obra piloto',contract:'Contrato de teste'});
    const projectB=await S.save('projects',{client,name:'Obra vizinha'});
    await S.save('work_plan',{project_id:project,material:${JSON.stringify(material)},method:${JSON.stringify(methodId)},active:true});
    const location=await S.save('locations',{kind:'Laboratório',name:'Bancada Norte'});
    const eq=await S.save('equipment',{name:'Balança de demonstração',status:'Em serviço',location,controls:'Ambas',alert_days:15});
    await S.save('equipment_events',{equipment:eq,kind:'Calibração',date,due:date,reference:'CAL-TEST',decision:'Aprovada'});
    await S.save('equipment_events',{equipment:eq,kind:'Verificação',date,reference:'VER-TEST',decision:'Reprovada'});
    return {project,projectB};
  })()`);
  await clickAction('nav:equipment');
  await clickAction('tab:equipment:alerts');
  assert.match(await page.eval('document.getElementById("main").innerText'),/Bancada Norte/);
  assert.match(await page.eval('document.getElementById("main").innerText'),/Vence hoje/);
  assert.match(await page.eval('document.getElementById("main").innerText'),/Reprovada/);
  await clickAction('nav:samples');
  await clickAction('new:samples');
  await form('#modal-form', { client, material, origin: 'Local de referência', project_id:setup.project,
    description: lab5 ? 'Solo com pedregulhos' : 'Brita 19/25' });
  await waitFor(() => page.eval('document.querySelector("main h1")?.textContent.startsWith("AM-")'), 'amostra guardada');
  const sample = await page.eval('LabStore.one("SELECT id FROM samples").id');
  assert.equal(await page.eval('LabStore.one("SELECT method FROM sample_plan").method'),methodId);

  const inspectChooser = () => page.eval(`(() => {
    const select = document.querySelector('#trial-method'), toggle = document.querySelector('#trial-catalog-toggle');
    return { ids: Array.from(select.options, option => option.value).filter(Boolean), value: select.value,
      disabled: select.disabled, toggle: toggle.parentElement.hidden ? '' : toggle.textContent };
  })()`);
  const setChooserField = (name, value) => page.eval(`(() => {
    const field = document.querySelector('#modal-form').elements.namedItem(${JSON.stringify(name)});
    field.value = ${JSON.stringify(value)};
    field.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  const toggleCatalogue = () => page.eval('document.querySelector("#trial-catalog-toggle").click()');

  let toutVenant;
  if (lab5) {
    await clickAction('nav:samples');
    await clickAction('new:samples');
    await form('#modal-form', { client, material: 'Tout-venant' });
    toutVenant = await waitFor(() => page.eval('LabStore.one("SELECT id FROM samples WHERE material=\'Tout-venant\'")?.id'), 'Tout-venant guardado');
    await wait('[data-action="trial-new:' + toutVenant + '"]');
  }
  await clickAction('nav:trials');
  await clickAction('trial-new');
  assert.equal((await inspectChooser()).disabled, true);
  assert.equal((await inspectChooser()).toggle, '');
  if (toutVenant) {
    await setChooserField('sample',toutVenant);
    assert.ok((await inspectChooser()).ids.includes('lab5-gr-abge'));
    await setChooserField('method','lab5-la');
  }
  await setChooserField('sample',sample);
  const initialMethods = await inspectChooser();
  assert.equal(initialMethods.disabled, false);
  assert.equal(initialMethods.ids.includes(methodId), !lab5);
  assert.equal(initialMethods.value, '');
  await clickAction('close');
  if(lab5) {
    await clickAction('tab:trials:lab5');
    assert.equal(await page.eval('document.querySelectorAll("[data-action^=\'lab5-doc:\']").length'),70);
    await clickAction('lab5-doc:005');
    assert.match(await page.eval('document.querySelector("#dialog").innerText'),/LNEC E 237:1970/);
    const blocked = await page.eval(`(async()=>{
      try { await LabStore.save('methods',{id:'lab5-la',reference:'Norma alheia',procedure:'Procedimento',version:'1',evidence:'Teste'});
        return false; } catch(error) { return error.message.includes('vinculada'); }
    })()`);
    assert.equal(blocked,true,'Alteração da referência controlada bloqueada');
  } else await clickAction('tab:trials:catalog');
  await clickAction('method:'+methodId);
  await clickAction('method-trial:'+methodId);
  await setChooserField('sample',sample);
  assert.equal((await inspectChooser()).value, methodId);
  if (lab5) assert.equal((await inspectChooser()).toggle, 'Mostrar só os recomendados');
  await clickAction('close');
  if (lab5) await clickAction('tab:trials:catalog');
  await clickAction('method:'+methodId);
  await clickAction('approve-method:'+methodId);
  await form('#modal-form', { reference: lab5 ? 'LNEC E 237:1970' : 'LNEC E 237 · exemplo', version: 'Demonstração 1',
    procedure: 'Executar a medição da perda de massa na amostra de referência.', evidence: 'Exemplo sintético de verificação da aplicação.' });
  await waitFor(() => page.eval(`(() => {
    const error = document.querySelector('#modal-form .form-error')?.textContent;
    if (error) throw new Error(error);
    return Boolean(document.querySelector('#dialog [data-action="new:specifications:${methodId}"]'));
  })()`), 'método aprovado e ficha reaberta', 35000);
  await clickAction('new:specifications:'+methodId);
  await form('#modal-form', { method: methodId, client, project_id:setup.project, material, metric: 'la', max: '25', source: 'Especificação demonstrativa', revision: '1' });
  await waitFor(() => page.eval('LabStore.one("SELECT max FROM specifications")?.max'), 'critério criado');
  await formClosed('formulário de critério fechado');
  assert.deepEqual(await page.eval(`(async()=>{
    const S=LabStore, method=${JSON.stringify(methodId)}, client=${JSON.stringify(client)}, material=${JSON.stringify(material)};
    let invalid=false;
    try { await S.save('specifications',{method,client,material,metric:'laa',max:25,rule:'simple',source:'Teste',revision:'1',active:true}); }
    catch (e) { invalid=e.message.includes('métrica'); }
    return {invalid,count:S.criteria(method,{client,material,project_id:${JSON.stringify(setup.projectB)}}).length};
  })()`),{invalid:true,count:0});
  await clickAction('nav:samples');
  await clickAction('sample:' + sample);
  await clickAction('trial-new:' + sample);
  const filtered = await inspectChooser();
  assert.equal(filtered.toggle, 'Mostrar todos os ensaios');
  assert.equal(filtered.ids.includes('lab5-proctor'), lab5);
  assert.equal(filtered.ids.includes(methodId), !lab5);
  if (lab5) {
    await toggleCatalogue();
    const all = await inspectChooser();
    assert.equal(all.ids.length, await page.eval('Object.keys(LabCalcs.definitions).length'));
    assert.ok(all.ids.includes(methodId));
    await setChooserField('method',methodId);
    await toggleCatalogue();
    assert.equal((await inspectChooser()).value, '');
    assert.deepEqual((await inspectChooser()).ids, filtered.ids);
    await toggleCatalogue();
  }
  await form('#modal-form', { method: methodId });
  await wait('#trial-form');
  assert.equal(await page.eval('Boolean(document.querySelector("#trial-form [name=equipment]"))'),false);
  await page.eval(`(() => {
    const field=document.querySelector('#trial-form [name="f.initial"]');
    field.value='5000';
    field.dispatchEvent(new Event('input',{bubbles:true}));
  })()`);
  await waitFor(() => page.eval('LabStore.one("SELECT status FROM trials")?.status === "Rascunho"'), 'rascunho automático');
  await form('#trial-form', { 'f.grading': 'A', 'f.initial': '5000', 'f.final': '3850', preparation:'Fração grossa separada',
    observations: 'Dados sintéticos para demonstrar o fluxo.' },
    '[value="submit"]');
  await waitFor(() => page.eval('LabStore.one("SELECT status FROM trials")?.status === "Em revisão"'), 'ensaio calculado e submetido');
  const trial = await page.eval('LabStore.one("SELECT id FROM trials").id');
  assert.equal(await page.eval('LabStore.one("SELECT sample FROM trials").sample'), sample);
  assert.deepEqual(await page.eval('LabStore.one("SELECT equipment,preparation FROM trials")'),{equipment:null,preparation:'Fração grossa separada'});
  await wait('[data-action="approve-trial:' + trial + '"]');
  assert.equal(await page.eval(`Boolean(document.querySelector('[data-action="trial-reference:${trial}"]'))`),false);
  await clickAction('close');
  await clickAction('nav:dashboard');
  await clickAction('queue:review');
  assert.equal(await page.eval(`Boolean(document.querySelector('.queue-list [data-action="trial:${trial}"]'))`),true);
  await clickAction('trial:' + trial);
  await wait('[data-action="approve-trial:' + trial + '"]');
  await clickAction('approve-trial:' + trial);
  await form('#modal-form', { reason: 'Conferido com cálculo independente: 23%.' });
  await waitFor(() => page.eval('LabStore.one("SELECT status FROM trials")?.status === "Aprovado"'), 'revisão concluída');
  await clickAction('trial-reference:' + trial);
  await form('#modal-form',{metric:'la',expected:'23',tolerance:'0,1',reference:'Comparação demonstrativa de 23%'});
  await waitFor(() => page.eval('LabStore.one("SELECT passed FROM method_checks")?.passed===1'),'comparação de referência');
  await wait('#dialog [data-action="approve-method:' + methodId + '"]');
  await clickAction('close');
  await clickAction('nav:quality');
  await clickAction('tab:quality:validation');
  await wait('[data-action="method:' + methodId + '"]');
  assert.match(await page.eval(`document.querySelector('[data-action="method:${methodId}"]').closest('tr').textContent`),/Demonstração 1.*1.*0/);
  await clickAction('tab:quality:pdf-models');
  assert.equal(await page.eval('document.querySelectorAll("#main .record-link").length'),19);
  await clickAction('pdf-model:la');
  await clickAction('pdf-model-review:la');
  await form('#modal-form',{evidence:'Prova A4 fictícia para este teste.',confirmed:true});
  await waitFor(()=>page.eval(`LabStore.pdfApproval('la')?.accepted && Boolean(document.querySelector('#dialog [data-action="pdf-model-review:la:revoke"]'))`),'prova A4 registada');
  await clickAction('pdf-model-review:la:revoke');
  await form('#modal-form',{evidence:'Retirada da aprovação de teste.'});
  await waitFor(()=>page.eval(`LabStore.pdfApproval('la')?.accepted===false && Boolean(document.querySelector('#dialog [data-action="pdf-model-review:la"]'))`),'revogação registada');
  await clickAction('close');
  await clickAction('nav:dashboard');
  await clickAction('queue:report');
  await wait('.queue-list [data-action="report-draft:'+sample+'"]');
  await clickAction('nav:samples');
  await clickAction('sample:'+sample);
  await clickAction('trial:'+trial);
  await wait('[data-action="report-draft:' + sample + ':' + trial + '"]');
  await clickAction('report-draft:' + sample + ':' + trial);
  await form('#modal-form', { observations: 'Emissão ilustrativa com dados sintéticos.', conclusion: 'Desgaste Los Angeles de 23%, com limite demonstrativo de 25%.' });
  await wait('.pdf-model-caption');
  assert.match(await page.eval('document.querySelector(".pdf-model-caption").textContent'),/Sem impresso de referência/);
  await clickAction('sign');
  await waitFor(() => page.eval('Boolean(document.querySelector("#print-root .paper-sign")) && LabStore.one("SELECT kind FROM reports")?.kind === "Ficha"'), 'ficha assinada com corpo para impressão');

  const inspection = await page.eval(`(async () => {
    const trial = LabStore.one('SELECT * FROM trials');
    const r = LabStore.one('SELECT * FROM reports');
    const decoded = JSON.parse(r.snapshot);
    const xlsx = LabOutput.excelReport(decoded);
    const files = fflate.unzipSync(xlsx);
    const results = new TextDecoder().decode(files['xl/worksheets/sheet2.xml']);
    const valid = await LabStore.verifyReport(r.code, r.digest);
    const invalid = await LabStore.verifyReport(r.code, 'hash-invalido');
    return { result: JSON.parse(trial.calculation).results[0], audit: await LabStore.verifyAudit(), signature: valid.ok,
      badSig: invalid.ok, qr: document.querySelector('#print-root .qr').src.startsWith('data:image/'),
      xlsx: LabStore.b64(xlsx), xlsxFiles: Object.keys(files).length, xmlResults: results.includes('<v>23</v>'),
      pdf:LabStore.b64(await LabStore.archivedPdf(r)),
      protocol:decoded.trials[0].protocol, traceInExcel:results.includes('INF.INT-LAB-050.0'),
      traceInPdfPage:document.querySelector('#print-root').innerText.includes('INF.INT-PO-HSE&Q.LAB-005') };
  })()`);
  assert.equal(inspection.result.value, 23);
  assert.equal(inspection.result.decision, 'Conforme');
  assert.equal(inspection.audit.ok, true);
  assert.equal(inspection.signature, true);
  assert.equal(inspection.badSig, false);
  assert.equal(inspection.qr, true);
  assert.equal(inspection.xlsxFiles, 7);
  assert.ok(inspection.xmlResults);
  if(lab5) {
    assert.equal(inspection.protocol.reference,'LNEC E 237:1970');
    assert.equal(inspection.protocol.quality.revision,'00');
    assert.equal(inspection.protocol.quality.form,'INF.INT-LAB-050.0');
    assert.ok(inspection.traceInExcel && inspection.traceInPdfPage);
  }
  fs.writeFileSync(path.join(data, 'Exemplo-ficha.xlsx'), Buffer.from(inspection.xlsx, 'base64'));
  const archived = Buffer.from(inspection.pdf,'base64');
  assert.equal(archived.subarray(0,5).toString(),'%PDF-');
  fs.writeFileSync(path.join(data,'PDF-oficial-arquivado.pdf'),archived);

  const print = async filename => {
    const result = await page.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
    const pdf = Buffer.from(result.data, 'base64');
    assert.ok(pdf.subarray(0, 5).toString() === '%PDF-');
    assert.match(pdf.toString('latin1'), /\/MediaBox\s*\[0 0 59\d(?:\.\d+)? 84[0-3](?:\.\d+)?\]/);
    fs.writeFileSync(path.join(data, filename), pdf);
  };
  await print('Exemplo-ficha-A4.pdf');

  await clickAction('close');
  await clickAction('nav:samples');
  await clickAction('sample:' + sample);
  await clickAction('report-draft:' + sample);
  await form('#modal-form', { conclusion: 'Exemplo de relatório completo com ensaio aprovado e arquivo verificado.' });
  await clickAction('sign');
  await waitFor(() => page.eval('Boolean(document.querySelector("#print-root .paper-sign")) && LabStore.one("SELECT code FROM reports WHERE kind=\'Relatório\'")?.code'), 'relatório completo assinado');
  await print('Exemplo-relatorio-A4.pdf');
  console.log('Emissão, QR, PDF A4 e XLSX passaram.');
  const original = await page.eval('LabStore.one("SELECT id,code FROM reports WHERE kind=\'Relatório\'")');
  await clickAction('report-correct:' + original.id);
  await form('#modal-form',{correction:'Corrigir o texto da conclusão.',conclusion:'Conclusão de teste retificada.'});
  await clickAction('sign');
  await waitFor(() => page.eval(`Boolean(LabStore.one('SELECT id FROM reports WHERE replaces=?',[${JSON.stringify(original.id)}]))`),'retificação vinculada');
  await waitFor(() => page.eval('!document.querySelector("#dialog [data-action=sign]")'),'retificação emitida');
  assert.equal(await page.eval(`(async()=> (await LabStore.verifyReport(${JSON.stringify(original.code)})).ok)()`),true);
  await clickAction('close');
  await clickAction('nav:dashboard');
  const screenshot = await page.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(data, 'dashboard.png'), Buffer.from(screenshot.data, 'base64'));
  await clickAction('theme');
  assert.equal(await page.eval('document.documentElement.dataset.theme'), 'dark');
  await page.send('Emulation.setDeviceMetricsOverride', { width: 412, height: 882, deviceScaleFactor: 1, mobile: true });
  if (!native) {
    await waitFor(()=>page.eval(`document.querySelector('.sidebar').getBoundingClientRect().right<=1`),'navegação móvel recolhida');
    assert.equal(await page.eval(`document.querySelector('.queue-tabs').scrollWidth <= document.querySelector('.work-queue').clientWidth &&
      [...document.querySelectorAll('.queue-tabs .btn')].every(x=>x.getBoundingClientRect().height>=44)`),true);
  }
  const mobile = await page.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(data, 'dashboard-mobile.png'), Buffer.from(mobile.data, 'base64'));
  await page.send('Emulation.clearDeviceMetricsOverride');
  const backup = await page.eval(`(async () => {
    const archive = await LabStore.backup('Copia-teste-2026!');
    const info = await LabStore.inspectBackup(archive,'Copia-teste-2026!',true);
    const verified = Boolean(LabStore.lastVerifiedBackup()) && Boolean(LabStore.actor());
    let wrong = false, damaged = false;
    try { await LabStore.restore(archive, 'senha-errada'); } catch { wrong = true; }
    const envelope = JSON.parse(new TextDecoder().decode(archive));
    envelope.data = (envelope.data[0]==='A'?'B':'A')+envelope.data.slice(1);
    try { await LabStore.inspectBackup(new TextEncoder().encode(JSON.stringify(envelope)),'Copia-teste-2026!'); } catch { damaged = true; }
    await LabStore.restore(archive, 'Copia-teste-2026!');
    const row=LabStore.one('SELECT * FROM reports LIMIT 1');
    return { wrong, damaged, verified, verifiedPdfs:info.pdfs, loggedOut: LabStore.actor() === null,
      restoredPdf:Boolean(await LabStore.archivedPdf(row)), audit:(await LabStore.verifyAudit()).ok,
      reports: LabStore.one('SELECT COUNT(*) n FROM reports').n };
  })()`);
  assert.deepEqual(backup, { wrong:true,damaged:true,verified:true,verifiedPdfs:3,loggedOut:true,restoredPdf:true,audit:true,reports:3 });
  console.log('Cópia cifrada e restauração passaram.');
  await page.eval('setTimeout(() => location.reload(), 150); true');
  await waitFor(async () => {
    const screen = await page.eval(`({
      login: Boolean(document.querySelector('#auth-form')),
      error: document.querySelector('.boot-error')?.innerText
    })`);
    if (screen.error) throw new Error(screen.error);
    return screen.login;
  }, 'login após reabertura', 45000);
  await form('#auth-form', { login: 'ana', password: 'Exemplo-Ana-2026!' });
  await wait('#main');
  assert.equal(await page.eval('LabStore.one("SELECT COUNT(*) n FROM reports").n'), 3);
  assert.equal(page.errors.length, 0, JSON.stringify(page.errors));
  if (native) {
    const encrypted = fs.readFileSync(path.join(data, 'laboratorio.vault'));
    assert.ok(encrypted.length > 1024);
    assert.ok(!encrypted.includes(Buffer.from('SQLite format 3')));
    assert.ok(fs.readdirSync(path.join(data, 'backups')).length);
  }
  if (largeVault) {
    const result=await page.eval(`(async()=>{
      const S=LabStore;
      // Simulate the combined size of prior attachments in one isolated operation.
      const content='A'.repeat(39*1024*1024);
      await S.save('documents',{name:'Volume sintético de anexos',kind:'Certificado',revision:'1',file:JSON.stringify({
        name:'exemplo.pdf',mime:'application/pdf',content})});
      const backup=await S.backup('Copia-volumosa-2026!');
      const metadata=await S.inspectBackup(backup,'Copia-volumosa-2026!');
      await S.restore(backup,'Copia-volumosa-2026!');
      return {size:backup.byteLength, reports:metadata.reports, documents:S.one('SELECT COUNT(*) n FROM documents').n};
    })()`);
    assert.ok(result.size>48*1024*1024);
    assert.equal(result.documents,1);
    assert.equal(result.reports,3);
    console.log('Cópia portátil de ' + Math.round(result.size/1024/1024) + ' MiB verificada e restaurada.');
  }
}

(async () => {
  const debugPort = await port();
  const appServer = native ? null : server().listen(0, '127.0.0.1');
  if (appServer) await once(appServer, 'listening');
  const entry = native ? 'https://estrato.local/index.html' : 'http://127.0.0.1:' + appServer.address().port + '/index.html';
  const exe = native ? path.resolve(nativeDirectory || path.join(repo, 'dist','Windows-x64'),'EstratoLIMS.exe') :
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
  const options = { windowsHide: true, stdio: 'ignore', env: { ...process.env, ESTRATO_DATA: data,
    WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: '--remote-debugging-port=' + debugPort } };
  const child = spawn(exe, native ? [] : ['--headless=new', '--disable-gpu', '--disable-background-networking', '--no-first-run',
    '--disable-features=msEdgeSidebarV2', '--window-size=1380,850', '--user-data-dir=' + data, '--remote-debugging-port=' + debugPort, entry], options);
  let page;
  try {
    const target = await waitFor(async () => {
      const r = await fetch('http://127.0.0.1:' + debugPort + '/json/list');
      return (await r.json()).find(t => t.type === 'page' && t.url === entry);
    }, 'WebView/Edge', 22000);
    page = new CDP(target.webSocketDebuggerUrl);
    await page.send('Runtime.enable');
    await page.send('Page.enable');
    if (oldArchive) {
      await waitFor(()=>page.eval('document.querySelector("#auth-form")?.innerText.includes("Entrar")'),'login da base anterior');
      await page.eval(`(() => {
        const form=document.querySelector('#auth-form');
        form.elements.login.value='ana';
        form.elements.password.value='Exemplo-Ana-2026!';
        form.requestSubmit();
      })()`);
      await waitFor(()=>page.eval('Boolean(document.querySelector("#main"))'),'abertura do arquivo migrado');
      assert.equal(await page.eval('LabStore.one("PRAGMA user_version").user_version'),3);
      assert.equal(await page.eval('LabStore.one("SELECT COUNT(*) n FROM reports").n'),migrationCount);
      assert.equal(await page.eval(`(async()=>{
        const r=LabStore.one('SELECT code FROM reports LIMIT 1');
        const verified=await LabStore.verifyReport(r.code);
        return verified.ok && (await LabStore.verifyAudit()).ok &&
          LabStore.one('SELECT COUNT(*) n FROM samples WHERE archived<>0').n===0;
      })()`),true);
      console.log('Arquivo anterior migrado com assinaturas e relatórios preservados.');
    } else await workflow(page);
    console.log((native ? 'Windows WebView2' : 'Edge') + ' OK. Artefatos de teste: ' + data);
  } finally {
    page?.socket.close();
    child.kill();
    appServer?.closeAllConnections();
    appServer?.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
