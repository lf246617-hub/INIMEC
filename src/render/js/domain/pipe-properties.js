// Funciones puras de materiales y dimensiones, sin acceso al DOM ni a MySQL.
// Dependencias: data/nominal-pipe-catalog.js y data/structural-thickness.js.

// Valores automáticos por especificación (psi), definidos para este proyecto.
// No representan una consulta dinámica a las tablas de ASME por temperatura.
function allowableStressByMaterial(material) {
  const normalized = String(material ?? '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\bASTM\b/g, '')
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  const has106 = /\bA\s?106\s+GR\s+B\b/.test(normalized);
  const has234 =
    /\bA\s?234\s+GR\s+WPB\b/.test(normalized) ||
    /\bA\s?234\s+WPB\b/.test(normalized);
  const has105 = /\bA\s?105\b/.test(normalized);
  if (has105 && !(has106 || has234)) return formulaValue('allowable', {catalogStress:23300});
  if ((has106 || has234) && !has105) return formulaValue('allowable', {catalogStress:20000});
  return null; // Sin coincidencia o especificación ambigua: no inventar S.
}

function npsLabel(key) {
  const map = {
    0.125: '1/8',
    0.25: '1/4',
    0.375: '3/8',
    0.5: '1/2',
    0.75: '3/4',
    1.25: '1 1/4',
    1.5: '1 1/2',
    2.5: '2 1/2',
    3.5: '3 1/2'
  };
  return map[key] || key;
}

function catalogRowsForNps(nps) {
  return nominalPipeCatalog.filter(row => row.nps === String(nps));
}

function nominalOptionLabel(row) {
  return row.wall_in.toFixed(3);
}

function chooseNominalCandidate(nps, minimumThickness) {
  const candidates = catalogRowsForNps(normalizeNps(nps))
    .slice()
    .sort((a, b) => a.wall_in - b.wall_in);
  return candidates.find(row => row.wall_in + 1e-9 >= minimumThickness) || null;
}

// Criterio original del proyecto: promedio actual + margen de 0.020 pulgadas.
function nominalTargetFromCurrent(promedio) {
  return formulaValue('nominalTarget', {average:Number(promedio)});
}

function normalizeNps(value) {
  const raw = String(value ?? '')
    .trim()
    .toUpperCase()
    .replace(/NPS/g, '')
    .replace(/INCH(?:ES)?/g, '')
    .replace(/\"/g, '')
    .trim();
  const n = Number(raw.replace(',', '.'));
  if (Number.isFinite(n)) return String(n);
  const aliases = {
    '1/8': '0.125',
    '1/4': '0.25',
    '3/8': '0.375',
    '1/2': '0.5',
    '3/4': '0.75',
    '1 1/4': '1.25',
    '1-1/4': '1.25',
    '1 1/2': '1.5',
    '1-1/2': '1.5',
    '2 1/2': '2.5',
    '2-1/2': '2.5',
    '3 1/2': '3.5',
    '3-1/2': '3.5'
  };
  return aliases[raw] || '';
}

function getStructuralThickness(nps, pressureKg) {
  const key = normalizeNps(nps);
  const values = structuralThicknessTable[key];
  if (!values || !Number.isFinite(pressureKg) || pressureKg < 0) {
    return {
      value: NaN,
      reason: !values ? 'NPS no encontrado en la tabla' : 'Presión no válida'
    };
  }
  const idx = structuralPressureClasses.findIndex(limit => pressureKg <= limit);
  if (idx < 0) {
    return {
      value: NaN,
      reason: 'La presión supera la clase máxima de la tabla (433.89 kg/cm²)'
    };
  }
  return {
    value: formulaValue('structural', {tableValue:values[idx]}),
    pressureClass: structuralPressureClasses[idx],
    nps: key
  };
}
