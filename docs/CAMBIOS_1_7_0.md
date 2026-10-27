# Versión 1.7.0 — Catálogo global, años por elemento y orden numérico

## Interfaz y reportes

- Firmantes administra un catálogo global: agregar, editar y eliminar personas,
  con nombre, puesto, empresa y uno de los cuatro roles. Puede haber varias
  personas por rol. El menú conserva Inicio, Configuración y Firmantes; el tema
  sigue en Configuración, sin engranaje duplicado.
- Debajo de Elementos y resultados hay cuatro selectores, uno por rol y con una
  sola selección. El nuevo paso aparece en la barra clicable de cinco pasos.
  La selección se guarda por reporte y se recupera al abrirlo.
- Las firmas conservan una copia histórica del nombre, puesto y empresa; editar
  o eliminar una persona del catálogo no altera reportes guardados. La eliminación
  desactiva a la persona para nuevas selecciones. Una selección histórica sigue
  visible en su reporte aunque ya no esté disponible en el catálogo.
- Vista previa, impresión y Excel muestran los cuatro bloques de firma; los roles
  sin selección conservan la etiqueta y sus líneas vacías.
- Datos generales y Completar datos de la plantilla muestran solamente los 16
  campos solicitados, con las etiquetas y el orden indicados. Los datos ocultos
  de reportes anteriores se conservan al guardar; no se borran columnas.
- HOJA / DE queda sin valores en todas las páginas. La división de 15 elementos
  por hoja sigue activa y la plantilla original permanece intacta.
- Se mantienen los filtros por columna: coincidencia parcial sin distinguir
  mayúsculas, combinación de todos los filtros activos y botón para limpiarlos.
  Solo ocultan filas; guardado, cálculo, auditoría y exportación incluyen todas.
- El orden es numérico ascendente, tanto al agregar como al renumerar elementos.
  E-4 se inserta entre E-3 y E-5 y E-10 va después de E-9. Los números repetidos
  conservan su orden relativo y las filas sin número quedan al final.

## Años y compatibilidad de cálculo

Las columnas editables Año de inspección previa y Año de construcción se guardan
por fila. Una celda vacía usa su valor general; una celda con valor tiene prioridad.
Editar cualquiera de esos años recalcula solo la fila afectada en tiempo real.
Las otras filas conservan sus resultados y se actualiza el resumen con ellos.

No se modifican fórmulas, motor de dominio, reglas de dictamen, auditoría ni la
línea base de regresión. El controlador cambia la selección de entradas vacías,
la reutilización de resultados de otras filas y el orden visual. Las pruebas
comparan el resultado parcial con el cálculo completo.

**Fuentes conservadas fuera de los 16 campos:** año general de inspección previa,
fecha de última inspección y factores E, W e Y siguen disponibles en Datos
generales para el cálculo. La presión conserva su conversión a PSI sin redondear
la entrada del motor; la temperatura conserva su conversión a °F. Servicio y otros
campos heredados permanecen en sus fuentes de datos aunque no se muestren en el
formulario inicial. El año general de construcción sigue sincronizado.

## Base de datos: migración requerida

Los cambios están preparados y **no se ejecutaron sobre XAMPP ni una base real**.

1. Respaldar la base y comprobar primero una copia de ensayo.
2. Si aún no está instalada 1.6.0, aplicar una vez
   `database/migracion_v1_6_0_firmantes.sql` sobre la base seleccionada.
3. Sobre esa misma base aplicar una vez
   `database/migracion_v1_7_0_catalogo_firmantes_anios.sql`.
4. Abrir un reporte anterior, comprobar sus datos y firmas, guardar una copia de
   ensayo, cerrarla y volver a abrirla. Comprobar también un reporte nuevo y Excel.

La migración agrega:

- `firmantes_catalogo`: personas, rol y estado activo, común a todos los reportes.
- Cuatro columnas opcionales `firmante_{realizo,reviso,aprobo,recibe}_id` en
  `reportes`, con claves foráneas. Las doce columnas anteriores conservan la firma
  histórica. Los firmantes anteriores se incorporan al catálogo por rol y se
  vinculan a sus reportes, sin reemplazar sus datos históricos.
- `reporte_elemento_anios`: reporte, posición de fila, número de elemento,
  `anio_inspeccion_previa` y `anio_construccion`. Un valor vacío se guarda como NULL.

El JSON de borrador existente sigue siendo la fuente de recuperación. Se guarda
en una misma transacción que los años normalizados, con bloqueo del reporte para
evitar mezclar guardados simultáneos. Los borradores anteriores se recuperan sin
reescribirlos durante la migración; sus años se normalizan al guardarlos después.

Para instalaciones nuevas usar únicamente `database/instalacion_v1_7_0.sql` en
una base nueva. Incluye los cambios anteriores y falla si la base ya existe.
No importar este esquema sobre una instalación existente ni ejecutar los SQL
históricos en bloque. El arranque de la aplicación no ejecuta migraciones.

Después de actualizar los archivos, ejecutar `npm ci` y `npm start` desde la
carpeta con `package.json`. No se requiere ninguna herramienta nueva.

## Validación

La entrega se verifica con `npm run validate`: sintaxis, ensamblado, regresión
de cálculo sin cambiar su referencia, pruebas de exportación y pruebas de UI.
Los detalles y resultados finales se registran en `docs/VALIDACION.md`.
Las pruebas de persistencia usan conexiones simuladas; queda pendiente comprobar
la migración y la recuperación contra MySQL/XAMPP real y Electron en Windows.

## Archivos de esta entrega

- `README.md`
- `database/instalacion_v1_7_0.sql`
- `database/migracion_v1_7_0_catalogo_firmantes_anios.sql`
- `docs/ARQUITECTURA.md`
- `docs/CAMBIOS_1_7_0.md`
- `docs/EXPORTACION_EXCEL_PDF.md`
- `docs/SEGURIDAD_DATOS.md`
- `docs/VALIDACION.md`
- `package-lock.json`
- `package.json`
- `src/database/index.js`
- `src/export/template-map.js`
- `src/ipc/report-handlers.js`
- `src/preload.js`
- `src/render/css/forms.css`
- `src/render/js/data/excel-template-preview.js`
- `src/render/js/data/template-header-fields.js`
- `src/render/js/modules/calculos.b313.js`
- `src/render/js/modules/core.js`
- `src/render/js/modules/grid-navigation.js`
- `src/render/js/modules/report-controls.js`
- `src/render/js/modules/template-header.js`
- `src/render/views/sections/b313.html`
- `src/render/views/sections/catalogo.html`
- `src/render/views/sections/firmantes.html`
- `src/render/views/sections/generales.html`
- `src/render/views/sections/preview.html`
- `src/render/views/shell.html`
- `tests/browser/workflow.test.js`
- `tests/database-guards.test.js`
- `tests/excel-template.test.js`
