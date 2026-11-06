# Versión 1.6.0 — Menú, navegación, firmantes y filtros

El menú contiene exactamente Inicio, Configuración y Firmantes. Se conserva su
botón de expandir/contraer. Las pantallas del reporte permanecen disponibles por
el flujo y sus pasos clicables; los botones de avance y regreso se mantienen.
El paso actual conserva su indicador.

El selector de tema se trasladó a la sección Configuración. Se eliminó el
engranaje duplicado y el diálogo anterior. Guardar el tema regresa a la pantalla
que estaba abierta y conserva la preferencia local.

Firmantes tiene REALIZÓ:, REVISÓ:, APROBÓ: y RECIBE:, cada uno con nombre, puesto y
empresa. Guardar firmantes usa el guardado del reporte. Al abrirlo se recuperan
sus valores; la vista previa, la impresión y el Excel muestran los tres datos
en el bloque inferior. Las firmas de otro reporte no se copian a uno nuevo.

La fila sobre los encabezados permite combinar filtros de texto de todas las
columnas de datos, por coincidencia parcial sin distinguir mayúsculas. La columna
Mover es un control, no un dato, y no lleva filtro. Limpiar todos los filtros
restablece tanto estos campos como los selectores anteriores. Los filtros solo
cambian la visibilidad; no quitan filas del borrador, de los cálculos o del Excel.

## Base de datos: cambio requerido y autorizado

Se añaden doce columnas VARCHAR(200) NULL a reportes:
firmante_{realizo,reviso,aprobo,recibe}_{nombre,puesto,empresa}.
No se modifican columnas de cálculo ni mediciones.

- Instalaciones existentes: respaldar la base, seleccionarla en phpMyAdmin y
  ejecutar una sola vez database/migracion_v1_6_0_firmantes.sql antes de utilizar
  el nuevo guardado. No importar el esquema de instalación sobre datos existentes.
- Instalaciones nuevas: database/instalacion_v1_6_0.sql incluye las columnas y las
  tablas de borradores por reporte. Crea una base nueva y falla si ya existe.
- Los siete SQL originales quedan como archivo histórico sin alteraciones.

La migración no se ejecutó en XAMPP ni en una base real desde este entorno. El
arranque no ejecuta migraciones automáticamente.

## Alcance de cálculo

No se modificaron el motor, las fórmulas de espesores, corrosión, TVR, fechas,
PMPO, dictamen, auditoría ni la línea base de regresión. Los cambios en el
controlador de cálculo se limitan a ocultar filas y reiniciar filtros visuales.

## Validación

`INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate`: sintaxis y ensamblado
correctos, 60 pruebas Node y 13 pruebas de interfaz aprobadas, sin fallos ni
omisiones. La regresión conserva la comparación exacta de 256 casos × 2 modos
× 21 resultados. No se modificaron sus archivos de referencia.

Las pruebas de guardado y recuperación usan conexiones simuladas, no MySQL real.
Se comprobó la persistencia parametrizada de las doce columnas, la combinación
de tres filtros, la conservación de filas/resultados y el bloque de cuatro firmas
en vista previa y medios de impresión.

## Archivos de esta entrega

- `README.md`
- `database/instalacion_v1_6_0.sql`
- `database/migracion_v1_6_0_firmantes.sql`
- `docs/CAMBIOS_1_6_0.md`
- `docs/EXPORTACION_EXCEL_PDF.md`
- `docs/SEGURIDAD_DATOS.md`
- `package-lock.json`
- `package.json`
- `scripts/build-view.js`
- `src/database/index.js`
- `src/render/css/forms.css`
- `src/render/js/manifest.json`
- `src/render/js/modules/calculos.b313.js`
- `src/render/js/modules/core.js`
- `src/render/js/modules/report-controls.js`
- `src/render/js/modules/report-export.js`
- `src/render/js/modules/settings.js`
- `src/render/js/modules/template-header.js`
- `src/render/js/modules/template-preview.js`
- `src/render/views/sections/configuracion.html`
- `src/render/views/sections/firmantes.html`
- `src/render/views/sections/preview.html`
- `src/render/views/shell.html`
- `tests/browser/workflow.test.js`
- `tests/database-guards.test.js`
