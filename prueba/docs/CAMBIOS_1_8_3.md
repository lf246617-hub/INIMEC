# Versión 1.8.3 — Usuarios, presencia y eliminación

## Corrección de la invitación

Al editar una cuenta, el formulario asignaba su ID a un input oculto. En ese tipo
de input, cambiar value también cambia el valor que restaura form.reset(); por eso
Nuevo / cancelar podía conservar el ID anterior. Una invitación nueva se trataba
entonces como reenvío y recibía «Solo puedes reenviar invitaciones a cuentas
pendientes de activación».

La selección se guarda ahora en una variable que se limpia explícitamente, sin
input oculto. Hay un solo botón de envío: **Enviar invitación por correo** para
una persona nueva y **Guardar cambios** durante una edición. El backend separa
crear, reenviar y recuperar acceso. Una creación con ID se rechaza para impedir
que el formulario modifique o reenvíe la invitación de otra cuenta.

Se conserva la unicidad del usuario y del correo por persona. Para invitar a otra
persona se necesita su propio correo; no puede reutilizar el correo de un ADMIN
que ya tiene cuenta.

## Formulario y recuperación

Se muestran únicamente nombre completo, usuario, correo electrónico y rol.
Se retiraron **Estado**, **Contraseña temporal** y el formulario de asignación de
contraseña temporal. Editar los datos conserva el estado de habilitación existente.
Las cuentas nuevas se dan de alta mediante invitación y el destinatario elige su
contraseña de 8–12 caracteres.

En una cuenta pendiente aparece **Reenviar invitación**. En una cuenta ya creada
aparece **Restablecer acceso por correo**: envía usuario y código de un solo uso,
válido durante 24 horas. Desde el login se utiliza **Activar o recuperar con código**.
Enviar el código no bloquea la contraseña ni las sesiones actuales, incluso si
falla SMTP. Al confirmarlo se cambia la contraseña, se revocan las sesiones previas
y se elimina el bloqueo por intentos fallidos. No hay registro público.

Se mantiene la compatibilidad de las cuentas antiguas que todavía necesitan
cambiar una contraseña temporal; la nueva pantalla de administración no la solicita.

## Sesiones simultáneas

La columna **Sesión** muestra **En línea**, el número de sesiones en línea si hay
más de una, **Sin sesión en línea** o **Pendiente de activación**.
Solo ADMIN accede a esta información. La tabla se consulta cada 15 segundos
mientras está abierta, sin reemplazar los datos del formulario que se está editando.
Si falla la consulta, la presencia se marca como **Sin comprobar**.

El backend cuenta únicamente sesiones no revocadas, no vencidas, dentro del
límite de inactividad y con comunicación en los últimos 60 segundos. Cerrar sesión
se refleja en la siguiente consulta. Cerrar la ventana sin logout o perder la red
puede tardar hasta unos 75 segundos en reflejarse por el margen de presencia y la
actualización de la tabla. La sesión persistente puede seguir siendo válida para
reabrir la aplicación aunque el equipo ya no figure en línea.

El sondeo actualiza solo presencia_ms: **no** renueva actividad_ms ni expira_ms.
Se conservan el límite de inactividad de 30 minutos y el máximo de 8 horas.

## Eliminar usuarios

ADMIN dispone de **Eliminar**, con confirmación que identifica la cuenta. La
operación elimina el acceso de usuarios y, mediante las claves foráneas existentes,
sus sesiones e invitaciones. Los tokens y códigos anteriores dejan de funcionar.
Se registra el evento de eliminación. Se impide eliminar la cuenta propia o dejar
el sistema sin un administrador activo; las restricciones se aplican en el backend.

Se conservan personal, los reportes y las referencias históricas. Si después se
vuelve a invitar a esa misma persona con su correo, se reutiliza su registro de
personal y se crea un acceso nuevo, sin restaurar tokens ni códigos anteriores.
No se ejecutó ninguna eliminación en la base del usuario durante el desarrollo.

## Actualizar desde 1.8.1 / 1.8.2

1. Respaldar la base y probar primero una copia.
2. Importar **una sola vez** `database/migracion_v1_8_3_presencia.sql` en esa base.
   Solo añade la columna presencia_ms a auth_sesiones. No altera reportes,
   mediciones, resultados ni contraseñas.
3. Actualizar el código y conservar `.env`, incluyendo la configuración Gmail.
4. Ejecutar desde la carpeta con package.json, con Node 24:

```powershell
npm ci
npm start
```

No volver a ejecutar crear-admin ni importar instalacion_v1_8_3.sql sobre una
base existente. Ese esquema completo es exclusivamente para instalaciones nuevas.
El programa no ejecuta migraciones automáticamente. En modo API hay que actualizar
servidor y clientes; la migración se aplica una vez a la base compartida.

## Conservación y pruebas

Las fórmulas, referencias de cálculo y plantilla Excel original permanecen
intactas. Los resultados y límites de las pruebas se registran en
[VALIDACION.md](VALIDACION.md). La integración usa una instancia MariaDB de ensayo;
los correos de prueba están simulados, sin enviar mensajes a terceros.

## Archivos de esta entrega

```text
README.md
database/instalacion_v1_8_3.sql
database/migracion_v1_8_3_presencia.sql
docs/CAMBIOS_1_8_3.md
docs/VALIDACION.md
package-lock.json
package.json
src/auth/invitations.js
src/auth/mailer.js
src/auth/service.js
src/main.js
src/preload.js
src/render/css/auth.css
src/render/js/modules/auth.js
src/render/views/sections/usuarios.html
src/render/views/shell.html
src/services/backend.js
tests/browser/workflow.test.js
tests/integration/auth-mariadb.test.js
```
