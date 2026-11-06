# Versión 1.8.4 — Acceso, perfil, navegación y permisos de Lector

## Acceso y perfil

Los campos de contraseña incluyen un ojo de contorno para mostrar u ocultar su
contenido. Los errores de credenciales aparecen debajo de los inputs, como texto
en línea. El acceso ofrece Iniciar sesión, Activar con código y el enlace
tipográfico Olvidé mi contraseña.

Olvidé mi contraseña admite usuario o correo. Reutiliza el servicio SMTP y las
invitaciones existentes: envía usuario y código al correo registrado, con vigencia
de 24 horas y un solo uso. La solicitud no cambia la contraseña ni cierra sesiones;
confirmar el código con la nueva contraseña sí revoca las sesiones anteriores.
Hay un intervalo de cinco minutos entre solicitudes por identificador y una
respuesta uniforme para cuentas inexistentes, desactivadas o fallos de envío.
No permite indicar un correo de destino diferente ni registrar cuentas públicas.
Si no llega el correo, revisar spam y ejecutar `npm run probar-correo` en el
servidor/equipo que tenga configurado SMTP.

El menú del usuario muestra únicamente Configuración del perfil y Cerrar sesión.
El perfil reúne los datos de la cuenta, Cambiar contraseña y Sesiones. Cerrar
sesión requiere confirmar en un diálogo; Cancelar conserva la sesión actual.

## Navegación y ajustes

Los menús de módulos y de usuario se cierran al pulsar fuera o salir con el cursor.
La navegación incorpora iconos y Configuración queda al pie. El tema y la prueba
administrativa de conexión permanecen en Configuración; se retira el selector de
tema duplicado del login, que conserva el tema elegido. Se elimina el indicador
de conexión de Inicio y del pie del menú.

## Permisos y autoría

| Operación | ADMIN / CAPTURISTA | Lector (`LECTURA`) |
| --- | --- | --- |
| Consultar y previsualizar reportes | Permitido | Permitido |
| Crear y generar reportes nuevos | Permitido | Permitido |
| Guardar, modificar o eliminar reportes | Permitido | Solo propios |
| Generar Excel de un reporte guardado | Permitido | Solo propios |
| Agregar firmantes | Permitido | Permitido |
| Modificar o eliminar firmantes existentes | Permitido | Restringido |
| Administrar usuarios y probar conexión | Solo ADMIN | Restringido |

La autoría se toma de la sesión en el backend, no del rol o ID enviado por la
interfaz. Se conserva al editar y no se permite reasignarla mediante el guardado.
Los permisos también se comprueban al guardar elementos, catálogos del reporte,
borradores y promedios, eliminar reportes y exportar/abrir el Excel generado.

Los reportes históricos no tienen un autor de usuario verificable: quedan con
autor nulo y son de solo visualización para Lector. ADMIN y CAPTURISTA conservan
su acceso. No se inventa una asignación a partir de `creado_por`, que referencia
personal y puede reutilizarse al volver a dar acceso a una persona. El ID del
autor permanece en el reporte aunque se elimine su cuenta.

## Actualizar una instalación 1.8.3

1. Respaldar la base y verificar primero una copia de ensayo.
2. En phpMyAdmin, seleccionar la base correspondiente e importar **una vez**
   `database/migracion_v1_8_4_autor_reporte.sql`. Añade únicamente
   `reportes.autor_usuario_id`, nullable. No borra ni reasigna datos históricos.
3. Actualizar el código, conservar `.env` y ejecutar desde la carpeta que contiene
   `package.json`:

```powershell
npm ci
npm start
```

No repetir `crear-admin`. `instalacion_v1_8_4.sql` es exclusivamente para bases
nuevas; no importarlo sobre una base existente. Si se usa la API centralizada,
actualizar servidor y clientes y aplicar la migración una vez en la base común.
La aplicación no ejecuta migraciones automáticamente. No se ha conectado ni
modificado la base del usuario durante esta entrega.

## Conservación y validación

No se alteran arquitectura base, dependencias, fórmulas, referencias de regresión
ni la plantilla Excel. Los resultados de sintaxis, regresión, interfaz y MariaDB
de ensayo se documentan en [VALIDACION.md](VALIDACION.md). El envío SMTP de las
pruebas es simulado; no acredita entrega a una cuenta Gmail real.

## Archivos de la entrega

```text
README.md
database/instalacion_v1_8_4.sql
database/migracion_v1_8_4_autor_reporte.sql
docs/CAMBIOS_1_8_4.md
docs/SEGURIDAD_DATOS.md
docs/VALIDACION.md
package-lock.json
package.json
scripts/build-view.js
src/auth/invitations.js
src/database/index.js
src/ipc/export-handlers.js
src/main.js
src/preload.js
src/render/css/auth.css
src/render/css/layout.css
src/render/js/modules/auth.js
src/render/js/modules/core.js
src/render/js/modules/report-controls.js
src/render/js/modules/report-export.js
src/render/views/sections/inicio.html
src/render/views/sections/perfil.html
src/render/views/shell.html
src/server/api.js
src/services/backend.js
tests/auth-security.test.js
tests/browser/workflow.test.js
tests/export-handlers.test.js
tests/integration/auth-mariadb.test.js
tests/report-permissions.test.js
```
