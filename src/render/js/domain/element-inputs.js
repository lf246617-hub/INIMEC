const ElementInputs = (() => {
  function validatePrefix(value) {
    const prefix = String(value ?? '').trim().toUpperCase();
    if (!/^[\p{L}_][\p{L}\p{N}_.\/-]{0,11}$/u.test(prefix) || /\d$/.test(prefix))
      throw new Error('Usa de 1 a 12 caracteres; empieza con una letra y termina con una letra o separador, por ejemplo TUB-.');
    return prefix;
  }
  function prefixOf(value) {
    const match = String(value ?? '').trim().match(/^(.+?)\s*(\d+)$/u);
    if (!match) return null;
    try {
      let prefix = validatePrefix(match[1]);
      if (/[_.\/-]$/.test(prefix)) for (let size = 1; size <= prefix.length / 2; size++) {
        const unit = prefix.slice(0,size);
        if (prefix.length % size === 0 && unit.repeat(prefix.length / size) === prefix && /[_.\/-]$/.test(unit)) {prefix = unit;break;}
      }
      return prefix;
    } catch {return null;}
  }
  function numericPart(value, prefix) {
    let text = String(value ?? '').trim();
    if (prefix) while (text.toUpperCase().startsWith(prefix.toUpperCase())) text = text.slice(prefix.length).trimStart();
    const found = prefixOf(text);
    return found ? text.match(/\d+$/)[0] : text.replace(/^(?:e-\s*)+/i,'');
  }
  function displayNumber(value, prefix) {
    const raw = String(value ?? '').trim();
    if (!raw || raw.toUpperCase() === (prefix || 'E-').toUpperCase()) return '';
    try {return number(raw,prefix);} catch {return (prefix || 'E-') + numericPart(raw,prefix);}
  }
  function bulkNumbers(text, prefix) {
    const parts = String(text).trim().split(/[\t,\r\n]+/).map(value=>value.trim()).filter(Boolean);
    if (parts.length < 2) return null;
    try {return parts.map(value=>number(value,prefix));} catch {return null;}
  }
  function number(value, prefix) {
    const selected = validatePrefix(prefix ?? prefixOf(value) ?? 'E-');
    const text = numericPart(value,prefix);
    if (!/^\d+$/.test(text)) throw new Error('Escribe el número del elemento, por ejemplo 12.');
    if (selected.length + text.length > 50) throw new Error('El número del elemento es demasiado largo.');
    return selected + text;
  }
  function numberKey(value) {
    try {number(value);return numericPart(value).replace(/^0+(?=\d)/, '');}
    catch {return String(value ?? '').trim().toLocaleLowerCase('es');}
  }
  function numbers(rows, applyAll = false, prefix = 'E-') {
    const errors = {}, seen = new Map();
    const values = rows.map((row, index) => {
      const raw = String(row.value ?? '').trim();
      let value = raw;
      try {
        if (applyAll) value = number(raw,prefix);
        else if (prefixOf(raw) || /^e-/i.test(raw) || row.original === undefined || raw !== String(row.original).trim()) value = number(raw);
        else if (!raw) throw new Error('Escribe el número del elemento.');
      } catch (error) {errors[index] = error.message;}
      const key = numberKey(value);
      if (seen.has(key)) errors[index] = errors[seen.get(key)] = 'Este número ya está usado en otro elemento.';
      else seen.set(key, index);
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
  return {validatePrefix, prefixOf, numericPart, displayNumber, bulkNumbers, number, numberKey, numbers, flags, defaults, manual, levelKey, effective};
})();
if (typeof module !== 'undefined') module.exports = ElementInputs;
