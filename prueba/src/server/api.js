const http = require('node:http');
const { publicError } = require('../services/backend');
function createApiServer(backend) {
  const rates = new Map();
  return http.createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    const send = (code, data) => {
      res.writeHead(code);
      res.end(JSON.stringify(data));
    };
    if (req.method !== 'POST' || req.url !== '/rpc')
      return send(404, { error: 'No disponible.' });
    try {
      let raw = '';
      for await (const chunk of req) {
        raw += chunk;
        if (Buffer.byteLength(raw) > 5 * 1024 * 1024)
          return send(413, { error: 'Solicitud demasiado grande.' });
      }
      const data = JSON.parse(raw);
      if (['login', 'redeemInvitation', 'requestPasswordReset'].includes(data.method)) {
        const key = req.socket.remoteAddress;
        const now = Date.now();
        for (const [address, entry] of rates)
          if (now - entry.start > 60000) rates.delete(address);
        const rate = rates.get(key) || { start: now, count: 0 };
        rate.count++;
        rates.set(key, rate);
        if (rate.count > 30)
          return send(429, {
            error: 'Espera un minuto antes de volver a intentar.'
          });
      }
      const token = /^Bearer ([a-f0-9]{64})$/.exec(
        req.headers.authorization || ''
      )?.[1];
      const result = await backend.call(data.method, data.args, token);
      send(200, { result: result ?? null });
    } catch (error) {
      send(400, { error: publicError(error) });
    }
  });
}
if (require.main === module) {
  require('../config/load-env')();
  const { createLocalBackend } = require('../services/backend');
  const server = createApiServer(createLocalBackend());
  server.requestTimeout = 20000;
  server.listen(
    Number(process.env.INIMEC_API_PORT || 8080),
    process.env.INIMEC_API_BIND || '127.0.0.1',
    () =>
      console.log(
        'API INIMEC iniciada. Publicar únicamente mediante proxy HTTPS.'
      )
  );
}
module.exports = { createApiServer };
