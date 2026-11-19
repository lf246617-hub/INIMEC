# Protección de la base de datos

## Actualización sin login

Esta actualización no ejecuta SQL ni cambia el esquema. Las tablas de usuarios,
personal, sesiones y accesos se conservan, aunque la aplicación ya no las usa
para autenticar. Los reportes existentes conservan `autor_usuario_id` y
`creado_por`; los nuevos usan `NULL`, permitido por el esquema actual. No se
crea una cuenta ficticia ni se borran configuraciones locales. Todos los reportes
disponibles pueden editarse desde la aplicación sin cuentas. La API también
funciona sin tokens; mantenerla en una red de confianza con acceso restringido.
No se ha conectado a MariaDB real durante esta tarea. Las referencias siguientes
a sesiones y permisos documentan versiones anteriores.

No se ha conectado ni modificado la base de datos del usuario. La validación
1.8.0 utilizó una instancia MariaDB aislada de ensayo. Los siete archivos
SQL originales de `database/` se conservan byte por byte respecto del ZIP recibido. Sus hashes
están en `sql-original-sha256.json` para poder comprobarlo.

## Cambio en el código de acceso a datos

Las funciones de comprobación de catálogo y espacio de trabajo por reporte del
código original ejecutaban `CREATE TABLE IF NOT EXISTS` y `ALTER TABLE` durante
consultas ordinarias. En esta versión se sustituyen exclusivamente por
`SELECT … LIMIT 0`: comprueban tablas y columnas sin cambiar el esquema. Si falta
una tabla, columna o base, se devuelve `INIMEC_SCHEMA_REQUIRED`. Los fallos de
conexión o permisos conservan su diagnóstico original y la comprobación puede
reintentarse tras corregirlos.

Las consultas normales de guardado siguen escribiendo los datos que el usuario
edita. Esta protección evita migraciones automáticas; no convierte la aplicación
en una herramienta de solo lectura. Las migraciones explícitas de 1.6.0 y 1.7.0
se describen abajo; no se renombraron las tablas ni las columnas existentes.

## Antes de conectar una base existente

1. Obtener un respaldo verificable y usar primero una copia de ensayo.
2. Configurar una cuenta MySQL con permisos de datos necesarios, sin `CREATE`,
   `ALTER` ni `DROP`, y registrar sus datos únicamente en `.env` local o variables
   del proceso. No usar la cuenta `root` en una instalación compartida.
3. Ejecutar la aplicación contra la copia y comprobar apertura, guardado y
   reapertura de un reporte, catálogo y cálculos.
4. Si aparece `INIMEC_SCHEMA_REQUIRED`, detener el flujo afectado y revisar qué
   tabla/columna falta con la persona responsable de la base. Cualquier cambio
   debe notificarse y revisarse antes de ejecutarlo.

`database/reportes_b31_3.sql` es una inicialización histórica **destructiva**:
contiene `DROP DATABASE IF EXISTS reportes_b31_3` y datos demostrativos. No forma
parte de `npm ci`, `npm start`, las pruebas ni las instrucciones de arranque del
entorno. No ejecutarlo sobre una base que se quiera conservar.

Los otros SQL históricos también cambian esquema o catálogos. Se conservan como
referencia, no se aplican automáticamente y no deben ejecutarse en bloque.
En particular, las versiones anteriores creaban dos tablas por reporte que
pueden no existir en instalaciones antiguas. La decisión de migrarlas queda
pendiente de una revisión de la base concreta.

## Credenciales

`.env`, respaldos y registros locales se excluyen de Git. `.env.example` contiene
solo valores de ejemplo. No introducir contraseñas en código, documentación,
capturas ni pruebas. Las pruebas automáticas del renderer usan una API en memoria
que está únicamente en `tests/`; no se activa en la aplicación de escritorio.

## Columnas de firmantes autorizadas en 1.6.0

La migración nueva añade doce columnas opcionales a reportes. Está preparada,
pero no fue ejecutada sobre una base real. El esquema actualizado para nuevas
instalaciones se conserva en instalacion_v1_6_0.sql, separado de los siete SQL
históricos. Consulta [instrucciones y alcance](CAMBIOS_1_6_0.md).

## Catálogo y años autorizados en 1.7.0

Se prepara `migracion_v1_7_0_catalogo_firmantes_anios.sql` para instalaciones que
ya tengan 1.6.0. Añade `firmantes_catalogo`, `reporte_elemento_anios` y cuatro IDs
opcionales en `reportes`. Migra los firmantes antiguos al catálogo sin eliminar
sus nombres, puestos ni empresas del reporte. Eliminar una persona desde la
aplicación la desactiva para nuevas selecciones y conserva los reportes previos.

Los años por fila se guardan junto con el borrador en una transacción. El esquema
para instalaciones nuevas es `instalacion_v1_7_0.sql`. No se ejecutó ninguna de
estas migraciones sobre una base real. Véanse los pasos en [Cambios 1.7.0](CAMBIOS_1_7_0.md).

## Autenticación 1.8.0

`migracion_v1_8_0_autenticacion.sql` amplía usuarios y agrega tablas de sesiones,
intentos y accesos. Reutiliza personal y conserva reportes y datos existentes.
Se probó únicamente en una instancia MariaDB aislada, creada para estas pruebas;
no se conectó ni migró la base del usuario. El esquema para instalaciones nuevas
es `instalacion_v1_8_0.sql`. Consultar [Cambios 1.8.0](CAMBIOS_1_8_0.md) antes de
actualizar una instalación existente.

Los tokens se guardan cifrados por el SO y solo su hash se almacena en MariaDB.
La aplicación deja de escribir borradores nuevos en localStorage; al cerrar
sesión elimina los borradores locales heredados y limpia la memoria del renderer.
La lectura de borradores anteriores queda disponible solo después de autenticarse.
Para empresa, usar la API centralizada: las contraseñas de conexión MariaDB no se
empaquetan ni se distribuyen a los clientes Windows.


## Autoría y permisos 1.8.4

La migración `migracion_v1_8_4_autor_reporte.sql` añade únicamente
`reportes.autor_usuario_id` nullable. El backend asigna el usuario de la sesión al
crear un reporte y conserva la autoría al modificarlo. Lector solo escribe en sus
propios reportes; la comprobación abarca todos los endpoints de escritura y
exportación. Los reportes anteriores sin autor permanecen consultables, sin
asignación automática. No se aplica ningún cambio sobre la base existente durante
el desarrollo. Consultar [actualización 1.8.4](CAMBIOS_1_8_4.md).
