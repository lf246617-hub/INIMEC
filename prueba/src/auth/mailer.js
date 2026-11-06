const nodemailer = require('nodemailer');

// Solo mensajes predefinidos: las respuestas SMTP pueden contener direcciones,
// códigos de invitación o credenciales. No devolver message/response del proveedor.
function smtpFailure(error) {
  const code = String(error?.code || '');
  const codes = [code, error?.originalCode, error?.cause?.code];
  const detail = [...codes, error?.reason, error?.message].join(' ');
  const status = Number(error?.responseCode);
  let tag = 'SMTP_UNKNOWN';
  let message =
    'No se pudo enviar la invitación o verificar SMTP. Ejecuta npm run probar-correo en el equipo que envía el correo.';
  if (
    /CERT_|CERTIFICATE|SELF_SIGNED|UNABLE_TO_VERIFY|unable to verify|certificate|self.signed/i.test(
      detail
    )
  ) {
    tag = 'SMTP_CERTIFICATE';
    message =
      'No se pudo verificar el certificado del servidor SMTP. Revisa la fecha del equipo y la inspección TLS del antivirus o de la red con el administrador. Mantén activa la verificación de certificados.';
  } else if (
    /wrong version number|UNKNOWN_PROTOCOL|ERR_SSL_WRONG_VERSION_NUMBER/i.test(
      detail
    )
  ) {
    tag = 'SMTP_TLS_MODE';
    message =
      'El modo TLS no corresponde al puerto SMTP. Para Gmail usa puerto 587 con INIMEC_SMTP_SECURE=false, o 465 con true.';
  } else if (
    codes.some(value => ['EDNS', 'ENOTFOUND', 'EAI_AGAIN'].includes(value))
  ) {
    tag = 'SMTP_DNS';
    message =
      'No se encontró el servidor de correo. Revisa INIMEC_SMTP_HOST (smtp.gmail.com para Gmail) y la conexión DNS del equipo.';
  } else if (
    [
      'ETIMEDOUT',
      'ECONNECTION',
      'ECONNREFUSED',
      'ECONNRESET',
      'EHOSTUNREACH',
      'ENETUNREACH',
      'ESOCKET'
    ].includes(code)
  ) {
    tag = 'SMTP_CONNECTION';
    message =
      'No se pudo completar la conexión SMTP. Revisa Internet, el puerto configurado y si el firewall o la red bloquean el acceso al servidor de correo.';
  } else if (Number.isInteger(status) && status >= 400 && status < 500) {
    tag = 'SMTP_TEMPORARY';
    message =
      'El servidor de correo rechazó temporalmente la operación. Revisa los límites o avisos de la cuenta e inténtalo más tarde.';
  } else if (status === 534) {
    tag = 'SMTP_APP_PASSWORD';
    message =
      'El servidor requiere autorizar el acceso SMTP. En Gmail activa la verificación en dos pasos y usa una contraseña de aplicación de la cuenta indicada en INIMEC_SMTP_USER.';
  } else if (code === 'EAUTH' || status === 535) {
    tag = 'SMTP_AUTH';
    message =
      'El servidor rechazó la autenticación. Revisa INIMEC_SMTP_USER y su contraseña de aplicación en INIMEC_SMTP_PASSWORD. En Gmail debe pertenecer a esa misma cuenta; si fue revocada, genera otra y reinicia INIMEC o la API.';
  } else if (code === 'EENVELOPE') {
    tag = 'SMTP_ADDRESS';
    message =
      'El servidor rechazó el remitente o destinatario. Revisa el correo del usuario y que INIMEC_SMTP_FROM sea una dirección autorizada para la cuenta emisora.';
  } else if (
    code === 'EMESSAGE' ||
    (Number.isInteger(status) && status >= 500 && status < 600)
  ) {
    tag = 'SMTP_REJECTED';
    message =
      'El servidor rechazó el mensaje por sus políticas. Revisa la cuenta emisora, el remitente autorizado y los avisos del proveedor de correo.';
  } else if (code === 'ETLS') {
    tag = 'SMTP_TLS';
    message =
      'El servidor no permitió establecer TLS. Revisa el servidor y la combinación de puerto y modo seguro; mantén obligatorio el cifrado.';
  }
  return Object.assign(new Error(`${tag}: ${message}`), { code: tag });
}
function createMailer(
  env = process.env,
  createTransport = nodemailer.createTransport
) {
  function settings() {
    const required = [
      'INIMEC_SMTP_HOST',
      'INIMEC_SMTP_FROM',
      'INIMEC_SMTP_USER',
      'INIMEC_SMTP_PASSWORD'
    ];
    const missing = required.filter(key => !String(env[key] || '').trim());
    if (missing.length)
      throw new Error(
        `Configura ${missing.join(', ')} en el .env del equipo o servidor que envía las invitaciones y reinícialo.`
      );
    const host = env.INIMEC_SMTP_HOST.trim().toLowerCase();
    const from = env.INIMEC_SMTP_FROM.trim();
    const user = env.INIMEC_SMTP_USER.trim();
    const port = Number(env.INIMEC_SMTP_PORT || 587);
    const rawSecure = String(
      env.INIMEC_SMTP_SECURE ?? (port === 465 ? 'true' : 'false')
    )
      .trim()
      .toLowerCase();
    if (!Number.isInteger(port) || port < 1 || port > 65535)
      throw new Error(
        'INIMEC_SMTP_PORT debe ser un puerto válido, por ejemplo 587 o 465.'
      );
    if (!['true', 'false'].includes(rawSecure))
      throw new Error('INIMEC_SMTP_SECURE debe ser true o false.');
    const secure = rawSecure === 'true';
    if ((port === 465 && !secure) || (port === 587 && secure))
      throw new Error(
        'El puerto 465 requiere INIMEC_SMTP_SECURE=true; el puerto 587 requiere false (STARTTLS).'
      );
    if (/[\r\n]/.test(from) || /[\s/:]/.test(host) || /[\r\n]/.test(user))
      throw new Error(
        'Revisa el formato de INIMEC_SMTP_HOST, INIMEC_SMTP_FROM e INIMEC_SMTP_USER. El host debe ser un nombre como smtp.gmail.com.'
      );
    // Google presenta las contraseñas de aplicación en grupos separados por espacios.
    const pass =
      host === 'smtp.gmail.com'
        ? env.INIMEC_SMTP_PASSWORD.replace(/[ \t]/g, '')
        : env.INIMEC_SMTP_PASSWORD;
    return {
      from,
      transport: {
        host,
        port,
        secure,
        requireTLS: !secure,
        auth: { user, pass },
        tls: { rejectUnauthorized: true },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
        logger: false,
        debug: false
      }
    };
  }
  async function execute(operation) {
    const config = settings();
    let transport;
    try {
      transport = createTransport(config.transport);
      return await operation(transport, config.from);
    } catch (error) {
      throw smtpFailure(error);
    } finally {
      try {
        transport?.close();
      } catch {
        /* Conservar el diagnóstico seguro de la operación. */
      }
    }
  }
  return {
    assertConfigured: () => {
      settings();
    },
    verifyConnection: () =>
      execute(async transport => {
        await transport.verify();
        return { verified: true };
      }),
    sendInvitation: ({ email, username, code, recovery = false }) =>
      execute(async (transport, from) => {
        const result = await transport.sendMail({
          from,
          to: email,
          subject: recovery
            ? 'Restablecer acceso a INIMEC REPORTES B31.3'
            : 'Invitación a INIMEC REPORTES B31.3',
          text: `${recovery ? 'Un administrador solicitó restablecer tu acceso a' : 'Has recibido una invitación a'} INIMEC REPORTES B31.3.\n\nUsuario: ${username}\nCódigo: ${code}\n\nEl código vence en 24 horas y solo puede utilizarse una vez.\nAbre INIMEC, selecciona «Activar o recuperar con código» e introduce tu usuario, este código y una contraseña personal de 8 a 12 caracteres.\nSi recibes otra invitación, utiliza el código más reciente.\n`
        });
        if (!result.accepted?.length || result.rejected?.length)
          throw Object.assign(new Error('Destinatario rechazado.'), {
            code: 'EENVELOPE'
          });
      })
  };
}
module.exports = { createMailer, smtpFailure };
