((root, factory) => {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.LabMethodFilter = factory();
})(globalThis, () => {
  'use strict';

  const materials = ['Agregado', 'Solo', 'Areia', 'Balastro', 'Tout-venant', 'Mistura betuminosa', 'Carote', 'Betão', 'Outro'];
  const groups = {
    agregado: {
      family: 'Agregados',
      include: ['gra-seco', 'gra-lav', 'gra-betao', 'subamostra', 'la', 'ea', 'agua', 'azul', 'forma',
        'pe-grosso', 'pe-fino', 'bar-agregado', 'iv', 'ades', 'fragment', 'degra', 'compact', 'lab5-agua', 'lab5-ades'],
      exclude: ['lab5-gr-abge'],
    },
    solo: {
      family: 'Solos',
      include: ['gra-seco', 'gra-lav', 'subamostra', 'ea', 'agua', 'azul', 'lab5-ea', 'lab5-dcp', 'lab5-cbr-campo', 'lab5-compactacao', 'lab5-gamadensimetro'],
    },
    areia: {
      include: ['gra-seco', 'gra-lav', 'gra-betao', 'subamostra', 'ea', 'agua', 'azul', 'pe-fino', 'bar-agregado',
        'lab5-ea', 'lab5-agua', 'lab5-gr-ag', 'lab5-fino', 'lab5-granel', 'lab5-leves'],
    },
    balastro: {
      include: ['balastro', 'gra-seco', 'gra-lav', 'la', 'forma', 'pe-grosso', 'bar-agregado', 'lab5-la', 'lab5-gr-ag',
        'lab5-acv', 'lab5-lam', 'lab5-along', 'lab5-grosso', 'lab5-fact', 'lab5-granel'],
    },
    'tout-venant': {
      include: ['gra-seco', 'gra-lav', 'subamostra', 'la', 'ea', 'agua', 'azul', 'forma', 'pe-grosso', 'pe-fino',
        'fragment', 'degra', 'compact', 'lab5-ea', 'lab5-agua', 'lab5-la', 'lab5-gr-abge', 'lab5-proctor',
        'lab5-proctor-grossos', 'lab5-atterberg', 'lab5-cbr', 'lab5-class-solo', 'lab5-garrafa-areia', 'lab5-acv', 'lab5-fact', 'lab5-lam', 'lab5-along',
        'lab5-grosso', 'lab5-fino', 'lab5-dcp', 'lab5-cbr-campo', 'lab5-compactacao', 'lab5-gamadensimetro'],
    },
    'mistura-betuminosa': { family: 'Misturas betuminosas', include: ['ades'] },
    carote: { include: ['carote', 'lab5-carote-satcc', 'lab5-carote-alt', 'lab5-ucs-carote'] },
    betao: { include: ['betonagem','lab5-compressao','lab5-slump','lab5-betao-fresco','lab5-esclerometro'] },
  };
  const aliases = new Map([
    ['agregados', 'agregado'], ['solos', 'solo'], ['abge', 'tout-venant'],
    ['toutvenant', 'tout-venant'], ['betuminosa', 'mistura-betuminosa'], ['misturas-betuminosas', 'mistura-betuminosa'],
  ]);

  // Recommendations guide the picker. The full catalogue remains available for each sample.
  function recommended(definitions, material) {
    const key = String(material ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .trim().toLowerCase().replace(/[\s‐‑–—-]+/g, '-');
    const groupKey = aliases.get(key) ?? key;
    if (!Object.prototype.hasOwnProperty.call(groups, groupKey)) return null;
    const group = groups[groupKey];
    return definitions.filter(method => (groupKey==='tout-venant' && Boolean(method.abge)) || group.include.includes(method.id) ||
      (method.family === group.family && !group.exclude?.includes(method.id)));
  }

  return { materials, recommended };
});
