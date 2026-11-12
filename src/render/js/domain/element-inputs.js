const ElementInputs = (() => {
  function number(value) {
    const text = String(value ?? '').trim().replace(/^e-\s*/i, '');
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
  const flags = {technique:'manualTechnique', previous:'manualPrevious'};
  function manual(row, key) {
    const flag = flags[key];
    return Object.hasOwn(row,flag) ? [true,1,'1'].includes(row[flag]) : Object.hasOwn(row,key);
  }
  function levelKey(value) {return String(value ?? '').trim().toLocaleLowerCase('es');}
  function effective(row, globals, key) {
    if (manual(row,key)) return row[key] ?? '';
    const level = globals?.levels?.[levelKey(row.nivel)];
    return level && Object.hasOwn(level,key) ? level[key] : globals?.all?.[key] ?? '';
  }
  return {number, numberKey, numbers, flags, manual, levelKey, effective};
})();
if (typeof module !== 'undefined') module.exports = ElementInputs;
