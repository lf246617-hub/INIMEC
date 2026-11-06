function createRemoteBackend(url, request = fetch) {
  const endpoint = new URL('/rpc', url);
  if (endpoint.username || endpoint.password)
    throw new Error('La URL de la API no debe incluir credenciales.');
  if (endpoint.protocol !== 'https:')
    throw new Error('La API centralizada requiere HTTPS.');
  return {
    async call(method, args = [], token) {
      try {
        const response = await request(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {})
          },
          body: JSON.stringify({ method, args }),
          signal: AbortSignal.timeout(15000)
        });
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error || 'La API rechazó la operación.');
        return data.result;
      } catch (error) {
        if (
          error instanceof TypeError ||
          ['TimeoutError', 'AbortError'].includes(error.name)
        )
          throw new Error(
            'AUTH_UNAVAILABLE: El servidor de INIMEC no está disponible.'
          );
        throw error;
      }
    }
  };
}
module.exports = { createRemoteBackend };
