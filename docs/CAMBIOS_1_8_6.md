# Cambios 1.8.6

## Alcance

- Eliminada únicamente la carpeta `prueba/`, incluidos sus archivos generados locales.
  La aplicación principal conserva autenticación, permisos y arquitectura.
- Configuración: carpeta predeterminada de Excel elegida mediante diálogo nativo.
  Se guarda inmediatamente en `export-settings.json` dentro de userData, en el
  equipo cliente (también con API). Quitar carpeta vuelve al diálogo por exportación.
- Reporte final: Guardar Excel usa directamente esa carpeta y el número de reporte
  saneado como nombre `.xlsx`. Pide confirmación para reemplazar un archivo; cancelar
  conserva el anterior. Una carpeta inaccesible produce un error sin guardar en otro
  destino. Los permisos se verifican antes de generar y nuevamente antes de escribir.
- Firmantes: estrella activable en el formulario de alta/edición; guardar confirma
  el cambio. Un predeterminado por rol en el catálogo global. Desmarcar elimina la
  preferencia. Elegir otra persona sustituye el predeterminado del mismo rol, en
  una transacción; la base garantiza su unicidad. Borrar la persona retira su
  preferencia. ADMIN y CAPTURISTA pueden modificarlas; LECTURA conserva el permiso
  de agregar personas sin modificar preferencias globales de otros firmantes.
- Reportes nuevos: proponen los predeterminados al iniciar; se puede cambiar o
  vaciar la selección. Abrir reportes existentes conserva IDs y firmas históricas,
  incluso si estaban sin seleccionar o el catálogo cambió.
- Firmantes: búsqueda parcial por nombre, sin distinguir mayúsculas, y filtros por
  nombre, puesto, empresa, rol y predeterminado.
- Consultar reportes: filtros por número, UDC, cliente, obra, fecha y estado,
  combinados con la búsqueda existente. Limpiar todos borra también la búsqueda.
- Todos los filtros de encabezado usan icono de controles deslizantes, sin embudo.
  Se combinan mediante AND y solo ocultan filas; no modifican datos ni exportación.
- Ayuda documenta carpeta, confirmación de reemplazo, estrellas, permisos y filtros.

No se modifican fórmulas, criterios, plantilla Excel ni dependencias.

## Actualización de base existente

1. Respaldar la base y comprobar primero en una copia de ensayo.
2. Sobre una instalación 1.8.4 o 1.8.5, importar **una vez** en phpMyAdmin:
   `database/migracion_v1_8_6_firmantes_predeterminados.sql`.
   Si la base tiene otro nombre, ajustar el USE antes de importar.
3. El SQL agrega `firmantes_catalogo.predeterminado` (inicialmente 0), una columna
   generada `rol_predeterminado` y su índice único. No borra registros ni modifica
   firmas de reportes. No es necesario marcar ningún predeterminado para trabajar.
4. Actualizar archivos conservando `.env`, ejecutar `npm ci` y `npm start`.
   Con API centralizada, actualizar tanto servidor como clientes.

La migración se entrega preparada; no se ejecutó sobre la base del usuario.
Para una base **nueva**, usar `database/instalacion_v1_8_6.sql`; nunca importar el
esquema de instalación sobre una base con datos. No repetir crear-admin al actualizar.

## Comprobación

`npm run validate`: sintaxis, regresión original de cálculos, pruebas de permisos,
persistencia local de preferencias, exportación directa, cancelación/reemplazo,
transacción de firmantes e interfaz. La UI y el pool SQL son simulados; no acreditan
conexión o persistencia real en MariaDB. Los tests de preferencias y exportación
usan archivos temporales reales. La línea base del cálculo no se modifica.

Comprobar en el equipo de destino después de migrar: marcar y reemplazar estrella,
crear y reabrir reportes, probar filtros combinados y guardar Excel en una carpeta
con permisos de escritura. La preferencia de carpeta persiste al reabrir Electron.
