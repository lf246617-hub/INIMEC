function userMessage(error) {
  let text = String(error?.message || error || 'No se pudo completar la operación.');
  text = text.replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '')
    .replace(/^Error: /, '');
  if (/ECONN|ETIMEDOUT|EHOST|ENOTFOUND|(?:MySQL|MariaDB|servidor).*no disponible/i.test(text)) return 'Servidor no disponible. Revisa la conexión y vuelve a intentarlo.';
  if (/Falta un valor numérico válido/.test(text)) return 'Completa los datos necesarios para continuar.';
  if (/División entre cero/.test(text)) return 'No se puede calcular con un divisor igual a cero. Revisa los datos.';
  if (/número finito|fuera de rango|dominio y magnitud/.test(text)) return 'No se pudo obtener el resultado. Revisa los datos y la fórmula.';
  if (/Variable no disponible/.test(text)) return 'Revisa los nombres permitidos junto a la fórmula.';
  if (/Función desconocida|argumentos inválida/.test(text)) return 'Revisa la función y los valores entre paréntesis.';
  if (/Se esperaba un número, variable o paréntesis/.test(text)) return 'La fórmula está incompleta. Revisa la expresión.';
  if (/ENOENT|EACCES|EPERM|EBUSY/.test(text)) return 'No se pudo acceder al archivo. Comprueba la carpeta y cierra el archivo si está abierto.';
  if (/TypeError|ReferenceError|SyntaxError|Cannot read|is not defined|SQL|\bundefined\b|\bNaN\b|\bvalue\b|\bstack\b|\bat .+\(.*:\d+/.test(text))
    return 'No se pudo completar la operación. Revisa los datos y vuelve a intentarlo.';
  return text.replace(/^[A-Z_]{3,}:\s*/, '');
}
if (typeof module !== 'undefined') module.exports = {userMessage};
