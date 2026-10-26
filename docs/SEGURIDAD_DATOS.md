# Protección de la base de datos

Esta entrega no conecta ni modifica una base de datos real. Los siete archivos
`database/*.sql` se conservan byte por byte respecto del ZIP recibido. Sus hashes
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
en una herramienta de solo lectura. No se cambiaron los nombres de tablas,
columnas, formatos de borrador ni el esquema de datos.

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
