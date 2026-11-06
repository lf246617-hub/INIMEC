# Versión 1.8.0 — Acceso, usuarios y sesiones

## Actualizar una instalación existente

1. Respaldar `reportes_b31_3` y comprobar primero una copia de ensayo.
2. Completar previamente las migraciones de 1.6.0 y 1.7.0 si no están instaladas.
3. Seleccionar la base en phpMyAdmin y ejecutar **una sola vez**
   `database/migracion_v1_8_0_autenticacion.sql`. No importar el esquema de
   instalación sobre una base existente. No ejecutar todos los SQL en bloque.
4. Descargar el código actualizado y abrir CMD o PowerShell en la carpeta con
   `package.json`. Mantener el `.env` local con la conexión de esa instalación.
5. Ejecutar:

```powershell
npm ci
npm run install:electron
npm run crear-admin
npm start
```

`crear-admin` solicita nombre completo, usuario, correo y contraseña con
confirmación. La contraseña no se muestra ni se pasa como argumento de consola.
Debe tener entre 12 y 128 caracteres. No hay cuentas ni contraseñas predeterminadas.
El bloqueo transaccional de `auth_config` impide crear otro administrador con el
comando tras completar la inicialización, incluso entre equipos. Los siguientes
usuarios y administradores se registran desde **Usuarios**, con una sesión ADMIN.
El comando requiere Node 24 y acceso a MariaDB; en modo empresarial se ejecuta en
el servidor, no desde los clientes Windows sin credenciales de base de datos.

Para una instalación **nueva**, `database/instalacion_v1_8_0.sql` crea el esquema
completo en una base nueva. Falla si esa base ya existe; no elimina ni reconstruye
una base existente. Ninguna migración se ejecuta al iniciar INIMEC.

## Cambios de base de datos

Se reutilizan `personal` (nombre y correo) y `usuarios` (usuario, hash, rol,
estado). Se agrega `ADMIN` al ENUM conservando los valores históricos y se agrega
`cambio_clave_obligatorio`. Los roles históricos ADMINISTRADOR se interpretan como
ADMIN; INSPECTOR y REVISOR tienen permisos de LECTURA hasta que un administrador
les asigne uno de los tres roles actuales. No se borran datos históricos.

Tablas nuevas: `auth_config` para inicialización única; `auth_sesiones` para
sesiones y revocación; `auth_accesos` para eventos de acceso; `auth_intentos` para
limitar intentos de contraseña. No se alteran mediciones, cálculos ni reportes.
Las contraseñas antiguas que no sean Argon2id requieren restablecimiento desde
Usuarios. La migración no intenta convertir ni adivinar contraseñas existentes.

La migración se comprobó en una base **aislada de ensayo MariaDB 11.8.6**, con un
reporte preexistente que conservó sus datos. No se ejecutó en XAMPP ni en el NAS
del usuario. Antes de producción debe comprobarse en una copia de esa instalación.

## Roles y uso

| Operación | ADMIN | CAPTURISTA | LECTURA |
| --- | --- | --- | --- |
| Consultar reportes, catálogos, cálculos y vista previa | Sí | Sí | Sí |
| Crear, modificar y guardar reportes y elementos | Sí | Sí | No |
| Mantener firmantes y generar Excel | Sí | Sí | No |
| Administrar usuarios, roles y contraseñas temporales | Sí | No | No |
| Probar conexión | Sí | No | No |
| Cambiar su contraseña, tema y cerrar su sesión | Sí | Sí | Sí |
| Revocar sesiones | Todas | Propias | Propias |

Usuarios permite registrar, editar, activar, desactivar y asignar roles. Una
contraseña temporal obliga a cambiarla antes de abrir módulos. Restablecer acceso
asigna otra contraseña temporal, elimina el bloqueo de intentos y revoca las
sesiones anteriores. La activación se realiza con el selector Estado. No hay
registro público y no se permite desactivar o degradar al último ADMIN activo.

El nombre y rol aparecen en el menú del usuario. Allí están Cambiar contraseña,
Sesiones y Cerrar sesión. La navegación, los filtros por encabezado, los temas y
los reportes conservan su flujo. LECTURA puede usar filtros y consultar; no envía
autoguardados ni puede escribir a través de IPC o de la API.

## Contraseñas y sesiones

- Argon2id con sal aleatoria de 16 bytes, memoria 19 MiB, dos iteraciones,
  paralelismo 1 y hash de 32 bytes (`hash-wasm`, sin módulos nativos).
- Token aleatorio de 32 bytes, independiente por sesión y equipo. MariaDB guarda
  únicamente SHA-256 del token. El proceso principal lo conserva; nunca se
  devuelve al renderer ni se guarda en localStorage.
- Persistencia cifrada con `safeStorage` de Electron (`session.enc` en userData;
  DPAPI en Windows). Si el SO no ofrece almacenamiento seguro, se avisa y la sesión
  solo vive en memoria. No se utiliza el backend Linux `basic_text`.
- Al reabrir se valida con el servidor y se rota el token, sin extender su duración
  máxima. Se usa el reloj de MariaDB. Por defecto: máximo 8 horas e inactividad
  30 minutos, configurables en el backend.
- Consultas, cálculos, autoguardados y temporizadores **no** renuevan actividad.
  Solo eventos de teclado o puntero del usuario notifican actividad. La interfaz
  verifica estado cada 15 segundos; cada operación protegida vuelve a validarlo.
- Cierre, cambio/restablecimiento de contraseña y desactivación revocan sesiones.
  El cambio de contraseña requiere autenticarse de nuevo. La consulta del rol y
  estado en cada operación aplica los cambios sin reinstalar el cliente.
- Logout limpia estado de pantalla y borradores locales, y no restaura sesión.
  Si el servidor está caído, se cierra localmente y se guarda una revocación
  pendiente cifrada para reintentar antes de reconectar. No puede confirmarse una
  revocación remota mientras no hay red; el aviso lo indica. El token remoto sigue
  sujeto a sus límites originales y no habilita acceso offline.
- Tras cinco fallos por usuario se bloquean intentos durante 15 minutos. La API
  aplica además un límite de peticiones de login por dirección de conexión.

La autorización se aplica mediante `services/backend.js` y `auth/service.js`.
Todos los handlers IPC verifican ventana, frame principal y ruta local; los
servicios verifican sesión y permisos con datos de MariaDB. Exportar también
revalida la sesión al volver del diálogo de guardado. Nunca se confía en un rol
ni en un identificador de usuario enviado por la interfaz para autorizar.

## MariaDB local y Synology

Consulta [Despliegue y comandos](DESPLIEGUE_1_8_0.md). El modo local usa `.env`
fuera del ejecutable. En una instalación empaquetada se lee
`%APPDATA%\reportes-b31-3\.env`. No se incluye `.env` en Builder.
Configuración → Probar conexión es exclusivo de ADMIN y muestra el resultado
sin revelar contraseñas.

Para empresa, se incorpora una API Node.js centralizada: clientes con
`INIMEC_API_URL=https://…`, MariaDB y sus credenciales exclusivamente en el
servidor. La API comparte sesiones y permisos entre equipos. No acepta HTTP desde
el cliente ni utiliza un respaldo local que omita autenticación. No se cambió
ninguna configuración del Synology ni se desplegó el servidor en el NAS.

## Marca y distribución

Se preparan `assets/branding/logo.png`, `icon.png`, `icon.ico` y
`report-logo.png`, y su generación proporcional mediante `npm run build:icons --
"ruta\logotipo.png"`. Se integran login, encabezado, menú, icono de ventana,
Builder/NSIS, acceso directo y copia de Excel. El Excel fuente se conserva intacto;
solo se sustituye la imagen de INIMEC en la copia, con relleno proporcional.

**Pendiente de recurso:** la imagen del último mensaje no estuvo disponible como
archivo descargable. Los recursos actuales proceden del PNG de INIMEC ya existente
extraído de la plantilla, sin rediseñarlo. Hace falta adjuntar el PNG original
para confirmar y aplicar exactamente la imagen oficial solicitada.

Builder está configurado para Windows x64 / NSIS, instalación por usuario, icono
de instalador/desinstalador y acceso directo. El entorno Linux no completó NSIS
por incompatibilidad del runtime Wine. La prueba nativa de persistencia Electron
está preparada, pero este host bloqueó el sandbox gráfico. El flujo **Instalador
Windows** de GitHub Actions ejecuta esa prueba y genera el instalador en Windows;
no se afirma un resultado remoto hasta comprobar esa ejecución.

## Conservación y pruebas

No se modificó el motor de cálculo ni su referencia: se conserva la equivalencia
exacta de espesores, corrosión, vida, fechas, PMPO y dictamen. Se preservan los
campos generales, esfuerzo por fila, orden, filtros, navegación y persistencia de
reportes. Se mantienen las 15 filas por hoja del Excel. El flujo actual sigue
exportando Excel; no se reactivó el PDF que estaba deshabilitado.

`docs/VALIDACION.md` recoge los resultados y límites de las pruebas. Las pruebas
de UI usan API simulada; las de `tests/integration/` sí se ejecutaron contra
MariaDB aislada. Las pruebas nativas Windows y la aplicación sobre una copia de
la base XAMPP/Synology son verificaciones distintas.

## Archivos de esta entrega

Inventario de archivos nuevos y modificados respecto de 1.7.1:

```text
.env.example
.github/workflows/quality.yml
.github/workflows/windows.yml
README.md
assets/branding/SOURCE.md
assets/branding/icon.ico
assets/branding/icon.png
assets/branding/logo.png
assets/branding/report-logo.png
database/instalacion_v1_8_0.sql
database/migracion_v1_8_0_autenticacion.sql
docs/ARQUITECTURA.md
docs/CAMBIOS_1_8_0.md
docs/DESPLIEGUE_1_8_0.md
docs/SEGURIDAD_DATOS.md
docs/VALIDACION.md
electron-builder.yml
package-lock.json
package.json
scripts/build-icons.js
scripts/build-view.js
scripts/crear-admin.js
scripts/test-electron-session.js
src/auth/passwords.js
src/auth/repository.js
src/auth/service.js
src/auth/session-client.js
src/auth/vault.js
src/config/db-config.js
src/export/excel-template.js
src/ipc/catalog-handlers.js
src/ipc/export-handlers.js
src/ipc/report-handlers.js
src/ipc/security.js
src/main.js
src/preload.js
src/render/css/auth.css
src/render/css/styles.css
src/render/js/manifest.json
src/render/js/modules/auth.js
src/render/js/modules/calculos.b313.js
src/render/js/modules/catalogo.js
src/render/js/modules/core.js
src/render/js/modules/template-preview.js
src/render/views/sections/configuracion.html
src/render/views/sections/usuarios.html
src/render/views/shell.html
src/server/api.js
src/services/backend.js
src/services/remote-backend.js
tests/auth-security.test.js
tests/browser/workflow.test.js
tests/electron/session-smoke.js
tests/excel-template.test.js
tests/export-handlers.test.js
tests/integration/auth-mariadb.test.js
```
