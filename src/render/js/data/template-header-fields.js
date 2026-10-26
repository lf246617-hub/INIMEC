// Únicos campos de captura del encabezado original (A8:Z13).
// HOJA / DE se calculan al distribuir los elementos.
const templateHeaderFields = Object.freeze([
  {
    key: 'numero_reporte',
    label: 'Número de reporte',
    cell: 'E8',
    required: true
  },
  {
    key: 'fecha_reporte',
    label: 'Fecha del reporte',
    cell: 'S8',
    type: 'date'
  },
  { key: 'cliente', label: 'Cliente', cell: 'D9' },
  { key: 'orden_trabajo', label: 'Orden de trabajo', cell: 'K9' },
  { key: 'udc', label: 'UDC', cell: 'O9' },
  {
    key: 'norma_referencia',
    label: 'Norma de referencia',
    cell: 'U9',
    initial: 'ASME B31.3'
  },
  { key: 'nombre_linea', label: 'Nombre de la línea', cell: 'E10' },
  { key: 'orden_compra', label: 'Orden de compra', cell: 'T10' },
  { key: 'instalacion', label: 'Instalación', cell: 'E11' },
  { key: 'localizacion', label: 'Localización', cell: 'M11' },
  { key: 'fluido_servicio', label: 'Servicio', cell: 'R11' },
  {
    key: 'descripcion_obra',
    label: 'Descripción de la obra',
    cell: 'E12',
    type: 'textarea'
  },
  { key: 'area_contractual', label: 'Área contractual', cell: 'X12' },
  {
    key: 'diametro_nominal_nps',
    label: 'Diámetro nominal (NPS, pulg.)',
    cell: 'D13'
  },
  {
    key: 'pressureKg',
    label: 'Presión máxima de operación (kg/cm²)',
    cell: 'J13',
    type: 'number',
    min: '0'
  },
  {
    key: 'pressurePsi',
    label: 'Presión máxima de operación (psi)',
    cell: 'L13',
    type: 'number',
    min: '0',
    step: '0.01'
  },
  {
    key: 'temperatureC',
    label: 'Temperatura máxima de operación (°C)',
    cell: 'Q13',
    type: 'number'
  },
  {
    key: 'temperatureF',
    label: 'Temperatura máxima de operación (°F)',
    cell: 'R13',
    type: 'number'
  },
  {
    key: 'anio_construccion',
    label: 'Año de construcción',
    cell: 'V13',
    type: 'number',
    min: '1900',
    max: '2100',
    step: '1'
  }
]);
