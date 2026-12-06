(() => {
  'use strict';
  const ink = '#161616', accent = '#267f80', muted = '#444444', pale = '#eeeeee';
  let fontFiles;
  async function loadFont(file,style) {
    const response = await fetch('vendor/' + file);
    if (!response.ok) throw new Error('A fonte do PDF não está disponível no dispositivo.');
    return {file,style,data:LabStore.b64(new Uint8Array(await response.arrayBuffer()))};
  }

  async function generate(report, digest) {
    const { jsPDF } = globalThis.jspdf;
    const isRegister=Boolean(report.register);
    const isGama=report.kind==='Ficha' && report.trials[0]?.method===LabOutput.gamaMethod;
    const isConcrete=report.kind==='Ficha' && report.trials[0]?.method===LabConcrete.method;
    const orientation=isRegister ? report.register.orientation || 'landscape' : isGama||isConcrete ? 'landscape' : 'portrait';
    const pdf = new jsPDF({format:'a4',orientation,unit:'mm',compress:true,putOnlyUsedFonts:true});
    fontFiles ||= Promise.all([loadFont('LiberationSans-Regular.ttf','normal'),loadFont('LiberationSans-Bold.ttf','bold')]);
    const installed = await fontFiles.catch(error=>{ fontFiles = null; throw error; });
    for (const {file,style,data} of installed) {
      pdf.addFileToVFS(file,data);
      pdf.addFont(file,'Liberation Sans',style);
    }
    const O = LabOutput;
    const height=pdf.internal.pageSize.getHeight();
    const left = 14, right = pdf.internal.pageSize.getWidth()-14, width = right-left, bottom = height-28, top = 61;
    let y = top;
    const code=report.code || report.sample.code;
    const clean = value => String(value ?? '').replace(/[\u0000-\u0008\u000b-\u001f]/g,' ');
    pdf.setProperties({title:code + ' · ' + report.lab.name,author:report.lab.name});

    function font(size, style = 'normal', color = ink) {
      pdf.setFont('Liberation Sans',style);
      pdf.setFontSize(size);
      pdf.setTextColor(color);
    }
    function pageIf(space) {
      if (y + space <= bottom) return false;
      pdf.addPage();
      y = top;
      return true;
    }
    function paragraph(value, size = 9, style = 'normal', color = ink) {
      if (!value) return;
      font(size,style,color);
      const lines = pdf.splitTextToSize(clean(value),width);
      const step = size * 0.45;
      for (const line of lines) {
        pageIf(step);
        pdf.text(line,left,y);
        y += step;
      }
      y += 1.5;
    }
    function title(value) {
      pageIf(15);
      y += 3;
      paragraph(value,10,'bold',accent);
    }
    function table(headers, rows, widths, compact=false) {
      if (!rows.length) return;
      const size=compact?7.4:8, lineStep=compact?3.05:3.4, padding=compact?0.45:1;
      function header() {
        font(size,'bold');
        pdf.setDrawColor('#555555');
        pdf.setLineWidth(0.16);
        let x = left;
        for (let i=0;i<headers.length;i++) {
          pdf.setFillColor(pale);
          pdf.rect(x,y-3,widths[i],6,'FD');
          const text=pdf.splitTextToSize(headers[i],widths[i]-2);
          pdf.text(text.slice(0,2),x+1,text.length>1?y-0.6:y+1);
          x += widths[i];
        }
        y += 7;
      }
      pageIf(16);
      header();
      for (const row of rows) {
        font(size);
        const columns = row.map((cell,i)=>pdf.splitTextToSize(clean(cell) || '-',widths[i]-2));
        const total = Math.max(...columns.map(c=>c.length));
        for (let index=0;index<total;) {
          if (pageIf(7)) header();
          font(size);
          const count = Math.min(total-index,Math.floor((bottom-y)/lineStep));
          let x = left;
          columns.forEach((col,i)=>{
            pdf.setDrawColor('#555555');
            pdf.rect(x,y-4,widths[i],count*lineStep+padding);
            for (let line=0;line<count && index+line<col.length;line++) pdf.text(col[index+line],x+1,y+line*lineStep-(compact?1.2:0));
            x += widths[i];
          });
          y += count*lineStep+padding;
          index += count;
        }
      }
      y += compact?2:3;
    }
    function weightedTable({headers,rows,weights=headers.map(()=>1),digits={}}) {
      const total=weights.reduce((a,b)=>a+b,0);
      table(headers,rows.map(row=>row.map((cell,i)=>typeof cell==='number' && digits[i]!=null ? O.fmt(cell,digits[i]) : cell)),
        weights.map(v=>width*v/total),Boolean(report.register?.orientation)||isConcrete);
    }
    function drawQr(value,x,y0,side) {
      const qr = qrcode(0,'M');
      qr.addData(value);
      qr.make();
      const n = qr.getModuleCount(), step = side/(n+8);
      pdf.setFillColor('#ffffff');
      pdf.rect(x,y0,side,side,'F');
      pdf.setFillColor('#000000');
      for (let row=0;row<n;row++) for (let col=0;col<n;col++) {
        if (qr.isDark(row,col)) pdf.rect(x+(col+4)*step,y0+(row+4)*step,step,step,'F');
      }
    }
    function chart(plot, criteria) {
      if (!plot?.series.length) return;
      const measured = plot.series.map(s=>({...s,points:s.points.filter(p=>!plot.log || p[0]>0)}));
      const applicable = criteria.filter(c=>/^p\d/.test(c.metric) && Number(c.metric.slice(1))>0);
      const limits = [['min','Limite inferior'],['max','Limite superior']].map(([key,name])=>({name,
        points:applicable.filter(c=>c[key]!=null).map(c=>[Number(c.metric.slice(1)),c[key]])}));
      const series = [...measured,...limits].filter(s=>s.points.length>1);
      if (!series.length) return;
      pageIf(60+series.length*4);
      paragraph(plot.y + ' por ' + plot.x,9,'bold');
      const x0 = left+13, y0 = y+43, w = width-17, h = 40;
      const colors = ['#168475','#6657a1','#b67624','#2c67a0','#81513e'];
      const xValue = v=>plot.log ? Math.log10(v) : v;
      const all = series.flatMap(s=>s.points);
      const xs = all.map(p=>xValue(p[0])), ys = all.map(p=>p[1]);
      const minX = Math.min(...xs), maxX = Math.max(...xs);
      const minY = plot.log ? Math.min(0,...ys) : Math.min(...ys), maxY = plot.log ? Math.max(100,...ys) : Math.max(...ys);
      const x = v=> x0+(xValue(v)-minX)*w/(maxX-minX || 1);
      const py = v=>y0-(v-minY)*h/(maxY-minY || 1);
      font(7);
      pdf.setDrawColor('#dbe6e8');
      for (let i=0;i<=4;i++) {
        const xx=x0+i*w/4, yy=y0-i*h/4, raw=minX+(maxX-minX)*i/4;
        pdf.line(x0,yy,x0+w,yy);
        pdf.text(O.fmt(minY+(maxY-minY)*i/4,2),x0-2,yy+1,{align:'right'});
        pdf.text(O.fmt(plot.log ? 10**raw : raw,2),xx,y0+4,{align:'center'});
      }
      series.forEach((s,i)=>{
        pdf.setDrawColor(colors[i%colors.length]);
        const points = [...s.points].sort((a,b)=>a[0]-b[0]);
        for (let k=1;k<points.length;k++) pdf.line(x(points[k-1][0]),py(points[k-1][1]),x(points[k][0]),py(points[k][1]));
      });
      y=y0+9;
      series.forEach((s,i)=>paragraph(s.name,8,'normal',colors[i%colors.length]));
    }
    function imageAsset(value,x,y0,w,h) {
      if (!O.asset(value)) return;
      try {
        const size=pdf.getImageProperties(value), scale=Math.min(w/size.width,h/size.height);
        pdf.addImage(value,size.fileType,x+(w-size.width*scale)/2,y0+(h-size.height*scale)/2,size.width*scale,size.height*scale);
      } catch { /* The text identification is still printed if a historical image is unreadable. */ }
    }
    function gamaBody(trial) {
      const field=trial.readings.fields, {headers,rows}=O.gamaTable(trial);
      const widths=[15,18,13,20,20,26,24,17,29,25,25,37];
      const pointsPerPage=18, gridY=82, rowHeight=3.25;
      const channels=['density1','density2','water'];
      const calibration=[
        ['Marca / modelo',details.gaugeModel,'Série / identificação',details.gaugeReference],
        ['Registo diário','Densidade 1','Densidade 2','Humidade'],
        ['Contagens padrão',...channels.map(k=>field[k+'Count'])],
        ['Desvios (%)',...channels.map(k=>field[k+'Deviation'])],
      ];
      const note=[details.observations,details.conclusion,trial.observations,
        report.replacesCode && ('Retifica '+report.replacesCode+' · '+details.correction)].filter(Boolean).join(' · ');
      font(7);
      const noteLines=pdf.splitTextToSize(clean(note || '—'),width-16);
      const pageCount=Math.max(1,Math.ceil(rows.length/pointsPerPage),Math.ceil(noteLines.length/3));
      function box(value,x,y,w,h,header=false) {
        pdf.setLineWidth(0.18);pdf.setDrawColor('#333333');
        if(header) pdf.setFillColor('#eeeeee');
        pdf.rect(x,y,w,h,header?'FD':'S');
        font(header ? 6.7 : 7,header?'bold':'normal');
        const content=clean(value??'—');
        const lines=pdf.splitTextToSize(content,w-2);
        const shown=lines.slice(0,header ? 3 : 1);
        pdf.text(shown,x+1,y+(h-shown.length*2.5)/2+2.1);
      }
      for(let index=0;index<pageCount;index++) {
        if(index) pdf.addPage();
        font(8,'bold');
        const info=[
          'Folha n.º '+field.sheet+'   ·   '+O.date(trial.performed),
          'Local: '+field.location+'   ·   '+sample.material,
          'Camada: '+(field.layer||'—')+'   ·   PK: '+(field.pkFrom||'—')+' a '+(field.pkTo||'—'),
        ];
        const lineWidth=150;
        for(const [i,line] of info.entries()) pdf.text(pdf.splitTextToSize(clean(line),lineWidth).slice(0,2),left,62+(i*7));
        const calX=right-111, calWidths=[32,26,29,24];
        for(const [r,entry] of calibration.entries()) {
          let x=calX;
          entry.forEach((cell,i)=>{box(cell,x,59+r*5,calWidths[i],5,r===1);x+=calWidths[i];});
        }
        let x=left;
        for(const [i,label] of headers.entries()) { box(label,x,gridY,widths[i],9,true);x+=widths[i]; }
        const pageRows=rows.slice(index*pointsPerPage,(index+1)*pointsPerPage);
        for(let i=0;i<pointsPerPage;i++) {
          let offset=left;
          for(const [j,w] of widths.entries()) {
            box(pageRows[i]?.[j]??'',offset,gridY+9+i*rowHeight,w,rowHeight);
            offset+=w;
          }
        }
        const observationsY=gridY+9+pointsPerPage*rowHeight+3;
        pdf.rect(left,observationsY,width,12);
        font(7,'bold');pdf.text('Obs.',left+1,observationsY+4);
        font(7);pdf.text(noteLines.slice(index*3,(index+1)*3),left+13,observationsY+4);
        const signaturesY=observationsY+14, column=width/3;
        const roles=[['Ensaiou',trial.technicianName,trial.performed],
          ['Verificou',trial.reviewerName,trial.reviewed],['Fiscalização',details.fiscalization,'']];
        for(const [i,[role,name,date]] of roles.entries()) {
          const pos=left+i*column;
          pdf.rect(pos,signaturesY,column,12);font(7,'bold');pdf.text(role,pos+1,signaturesY+3);
          font(7);pdf.text(pdf.splitTextToSize(clean(name||'—'),column-25).slice(0,1),pos+1,signaturesY+7);
          pdf.text('Data: '+O.date(date),pos+1,signaturesY+10.5);
        }
        if(report.signed) {
          imageAsset(lab.signatureImage,left+2*column-25,signaturesY+2,23,8);
          imageAsset(lab.stamp,right-24,signaturesY+2,22,8);
        }
      }
    }
    const {lab,sample,client,trials,details,identification={}} = report;
    const trial=trials.length===1 ? trials[0] : null;
    const sheetTitle=isRegister ? (report.register.weights ? report.kind : 'Resumo das amostras de solo · Tout-venant ABGE') : report.kind==='Identificação' ? 'Identificação da amostra' : report.kind==='Ficha' ?
      trial?.definition?.name || 'Ficha de ensaio' : 'Resumo da amostra · relatório de ensaios';
    const formCode=isConcrete ? LabConcrete.form : trial?.protocol.abge ? 'INF.INT-HSEQ.LAB-'+trial.protocol.abge.form+'.0' :
      trial?.protocol.quality?.form ||
      (isRegister ? (report.register.weights ? code : 'INF.INT-HSEQ.LAB-016.0') : report.kind==='Identificação' ? 'INF.INT-HSEQ.LAB-007.0' : code);
    if(isRegister) {
      const register=report.register;
      if(register.subtitle) paragraph(register.subtitle,8,'bold');
      if(register.rows.length) {
        if(register.weights) weightedTable(register);
        else table(register.headers,register.rows,[27,23,55,...Array(9).fill((width-105)/9)]);
      } else paragraph(register.orientation ? 'Sem registos para a seleção.' : register.weights ? 'Sem ensaios aprovados no período selecionado.' : 'Sem amostras ABGE registadas.');
      for(const section of register.sections||[]) weightedTable(section);
      if(register.note) paragraph(register.note,8);
    } else if(isGama){
      gamaBody(trial);
    } else if(isConcrete) {
      const f=trial.readings.fields, slump=trial.calculation.results.find(r=>r.id==='slump');
      for(const line of [
        ['Betonagem n.º '+(f.sheet||'—'),f.class,'Estrutura: '+(f.structure||'—'),'Elemento: '+(f.element||'—')],
        ['Colheita: '+O.date(f.collected),f.time, f.temperature && (f.temperature+' °C'),f.volume && (f.volume+' m³'),
          slump && ('Abatimento: '+O.fmt(slump.value,1)+' mm')],
      ]) paragraph(line.filter(Boolean).join('    ·    '),8,'bold');
      const cubes=LabConcreteOutput.cubeTable(trial);
      const blank=()=>cubes.headers.map(()=> ' ');
      weightedTable({...cubes,rows:[...cubes.rows,...Array.from({length:Math.max(0,12-cubes.rows.length)},blank)]});
      const notes=[trial.observations,details.observations,details.conclusion,
        report.replacesCode&&('Retifica '+report.replacesCode+' · '+details.correction),
        ...trial.calculation.errors,...(trial.calculation.warnings||[])].filter(Boolean);
      if(notes.length) weightedTable({headers:['Observações'],rows:notes.map(note=>[note])});
      pageIf(23);
      weightedTable({headers:['Ensaiou','Verificou'],rows:[[
        [trial.technicianName,O.date(trial.performed)].filter(Boolean).join(' · '),
        [trial.reviewerName,trial.reviewed&&O.date(trial.reviewed)].filter(Boolean).join(' · '),
      ]]});
      if(report.signed && (O.asset(lab.signatureImage)||O.asset(lab.stamp))) {
        pageIf(12);
        imageAsset(lab.signatureImage,left+width/2,y,28,9);
        imageAsset(lab.stamp,right-26,y,26,9);
      }
    } else {
    if (!digest && report.kind!=='Identificação') paragraph('RASCUNHO · USO INTERNO',8,'bold');
    if (report.replacesCode) paragraph(code + ' · Retifica ' + report.replacesCode,9,'bold',accent);
    if (report.replacesCode) paragraph(details.correction,9);
    const labelled=items=>items.filter(([,value])=>value).map(([label,value])=>label+': '+value).join('    ·    ');
    paragraph(labelled([['Material',sample.material],['Origem',sample.origin],['Colheita',sample.collected&&O.date(sample.collected)],
      ['Aplicação',identification.application]]),8);
    paragraph(labelled([['Faixa',identification.lane],['Dist. ao eixo (m)',identification.offset],
      ['Profundidade (m)',identification.depth],['Central',identification.plant]]),8);
    paragraph(labelled([['Contacto do cliente',[client.contact,client.email,client.phone,client.address].filter(Boolean).join(' · ')],
      ['Contrato',report.project?.contract],['Descrição',sample.description]]),8);
    if(report.tests?.length) table(['Ensaios registados','Estado'],report.tests.map(x=>[x.name,x.status]),[135,47]);
    for (const trial of trials) {
      const p=trial.protocol, d=trial.definition, c=trial.calculation;
      if(report.kind!=='Ficha') title(d.name);
      paragraph([p.reference,p.version && 'rev. ' + p.version,'Motor ' + p.engine,O.date(trial.performed)].filter(Boolean).join(' · '),8,'bold',muted);
      if (p.quality) paragraph([p.quality.code,'rev. ' + p.quality.revision,p.quality.form,p.quality.pages].join(' · '),8,'normal',muted);
      if(p.abge) paragraph('Dados S. · '+p.abge.sheet+' · INF.INT-HSEQ.LAB-'+p.abge.form+'.0',8,'normal',muted);
      paragraph(p.procedure);
      if (trial.preparation) paragraph('Fração ensaiada e preparação · ' + trial.preparation);
      if (report.kind==='Ficha') {
        title('Dados brutos');
        if(trial.method==='abge-la') {
          paragraph('Composição granulométrica e carga de esferas',8,'bold');
          table(['Passa (mm)','Retido (mm)','A','B','C','D','E','F','G'],LabAbge.losAngelesTable,
            [26,28,...Array(7).fill((width-54)/7)]);
        }
        table(['Campo','Leitura','Unidade'],d.fields.filter(f=>trial.readings.fields[f.id]!=='' && trial.readings.fields[f.id]!=null)
          .map(f=>[f.label,trial.readings.fields[f.id],f.unit]),[94,64,24]);
        for (const g of d.groups) {
          const entries = trial.readings.groups[g.id] || [];
          if (!entries.length) continue;
          paragraph(g.label,9,'bold');
          if(entries.length<=6 && g.fields.length>2) {
            table(['Determinação',...entries.map((_,i)=>'N.º '+(i+1))],
              g.fields.map(f=>[f.label+(f.unit?' ('+f.unit+')':''),...entries.map(r=>r[f.id])]),
              [76,...entries.map(()=>106/entries.length)]);
          } else if(g.fields.length<=5) {
            table(['N.º',...g.fields.map(f=>f.label+(f.unit?' ('+f.unit+')':''))],
              entries.map((row,i)=>[i+1,...g.fields.map(f=>row[f.id])]),[12,...g.fields.map(()=>170/g.fields.length)]);
          } else table(['N.º','Campo','Leitura','Unidade'],entries.flatMap((row,i)=>g.fields.map(f=>[i+1,f.label,row[f.id],f.unit])),[13,81,64,24]);
        }
        title('Cálculo');
        paragraph(p.formula);
        paragraph(p.quality?.note,8,'normal',muted);
      }
      title('Resultados');
      const shown = c.results.filter(r=>report.kind==='Ficha' || !r.replicate || r.criterion);
      const grains=trial.method==='abge-gran' ? trial.readings.groups.sieves : null;
      if(grains?.length) {
        table(['Peneiro (mm)','Retida (g)','Retido acum. (%)','Passado acum. (%)'],grains.map(x=>{
          const getResult=prefix=>shown.find(r=>r.id===prefix+x.mm);
          return [x.mm,x.retained,O.fmt(getResult('r')?.value,1),O.fmt(getResult('p')?.value,1)];
        }),[38,48,48,48]);
      }
      table(['Grandeza','Valor','Unidade','Limite','Decisão'],shown.filter(r=>!grains || !/^[pr]\d/.test(r.id) || r.criterion).map(r=>{
        const limit = r.criterion;
        const bounds = limit ? [limit.min==null ? '' : 'Mín. '+O.fmt(limit.min),limit.max==null ? '' : 'Máx. '+O.fmt(limit.max),
          limit.rule==='guard' ? 'U '+O.fmt(limit.uncertainty) : ''].filter(Boolean).join(' / ') : '';
        return [r.label,O.fmt(r.value,r.decimals),r.unit,bounds,r.decision];
      }),[68,20,20,43,31]);
      const criteria = shown.map(r=>r.criterion).filter(Boolean);
      for (const rule of new Set(criteria.map(r=>[r.source,'rev. ' + r.revision,r.rule==='guard' ? 'Intervalo com incerteza' : 'Aceitação simples'].join(' · ')))) paragraph(rule,8,'normal',muted);
      chart(c.plot,criteria);
      paragraph(trial.observations);
      paragraph('Execução · ' + trial.technicianName + '   |   Revisão · ' + trial.reviewerName,8,'normal',muted);
    }
    table(['Classificação registada','Classe'],[
      ['Rodoviária · LNEC E 240',identification.roadClass],['Comportamento sob o pavimento',identification.pavement],
      ['Unificada · ASTM D2487',identification.unified],['SATCC · TRH 4 / TRH 14',identification.satcc],
    ].filter(([,x])=>x),[85,97]);
    table(['Observações'],[[details.observations || '—'],...(details.conclusion ? [['Conclusão · '+details.conclusion]] : [])],[width]);
    pageIf(36);
    const middle=(left+right)/2;
    pdf.setDrawColor('#444444');
    pdf.rect(left,y-3,width,24);
    pdf.line(middle,y-3,middle,y+21);
    font(8,'bold');
    pdf.text('Ensaiou',left+2,y+1);pdf.text('Verificou',middle+2,y+1);
    font(8);
    const techs=[...new Set(trials.map(t=>t.technicianName).filter(Boolean))].join(' · ');
    const reviewers=[...new Set(trials.map(t=>t.reviewerName).filter(Boolean))].join(' · ');
    pdf.text(pdf.splitTextToSize(clean(techs||'—'),82).slice(0,2),left+2,y+5);
    pdf.text(pdf.splitTextToSize(clean(reviewers||report.signer||'—'),82).slice(0,2),middle+2,y+5);
    pdf.text(clean([lab.technicalLead,lab.technicalTitle].filter(Boolean).join(' · ')).slice(0,55),middle+2,y+12);
    if(report.signed) {
      pdf.text('Data de emissão · '+O.date(report.signed),left+2,y+17);
      imageAsset(lab.signatureImage,middle+46,y+7,22,13);
      imageAsset(lab.stamp,right-24,y+7,21,13);
    }
    y+=26;
    if(digest) paragraph('Registo assinado no Estrato LIMS · '+digest,7,'normal',muted);
    }

    const pages=pdf.getNumberOfPages();
    for(let i=1;i<=pages;i++) {
      pdf.setPage(i);
      font(11,'bold',accent);
      pdf.text(pdf.splitTextToSize(clean(sheetTitle.toUpperCase()),width-45).slice(0,2),left,17);
      imageAsset(lab.logo,right-36,8,34,20);
      font(8,'normal',accent);
      const academic=isGama ? [trial.protocol.quality?.code,trial.protocol.reference].filter(Boolean).join(' · ') : trial?.protocol.reference || formCode;
      pdf.text(pdf.splitTextToSize(clean(academic),139).slice(0,2),left,27);
      font(8,'bold',muted);
      pdf.text(pdf.splitTextToSize(clean(lab.name),width).slice(0,1),left,34);
      font(7,'normal',muted);
      const institution=[O.companyAddress(lab),O.companyContacts(lab),O.companyRegistry(lab)].filter(Boolean).join(' · ');
      pdf.text(pdf.splitTextToSize(clean(institution),width).slice(0,2),left,39);
      font(8);
      if(!isRegister) {
        pdf.text(pdf.splitTextToSize(clean('Obra: '+(sample.project||'—')+'     Cliente: '+client.name),width).slice(0,1),left,48);
        const issued=report.signed ? '      Emissão: '+O.date(report.signed) : isGama||isConcrete ? '      RASCUNHO · USO INTERNO' : '';
        pdf.text(clean('Amostra n.º '+sample.code+'     Data de receção: '+O.date(sample.received)+'      Documento: '+code+issued),left,55);
      } else {
        const scope=report.register.scope || (report.register.weights?'Período · '+code:'Mapa de resultados aprovados · '+O.date(sample.received));
        pdf.text(pdf.splitTextToSize(clean(scope),width).slice(0,1),left,55);
      }
      pdf.setDrawColor('#777777');pdf.setLineWidth(0.16);pdf.line(left,50,right,50);pdf.line(left,57,right,57);
      const footer=height-23;
      pdf.setDrawColor('#26999a');pdf.setLineWidth(0.65);pdf.line(left,footer,right,footer);
      if(!isRegister) drawQr(digest?'ESTRATO:R:'+code+':'+digest:'ESTRATO:A:'+sample.code,left,footer+2,15);
      font(8,'normal',muted);
      pdf.text('Rev. '+(trial?.protocol.quality?.revision || '00'),left+18,footer+11);
      pdf.text('Página '+i+' de '+pages,(left+right)/2,footer+11,{align:'center'});
      pdf.text(clean(formCode),right,footer+10,{align:'right'});
      pdf.text(clean(lab.website||lab.name).slice(0,56),right,footer+16,{align:'right'});
    }
    return new Uint8Array(pdf.output('arraybuffer'));
  }
  globalThis.LabPdf = { generate };
})();
