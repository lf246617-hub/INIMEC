# Inicio directo y controles de cálculo

## Cambios

- INIMEC abre directamente en Inicio. Se retiran login, roles, perfiles,
  administración de usuarios, contraseñas, invitaciones, sesiones y revocación.
- Se eliminan los servicios de autenticación, sus comandos y las dependencias
  `hash-wasm` y `nodemailer`. No queda un usuario administrador ficticio.
- Se conservan el aislamiento de Electron, la validación de la ventana y frame
  del IPC, la lista cerrada de operaciones, las validaciones de datos y la
  comprobación de disponibilidad de reportes antes de guardar/exportar.
- La columna **No.** permanece visible al desplazar horizontalmente la tabla de
  cálculos, incluidos su encabezado y filtro. Un margen de desplazamiento CSS
  evita que cubra la celda activa al navegar con teclado; los eventos y atajos
  originales no se modifican.
- Los dos controles globales están a la derecha de Agregar elemento y Guardar
  cálculos, como en la referencia. **Sin Espesor anterior** conserva NE cuando
  está encendido y permite captura numérica al apagarlo. El segundo interruptor
  conserva ME/HR o captura numérica. Son los mismos controles, IDs, valores y
  manejadores; las filas ya capturadas y sus excepciones permanecen intactas.
- El interruptor de prefijo del paso 2 desaparece de la interfaz. Su control
  heredado queda oculto para conservar exactamente la preferencia guardada y la
  lógica existente de normalización. El prefijo configurable y la tabla siguen
  funcionando como antes.

## Datos y compatibilidad

No se modificó ningún esquema SQL ni se ejecutaron migraciones. Las tablas de
usuarios, personal, sesiones e invitaciones se conservan como datos históricos.
Los reportes anteriores conservan `autor_usuario_id` y `creado_por`; los nuevos
usan `NULL`, admitido por el esquema actual. No se borran archivos locales de
configuración ni credenciales antiguas: esta versión deja de utilizarlos para
autenticar.

Todos los reportes disponibles pueden editarse sin una cuenta. Se conservan las
reglas de papelera, validación de datos, estados, guardado y exportación.
No se modificaron fórmulas, cálculos, catálogos normativos, precisión, lógica de
valores globales, normalización del prefijo, navegación de celdas, consultas SQL,
exportadores Excel/PDF/XML ni la plantilla original.

La API opcional usa el mismo flujo sin tokens. Actualizar también el servidor si
se utiliza `INIMEC_API_URL`; una API de la versión anterior seguirá exigiendo
autenticación. Mantener esta API en una red de confianza con acceso restringido.
Se conserva el bind local predeterminado y la exigencia de HTTPS del cliente.

## Actualización

Cierra la aplicación, actualiza el código y ejecuta en su carpeta:

```powershell
npm install
npm start
```

No ejecutar `crear-admin`, configurar SMTP ni importar SQL para este cambio.
Mantener MariaDB disponible como antes. El empaquetado Windows sigue usando
`npm run dist:win`; el workflow ya no ejecuta la prueba retirada de sesiones.
No se generó ni instaló un ejecutable Windows durante esta tarea.

## Respaldo previo

Antes de modificar el proyecto se creó una copia completa, separada y verificada:

`/workspace/backups/INIMEC_antes_sin_login_20261119T163608Z/INIMEC-completo.tar.gz`

Incluye los archivos y configuraciones presentes en este entorno, dependencias
y `.git`. Se comparó el archivo contra la carpeta original y se guardó su SHA-256
en `SHA256SUMS`. No incluye una copia de la base MariaDB externa. Para restaurar,
extraer en una carpeta vacía sin sobrescribir la instalación actual:

```powershell
mkdir INIMEC-restaurado
tar -xzf INIMEC-completo.tar.gz -C INIMEC-restaurado
```

## Verificación

- Compilación de estilos, sintaxis y ensamblado correctos.
- `npm run validate`: 108 pruebas Node y 34 pruebas de interfaz aprobadas.
- Comprobación adicional de la celda enfocada con Tab junto a la columna fija.
- Regresión de cálculo y línea base originales intactas.
- Pruebas de autoría histórica, datos sin propietario, papelera y acceso directo.
- IPC con origen/frame incorrecto rechazado; operaciones de cuentas retiradas.
- Arranque del proceso principal probado con Electron simulado; interfaz con
  Chromium y API simulada. No se probó una instancia nativa de Electron, una
  instalación Windows ni MariaDB real.
- Las pruebas exclusivas de autenticación/correo se retiraron con esas funciones;
  las demás regresiones y los fixtures de cálculo permanecen.

Capturas locales: `test-results/sin-login-columna-fija-light.png` y
`test-results/sin-login-columna-fija-dark.png`.

## Archivos modificados, creados y retirados

- Modificado: `.env.example`
- Modificado: `.github/workflows/windows.yml`
- Modificado: `README.md`
- Modificado: `docs/ARQUITECTURA.md`
- Modificado: `docs/SEGURIDAD_DATOS.md`
- Modificado: `package-lock.json`
- Modificado: `package.json`
- Modificado: `scripts/build-view.js`
- Retirado: `scripts/crear-admin.js`
- Retirado: `scripts/probar-correo.js`
- Retirado: `scripts/test-electron-session.js`
- Retirado: `src/auth/invitations.js`
- Retirado: `src/auth/mailer.js`
- Retirado: `src/auth/passwords.js`
- Retirado: `src/auth/repository.js`
- Retirado: `src/auth/service.js`
- Retirado: `src/auth/session-client.js`
- Retirado: `src/auth/vault.js`
- Modificado: `src/ipc/security.js`
- Modificado: `src/main.js`
- Modificado: `src/preload.js`
- Retirado: `src/render/css/auth.css`
- Modificado: `src/render/css/b313.css`
- Modificado: `src/render/css/industrial.css`
- Modificado: `src/render/css/industrial.tailwind.css`
- Modificado: `src/render/css/styles.css`
- Modificado: `src/render/js/manifest.json`
- Retirado: `src/render/js/modules/auth.js`
- Modificado: `src/render/js/modules/column-filters.js`
- Modificado: `src/render/js/modules/core.js`
- Modificado: `src/render/js/modules/formula-settings.js`
- Modificado: `src/render/js/modules/report-controls.js`
- Modificado: `src/render/js/modules/report-workflow.js`
- Modificado: `src/render/views/sections/ayuda.html`
- Modificado: `src/render/views/sections/b313.html`
- Modificado: `src/render/views/sections/catalogo.html`
- Modificado: `src/render/views/sections/configuracion.html`
- Retirado: `src/render/views/sections/perfil.html`
- Retirado: `src/render/views/sections/usuarios.html`
- Modificado: `src/render/views/shell.html`
- Modificado: `src/server/api.js`
- Modificado: `src/services/backend.js`
- Modificado: `src/services/formula-settings.js`
- Modificado: `src/services/remote-backend.js`
- Modificado: `tests/README.md`
- Retirado: `tests/auth-security.test.js`
- Modificado: `tests/browser/workflow.test.js`
- Retirado: `tests/electron/session-smoke.js`
- Modificado: `tests/export-handlers.test.js`
- Modificado: `tests/formulas.test.js`
- Retirado: `tests/integration/auth-mariadb.test.js`
- Retirado: `tests/mailer-diagnostics.test.js`
- Retirado: `tests/report-permissions.test.js`
- Modificado: `tests/user-messages.test.js`
- Creado: `docs/SIN_LOGIN.md`
- Creado: `src/render/css/branding.css`
- Creado: `src/render/js/modules/startup.js`
- Creado: `tests/report-access.test.js`
- Creado: `tests/startup.test.js`
