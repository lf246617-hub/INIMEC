const nodemailer = require('nodemailer');
function createMailer(
  env = process.env,
  createTransport = nodemailer.createTransport
) {
  function assertConfigured() {
    if (
      !env.INIMEC_SMTP_HOST ||
      !env.INIMEC_SMTP_FROM ||
      !env.INIMEC_SMTP_USER ||
      !env.INIMEC_SMTP_PASSWORD
    )
      throw new Error(
        'Configura INIMEC_SMTP_HOST, FROM, USER y PASSWORD en el servidor antes de enviar invitaciones.'
      );
    if (/[\r\n]/.test(env.INIMEC_SMTP_FROM))
      throw new Error('Remitente SMTP inválido.');
  }
  return {
    assertConfigured,
    async sendInvitation({ email, username, code }) {
      assertConfigured();
      const transport = createTransport({
        host: env.INIMEC_SMTP_HOST,
        port: Number(env.INIMEC_SMTP_PORT || 587),
        secure: env.INIMEC_SMTP_SECURE === 'true',
        requireTLS: env.INIMEC_SMTP_SECURE !== 'true',
        auth: {
          user: env.INIMEC_SMTP_USER,
          pass: env.INIMEC_SMTP_PASSWORD
        },
        tls: { rejectUnauthorized: true },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000
      });
      try {
        const result = await transport.sendMail({
          from: env.INIMEC_SMTP_FROM,
          to: email,
          subject: 'Invitación a INIMEC REPORTES B31.3',
          text: `Has recibido una invitación a INIMEC REPORTES B31.3.\n\nUsuario: ${username}\nCódigo: ${code}\n\nEl código vence en 24 horas y solo puede utilizarse una vez.\nAbre INIMEC, selecciona «Activar con código» e introduce tu usuario, este código y una contraseña personal de 8 a 12 caracteres.\nSi recibes otra invitación, utiliza el código más reciente.\n`
        });
        if (!result.accepted?.length || result.rejected?.length)
          throw new Error('SMTP rechazó el destinatario.');
      } catch {
        throw new Error(
          'No se pudo enviar la invitación. Revisa la configuración SMTP y reintenta desde Usuarios.'
        );
      } finally {
        transport.close();
      }
    }
  };
}
module.exports = { createMailer };
