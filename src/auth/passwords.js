const { randomBytes } = require('node:crypto');
const { argon2id, argon2Verify } = require('hash-wasm');
function validatePassword(password) {
  if (
    typeof password !== 'string' ||
    password.length < 12 ||
    password.length > 128
  )
    throw new Error('Usa una contraseña de entre 12 y 128 caracteres.');
}
async function hashPassword(password) {
  validatePassword(password);
  return argon2id({
    password,
    salt: randomBytes(16),
    parallelism: 1,
    iterations: 2,
    memorySize: 19456,
    hashLength: 32,
    outputType: 'encoded'
  });
}
async function verifyPassword(password, hash) {
  if (
    typeof password !== 'string' ||
    password.length > 128 ||
    !String(hash).startsWith('$argon2id$')
  )
    return false;
  try {
    return await argon2Verify({ password, hash });
  } catch {
    return false;
  }
}
module.exports = { hashPassword, verifyPassword, validatePassword };
