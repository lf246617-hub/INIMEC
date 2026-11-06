// Motor puro de la versión recibida: no consulta el DOM, guarda datos ni redondea
// resultados internos. La interfaz decide cómo presentar o guardar el dictamen.
// Las ecuaciones se conservan; el espesor estructural usa el catálogo o una
// personalización explícita por elemento. Este motor no certifica ingeniería.
// Dependencia: pipe-properties.js (getStructuralThickness).
function calculateB313Element(values, parameters) {
  const v = { ...values };
  const {
    pressure,
    pressureKg,
    lastDate,
    buildDate,
    previousYear: previousYearDefault,
    eDefault,
    w,
    y
  } = parameters;
  const lastYear = lastDate ? Number(lastDate.slice(0, 4)) : NaN;
  // Solo los borradores antiguos, sin la propiedad, heredan el dato general.
  // Una celda de fila vacía o inválida es explícita: nunca se sustituye en silencio.
  const rowValue = (key, fallback) =>
    Object.hasOwn(values, key) ? values[key] : fallback;
  const positiveNumber = value =>
    Number.isFinite(value) && value > 0 ? value : NaN;
  const e = positiveNumber(rowValue('e', eDefault));
  const previousYear = positiveNumber(
    rowValue('previousYear', previousYearDefault)
  );
  const buildYear = positiveNumber(rowValue('buildYear', buildDate));
  const manualStruct = v.manualStruct === true || v.manualStruct === '1';
  // Los valores estructurales guardados antes de existir el modo manual eran
  // resultados automáticos: no interpretarlos como una personalización.
  const structural = manualStruct
    ? {
        value: positiveNumber(v.struct),
        source: 'manual',
        nps: normalizeNps(v.nps),
        ...(!Number.isFinite(positiveNumber(v.struct))
          ? {
              reason:
                'El espesor estructural manual debe ser un número mayor que cero.'
            }
          : {})
      }
    : { ...getStructuralThickness(v.nps, pressureKg), source: 'table' };
  const struct = structural.value;
  v.struct = struct;

  const valid =
    [v.od, v.smys, v.current].every(x => Number.isFinite(x) && x > 0) &&
    Number.isFinite(pressure) &&
    pressure > 0 &&
    e > 0 &&
    w > 0;
  const validRequired = valid && Number.isFinite(struct) && struct > 0;
  let tb = NaN,
    tAlert = NaN,
    pmpo = NaN,
    vcS = NaN,
    vcL = NaN,
    life = NaN;
  let nextDate = '—',
    retireDate = '—',
    denTb = NaN,
    pdenPmpo = NaN;
  let shortYears = 0,
    longYears = 0,
    vcUsed = NaN;

  if (valid) {
    denTb = 2 * v.smys * e * w + y * pressure;
    if (denTb > 0) tb = (pressure * v.od) / denTb;
    if (Number.isFinite(tb) && Number.isFinite(struct))
      tAlert = Math.max(tb, struct) + 0.02;
    pdenPmpo = v.od - 2 * y * v.current;
    if (pdenPmpo > 0) pmpo = (2 * v.current * v.smys * e * w) / pdenPmpo;

    shortYears =
      Number.isFinite(previousYear) && Number.isFinite(lastYear)
        ? lastYear - previousYear
        : 0;
    longYears =
      Number.isFinite(buildYear) && Number.isFinite(lastYear)
        ? lastYear - buildYear
        : 0;
    if (v.previous === 'NE') vcS = 0.00625;
    else if (Number.isFinite(v.previous) && shortYears > 0)
      vcS = (v.previous - v.current) / shortYears;
    if (Number.isFinite(v.initial) && longYears > 0)
      vcL = (v.initial - v.current) / longYears;
    const rates = [vcS, vcL].filter(x => Number.isFinite(x) && x > 0);
    const vc = rates.length ? Math.max(...rates) : NaN;
    vcUsed = vc;
    const tRequired =
      validRequired && Number.isFinite(tb) ? Math.max(tb, struct) : NaN;
    if (Number.isFinite(vc) && vc > 0 && Number.isFinite(tRequired))
      life = (v.current - tRequired) / vc;

    if (Number.isFinite(life) && lastDate) {
      const nd = new Date(lastDate + 'T00:00:00');
      const nextDays = Math.min(Math.max(0, life / 2), 5) * 365;
      nd.setDate(nd.getDate() + Math.floor(nextDays));
      nextDate = nd.toISOString().slice(0, 10);
      const rd = new Date(lastDate + 'T00:00:00');
      rd.setDate(rd.getDate() + Math.max(0, Math.floor(life * 365)));
      retireDate = rd.toISOString().slice(0, 10);
    }
  }

  const tRequired =
    validRequired && Number.isFinite(tb) ? Math.max(tb, struct) : NaN;
  const computedVerdict =
    Number.isFinite(tRequired) && Number.isFinite(v.current)
      ? v.current >= tRequired
        ? 'CUMPLE'
        : 'NO CUMPLE'
      : 'PENDIENTE';
  return {
    v,
    valid,
    validRequired,
    computedVerdict,
    structural,
    tb,
    tRequired,
    tAlert,
    vcS,
    vcL,
    vcUsed,
    life,
    pmpo,
    denTb,
    pdenPmpo,
    shortYears,
    longYears,
    lastYear,
    previousYear,
    buildYear,
    pressure,
    e,
    w,
    y,
    struct,
    nextDate,
    retireDate
  };
}

function defaultB313Verdict({ life, computedVerdict }) {
  if ((Number.isFinite(life) && life < 5) || computedVerdict === 'PENDIENTE')
    return 'Alerta';
  return computedVerdict;
}
