const readline = require('node:readline');
const { Writable } = require('node:stream');
function ask(
  question,
  { secret = false, input = process.stdin, output = process.stdout } = {}
) {
  return new Promise((resolve, reject) => {
    if (secret && !input.isTTY)
      return reject(
        new Error(
          'Ejecuta el comando en una terminal interactiva (CMD o PowerShell).'
        )
      );
    let muted = false;
    const sink = new Writable({
      write(chunk, _encoding, done) {
        if (!muted) output.write(chunk);
        done();
      }
    });
    const rl = readline.createInterface({
      input,
      output: sink,
      terminal: Boolean(input.isTTY)
    });
    output.write(question);
    muted = secret;
    rl.on('SIGINT', () => {
      rl.close();
      reject(new Error('Operación cancelada.'));
    });
    rl.question('', value => {
      muted = false;
      rl.close();
      if (secret) output.write('\n');
      resolve(value);
    });
  });
}
async function run({ prompt = ask, bootstrap } = {}) {
  let backend;
  try {
    if (!bootstrap) {
      require('../src/config/load-env')();
      backend = require('../src/services/backend').createLocalBackend();
      bootstrap = data => backend.auth.bootstrap(data);
    }
    const name = await prompt('Nombre completo: ');
    const username = await prompt('Usuario: ');
    const email = await prompt('Correo electrónico: ');
    const password = await prompt('Contraseña (mínimo 12 caracteres): ', {
      secret: true
    });
    const confirmation = await prompt('Confirmar contraseña: ', {
      secret: true
    });
    if (password !== confirmation)
      throw new Error('Las contraseñas no coinciden.');
    await bootstrap({ name, username, email, password });
    console.log('Administrador creado. Ya puedes iniciar sesión en INIMEC.');
  } finally {
    if (backend) {
      await backend.pool.end(); /* el pool de reportes no abre conexiones en este comando */
    }
  }
}
if (require.main === module)
  run().catch(error => {
    console.error(require('../src/services/backend').publicError(error));
    process.exitCode = 1;
  });
module.exports = { ask, run };
