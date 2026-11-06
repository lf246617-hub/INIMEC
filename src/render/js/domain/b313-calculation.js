// Motor puro de la versión recibida: no consulta el DOM, guarda datos ni redondea
// resultados internos. La interfaz decide cómo presentar o guardar el dictamen.
// Las expresiones predeterminadas conservan los resultados originales; el espesor estructural usa el catálogo o una
// personalización explícita por elemento. Este motor no certifica ingeniería.
// Dependencia: pipe-properties.js (getStructuralThickness).
function calculateB313Element(values, parameters) {
  const v = { ...values };
  const formulaErrors = [];
  const calc = (id, scope) => formulaValue(id, scope, formulaErrors);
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
    denTb = calc('denTb', {S:v.smys,E:e,W:w,Y:y,P:pressure});
    if (denTb > 0) tb = calc('tb', {P:pressure,D:v.od,denTb});
    if (Number.isFinite(tb) && Number.isFinite(struct))
      tAlert = calc('alertThickness', {tb,te:struct});
    pdenPmpo = calc('denPmpo', {D:v.od,Y:y,tm:v.current});
    if (pdenPmpo > 0) pmpo = calc('pmpo', {tm:v.current,S:v.smys,E:e,W:w,denPmpo:pdenPmpo});

    shortYears =
      Number.isFinite(previousYear) && Number.isFinite(lastYear)
        ? calc('shortYears', {lastYear,previousYear})
        : 0;
    longYears =
      Number.isFinite(buildYear) && Number.isFinite(lastYear)
        ? calc('longYears', {lastYear,buildYear})
        : 0;
    if (v.previous === 'NE') vcS = calc('corrosionNE', {});
    else if (Number.isFinite(v.previous) && shortYears > 0)
      vcS = calc('corrosionShort', {previous:v.previous,tm:v.current,shortYears});
    if (Number.isFinite(v.initial) && longYears > 0)
      vcL = calc('corrosionLong', {initial:v.initial,tm:v.current,longYears});
    const rates = [vcS, vcL].filter(x => Number.isFinite(x) && x > 0);
    const vc = rates.length ? calc('corrosionUsed', {ST:Number.isFinite(vcS) && vcS > 0 ? vcS : 0, LT:Number.isFinite(vcL) && vcL > 0 ? vcL : 0}) : NaN;
    vcUsed = vc;
    const tRequired =
      validRequired && Number.isFinite(tb) ? calc('required', {tb,te:struct}) : NaN;
    if (Number.isFinite(vc) && vc > 0 && Number.isFinite(tRequired))
      life = calc('life', {tm:v.current,required:tRequired,vc});

    if (Number.isFinite(life) && lastDate) {
      const dateAfter = id => {
        const days = calc(id, {life});
        const date = new Date(lastDate + 'T00:00:00');
        if (!Number.isFinite(days) || Math.abs(days) > 100000000) {
          if (Number.isFinite(days)) formulaErrors.push(`${id}: desplazamiento de fecha fuera de rango.`);
          return '—';
        }
        date.setDate(date.getDate() + Math.floor(days));
        if (!Number.isFinite(date.getTime())) { formulaErrors.push(`${id}: fecha fuera de rango.`); return '—'; }
        return date.toISOString().slice(0, 10);
      };
      nextDate = dateAfter('nextDays');
      retireDate = dateAfter('retireDays');
    }
  }

  const tRequired =
    validRequired && Number.isFinite(tb) ? calc('required', {tb,te:struct}) : NaN;
  const compliance = Number.isFinite(tRequired) && Number.isFinite(v.current)
    ? calc('compliance', {tm:v.current,required:tRequired}) : NaN;
  const computedVerdict = Number.isFinite(compliance) ? compliance >= 1 ? 'CUMPLE' : 'NO CUMPLE' : 'PENDIENTE';
  return {
    v,
    formulaErrors,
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

function defaultB313Verdict({ life, computedVerdict, formulaErrors = [] }) {
  const alert = Number.isFinite(life) ? formulaValue('lifeAlert', {life}, formulaErrors) : 0;
  if ((Number.isFinite(life) && (!Number.isFinite(alert) || alert >= 1)) || computedVerdict === 'PENDIENTE')
    return 'Alerta';
  return computedVerdict;
}
