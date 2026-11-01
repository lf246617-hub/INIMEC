const { randomUUID } = require('node:crypto');
const os = require('node:os');
// Token solo en proceso principal. Nunca se devuelve al renderer.
function createSessionClient(backend, vault, scope = 'local') {
  let state = {},
    token = null;
  let queue = Promise.resolve();
  const serial = fn => {
    const task = queue.then(fn, fn);
    queue = task.catch(() => {});
    return task;
  };
  async function save(result) {
    token = result.token;
    state.token = token;
    let persistent;
    try {
      persistent = await vault.write(state);
    } catch (error) {
      const failed = token;
      token = null;
      delete state.token;
      await backend.call('logout', [], failed).catch(() => {});
      throw error;
    }
    return { user: result.user, expiresAt: result.expiresAt, persistent };
  }
  async function flushRevocations() {
    for (const pending of state.pending || [])
      await backend.call('logout', [], pending);
    state.pending = [];
    await vault.write(state);
  }
  async function clear() {
    token = null;
    delete state.token;
    await vault.write(state);
  }
  return {
    restore: () =>
      serial(async () => {
        state = await vault.read();
        if (state.scope !== scope) state = { scope };
        state.device ||= `${os.hostname().slice(0, 50)} · ${randomUUID()}`;
        await flushRevocations();
        if (!state.token) return { user: null };
        try {
          return await save(await backend.call('restore', [], state.token));
        } catch (error) {
          token = null;
          if (
            !/UNAVAILABLE|conectar|servidor|connect|ECONN|ETIMEDOUT|EHOST|ENOTFOUND/i.test(
              error.message + ' ' + (error.code || '')
            )
          )
            await clear();
          throw error;
        }
      }),
    login: data =>
      serial(async () => {
        await flushRevocations();
        if (token) await backend.call('logout', [], token);
        state.device ||= `${os.hostname().slice(0, 50)} · ${randomUUID()}`;
        state.scope = scope;
        return save(
          await backend.call('login', [{ ...data, device: state.device }])
        );
      }),
    logout: () =>
      serial(async () => {
        const previous = token || state.token;
        if (previous) state.pending = [...(state.pending || []), previous];
        await clear();
        try {
          await flushRevocations();
          return { loggedOut: true };
        } catch {
          return { loggedOut: true, pendingRevocation: true };
        }
      }),
    async call(method, args = []) {
      const usedToken = token;
      try {
        const result = await backend.call(method, args, token);
        if (method === 'changePassword' && token === usedToken) await clear();
        return result;
      } catch (error) {
        if (
          token === usedToken &&
          /AUTH_EXPIRED|AUTH_REVOKED|AUTH_REQUIRED/.test(error.message)
        )
          await clear();
        throw error;
      }
    }
  };
}
module.exports = { createSessionClient };
