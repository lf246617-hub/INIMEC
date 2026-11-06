const FormulaEngine = (() => {
  const definitions = typeof module !== 'undefined' ? require('../data/formula-defaults') : formulaDefinitions;
  const parser = typeof module !== 'undefined' ? require('./expression-parser') : SafeExpression;
  const defaults = Object.freeze(Object.fromEntries(definitions.map(item => [item.id, item.expression])));
  function validate(values) {
    const errors = Object.create(null);
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('Configuración de fórmulas inválida.');
    for (const key of Object.keys(values)) if (!Object.hasOwn(defaults, key)) errors[key] = 'Fórmula desconocida.';
    for (const def of definitions) {
      try {
        if (!Object.hasOwn(values, def.id)) throw new Error('Falta la expresión.');
        parser.compile(values[def.id], def.variables);
      }
      catch (error) { errors[def.id] = error.message; }
    }
    return errors;
  }
  function create(values = defaults) {
    const errors = validate(values);
    if (Object.keys(errors).length) throw new Error(Object.entries(errors).map(([key,value]) => `${key}: ${value}`).join('\n'));
    const diagnostics = new Map();
    const compiled = new Map(definitions.map(def => [def.id, parser.compile(values[def.id], def.variables)]));
    return Object.freeze({
      values:Object.freeze({...values}),
      get errors() { return [...diagnostics.values()]; },
      evaluate(id, variables, errors = []) {
        try {
          if (!compiled.has(id)) throw new Error('Fórmula desconocida.');
          const result = compiled.get(id)(variables);
          diagnostics.delete(id);
          return result;
        } catch (error) {
          const message = `${definitions.find(item => item.id === id)?.label || id}: ${error.message}`;
          errors.push(message);
          diagnostics.set(id, message);
          return NaN;
        }
      }
    });
  }
  let current = create();
  return {definitions, defaults, validate, create, get current() {return current;}, set(values) {current = create(values);} };
})();
function formulaValue(id, variables, errors) { return FormulaEngine.current.evaluate(id, variables, errors); }
if (typeof module !== 'undefined') module.exports = FormulaEngine;
