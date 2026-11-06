const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createMailer, smtpFailure } = require('../src/auth/mailer');
const { run } = require('../scripts/probar-correo');
const base = {
  INIMEC_SMTP_HOST: 'smtp.gmail.com',
  INIMEC_SMTP_USER: 'sender@example.test',
  INIMEC_SMTP_PASSWORD: 'abcd efgh ijkl mnop',
  INIMEC_SMTP_FROM: 'INIMEC <sender@example.test>'
};

test('SMTP distingue causas sin revelar respuesta, credenciales, correo ni código', () => {
  const secret = 'NO-MOSTRAR-CREDENCIAL';
  const cases = [
    [{ code: 'EAUTH', responseCode: 535 }, 'SMTP_AUTH'],
    [{ code: 'EAUTH', responseCode: 534 }, 'SMTP_APP_PASSWORD'],
    [{ code: 'EAUTH', responseCode: 454 }, 'SMTP_TEMPORARY'],
    [{ code: 'EDNS' }, 'SMTP_DNS'],
    [{ code: 'ESOCKET', originalCode: 'ENOTFOUND' }, 'SMTP_DNS'],
    [{ code: 'ENOTFOUND' }, 'SMTP_DNS'],
    [{ code: 'ETIMEDOUT' }, 'SMTP_CONNECTION'],
    [{ code: 'ECONNREFUSED' }, 'SMTP_CONNECTION'],
    [{ code: 'ESOCKET' }, 'SMTP_CONNECTION'],
    [
      { code: 'ESOCKET', reason: 'self-signed certificate' },
      'SMTP_CERTIFICATE'
    ],
    [
      { code: 'ESOCKET', cause: { code: 'CERT_HAS_EXPIRED' } },
      'SMTP_CERTIFICATE'
    ],
    [{ code: 'ESOCKET', reason: 'wrong version number' }, 'SMTP_TLS_MODE'],
    [{ code: 'EENVELOPE', responseCode: 550 }, 'SMTP_ADDRESS'],
    [{ code: 'EMESSAGE', responseCode: 550 }, 'SMTP_REJECTED'],
    [{ code: 'ETLS' }, 'SMTP_TLS'],
    [{ code: secret }, 'SMTP_UNKNOWN']
  ];
  for (const [properties, tag] of cases) {
    const error = smtpFailure({
      message: `${secret} sender@example.test ABCD-1234`,
      response: secret,
      ...properties
    });
    assert.equal(error.code, tag);
    assert(error.message.startsWith(tag + ':'));
    assert(!error.message.includes(secret));
    assert(!error.message.includes('sender@example.test'));
    assert(!error.message.includes('ABCD-1234'));
    assert(!error.cause);
  }
});
test('Verificar SMTP no envía mensajes y cierra el transporte tanto al pasar como al fallar', async () => {
  for (const failing of [false, true]) {
    let sent = 0,
      verified = 0,
      closed = 0;
    const mailer = createMailer(base, () => ({
      verify: async () => {
        verified++;
        if (failing)
          throw Object.assign(new Error('private details'), { code: 'EAUTH' });
      },
      sendMail: async () => {
        sent++;
      },
      close: () => {
        closed++;
      }
    }));
    const lines = [];
    if (failing)
      await assert.rejects(
        run({ mailer, log: line => lines.push(line) }),
        /SMTP_AUTH/
      );
    else {
      await run({ mailer, log: line => lines.push(line) });
      assert.match(lines[0], /correctas/);
    }
    assert.equal(sent, 0);
    assert.equal(verified, 1);
    assert.equal(closed, 1);
    if (failing) assert.equal(lines.length, 0);
  }
});
test('Configuración SMTP valida puertos y TLS y normaliza espacios de aplicación solo para Gmail', async () => {
  let options;
  const factory = config => {
    options = config;
    return { verify: async () => true, close() {} };
  };
  await createMailer(base, factory).verifyConnection();
  assert.equal(options.auth.pass, 'abcdefghijklmnop');
  assert.equal(options.port, 587);
  assert.equal(options.secure, false);
  assert.equal(options.requireTLS, true);
  assert.equal(options.tls.rejectUnauthorized, true);
  assert.equal(options.logger, false);
  assert.equal(options.debug, false);
  await createMailer(
    { ...base, INIMEC_SMTP_HOST: 'smtp.example.test' },
    factory
  ).verifyConnection();
  assert.equal(options.auth.pass, base.INIMEC_SMTP_PASSWORD);
  await createMailer(
    { ...base, INIMEC_SMTP_PORT: '465' },
    factory
  ).verifyConnection();
  assert.equal(options.secure, true);
  for (const invalid of [
    { INIMEC_SMTP_PORT: '465', INIMEC_SMTP_SECURE: 'false' },
    { INIMEC_SMTP_PORT: '587', INIMEC_SMTP_SECURE: 'true' },
    { INIMEC_SMTP_PORT: 'incorrecto' },
    { INIMEC_SMTP_SECURE: 'yes' },
    { INIMEC_SMTP_HOST: 'https://smtp.gmail.com' }
  ])
    assert.throws(() =>
      createMailer({ ...base, ...invalid }, () =>
        assert.fail('No conectar con configuración inválida')
      ).assertConfigured()
    );
  assert.throws(
    () =>
      createMailer({ ...base, INIMEC_SMTP_PASSWORD: '   ' }).assertConfigured(),
    /INIMEC_SMTP_PASSWORD/
  );
});
test('Enviar conserva la causa segura del rechazo y nunca reporta aceptación de un destinatario rechazado', async () => {
  let closed = 0;
  const mailer = createMailer(base, () => ({
    sendMail: async () => ({
      accepted: [],
      rejected: ['private@example.test']
    }),
    close: () => closed++
  }));
  await assert.rejects(
    mailer.sendInvitation({
      email: 'private@example.test',
      username: 'test',
      code: 'SECRET'
    }),
    error =>
      error.code === 'SMTP_ADDRESS' &&
      !error.message.includes('private') &&
      !error.message.includes('SECRET')
  );
  assert.equal(closed, 1);
  const rejected = createMailer(base, () => ({
    sendMail: async () => {
      throw Object.assign(new Error('secret raw reply'), {
        code: 'EAUTH',
        responseCode: 535
      });
    },
    close() {}
  }));
  await assert.rejects(
    rejected.sendInvitation({
      email: 'private@example.test',
      username: 'test',
      code: 'SECRET'
    }),
    error => error.code === 'SMTP_AUTH' && !error.message.includes('secret')
  );
});
