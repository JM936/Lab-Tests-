(() => {
  'use strict';
  const O=LabOutput,D=LabPdfFormData;
  const revision='1.7.1';
  const models=Object.freeze({acv:'Esmagamento ACV',gran:'Granulometria',cbr:'CBR',correcao:'Correção granulométrica',
    proctor:'Proctor',la:'Desgaste Los Angeles',ea:'Equivalente de areia',ident:'Identificação da amostra',
    grossos:'Massa volúmica dos grossos',summary:'Resumo da amostra ABGE',register:'Resumo de amostras de solo',
    alon:'Alongamento',lam:'Lamelação',limites:'Limites de plasticidade',concrete:'Controlo de betonagens · Mod.004',
    gama:'Gamadensímetro · Mod.002',conformity:'Conformidade do betão · Mod.078',rupture:'Controlo de rebentamento',qass:'Resumo QASS'});
  function key(report) {
    if(report.register) return ({
      'Mapa ABGE':'register','Controlo de conformidade do betão':'conformity','Controlo de rebentamento':'rupture','Resumo QASS':'qass',
    })[report.kind];
    if(report.kind==='Identificação') return 'ident';
    if(report.kind==='Relatório' && report.trials.some(t=>t.method.startsWith('abge-'))) return 'summary';
    if(report.kind==='Ficha') {
      const id=report.trials[0]?.method;
      return id?.startsWith('abge-') ? id.slice(5) : id===O.gamaMethod ? 'gama' : id===LabConcrete.method ? 'concrete' : '';
    }
  }
  function describe(report) {
    const id=key(report);
    return id && Object.hasOwn(models,id) ? {id,name:models[id],revision} : {id:'generic',name:'Modelo geral A4',revision};
  }
  const missing=value=>value==null||value===''||value==='—';
  const number=(value,digits=2) => Number.isFinite(LabCalcs.number(value)) ? O.fmt(LabCalcs.number(value),digits) : '';
  const validCalc=(value)=>Number.isFinite(value)?value:null;
  const m=value=>LabCalcs.number(value);
  const ratio=(a,b)=> b>0 ? a/b : NaN;
  const moisture=r=>100*ratio(m(r.wet)-m(r.dry),m(r.dry)-m(r.tare));
  const result=(trial,id)=>trial?.calculation.results.find(r=>r.id===id)?.value;
  const metric=(trial,id,digits=2)=>{const value=result(trial,id);return typeof value==='number'?number(value,digits):value;};
  const date=value=>value?O.date(value):'';

  function tform(pdf,report,digest,id,{imageAsset,drawQr}) {
    const form=D[id], horizontal=pdf.internal.pageSize.getWidth()/form.width;
    const vertical=pdf.internal.pageSize.getHeight()/form.height;
    const source=report.trials[0], fields=source?.readings.fields||{}, groups=source?.readings.groups||{};
    const {lab,sample,details,identification:info={},register}=report;
    const clean=value=>String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ');
    const value=(x,y,input,options={})=>{
      if(missing(input)) return;
      let {size=7,w=form.width-x-15,align='left',color='#111111',bold=false,angle=0,lines=1,fitWidth}=options;
      if(w<=0)return;
      pdf.setFont(options.font||'Liberation Sans',bold?'bold':'normal');
      pdf.setFontSize(size*vertical*72/25.4);pdf.setTextColor(color);
      const string=clean(input), length=pdf.getTextWidth(string);
      if(!fitWidth && lines===1 && length>w*horizontal && !angle) {
        size=Math.max(4.2,size*w*horizontal/length);
        pdf.setFontSize(size*vertical*72/25.4);
      }
      const scale=fitWidth&&!angle&&length ? Math.min(1.7,Math.max(.53,fitWidth*horizontal/length)) : 1;
      const clipped=lines===1&&!angle&&!fitWidth&&pdf.getTextWidth(string)>w*horizontal;
      const text=angle||fitWidth||(lines===1&&!clipped) ? string : pdf.splitTextToSize(string,w*horizontal).slice(0,lines);
      pdf.text(text,x*horizontal,y*vertical,{align,angle,horizontalScale:scale,lineHeightFactor:1.13});
    };
    const title=(x,y,s,w)=>value(x,y,s,{w,color:'#009490',size:11,bold:true});
    const row=(xs,y,values,options={})=>xs.forEach((x,i)=>value(x,y,values[i],{
      ...options,align:'center',w:2*Math.min(x-(xs[i-1]??x-45), (xs[i+1]??x+45)-x)*.46,
    }));
    const mat=(xs,ys,rows,options)=>rows.forEach((values,i)=>row(xs,ys[i],values,options));
    const eq=(x,y,input,w)=>value(x,y,input,{w,align:'center'});
    const line=(x,y,x2,y2,color='#888888')=>{
      pdf.setDrawColor(color);pdf.setLineWidth(.15);pdf.line(x*horizontal,y*vertical,x2*horizontal,y2*vertical);
    };
    const emptyLineCount = (count,start,step)=>Array.from({length:count},(_,i)=>start+i*step);
    const reportCode=report.code||sample.code;
    function background() {
      const firstHeading=Math.min(...form.text.filter(t=>t[5]).map(t=>t[2]));
      for(const [style,rgb,stroke,commands] of form.paths) {
        if(style==='S') { pdf.setDrawColor(...rgb);pdf.setLineWidth(stroke*vertical); }
        else pdf.setFillColor(...rgb);
        pdf.path(commands.map(([op,...coordinates])=>({op,c:coordinates.map((n,i)=>n*(i%2?vertical:horizontal))})));
        if(style==='S') pdf.stroke();
        else if(style==='E') pdf.fillEvenOdd();
        else pdf.fill();
      }
      for(const [text,x,y,size,angle,head,fitWidth] of form.text) {
        const onOldAxis=/^\d+$/.test(text)&&(
          id==='proctor'&&(x<100&&y>398&&y<552||y>552&&y<559&&x>=109)||
          id==='limites'&&x<178&&y>=319&&y<=426);
        if(onOldAxis) continue;
        const mono=!['gama','concrete','conformity','rupture','qass','register'].includes(id)&&!/[\u0100-\uffff]/.test(text);
        value(x,y,text,{size,w:form.width,angle,fitWidth,color:head&&id!=='qass'?'#009490':'#111111',
          font:mono?'courier':'Liberation Sans',
          bold:head&&y===firstHeading&&['gama','concrete','conformity','qass'].includes(id)});
      }
    }
    const plainMeta=/^(Obra|Data|Amostra\s*n.?|N.?\s*Amostra|Local da colheita|Origem do Material|Origem|Faixa|Dist\. ao eixo|Distância ao Eixo|Aplicação|Central|Designação|Profundidade(?: \(m\))?|Tipo de (?:Inerte|Material)|Data de Recolha)\s*:/i;
    function projectMeta() {
      const limit=id==='ident'?360:190;
      const labels=form.text.filter(([s,,y,, ,heading])=>!heading&&y<limit&&plainMeta.test(s));
      for (const [label,x,y,size] of labels) {
        const k=label.toLowerCase(), content=k.startsWith('obra')?sample.project:k.startsWith('data de')?date(sample.collected||sample.received):
          k.startsWith('data')?date(source?.performed||sample.collected||sample.received):/amostra/.test(k)?sample.code:
          /colheita|origem/.test(k)?sample.origin:/faixa/.test(k)?info.lane:/dist/.test(k)?info.offset:
          /aplica/.test(k)?info.application:/central/.test(k)?info.plant:/profund/.test(k)?info.depth:sample.material;
        const next=labels.filter(([,x2,y2])=>x2>x && Math.abs(y-y2)<3).sort((a,b)=>a[1]-b[1])[0]?.[1]??form.width*.88;
        pdf.setFont('Liberation Sans','normal');pdf.setFontSize(size*vertical*72/25.4);
        const left=id==='ident'?202:x+pdf.getTextWidth(label)/horizontal+7;
        value(left,y,content,{size,w:next-left-4});
      }
    }
    function institution(i,total) {
      const sheetTitle=form.text.filter(t=>t[5]).sort((a,b)=>a[2]-b[2])[0];
      const logoY=(sheetTitle?.[2]||45)-16;
      const logoX=form.width*(id==='register'?.855:.773), logoW=form.width*.13;
      const logoHeight=form.width<form.height?54:49;
      if(O.asset(lab.logo)) imageAsset(lab.logo,logoX*horizontal,logoY*vertical,logoW*horizontal,logoHeight*vertical);
      else value(logoX,logoY+13,lab.name,{w:Math.min(logoW+23,form.width-logoX-14),size:9,bold:true,lines:2,color:'#009490'});
      const rev=form.text.find(([s])=>/^Rev/.test(s));
      const footerY=rev?.[2]??form.height-22;
      value(form.width/2,footerY,'Página '+i+' de '+total,{align:'center',size:6});
      if(lab.website) value(form.width*.89,Math.min(form.height-7,footerY+10),lab.website,{align:'right',size:6.5,color:'#009490'});
      const company=[O.asset(lab.logo)&&lab.name,O.companyAddress(lab),O.companyRegistry(lab),lab.email||lab.phone].filter(Boolean).join(' · ');
      value(form.width*.47,Math.min(form.height-4,footerY+16),company,{align:'center',w:form.width*.44,size:5.8});
      if(!register) {
        const code=report.code?'Documento '+report.code:report.kind==='Identificação'?'Identificação digital':'RASCUNHO · USO INTERNO';
        const client=report.client?.name;
        value(rev?.[1]??45,Math.min(form.height-8,footerY+11),[client,code,report.signed&&('Emissão '+date(report.signed))].filter(Boolean).join(' · '),{size:6,w:form.width*.41});
        drawQr(digest?'ESTRATO:R:'+reportCode+':'+digest:'ESTRATO:A:'+sample.code,form.width*.66*horizontal,(footerY-21)*vertical,10);
      }
    }
    function signatures() {
      const signatureLabels=form.text.filter(([s])=>/^(Ensaiou|Executou|Verificou|Fiscalização)\s*:/i.test(s));
      signatureLabels.forEach(([label,x,y,size],i)=>{
        const tech=i===0?[...new Set(report.trials.map(t=>t.technicianName).filter(Boolean))].join(' / '):
          i===1?[...new Set(report.trials.map(t=>t.reviewerName).filter(Boolean))].join(' / '):details.fiscalization;
        const next=signatureLabels[i+1]?.[1]||form.width*.88;
        value(x+Math.max(42,label.length*size*.58),y,tech|| (i===0?register?.prepared:i===1?report.signer:''),{size,w:next-x-49});
        const dateLabel=form.text.find(([s,x2,y2])=>/^Data:$/.test(s)&&Math.abs(x-x2)<1.5&&y2>y);
        if(dateLabel) value(x+32,dateLabel[2],date(i===0?(source?.performed||register?.date):i===1?source?.reviewed:''),{size});
      });
      if(report.signed && signatureLabels[1]) {
        const [,x,y]=signatureLabels[1];
        const end=signatureLabels[2]?.[1]??form.width*.88;
        imageAsset(lab.signatureImage,(end-55)*horizontal,(y-10)*vertical,53*horizontal,23*vertical);
        imageAsset(lab.stamp,(Math.max(x+110,end-92))*horizontal,(y-10)*vertical,32*horizontal,23*vertical);
      }
    }
    function notes(extra='') {
      const anchor=form.text.find(([s,,y])=>/^obs\s*:/i.test(s)&&y>300);
      if(!anchor && id!=='gran') return;
      const [,x,y]=anchor||['Obs:',59,741];
      const notes=[extra,source?.observations,details.observations,details.conclusion,
        report.replacesCode&&('Retifica '+report.replacesCode+' · '+details.correction),
        ...(source?.calculation.errors||[]),...(source?.calculation.warnings||[])].filter(Boolean).join(' · ');
      const width=id==='cbr'?form.width*.31:form.width-x-90;
      if(id==='gran') value(x,y,'Obs: '+notes,{w:form.width*.64-x,size:6.2,lines:1});
      else value(x+25,y,notes,{w:width,lines:4});
    }
    function plot(bounds,series,scale={}) {
      if(!series?.length)return;
      const [left,top,right,bottom]=bounds;
      const project=scale.log?Math.log10:v=>v;
      const points=series.flatMap(s=>s.points).filter(p=>!scale.log||p[0]>0);
      if(!points.length)return;
      const xs=points.map(p=>project(p[0])), ys=points.map(p=>p[1]);
      const xp=(scale.x||[Math.min(...xs),Math.max(...xs)]).map(v=>scale.log && scale.x?project(v):v);
      const yp=scale.y||[Math.min(...ys),Math.max(...ys)];
      const px=x=>left+ratio(project(x)-xp[0],xp[1]-xp[0]||1)*(right-left);
      const py=y=>bottom-ratio(y-yp[0],yp[1]-yp[0]||1)*(bottom-top);
      const colors=['#cf4830','#238c8c','#315c92'];
      for(const [i,s] of series.entries()){
        const xy=s.points.filter(p=>!scale.log||p[0]>0).map(([x,y])=>[px(x),py(y)]);
        for(let j=1;j<xy.length;j++){
          const [a,b]=xy.slice(j-1,j+1);
          if([a,b].every(([x,y])=>x>=left-1&&x<=right+1&&y>=top-1&&y<=bottom+1))line(...a,...b,colors[i%3]);
        }
      }
    }
    const field = (name,digits)=>number(fields[name],digits);
    const res = (name,digits)=>metric(source,name,digits);
    const sums =(group,name)=>group.reduce((a,r)=>a+(m(r[name])||0),0);
    const body={
      acv(){
        eq(250,208,'Seco',50);
        mat([405],[291,321,351,381,411,441,471],[[field('full')],[field('base')],[res('sample')],[res('passing')],
          [field('retained')],[res('sample')],[res('acv',1)]]);
      },
      la(){
        eq(374,528,fields.grading,49);
        eq(479,528,field('initial'),82);eq(479,546,field('final'),82);eq(479,566,res('la',1),82);
        const column=[225,275,325,374,426,481,535]['ABCDEFG'.indexOf(fields.grading)];
        if(column&&!missing(fields.balls)) eq(column,455,field('balls'),42);
      },
      ea(){
        eq(379,215,field('temperature'),70);
        mat([393,441,489],[306,340,374],[
          (groups.rows||[]).map(r=>number(r.l1,1)),(groups.rows||[]).map(r=>number(r.l2,1)),
          [1,2,3].map(i=>res('ea.'+i,1)),
        ]);eq(441,410,res('ea',1),120);
      },
      gran(){
        const initial=m(fields.initial), fine=m(fields.fine);
        const washed=Number.isFinite(m(fields.washed))?m(fields.washed):(groups.sieves||[]).reduce((sum,p)=>sum+(m(p.retained)||0),fine);
        mat([418],[216,229,242,254],[[field('initial',1)],[number(washed,1)],[res('loss',1)],[field('fine',1)]]);
        eq(120,359,res('gm'),38);
        const results=(groups.sieves||[]).map(r=>[number(r.mm,3),number(r.retained,1),number(validCalc(100*ratio(m(r.retained),initial)),1),
          res('r'+m(r.mm),1),res('p'+m(r.mm),1)]);
        mat([179,244,310,379,446],emptyLineCount(11,332,13.02),results);
        row([244,310,379,446],462,[res('pan',1),number(validCalc(100*ratio(result(source,'pan'),initial)),1),'100','']);
        for(let i=0;i<=10;i++)line(87.72,482.4+i*16.524,541.08,482.4+i*16.524,'#528453');
        plot([87.72,482.4,541.08,647.64],source.calculation.plot?.series,{log:true,x:[.01,100],y:[0,100]});
      },
      alon(){shape(false);},
      lam(){shape(true);},
      proctor(){
        const p=groups.rows||[], idx=[252,301,348,397,445];
        const read=(k,d)=>p.map(r=>number(r[k],d));
        const calc=(fn,d)=>p.map(r=>number(validCalc(fn(r)),d));
        mat(idx,[210,224,236,248,260,274,286,298,310,322,336,348],[
          p.map(()=>field('mold',1)),p.map(()=>field('volume',1)),read('full',1),calc(r=>m(r.full)-m(fields.mold),1),
          calc(r=>ratio(m(r.full)-m(fields.mold),m(fields.volume)),3),p.map(r=>r.tray),read('tare',2),read('wet',2),read('dry',2),
          calc(r=>m(r.wet)-m(r.dry),1),calc(r=>m(r.dry)-m(r.tare),1),calc(moisture,1),
        ]);
        row(idx,374,calc(r=>1000*ratio(m(r.full)-m(fields.mold),m(fields.volume)*(1+moisture(r)/100)),0));
        eq(285,590,res('peak',0),45);eq(445,590,res('optimal',1),47);
        const series=source.calculation.plot?.series;
        if(series?.length) {
          const values=series.flatMap(s=>s.points.map(p=>p[1])), xMax=Math.max(15,Math.ceil(Math.max(...series.flatMap(s=>s.points.map(p=>p[0])))));
          const low=Math.floor(Math.min(...values)/50)*50, high=Math.max(low+200,Math.ceil(Math.max(...values)/50)*50);
          for(let i=0;i<=8;i++)value(105,548-i*18,number(low+(high-low)*i/8,0),{align:'right',w:30,size:6});
          for(let i=0;i<=15;i++)eq(111.24+i*27.864,555,number(xMax*i/15,0),24);
          plot([111.24,396,529.2,545.64],series,{x:[0,xMax],y:[low,high]});
        }
      },
      grossos(){
        eq(372,208,field('temperature'),60);
        const t=m(fields.temperature), k=[.9997,.9996,.9995,.9994,.9993,.9991,.999,.9988,.9986,.9984,.9982,.998,.9978,.9976,.9973,.9971,.9968,.9965,.9963,.996,.9957,.9954];
        eq(370,230,field('factor',4)||number(k[Math.floor(t)-10],4),63);
        const p=groups.rows||[];
        mat([365,406,448,488],[266,283,301,318,335,353,369,386,402],[
          ...['ssd','basket','immersed','net','dry'].map(k=>p.map(r=>number(k==='net'?m(r.immersed)-m(r.basket):r[k],1))),
          ...['apparent','ssd','dry','abs'].map((k,j)=>p.map((_,i)=>res(k+'.'+(i+1),j===3?1:3))),
        ]);
        mat([437],[444,470,496,522],['apparent','ssd','dry','abs'].map(k=>[res(k,3)]));
      },
      correcao(){
        eq(276,216,res('factor'),45);eq(276,272,field('peak',0),45);eq(501,272,field('optimal',1),45);
        const r=m(fields.retained),g=m(fields.gravel), gp=m(fields.gravelDensity),fp=m(fields.fineDensity);
        mat([275,499],[342,362,382,402],[
          [field('retained',1),field('apparent',3)],[number(100-r,1),field('gravelDensity',3)],
          [field('gravel',1),field('fineDensity',3)],[number(100-g,1),field('abs',2)],
        ]);
        mat([280,497],[484,534],[[res('corrected-peak',0),number((g*gp+(100-g)*fp)/100,3)],
          [res('corrected-optimal',1),res('voids',2)]]);
      },
      limites(){
        const p=groups.liquid||[], l=groups.plastic||[];
        const capsules=(rows,start)=>[rows.map(r=>r.capsule),...(start?[rows.map(r=>r.blows)]:[]),
          ...['tare','wet','dry'].map(k=>rows.map(r=>number(r[k],2))),
          rows.map(r=>number(m(r.wet)-m(r.dry),2)),rows.map(r=>number(m(r.dry)-m(r.tare),2)),
          rows.map(r=>number(moisture(r),1))];
        mat([353,391,429],[186,196,206,216,226,236,246,256],capsules(p.slice(0,3),true));
        mat([315,351,383],[472,482,492,502,512,522,531],capsules(l.slice(0,3),false));
        eq(394,266,res('liquid',1)||res('state'),92);
        eq(332,540,res('plastic',1),50);eq(435,532,res('plasticity',1),33);eq(330,625,res('shrinkage',1),39);
        const series=source.calculation.plot?.series;
        if(series?.length) {
          const ys=series.flatMap(s=>s.points.map(item=>item[1])), low=Math.floor(Math.min(...ys)/5)*5;
          const high=Math.max(low+15,Math.ceil(Math.max(...ys)/5)*5);
          for(let i=0;i<=3;i++)eq(170,425.5-i*34.8,number(low+(high-low)*i/3,1),15);
          plot([180.36,319.2,440.4,423.72],series,{log:true,x:[1,100],y:[low,high]});
        }
      },
      cbr(){
        const p=groups.specimens||[];
        const raw=(key,fn)=>p.map((r,i)=>fn?fn(r,i):r[key]);
        const by=(key,n)=>raw(key,(r,i)=>res(key+'.'+(i+1),n));
        const derived=(fn,n)=>raw('',r=>number(fn(r),n));
        eq(458,170,field('peak',0),50);
        mat([198,244,290],[213,225,237,248,260,272,284,296,308],[
          raw('mold'),raw('volume'),raw('base'),p.map(()=>127),raw('full'),derived(r=>m(r.full)-m(r.base),1),
          derived(r=>1000*ratio(m(r.full)-m(r.base),m(r.volume)),1),by('dry',1),by('compact',1),
        ]);
        mat([480,511,542],[225,249,261,273,285,297,309],[
          raw('mold'),raw('tare'),raw('wet'),raw('dry'),derived(r=>m(r.wet)-m(r.dry),1),
          derived(r=>m(r.dry)-m(r.tare),1),by('w',1),
        ]);
        for(const [i,r] of p.entries()){
          const x=[121,214,305][i];eq(x,344,r.mold,30);eq(x,425,number(m(r.day4)-m(r.day0),2),27);
          emptyLineCount(5,368,11.5).forEach((y,j)=>eq(x,y,number(r['day'+j],2),28));
        }
        mat([480,511,542],[344,357,369,381,393,404,415,427],[
          raw('mold'),derived(r=>127+m(r.day4)-m(r.day0),2),derived(r=>m(r.day4)-m(r.day0),2),by('swell',2),
          raw('soaked'),derived(r=>m(r.soaked)-m(r.base),1),derived(r=>m(r.soaked)-m(r.full),1),
          derived(r=>1000*ratio(m(r.soaked)-m(r.base),m(r.volume)),1),
        ]);
        const coords=[0,.635,1.27,1.905,2.54,3.175,3.81,4.445,5.08,5.715,6.35,6.985,7.62,8.255,8.89,9.525,10.16];
        mat([184,228,275],[485,497,509,521,533,545,557,569,581,593,605,617,628,640,652,664,676],
          coords.map(x=>p.map((_,i)=>number(source.calculation.plot?.series[i]?.points.find(([mm])=>Math.abs(x-mm)<.001)?.[1],2))));
        mat([480,511,542],[463,486,499,511,523,535,547,559,571],[
          raw('mold'),raw('soakedTare'),raw('soakedWet'),raw('soakedDry'),derived(r=>m(r.soakedWet)-m(r.soakedDry),1),
          derived(r=>m(r.soakedDry)-m(r.soakedTare),1),by('w-soaked',1),by('dry-soaked',1),by('compact-soaked',1),
        ]);
      },
      ident(){
        const methods=(report.tests||[]).filter(t=>t.status==='Aprovado').map(t=>t.name);
        const definitions=[/granulom/i,/equivalente/i,/plasticidade/i,/proctor|compacta/i,/massa volúmica/i,/\bcbr\b/i,/\bucs\b/i];
        definitions.forEach((p,i)=>{if(methods.some(n=>p.test(n)))eq(229,392+i*24.3,'X',17);});
        const remaining=methods.filter(n=>!definitions.some(p=>p.test(n)));
        if(remaining.length)eq(229,562,'X',17);
        value(287,564,remaining.map(name=>name.replace(/ · ABGE$/,'')).join(' · '),{w:241,lines:2,size:6});
      },
      summary(){
        const get=id=>report.trials.find(t=>t.method==='abge-'+id);
        const r=(method,id,digits)=>metric(get(method),id,digits);
        const raw=(method,id)=>get(method)?.readings.fields[id];
        const sieves=[75,63,53,37.5,26.5,19,13.2,4.75,2,0.425,0.075];
        mat([303,420,506],emptyLineCount(11,186,10.35),sieves.map(mm=>{
          const criteria=get('gran')?.calculation.results.find(x=>x.id==='p'+mm)?.criterion;
          return [r('gran','r'+mm,1),r('gran','p'+mm,1),criteria?[criteria.min,criteria.max].filter(v=>v!=null).join(' – '):''];
        }));
        eq(114,228,r('gran','gm'),28);eq(391,384,r('proctor','peak',0),65);eq(489,384,r('proctor','optimal',1),65);
        const cbr=get('cbr');
        mat([206,231,258],[338,354,369,379,390],[
          (cbr?.readings.groups.specimens||[]).map(p=>p.mold),...[['compact.',''],['cbr-','-2.54'],['cbr-','-5.08'],['cbr-','-7.62']]
            .map(([a,b])=>[1,2,3].map(i=>r('cbr',a+i+b,1))),
        ]);
        eq(322,328,r('cbr','swell.1',2),27);
        row([125,167,207,246],486,['liquid','plastic','shrinkage','plasticity'].map(k=>r('limites',k,1)||raw('limites','state')));
        mat([490],[469,480,490],['gravel','sand','fines'].map(k=>[r('gran',k,1)]));
        [info.roadClass,info.pavement,info.unified,info.satcc].forEach((v,i)=>eq(460,558+i*20.6,v,150));
      },
    };
    function shape(lam){
      const rows=groups.rows||[], ys=lam?[307,324,341,358,375,393,410,428,445]:[318,340,363,385,407,430];
      mat(lam?[111,151,272,406,484]:[117,155,280,417,491],ys,rows.map(r=>[
        ...String(r.fraction||'–').split('–').slice(0,2),
        number(r.total,1),number(r.selected,1),number(100*ratio(m(r.selected),m(r.total)),1)]));
      eq(lam?273:279,lam?200:204,field('initial',1),64);
      row(lam?[268,408]:[277,417],lam?462:452,['total','selected'].map(k=>number(sums(rows,k),1)));
      eq(lam?352:376,lam?524:516,res(lam?'lam':'alon',1),42);
    }

    function gama(rows) {
      value(76,134,sample.project,{w:282});eq(432,134,date(source.performed),58);
      value(76,159,fields.location,{w:57,size:6.5,lines:2});value(201,161,sample.material,{w:81});
      eq(343,161,fields.pkFrom,75);eq(445,161,fields.pkTo,75);
      eq(594,122,details.gaugeModel,46);eq(697,122,details.gaugeReference,42);
      const channel=['density1','density2','water'];
      mat([595,646,696],[146,160],[channel.map(k=>field(k+'Count',0)),channel.map(k=>field(k+'Deviation',3))]);
      mat([63,100,137,182,230,289,340,387,446,515,582,672],emptyLineCount(18,197,12.14),rows,{size:6.4});
      notes([fields.layer,fields.sheet&&'Folha '+fields.sheet].filter(Boolean).join(' · '));
    }
    function concrete(cubes) {
      value(143,144,sample.project,{w:437});value(225,162,fields.class,{w:325});
      value(225,180,fields.structure,{w:431});value(202,198,fields.element,{w:337});
      eq(658,162,res('slump',1),44);eq(659,198,field('volume',2),45);
      eq(189,220,date(fields.collected),83);eq(375,220,fields.time,73);eq(658,220,field('temperature',1),51);
      mat([115,172,231,283,345,421,506,592,661],emptyLineCount(12,287,12.38),cubes.map(r=>[
        r[0],r[1],r[3]||r[2],r[4],r[6],r[7],r[8],r[9],r[10],
      ]),{size:6.4});
      notes([fields.sheet?'Betonagem n.º '+fields.sheet:'',res('slump',1)&&('Abatimento '+res('slump',1)+' mm')].filter(Boolean).join(' · '));
    }
    function conformity(rows) {
      value(160,121,register.work||register.scope,{w:348});
      value(212,137,register.concreteClass,{w:230});
      eq(638,121,rows[0]?.[0],75);eq(638,137,rows.at(-1)?.[0],75);
      const [stats,rules]=register.sections;
      const [, fck,mean,deviation,min]=stats.rows[0];
      mat([136,193,251,285,348,420,486,558],emptyLineCount(15,188,10.83),rows.map(r=>[
        r[1],r[2],r[3],r[4],r[5],number(r[6],3),number(r[7],2),number(r[8],2),
      ]),{size:6.5});
      eq(636,264,number(mean,2),62);eq(711,352,stats.rows[0][0],25);
      mat([488],[362,374,386],[[fck],[number(deviation,5)],[number(min,3)]]);
      const [a,b]=rules.rows;
      mat([349,641],[410,422],[[a[2],b[1]],[a[1],b[2]]]);
      mat([287,345,576,643],[448,460],[[number(mean,3),number(a[3],3),number(mean,3),number(b[3],3)],
        [number(min,3),number(a[4],3),number(min,3),number(b[4],3)]]);
      notes([register.subtitle,a[5],b[5],register.note].filter(Boolean).join(' · '));
    }
    function registers(rows) {
      if(id==='register') {
        value(72,98,register.work||'Obras registadas',{w:410});
        mat([52,95,132,173,202,220,236,253,269,287,303,320,337,354,378,398,414,427,442,459,482,497,514,532,552,581,631,676,711,742],
          emptyLineCount(24,165,17.23),rows,{size:5.7});
      } else if(id==='rupture') {
        value(109,80,register.scope,{w:356});
        mat([75,128,206,270,350,422,521],emptyLineCount(18,116,16.81),
          rows.map(r=>[r[0],r[1],r[2],r[3],number(r[4],3),number(r[5],2),number(r[6],2)]),{size:7});
        const delayed=rows.filter(r=>r[7]==='Em atraso').map(r=>r[0]);
        if(delayed.length)value(49,433,'Cubos em atraso · '+delayed.join(', '),{w:500,lines:4});
      } else if(id==='qass') {
        value(89,56,register.scope,{w:444});
        mat([68,102,149,201,258,339,432,520],emptyLineCount(44,96,14.42),
          rows.map(r=>r.slice(0,8)),{size:6});
      }
    }

    const records=id==='gama'?O.gamaTable(source).rows:id==='concrete'?LabConcreteOutput.cubeTable(source).rows:
      register?.templateRows||register?.rows;
    const limit={gama:18,concrete:12,conformity:15,register:24,rupture:18,qass:44}[id];
    const pages=limit&&records ? Math.max(1,Math.ceil(records.length/limit)) : 1;
    const represented=['abge-gran','abge-cbr','abge-proctor','abge-limites'];
    const extraTrials=id==='summary'?report.trials.filter(t=>!represented.includes(t.method)||t.calculation.results.some(r=>r.criterion)):
      id==='cbr'||source?.calculation.results.some(r=>r.criterion)?[source]:[];
    const notesText=[source?.observations,details.observations,details.conclusion,details.correction,register?.note,
      ...report.trials.flatMap(t=>t.calculation.warnings||[])].filter(Boolean).join(' · ');
    const extras=extraTrials.flatMap(t=>[
      [t.definition?.name||t.method,'',''],
      ...t.calculation.results.filter(r=>id!=='summary'||!r.replicate).map(r=>[
        r.label,typeof r.value==='number'?O.fmt(r.value,r.decimals)+' '+r.unit:r.value,
        r.criterion?r.decision:'',
      ]),
    ]);
    const groupLimits={ea:{rows:3},grossos:{rows:4},limites:{liquid:3,plastic:3}}[id]||{};
    for(const group of source?.definition?.groups||[]) {
      const cap=groupLimits[group.id], items=groups[group.id]||[];
      if(!cap||items.length<=cap)continue;
      extras.push([group.label+' · continuação','','']);
      items.slice(cap).forEach((item,i)=>group.fields.forEach(f=>{
        if(!missing(item[f.id])) extras.push([(cap+i+1)+' · '+f.label,[item[f.id],f.unit].filter(Boolean).join(' '),'']);
      }));
    }
    const lines=[];
    if(notesText.length>(id==='gran'?113:230)) {
      pdf.setFont('Liberation Sans','normal');pdf.setFontSize(7*vertical*72/25.4);
      lines.push(...pdf.splitTextToSize(clean(notesText),(form.width*.79)*horizontal));
    }
    const perPage=id==='cbr'?35:form.width>form.height?31:41;
    const extraRows=[...extras,...lines.map(line=>[line,'',''])];
    const supplements=Math.ceil(extraRows.length/perPage);
    const finalPageCount=pages+supplements;
    for(let page=0;page<pages;page++){
      if(page)pdf.addPage();
      background();
      if(body[id]) {
        projectMeta();body[id]();notes();
      } else {
        const rows=records.slice(page*limit,(page+1)*limit);
        if(id==='gama')gama(rows);
        else if(id==='concrete')concrete(rows);
        else if(id==='conformity')conformity(rows);
        else registers(rows);
      }
      signatures();institution(page+1,finalPageCount);
    }
    for(let page=0;page<supplements;page++){
      pdf.addPage();
      const left=form.width*.083,right=form.width*.9;
      title(left,48,'RESULTADOS E OBSERVAÇÕES',right-left);
      value(left,68,[sample.code,sample.project,source?.protocol.reference,report.code].filter(Boolean).join(' · '),{w:right-left});
      line(left,76,right,76,'#009490');
      const rows=extraRows.slice(page*perPage,(page+1)*perPage);
      rows.forEach(([label,measurement,decision],i)=>{
        const y=90+i*14;
        value(left,y,label,{w:(right-left)*(measurement ? .55 : .85)});
        value(left+(right-left)*.58,y,measurement,{w:(right-left)*.2});
        value(right,y,decision,{w:(right-left)*.2,align:'right'});
        line(left,y+4,right,y+4,'#bbbbbb');
      });
      if(id==='cbr'&&page===0&&source.calculation.plot?.series?.length) {
        const bounds=[left+24,608,right-13,717];
        const [a,b,c,d]=bounds;
        line(a,b,a,d);line(a,d,c,d);
        value(left,599,'Curva carga–penetração',{size:8,bold:true});
        value(c,d+12,'Penetração (mm)',{align:'right',size:6.5});
        value(left+3,657,'Carga (kN)',{angle:90,size:6.5});
        plot(bounds,source.calculation.plot.series);
      }
      const footer=form.height-27;
      line(left,footer-8,right,footer-8,'#009490');
      value(form.width/2,footer,'Página '+(pages+page+1)+' de '+finalPageCount,{align:'center',size:6});
    }
  }
  globalThis.LabPdfForms={key,describe,models,revision,render:tform};
})();
