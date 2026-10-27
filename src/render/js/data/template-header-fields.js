const templateHeaderFields = Object.freeze([
  {
    key: 'numero_reporte',
    label: 'REPORTE No.:',
    cell: 'E8',
    required: true
  },
  {
    key: 'cliente',
    label: 'CLIENTE:',
    cell: 'D9'
  },
  {
    key: 'nombre_linea',
    label: 'NOMBRE DE LA LÍNEA:',
    cell: 'E10'
  },
  {
    key: 'instalacion',
    label: 'INSTALACIÓN:',
    cell: 'E11'
  },
  {
    key: 'descripcion_obra',
    label: 'DESCRIPCIÓN DE LA OBRA:',
    cell: 'E12',
    type: 'textarea'
  },
  {
    key: 'diametro_nominal_nps',
    label: 'DIÁMETRO NOMINAL:',
    cell: 'D13'
  },
  {
    key: 'orden_trabajo',
    label: 'ORDEN DE TRABAJO:',
    cell: 'K9'
  },
  {
    key: 'pressureKg',
    label: 'PRESIÓN MAX. DE OPERACIÓN:',
    cell: 'J13',
    type: 'number',
    min: '0'
  },
  {
    key: 'localizacion',
    label: 'LOCALIZACIÓN:',
    cell: 'M11'
  },
  {
    key: 'udc',
    label: 'UDC:',
    cell: 'O9'
  },
  {
    key: 'temperatureC',
    label: 'TEMP. MAX. DE OPERACIÓN:',
    cell: 'Q13',
    type: 'number'
  },
  {
    key: 'fecha_reporte',
    label: 'FECHA:',
    cell: 'S8',
    type: 'date'
  },
  {
    key: 'norma_referencia',
    label: 'NORMA DE REFERENCIA:',
    cell: 'U9',
    initial: 'ASME B31.3'
  },
  {
    key: 'orden_compra',
    label: 'ORDEN DE COMPRA:',
    cell: 'T10'
  },
  {
    key: 'anio_construccion',
    label: 'AÑO DE CONSTRUCCIÓN:',
    cell: 'V13',
    type: 'number',
    min: '1900',
    max: '2100',
    step: '1'
  },
  {
    key: 'area_contractual',
    label: 'ÁREA CONTRACTUAL:',
    cell: 'X12'
  },
  {
    key: 'fluido_servicio',
    label: 'Servicio',
    cell: 'R11',
    hidden: true
  },
  {
    key: 'pressurePsi',
    label: 'Presión máxima de operación (psi)',
    cell: 'L13',
    type: 'number',
    min: '0',
    step: '0.01',
    hidden: true
  },
  {
    key: 'temperatureF',
    label: 'Temperatura máxima de operación (°F)',
    cell: 'R13',
    type: 'number',
    hidden: true
  }
]);
