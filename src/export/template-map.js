// Mapa de la PLANTILLA.xlsx recibida. No añadir columnas o filas de datos.
const formulaEngine = require('../render/js/domain/formulas');
const ELEMENTS_PER_SHEET = 15;
const FIRST_ELEMENT_ROW = 28;
const PRINT_AREA = '$A$1:$Z$59';

const ELEMENT_COLUMNS = Object.freeze([
  ['B', 'no', 'text'],
  ['C', 'elemento', 'text'],
  ['D', 'nps', 'nps'],
  ['E', 'od', 'number'],
  ['F', 'nivel', 'text'],
  ['G', 'material', 'text'],
  ['H', 'smys', 'number'],
  ['I', 'e', 'number'],
  ['J', 'initial', 'number'],
  ['K', 'previous', 'previous'],
  ['L', 'tb', 'number'],
  ['M', 'struct', 'number'],
  ['N', 'tAlert', 'number'],
  ['O', 'current', 'number'],
  ['P', 'technique', 'text'],
  ['Q', 'vcS', 'number'],
  ['R', 'vcL', 'number'],
  ['S', 'life', 'remainingLife'],
  ['T', 'nextDate', 'date'],
  ['U', 'retireDate', 'date'],
  ['V', 'pmpo', 'number'],
  ['W', 'pmpoKg', 'number'],
  ['X', 'verdict', 'text']
]);

function remainingLifeValue(value) {
  const numeric = number(value);
  return numeric !== null && numeric > 10 ? '>10' : numeric;
}
function present(value) {
  return value !== undefined && value !== null && value !== '';
}
function first(...values) {
  return values.find(present);
}
function number(value) {
  if (!present(value) || typeof value === 'boolean') return null;
  if (typeof value === 'string' && value.trim() === '') return null;
  const numeric = typeof value === 'string' ? Number(value.trim()) : value;
  return Number.isFinite(numeric) ? numeric : null;
}
function nominalDiameter(value) {
  const direct = number(value);
  if (direct !== null) return direct;
  const raw = String(value ?? '')
    .replace(/NPS|INCH(?:ES)?|["″]/gi, '')
    .trim();
  const fraction = raw.match(/^(?:(\d+)[ -])?(\d+)\/(\d+)$/);
  if (fraction && Number(fraction[3]) !== 0)
    return Number(fraction[1] || 0) + Number(fraction[2]) / Number(fraction[3]);
  return number(raw.replace(',', '.'));
}
function headerValues(payload, page, total) {
  const {
    report = {},
    equipment = {},
    operation = {},
    parameters = {}
  } = payload;
  const engine = typeof FormulaEngine !== 'undefined' ? FormulaEngine : formulaEngine;
  const formulas = payload.formulas ? engine.create(payload.formulas) : engine.current;
  const temperature = number(operation.temperatura_operacion);
  const unit = String(operation.unidad_temperatura || 'C').toUpperCase();
  const celsius =
    temperature === null
      ? null
      : unit === 'F'
        ? formulas.evaluate('fToC', {value:temperature})
        : temperature;
  const fahrenheit = first(
    number(operation.temperatura_operacion_f),
    celsius === null ? null : formulas.evaluate('cToF', {value:celsius})
  );
  return [
    ['E8', report.numero_reporte, 'text'],
    ['S8', report.fecha_reporte, 'date'],
    ['V8', null, 'number'],
    ['Y8', null, 'number'],
    ['D9', report.cliente, 'text'],
    ['K9', first(report.orden_trabajo, report.orden_servicio), 'text'],
    ['O9', report.udc, 'text'],
    ['U9', report.norma_referencia, 'text'],
    ['E10', first(report.nombre_linea, equipment.nombre_linea), 'text'],
    ['T10', report.orden_compra, 'text'],
    ['E11', first(report.instalacion, report.ubicacion_tecnica), 'text'],
    ['M11', report.localizacion, 'text'],
    ['R11', first(operation.fluido_servicio, report.tipo_producto), 'text'],
    ['E12', report.descripcion_obra, 'text'],
    ['X12', report.area_contractual, 'text'],
    ['D13', equipment.diametro_nominal_nps, 'nps'],
    ['J13', parameters.pressureKg, 'number'],
    ['L13', parameters.pressurePsi, 'number'],
    ['Q13', celsius, 'number'],
    ['R13', fahrenheit, 'number'],
    ['V13', first(parameters.buildYear, report.anio_construccion), 'number'],
    ['C48', report.observaciones_generales, 'text']
  ];
}

module.exports = {
  ELEMENTS_PER_SHEET,
  FIRST_ELEMENT_ROW,
  PRINT_AREA,
  ELEMENT_COLUMNS,
  headerValues,
  number,
  remainingLifeValue,
  nominalDiameter
};
