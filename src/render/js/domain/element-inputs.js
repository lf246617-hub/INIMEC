const ElementInputs = (() => {
  function numericPart(value) {return String(value ?? '').trim().replace(/^(?:e-\s*)+/i,'');}
  function displayNumber(value) {
    const part = numericPart(value);
    return part ? 'E-' + part : '';
  }
  function bulkNumbers(text) {
    const parts = String(text).trim().split(/[\t,\r\n]+/).map(value=>value.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    try {return parts.map(number);} catch {return null;}
  }
  function number(value) {
    const text = numericPart(value);
    if (!/^\d+$/.test(text)) throw new Error('Escribe el número del elemento, por ejemplo 12.');
    if (text.length > 48) throw new Error('El número del elemento es demasiado largo.');
    return 'E-' + text;
  }
  function numberKey(value) {
    try {return number(value).slice(2).replace(/^0+(?=\d)/, '');}
    catch {return String(value ?? '').trim().toLocaleLowerCase('es');}
  }
  function numbers(rows, applyAll = false) {
    const errors = {}, seen = new Map();
    const values = rows.map((row, index) => {
      const raw = String(row.value ?? '').trim();
      let value = raw;
      try {
        if (applyAll || /^e-/i.test(raw) || row.original === undefined || raw !== String(row.original).trim()) value = number(raw);
        else if (!raw) throw new Error('Escribe el número del elemento.');
      } catch (error) {errors[index] = error.message;}
      const key = numberKey(value);
      if (seen.has(key)) {
        errors[index] = errors[seen.get(key)] = 'Este número ya está usado en otro elemento.';
      } else seen.set(key, index);
      return value;
    });
    return {values, errors};
  }
  const flags = {nivel:'manualNivel', previous:'manualPrevious', technique:'manualTechnique'};
  const defaults = Object.freeze({nivel:'',previous:'NE',technique:'ME'});
  function manual(row, key) {
    const flag = flags[key];
    return Object.hasOwn(row,flag) ? [true,1,'1'].includes(row[flag]) : Object.hasOwn(row,key);
  }
  function levelKey(value) {return String(value ?? '').trim().toLocaleLowerCase('es');}
  function effective(row, globals, key) {
    if (manual(row,key)) return row[key] ?? '';
    const level = key === 'nivel' ? null : globals?.levels?.[levelKey(row.nivel)];
    return level && Object.hasOwn(level,key) ? level[key] : globals?.all?.[key] ?? defaults[key] ?? '';
  }
  return {numericPart, displayNumber, bulkNumbers, number, numberKey, numbers, flags, defaults, manual, levelKey, effective};
})();
if (typeof module !== 'undefined') module.exports = ElementInputs;
