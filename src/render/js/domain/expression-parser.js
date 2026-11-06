/* Analizador aritmético cerrado: no accede a propiedades ni ejecuta JavaScript. */
const SafeExpression = (() => {
  const functions = Object.freeze({
    min: [1, 32, Math.min], max: [1, 32, Math.max], abs: [1, 1, Math.abs],
    sqrt: [1, 1, Math.sqrt], floor: [1, 1, Math.floor], ceil: [1, 1, Math.ceil],
    round: [1, 1, Math.round], log: [1, 1, Math.log], exp: [1, 1, Math.exp],
    pow: [2, 2, Math.pow], lt: [2, 2, (a, b) => Number(a < b)],
    gte: [2, 2, (a, b) => Number(a >= b)], if: [3, 3, null]
  });
  function compile(source, variables = []) {
    if (typeof source !== 'string' || !source.trim() || source.length > 512)
      throw new Error('Escribe una expresión de 1 a 512 caracteres.');
    source = source.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-');
    const tokens = [];
    const pattern = /\s*(?:(\d+(?:\.\d*)?|\.\d+)([eE][+-]?\d+)?|([a-zA-Z][a-zA-Z0-9_]*)|([+\-*/^(),]))/y;
    let offset = 0;
    while (offset < source.trimEnd().length) {
      pattern.lastIndex = offset;
      const match = pattern.exec(source);
      if (!match) throw new Error(`Símbolo no permitido en posición ${offset + 1}.`);
      tokens.push(match[1] ? {number: Number(match[1] + (match[2] || ''))} : match[3] || match[4]);
      offset = pattern.lastIndex;
    }
    let cursor = 0, depth = 0;
    const take = token => tokens[cursor] === token && (++cursor, true);
    const required = token => { if (!take(token)) throw new Error(`Se esperaba «${token}».`); };
    function expression(minimum = 0) {
      if (++depth > 48) throw new Error('Demasiados paréntesis u operadores anidados.');
      let left;
      if (take('+')) left = expression(3);
      else if (take('-')) left = {op:'neg', args:[expression(3)]};
      else if (take('(')) { left = expression(); required(')'); }
      else {
        const token = tokens[cursor++];
        if (token && typeof token === 'object') {
          if (!Number.isFinite(token.number)) throw new Error('Número fuera de rango.');
          left = token;
        }
        else if (typeof token === 'string' && /^[a-zA-Z]/.test(token)) {
          if (take('(')) {
            if (!Object.hasOwn(functions, token)) throw new Error(`Función desconocida: ${token}.`);
            const args = [];
            if (!take(')')) { do { args.push(expression()); } while (take(',')); required(')'); }
            const [min, max] = functions[token];
            if (args.length < min || args.length > max) throw new Error(`Cantidad de argumentos inválida para ${token}.`);
            left = {fn:token, args};
          } else {
            if (!variables.includes(token)) throw new Error(`Variable no disponible: ${token}.`);
            left = {variable:token};
          }
        } else throw new Error('Se esperaba un número, variable o paréntesis.');
      }
      for (;;) {
        const op = tokens[cursor];
        const precedence = ({'+':1, '-':1, '*':2, '/':2, '^':4})[op];
        if (!precedence || precedence < minimum) break;
        cursor++;
        left = {op, args:[left, expression(op === '^' ? precedence : precedence + 1)]};
      }
      depth--;
      return left;
    }
    const tree = expression();
    if (cursor !== tokens.length) throw new Error('Falta un operador o sobra un paréntesis.');
    function evaluate(node, scope) {
      let value;
      if (Object.hasOwn(node, 'number')) value = node.number;
      else if (node.variable) {
        if (!Object.hasOwn(scope, node.variable) || !Number.isFinite(scope[node.variable]))
          throw new Error(`Falta un valor numérico válido para ${node.variable}.`);
        value = scope[node.variable];
      } else if (node.fn === 'if') {
        value = evaluate(node.args[evaluate(node.args[0], scope) ? 1 : 2], scope);
      } else {
        const args = node.args.map(arg => evaluate(arg, scope));
        if (node.fn) value = functions[node.fn][2](...args);
        else {
          const [a, b] = args;
          if (node.op === '/' && b === 0) throw new Error('División entre cero.');
          switch (node.op) {
            case 'neg': value = -a; break;
            case '+': value = a + b; break;
            case '-': value = a - b; break;
            case '*': value = a * b; break;
            case '/': value = a / b; break;
            case '^': value = a ** b; break;
          }
        }
      }
      if (!Number.isFinite(value)) throw new Error('El resultado no es un número finito (revisa dominio y magnitud).');
      return value;
    }
    return scope => evaluate(tree, scope || {});
  }
  return Object.freeze({compile, functions:Object.keys(functions)});
})();
if (typeof module !== 'undefined') module.exports = SafeExpression;
