const fs = require('node:fs');
const path = require('node:path');

// El entorno del proceso tiene prioridad. El archivo local nunca se versiona.
module.exports = function loadLocalEnvironment(file = path.join(__dirname, '..', '..', '.env')) {
  if (fs.existsSync(file)) process.loadEnvFile(file);
};
