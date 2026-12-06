((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LabMetrics = factory();
})(globalThis, () => {
  'use strict';

  // Result IDs and units are shared with the calculation engine and the approved limit form.
  const catalog = {
    betonagem:[['slump','Abaixamento','mm'],...([3,7,28].flatMap(age=>[
      ['strength-'+age,'Resistência de cada cubo · '+age+' dias','MPa'],['mean-'+age,'Média por série · '+age+' dias','MPa'],
    ]))],
    'lab5-gamadensimetro':[['degree','Grau de compactação · todos os pontos','%'],['moisture','Teor em água · todos os pontos','%'],
      ['dry','Baridade seca · todos os pontos','g/cm³'],['wet','Baridade húmida · todos os pontos','g/cm³']],
    'abge-gran':[['gm','Módulo granular',''],['loss','Perda na lavagem','g'],['pan','Fundo','g'],
      ['balance','Balanço total de massa','%'],['gravel','Cascalho','%'],['sand','Areia','%'],['fines','Silte e argila','%']],
    'abge-ea':[['ea','Equivalente de areia','%']],
    'abge-limites':[['liquid','Limite de liquidez','%'],['plastic','Limite de plasticidade','%'],
      ['plasticity','Índice de plasticidade','p.p.'],['shrinkage','Retração linear','%']],
    'abge-lam':[['lam','Índice de lamelação','%']],
    'abge-alon':[['alon','Índice de alongamento','%']],
    'abge-proctor':[['peak','Baridade seca máxima','kg/m³'],['optimal','Teor ótimo em água','%']],
    'abge-grossos':[['apparent','Massa volúmica impermeável','g/cm³'],['ssd','Massa volúmica saturada','g/cm³'],
      ['dry','Massa volúmica seca','g/cm³'],['abs','Absorção de água','%']],
    'abge-correcao':[['factor','Fator de correção',''],['corrected-peak','Baridade seca máxima corrigida','kg/m³'],
      ['corrected-optimal','Teor ótimo corrigido','%'],['voids','Índice de vazios','%']],
    'abge-cbr':Array.from({length:3},(_,i)=>i+1).flatMap(i=>[2.54,5.08,7.62].map(mm=>['cbr-'+i+'-'+mm,'Molde '+i+' · CBR a '+mm+' mm','%'])
      .concat([['swell.'+i,'Molde '+i+' · Expansão','%'],['compact.'+i,'Molde '+i+' · Compactação relativa','%'],
        ['compact-soaked.'+i,'Molde '+i+' · Compactação relativa após embebição','%']])),
    'abge-la':[['la','Desgaste Los Angeles','%']],
    'abge-acv':[['acv','Valor de esmagamento ACV','%']],
    'lab5-class-solo': [['gi','Índice de grupo','']],
    'lab5-garrafa-areia': [['water-density','Massa volúmica da água','g/cm³'],['volume','Volume do molde','ml'],
      ['sand-density','Baridade da areia','kg/m³'],['residual','Areia residual','g'],['sand-hole','Areia no buraco','g'],
      ['dry-density','Baridade seca in situ','kg/m³'],['grade','Grau de compactação','%']],
    "gra-seco": [
      ["balance","Diferença no balanço","%"], ["cu","Coeficiente de uniformidade",""], ["cc","Coeficiente de curvatura",""],
    ],
    "gra-lav": [
      ["balance","Diferença no balanço","%"], ["loss","Perda na lavagem","g"], ["cu","Coeficiente de uniformidade",""],
      ["cc","Coeficiente de curvatura",""],
    ],
    "gra-betao": [
      ["fineness","Módulo de finura",""], ["balance","Diferença no balanço","%"], ["loss","Perda na lavagem","g"],
      ["cu","Coeficiente de uniformidade",""], ["cc","Coeficiente de curvatura",""],
    ],
    "gra-betume": [
      ["balance","Diferença no balanço","%"], ["loss","Perda na lavagem","g"], ["cu","Coeficiente de uniformidade",""],
      ["cc","Coeficiente de curvatura",""],
    ],
    "subamostra": [
      ["factor","Fator de conversão",""],
    ],
    "la": [
      ["la","Desgaste Los Angeles","%"],
    ],
    "ea": [
      ["ea","Equivalente de areia · média","%"],
    ],
    "agua": [
      ["w","Teor em água · média","%"],
    ],
    "azul": [
      ["vb","Valor de azul de metileno","g/100 g"],
    ],
    "forma": [
      ["flat","Índice de lamelação","%"], ["long","Índice de alongamento","%"],
    ],
    "pe-grosso": [
      ["dry","Massa volúmica seca · média","g/cm³"], ["apparent","Massa volúmica aparente · média","g/cm³"], ["ssd","Massa volúmica saturada · média","g/cm³"],
      ["abs","Absorção de água · média","%"],
    ],
    "pe-fino": [
      ["dry","Massa volúmica seca · média","g/cm³"], ["apparent","Massa volúmica aparente · média","g/cm³"], ["ssd","Massa volúmica saturada · média","g/cm³"],
      ["abs","Absorção de água · média","%"],
    ],
    "bar-agregado": [
      ["v","Volume do recipiente","m³"], ["solta","Baridade solta","kg/m³"], ["compactada","Baridade compactada","kg/m³"],
    ],
    "iv": [
    ],
    "balastro": [
      ["long","Elementos compridos","%"], ["thin","Elementos finos","%"], ["clean","Impurezas","%"],
      ["hom","Produtos estranhos","%"],
    ],
    "ades": [
      ["binder","Massa de ligante","g"], ["exposed","Superfície exposta","%"],
    ],
    "fragment": [
      ["index","Coeficiente de fragmentabilidade",""], ["d10-before","D10 antes","mm"], ["d10-after","D10 depois","mm"],
    ],
    "degra": [
      ["index","Coeficiente de degradabilidade",""], ["d10-before","D10 antes","mm"], ["d10-after","D10 depois","mm"],
    ],
    "compact": [
      ["peak","Baridade seca máxima","g/cm³"], ["optimal","Teor ótimo de água","%"], ["corrected-peak","Baridade seca máxima corrigida","g/cm³"],
      ["corrected-optimal","Teor ótimo corrigido","%"],
    ],
    "ignicao": [
      ["binder","Teor de betume · média","%"], ["raw","Perda por ignição · média","%"], ["mineral","Teor sobre inerte · média","%"],
    ],
    "vacuo": [
      ["max","Baridade máxima teórica · média","g/cm³"],
    ],
    "vacuo-sub": [
      ["max","Baridade máxima teórica · média","g/cm³"],
    ],
    "marshall": [
      ["density","Baridade compactada · média","g/cm³"], ["porosity","Porosidade · média","%"], ["tvb","Teor volumétrico de betume · média","%"],
      ["vma","Vazios do agregado mineral · média","%"], ["saturation","Grau de saturação em betume · média","%"], ["stability","Estabilidade corrigida · média","kN"],
      ["stability-kgf","Estabilidade corrigida · média","kgf"], ["flow","Deformação · média","mm"],
    ],
    "irc": [
      ["irc","Resistência conservada","%"], ["loss","Perda de resistência","%"], ["dry.rho","Baridade média · Referência","g/cm³"],
      ["dry.load","Estabilidade média · Referência","kN"], ["dry.flow","Deformação média · Referência","mm"], ["dry.porosity","Porosidade · Referência","%"],
      ["dry.tvb","Teor volumétrico de betume · Referência","%"], ["dry.vma","Vazios do agregado mineral · Referência","%"], ["dry.saturation","Grau de saturação em betume · Referência","%"],
      ["wet.rho","Baridade média · Condicionados","g/cm³"], ["wet.load","Estabilidade média · Condicionados","kN"], ["wet.flow","Deformação média · Condicionados","mm"],
      ["wet.porosity","Porosidade · Condicionados","%"], ["wet.tvb","Teor volumétrico de betume · Condicionados","%"], ["wet.vma","Vazios do agregado mineral · Condicionados","%"],
      ["wet.saturation","Grau de saturação em betume · Condicionados","%"],
    ],
    "bar-betume": [
      ["rho","Baridade compactada · média","g/cm³"],
    ],
    "carote": [
      ["rho","Baridade do carote · média","g/cm³"], ["grade","Grau de compactação · média","%"],
    ],
    "cantabro-s": [
      ["wear","Desgaste Cantabro · média","%"], ["rho","Baridade geométrica · média","g/cm³"], ["porosity","Porosidade · média","%"],
    ],
    "cantabro-h": [
      ["wear","Desgaste Cantabro · média","%"], ["rho","Baridade geométrica · média","g/cm³"], ["porosity","Porosidade · média","%"],
    ],
    "lab5-ea": [
      ["ea","Equivalente de areia · média","%"],
    ],
    "lab5-agua": [
      ["w","Teor em água · média","%"],
    ],
    "lab5-la": [
      ["la","Desgaste Los Angeles","%"],
    ],
    "lab5-gr-solo": [
      ["gm","Módulo granular",""], ["fine-loss","Perda na lavagem da toma","g"],
    ],
    "lab5-gr-ag": [
      ["loss","Perda na lavagem","g"], ["balance","Diferença de balanço","%"],
    ],
    "lab5-gr-abge": [
      ["loss","Perda na lavagem","g"], ["balance","Diferença de balanço","%"], ["gm","Módulo granular",""],
    ],
    "lab5-gr-aco": [
      ["loss","Perda na lavagem","g"], ["balance","Diferença de balanço","%"],
    ],
    "lab5-proctor": [
      ["peak","Baridade seca máxima","kg/m³"], ["optimal","Teor ótimo em água","%"],
    ],
    "lab5-proctor-grossos": [
      ["peak","Baridade seca máxima corrigida","kg/m³"], ["optimal","Teor ótimo corrigido","%"],
    ],
    "lab5-atterberg": [
      ["liquid","Limite de liquidez","%"], ["plastic","Limite de plasticidade","%"], ["plasticity","Índice de plasticidade","p.p."],
      ["shrinkage","Índice de retração","%"],
    ],
    "lab5-cbr": [
      ["cbr-1-2.54","CBR · 100% (MDD) · 2.54 mm","%"], ["cbr-1-5.08","CBR · 100% (MDD) · 5.08 mm","%"], ["cbr-1-7.62","CBR · 100% (MDD) · 7.62 mm","%"],
      ["swell-1","Expansão · 100% (MDD)","%"], ["density-1","Baridade seca · 100% (MDD)","kg/m³"], ["cbr-2-2.54","CBR · 95% (NRB) · 2.54 mm","%"],
      ["cbr-2-5.08","CBR · 95% (NRB) · 5.08 mm","%"], ["cbr-2-7.62","CBR · 95% (NRB) · 7.62 mm","%"], ["swell-2","Expansão · 95% (NRB)","%"],
      ["density-2","Baridade seca · 95% (NRB)","kg/m³"], ["cbr-3-2.54","CBR · 90% (Proctor) · 2.54 mm","%"], ["cbr-3-5.08","CBR · 90% (Proctor) · 5.08 mm","%"],
      ["cbr-3-7.62","CBR · 90% (Proctor) · 7.62 mm","%"], ["swell-3","Expansão · 90% (Proctor)","%"], ["density-3","Baridade seca · 90% (Proctor)","kg/m³"],
    ],
    "lab5-acv": [
      ["acv","ACV · média","%"],
    ],
    "lab5-lam": [
      ["flakiness","Índice de lamelação","%"],
    ],
    "lab5-grosso": [
      ["dry","Massa volúmica seca · média","g/cm³"], ["apparent","Massa volúmica do material impermeável · média","g/cm³"], ["ssd","Massa volúmica saturada · média","g/cm³"],
      ["abs","Absorção de água · média","%"],
    ],
    "lab5-fino": [
      ["dry","Massa volúmica seca · média","g/cm³"], ["apparent","Massa volúmica do material impermeável · média","g/cm³"], ["ssd","Massa volúmica saturada · média","g/cm³"],
      ["abs","Absorção de água · média","%"],
    ],
    "lab5-fact": [
      ["dry","10% FACT seco","kN"], ["wet","10% FACT húmido","kN"], ["ratio","Húmido/seco","%"],
    ],
    "lab5-bac": [
      ["rho","Baridade aparente corrigida · média","g/cm³"], ["bap","Baridade aparente medida · média","g/cm³"], ["volume","Volume do provete · média","cm³"],
    ],
    "lab5-bmt": [
      ["max","Baridade máxima teórica · média","g/cm³"],
    ],
    "lab5-marshall": [
      ["load","Carga de rotura média","kN"], ["flow","Deformação média","mm"], ["stiffness","Módulo de rigidez","kN/mm"],
    ],
    "lab5-irc": [
      ["irc","Resistência conservada","%"], ["reference","Carga média · referência","kN"], ["conditioned","Carga média · condicionado","kN"],
      ["flow-reference","Deformação média · referência","mm"], ["flow-conditioned","Deformação média · condicionado","mm"],
    ],
    "lab5-centrifuga-fluxo": [
      ["binder","Teor de betume · média","%"], ["mineral","Massa mineral recuperada · média","g"], ["loss","Massa de betume por diferença · média","g"],
    ],
    "lab5-centrifuga-copo": [
      ["binder","Teor de betume · média","%"], ["mineral","Massa mineral recuperada · média","g"], ["loss","Massa de betume por diferença · média","g"],
    ],
    "lab5-refluxo": [
      ["binder","Teor de betume · média","%"], ["mineral","Massa mineral recuperada · média","g"], ["loss","Massa de betume por diferença · média","g"],
    ],
    "lab5-anel-bola": [
      ["softening","Ponto de amolecimento","°C"],
    ],
    "lab5-penetracao": [
      ["penetration","Penetração média","0,1 mm"],
    ],
    "lab5-densidade-betume": [
      ["density","Densidade de betume · média","g/cm³"],
    ],
    "lab5-carote-satcc": [
      ["rho","Baridade do carote · média","g/cm³"], ["target","Baridade alvo SATCC · média","g/cm³"], ["grade","Grau de compactação SATCC · média","%"],
    ],
    "lab5-carote-alt": [
      ["rho","Baridade do carote · média","g/cm³"], ["voids","Porosidade do carote · média","%"], ["grade","Grau de compactação · média","%"],
    ],
    "lab5-ignicao": [
      ["binder","Teor de betume corrigido · média","%"], ["mineral","MP · Massa após incineração · média","g"], ["raw","Perda por incineração · média","%"],
    ],
    "lab5-ades": [
      ["surface","Superfície específica","m²/kg"], ["binder","Massa de betume","g"], ["exposed24","Superfície descoberta após 24 h","%"],
      ["exposed3","Superfície descoberta após 3 h","%"],
    ],
    "lab5-along": [
      ["elongation","Índice de alongamento","%"],
    ],
    "lab5-organica": [
      ["organic","Matéria orgânica · média","%"],
    ],
    "lab5-granel": [
      ["v","Volume calibrado","m³"], ["loose","Peso volumétrico · Solto","kg/m³"], ["loose-ssd","Peso volumétrico SSD · Solto","kg/m³"],
      ["loose-void","Teor de vazios · Solto","%"], ["compacted","Peso volumétrico · Compactado","kg/m³"], ["compacted-ssd","Peso volumétrico SSD · Compactado","kg/m³"],
      ["compacted-void","Teor de vazios · Compactado","%"],
    ],
    "lab5-betao-fresco": [
      ["density","Peso volumétrico fresco","kg/m³"], ["theoretical","Peso volumétrico teórico","kg/m³"], ["yield","Rendimento","m³"],
      ["air","Teor de ar calculado","%"], ["cement","Dosagem efetiva de cimento","kg/m³"],
    ],
    "lab5-compressao": [
      ["strength","Resistência média à compressão","MPa"],
    ],
    "lab5-slump": [
      ["slump","Abaixamento","mm"],
    ],
    "lab5-abs-053": [
      ["abs","Absorção de água · média","%"],
    ],
    "lab5-abs-056": [
      ["abs","Absorção de água · média","%"],
    ],
    "lab5-abs-064": [
      ["abs","Absorção de água · média","%"],
    ],
    "lab5-diametral-tubo": [
      ["resistance","Resistência diametral · média","kN/m"],
    ],
    "lab5-flexao-prisma": [
      ["flexure","Resistência à flexão · média","MPa"],
    ],
    "lab5-blocos-compressao": [
      ["strength","Resistência medida · média","MPa"], ["normalized","Resistência normalizada · média","MPa"],
    ],
    "lab5-densidade-particulas": [
      ["density","Densidade das partículas a 20 °C · média",""],
    ],
    "lab5-ucs": [
      ["ucs","Resistência à compressão simples · média","kPa"],
    ],
    "lab5-ucs-carote": [
      ["ucs","Resistência à compressão simples · média","kPa"],
    ],
    "lab5-taxa-emulsao": [
      ["rate","Taxa de aplicação · média","kg/m²"], ["litres","Taxa volumétrica · média","L/m²"],
    ],
    "lab5-taxa-agregado": [
      ["rate","Taxa de aplicação · média","kg/m²"],
    ],
    "lab5-dcp": [
    ],
    "lab5-esclerometro": [
      ["index","Índice esclerométrico médio",""], ["min","Menor leitura",""], ["max","Maior leitura",""],
      ["estimated","Estimativa lida da curva do fabricante","MPa"],
    ],
    "lab5-cbr-campo": [
      ["cbr-2.54","CBR a 2,54 mm","%"], ["cbr-5.08","CBR a 5,08 mm","%"], ["cbr-7.62","CBR a 7,62 mm","%"],
    ],
    "lab5-compactacao": [
      ["grade","Grau de compactação · média","%"], ["void-ratio","Índice de vazios · média","%"],
    ],
    "lab5-pave-rotura": [
      ["strength","Resistência à rotura · média","MPa"], ["linear-force","Carga por unidade de comprimento · média","N/mm"],
    ],
    "lab5-leves": [
      ["light","Partículas leves · média","%"],
    ],
    "lab5-cimento": [
    ],
    "lab5-ar-aparente": [
      ["apparent-air","Teor de ar aparente","%"],
    ],
  };
  const ordinarySieves = [0.063, 0.075, 0.08, 0.125, 0.16, 0.25, 0.315, 0.425, 0.5, 0.63, 1, 1.25,
    2, 2.36, 4, 4.75, 4.76, 5, 6.3, 8, 9.5, 9.52, 10, 12.5, 14, 16, 19, 19.1, 20, 25, 31.5, 37.5, 38.1, 40, 50, 63, 75, 76.2, 80];
  const sieveModes = {
    'abge-gran': { p:['Passado acumulado','%'],r:['Retido acumulado','%'] },
    'gra-seco': { p:['Passado','%'] }, 'gra-lav': { p:['Passado','%'] },
    'gra-betao': { p:['Passado','%'] }, 'gra-betume': { p:['Passado','%'] },
    subamostra: { r:['Retido equivalente','g'] }, balastro: { r:['Retido acumulado','%'] },
    'lab5-gr-solo': { p:['Passado acumulado','%'],r:['Retido parcial','%'] },
    'lab5-gr-ag': { p:['Passado acumulado','%'],r:['Retido parcial','%'] },
    'lab5-gr-abge': { p:['Passado acumulado','%'],r:['Retido parcial','%'] },
    'lab5-gr-aco': { p:['Passado acumulado','%'],r:['Retido parcial','%'] },
  };
  catalog['lab5-granel'].push(['jigged','Peso volumétrico · Agitado','kg/m³'],
    ['jigged-ssd','Peso volumétrico SSD · Agitado','kg/m³'],['jigged-void','Teor de vazios · Agitado','%']);
  const lineModes = {
    betonagem:{'strength.':['Resistência do cubo','MPa',1],'mean.':['Média por série','MPa',1]},
    'lab5-gamadensimetro':{'degree.':['Grau de compactação','%',1],'moisture.':['Teor em água','%',1],
      'dry.':['Baridade seca','g/cm³',1],'wet.':['Baridade húmida','g/cm³',1]},
    iv:{'sv.':['Volume equivalente','cm³',0],'iv.':['Índice volumétrico','',0]},
    'lab5-proctor':{'wet.':['Baridade húmida','kg/m³',1],'dry.':['Baridade seca','kg/m³',1]},
    'lab5-dcp':{'dn-':['Índice DN','mm/pancada',1],'cbr-':['CBR estimado pela tabela','%',1]},
    'lab5-cimento':{'flexure.':['Flexão','MPa',1],'compression.':['Compressão','MPa',1]},
    'lab5-compressao':{'strength.':['Resistência do provete','MPa',1]},
  };
  function resolve(method, id) {
    const known = Array.isArray(catalog[method]) && catalog[method].find(metric => metric[0] === id);
    if (known) return known;
    for (const [prefix,[label,unit,min]] of Object.entries(lineModes[method] || {})) {
      if (!id?.startsWith(prefix)) continue;
      const suffix = id.slice(prefix.length), index = Number(suffix);
      if (Number.isSafeInteger(index) && String(index)===suffix && index>=min) {
        return [id,'Linha ' + (min===0 ? index+1 : index) + ' · ' + label,unit];
      }
    }
    const match = /^([pr])(\d+(?:\.\d+)?)$/.exec(id || '');
    if (!match) return null;
    const mode = sieveModes[method]?.[match[1]], mm = Number(match[2]);
    if (!mode || !Number.isFinite(mm) || String(mm) !== match[2] || (mm <= 0 && method !== 'subamostra')) return null;
    if (method==='abge-gran' && ![75,53,37.5,26.5,19,13.2,4.75,2,0.425,0.075].includes(mm)) return null;
    return [id, mode[0] + ' · ' + (mm ? mm + ' mm' : 'Fundo'), mode[1]];
  }
  function options(method) {
    const gauges = method==='abge-gran' ? [75,53,37.5,26.5,19,13.2,4.75,2,0.425,0.075] :
      method === 'subamostra' ? [0,...ordinarySieves] : ordinarySieves;
    return [...(Array.isArray(catalog[method]) ? catalog[method] : []),
      ...Object.entries(lineModes[method] || {}).flatMap(([prefix,[,,min]])=>
        Array.from({length:12},(_,index)=>resolve(method,prefix+(index+min)))),
      ...Object.keys(sieveModes[method] || {}).flatMap(prefix => gauges.map(mm => resolve(method,prefix+mm)))];
  }
  return { resolve, options, hasCustom: method => Boolean(sieveModes[method] || lineModes[method]) };
});
