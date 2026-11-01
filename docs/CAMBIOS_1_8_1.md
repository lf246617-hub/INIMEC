# Versión 1.8.1 — Cierre de sesión e invitaciones

El cierre de sesión vuelve directamente a un formulario de login habilitado, sin
recargar la página ni requerir Force Reload. Limpia datos del reporte, formularios,
menús, diálogos y archivos exportados de la sesión; descarta respuestas de estado
anteriores al cierre. Se puede iniciar sesión de nuevo en la misma ventana.

Las contraseñas nuevas deben tener **entre 8 y 12 caracteres**, tanto en CMD como
en Usuarios, restablecimiento, cambio personal y activación por invitación. Se
conserva Argon2id. Las contraseñas ya existentes de la versión anterior continúan
permitiendo iniciar sesión; no se truncan ni se cambian automáticamente. Al elegir
una nueva contraseña sí se aplica el nuevo rango.

## Base de datos

Para una instalación que ya tiene 1.8.0, respalda la base, prueba una copia y aplica
**una sola vez** `database/migracion_v1_8_1_invitaciones.sql`. Crea únicamente la
tabla `auth_invitaciones`, con hashes de códigos, vencimiento, estado e intentos.
No elimina información ni modifica reportes, elementos o cálculos. La aplicación
no ejecuta la migración automáticamente. No importes `instalacion_v1_8_1.sql` en
una base existente: ese archivo es únicamente para una instalación nueva.

No necesitas volver a ejecutar `crear-admin` si ya creaste el administrador.
Conserva el `.env` y ejecuta desde la carpeta con `package.json`, con Node 24:

```powershell
npm ci
npm start
```

## Configurar envío desde Gmail

La dirección del destinatario puede ser Gmail u otro proveedor. Para utilizar
Gmail como **cuenta emisora**, activa la verificación en dos pasos de esa cuenta y
crea una contraseña de aplicación de Google en
https://myaccount.google.com/apppasswords. Si la opción no está disponible por
políticas de la organización, consulta a su administrador de correo. INIMEC no
utiliza ni solicita que compartas por chat la contraseña habitual de Google.

Agrega al `.env` del servidor API, o de la instalación local administrada:

```ini
INIMEC_SMTP_HOST=smtp.gmail.com
INIMEC_SMTP_PORT=587
INIMEC_SMTP_SECURE=false
INIMEC_SMTP_USER=tu-cuenta@gmail.com
INIMEC_SMTP_PASSWORD=REEMPLAZAR_POR_CONTRASENA_DE_APLICACION
INIMEC_SMTP_FROM="INIMEC <tu-cuenta@gmail.com>"
```

Sustituye los valores de ejemplo; copia la contraseña de aplicación sin los
espacios de presentación. Esa credencial SMTP es independiente de las contraseñas
de usuarios INIMEC de 8–12 caracteres. No se incluye en Git ni en el instalador.
En el modo API centralizado, se configura solo en el servidor y se reinicia ese
servicio. En una aplicación instalada para Windows, el archivo externo es
`%APPDATA%\reportes-b31-3\.env`; al ejecutar desde código es el `.env` del proyecto.
Reinicia la aplicación o el servicio después de cambiarlo.

El puerto 587 usa STARTTLS obligatorio y verificación del certificado. La opción
`INIMEC_SMTP_SECURE=false` selecciona STARTTLS; no permite enviar sin cifrado.
También se admite TLS directo con puerto 465 y `INIMEC_SMTP_SECURE=true`.

## Prueba de una invitación

1. Inicia sesión como ADMIN y abre **Usuarios**.
2. En un formulario nuevo completa nombre, usuario, correo y rol. Pulsa
   **Enviar invitación por correo**. No hace falta contraseña temporal.
3. El correo incluye **usuario y código**, instrucciones y vencimiento de 24 horas.
   Comprueba también la carpeta Spam. El mensaje de éxito indica aceptación por
   SMTP; no garantiza entrega en la bandeja de entrada.
4. En INIMEC, desde el login pulsa **Activar con código**, introduce usuario,
   código y contraseña personal de 8–12 caracteres, y confírmala.
5. Después de activar, inicia sesión con ese usuario y contraseña. No se abre una
   sesión automáticamente por tener el código.

La cuenta invitada permanece inactiva hasta completar la activación. El código
es aleatorio, de un solo uso, y vence según el reloj de MariaDB. Solo su SHA-256
se guarda en la base; no se devuelve al panel de ADMIN. Tras cinco intentos
incorrectos se requiere otra invitación. El rol se toma de la cuenta creada por
ADMIN, nunca del formulario de activación. No hay registro público.

**Reenviar invitación** emite un código nuevo y anula el anterior. Si SMTP falla,
se informa el error, se invalida ese código y se conserva la cuenta pendiente
para reintentar; no se informa un envío exitoso. Editar la cuenta o restablecer su
acceso revoca códigos pendientes. Para cuentas ya activadas se conserva el flujo
**Restablecer acceso**; no se reactivan con invitaciones antiguas.

## Alcance y validación

No se modificaron las funciones de cálculo, su línea base, el Excel original ni
los SQL históricos. Los detalles de las pruebas se registran en
[VALIDACION.md](VALIDACION.md). Las pruebas de interfaz usan IPC simulado; las de
invitación utilizan MariaDB real de ensayo y correo simulado. El envío efectivo
por Gmail queda pendiente de configurar una cuenta emisora y un destinatario
real. No se enviaron correos a terceros ni se modificó la base XAMPP del usuario.

## Archivos de esta entrega

```text
.env.example
README.md
database/instalacion_v1_8_1.sql
database/migracion_v1_8_1_invitaciones.sql
docs/CAMBIOS_1_8_1.md
docs/VALIDACION.md
package-lock.json
package.json
scripts/crear-admin.js
src/auth/invitations.js
src/auth/mailer.js
src/auth/passwords.js
src/auth/service.js
src/main.js
src/preload.js
src/render/js/modules/auth.js
src/render/views/sections/usuarios.html
src/render/views/shell.html
src/server/api.js
src/services/backend.js
tests/auth-security.test.js
tests/browser/workflow.test.js
tests/integration/auth-mariadb.test.js
```
