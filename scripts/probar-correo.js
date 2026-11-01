// Solo comprueba conexión, TLS y autenticación. No crea usuarios ni envía correo.
async function run({ mailer, log = console.log } = {}) {
  if (!mailer) {
    require('../src/config/load-env')();
    mailer = require('../src/auth/mailer').createMailer();
  }
  await mailer.verifyConnection();
  log('Conexión y autenticación SMTP correctas. No se envió ningún correo.');
  log('En Usuarios, usa Reenviar invitación para la cuenta pendiente.');
}
if (require.main === module)
  run().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
module.exports = { run };
