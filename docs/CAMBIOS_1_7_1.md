# Versión 1.7.1 — Filtros en encabezados como en Excel

Se sustituyen los selectores superiores de material y dictamen y la fila de
campos «Filtrar…» por botones de filtro en los encabezados de datos. La misma
interacción está disponible en **Elementos** (paso 2) y **Elementos y resultados**.
Las columnas de acciones no llevan filtro.

Cada botón abre un desplegable con búsqueda parcial sin distinguir mayúsculas,
valores únicos de la columna, casillas para seleccionar varios y opción para
celdas vacías. «Seleccionar todos los resultados» actúa sobre los valores que
coinciden con la búsqueda. «Aplicar» confirma y «Cancelar» o Escape descartan los
cambios del desplegable. Se puede borrar solo el filtro de esa columna o todos
los filtros mediante el botón junto a las acciones de la tabla.

Las columnas activas muestran un embudo marcado. Todos los filtros se combinan
con AND; las opciones de cada columna respetan los filtros de las otras columnas.
Los contadores muestran filas visibles y totales. Los desplegables se posicionan
fuera del contenedor desplazable para evitar recortes, usan los colores del tema
y permiten apertura por teclado, búsqueda con Enter y cierre con Escape.
Enter en el paso 2 salta las filas ocultas.

Los filtros solo controlan la visibilidad; no modifican ni ordenan datos. Las
filas ocultas continúan incluidas en guardado, borradores, cálculos y Excel. El
orden numérico automático de cálculos se conserva. Los filtros se reinician al
abrir otro reporte o crear uno nuevo y no se guardan como datos del reporte.

No se modifican fórmulas, motor de dominio, auditoría, referencia de regresión,
plantilla Excel, consultas de persistencia ni base de datos. **No hay migración
nueva**: una instalación que ya usa 1.7.0 solo necesita actualizar los archivos,
ejecutar `npm ci` y arrancar con `npm start`.

El módulo compartido es `src/render/js/modules/column-filters.js`; sus estilos
están en `src/render/css/column-filters.css`. Se retira la implementación de los
filtros anteriores en lugar de conservar controles duplicados. La validación se
documenta en `docs/VALIDACION.md`.

## Archivos de esta entrega

- `README.md`
- `docs/CAMBIOS_1_7_1.md`
- `docs/VALIDACION.md`
- `package-lock.json`
- `package.json`
- `src/render/css/b313.css`
- `src/render/css/column-filters.css`
- `src/render/css/forms.css`
- `src/render/css/styles.css`
- `src/render/js/manifest.json`
- `src/render/js/modules/calculos.b313.js`
- `src/render/js/modules/catalogo.js`
- `src/render/js/modules/column-filters.js`
- `src/render/js/modules/report-controls.js`
- `src/render/views/sections/b313.html`
- `src/render/views/sections/catalogo.html`
- `src/render/views/shell.html`
- `tests/browser/workflow.test.js`
- `tests/calculation-ordering.test.js`
