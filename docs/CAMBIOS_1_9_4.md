# INIMEC 1.9.4 — Prefijo fijo y tres valores globales

## Alcance

Se conserva Electron, JavaScript/HTML/CSS, IPC/API autenticado, MariaDB y la
plantilla XLSX original. No hay dependencias nuevas, migración SQL ni cambios en
fórmulas, tablas normativas o línea base de regresión.

## Valores globales

Debajo de Datos generales para el cálculo aparecen, en orden: Nivel (texto),
Espesor anterior (in), y Técnica con la que se encontró el tm (ME/HR). Los reportes
nuevos comienzan con nivel vacío, espesor NE y técnica ME.

Cada cambio actualiza inmediatamente las filas que heredan ese campo, recalcula
y programa el guardado habitual. Cada campo puede tener una excepción por fila;
incluso una edición vacía es una excepción explícita. «Manual · Usar global» la
identifica y permite restablecer la herencia de ese campo. Los cálculos, vista
previa y exportación reciben los valores efectivos.

Los tres valores y las marcas manualNivel, manualPrevious y manualTechnique se
guardan en el JSON existente de reporte_b313_borradores. Se conservan al abrir,
eliminar/deshacer y exportar. Los datos de filas antiguas se tratan como manuales
para no sustituirlos por los nuevos valores iniciales. Los ámbitos por nivel de
1.9.3 se recuperan como excepciones de sus filas; una técnica antigua distinta a
ME/HR sigue visible como valor guardado hasta que el usuario la cambie.

## Números de elemento

- No. mantiene E- anclado: el cursor y la captura trabajan después del prefijo.
  Retroceso, Suprimir y reemplazar la selección conservan E-. Al enfocar se
  selecciona la parte numérica para facilitar el reemplazo.
- Se aceptan 12, E-12, e-12 y prefijos repetidos, normalizando a un solo E-.
  Se recortan espacios exteriores y se conservan ceros a la izquierda.
- Pegar listas separadas por saltos de línea, tabulaciones o comas llena la
  columna hacia abajo y crea filas si hace falta. El pegado de tablas con otras
  columnas conserva su funcionamiento y normaliza el número de cada fila.
- Los números nuevos/editados requieren dígitos: enteros no negativos de hasta
  48 caracteres, sin letras, signos ni decimales. Un número vacío o inválido se
  señala debajo de la celda y no se guarda ni se exporta. Una fila de catálogo
  completamente vacía sigue siendo un espacio de captura, no un elemento nuevo.
- **Duplicados:** el catálogo conserva su prohibición por reporte: 12, E-12 y
  E-012 son equivalentes. La tabla de cálculos conserva su comportamiento
  existente para filas repetidas del mismo elemento; no se eliminan mediciones.
- «Aplicar prefijo E- a todos los elementos» sigue siendo una preferencia de
  este equipo en inimec_settings, inicialmente apagada. Al encenderla normaliza
  los números existentes del reporte abierto, incluidos los de cálculos. Los
  números incompatibles o colisiones del catálogo requieren corrección previa.
- Con el interruptor apagado, el número histórico sin editar se conserva en el
  guardado aunque se muestre/exporte con E-. Editarlo exige el nuevo formato.
  Encendido prepara la normalización al cargar y la persiste al guardar, sin
  ejecutar una migración masiva sobre otros reportes. Cargar no escribe en SQL.
  Los códigos históricos no numéricos se conservan mientras no se editen.
- Catálogo, cálculos, tabla de inspección, vista previa y Excel muestran un solo
  prefijo. La exportación no modifica los datos originales ni la plantilla.

## Actualización y validación

Sobre 1.9.3: actualizar el código, ejecutar `npm ci` y `npm start`; actualizar
la API si se utiliza. **No importar SQL adicional.** No se accedió a la base de
producción durante esta tarea.

`INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate` comprueba sintaxis,
ensamblado de vistas: 119 pruebas de lógica y 40 de interfaz aprobadas. También
se verificó el pegado de tablas completas y el rechazo de números inválidos. Incluye regresión
numérica sin cambiar la línea base, pegado masivo, prefijo anclado, validación,
compatibilidad histórica, valores efectivos, excepciones, guardado/reapertura,
permisos y Excel. La interfaz utiliza IPC simulado: estos ensayos no equivalen a
una prueba integral de persistencia con MariaDB real.

## Archivos modificados o creados

- `README.md`
- `docs/CAMBIOS_1_9_4.md`
- `package-lock.json`
- `package.json`
- `src/export/excel-template.js`
- `src/render/js/domain/element-inputs.js`
- `src/render/js/manifest.json`
- `src/render/js/modules/auth.js`
- `src/render/js/modules/calculos.b313.js`
- `src/render/js/modules/catalog-numbering.js`
- `src/render/js/modules/catalogo.js`
- `src/render/js/modules/core.js`
- `src/render/js/modules/element-number-field.js`
- `src/render/js/modules/grid-navigation.js`
- `src/render/js/modules/level-values.js`
- `src/render/js/modules/report-export.js`
- `src/render/js/modules/template-preview.js`
- `src/render/views/sections/ayuda.html`
- `src/render/views/sections/b313.html`
- `src/render/views/shell.html`
- `tests/browser/workflow.test.js`
- `tests/element-inputs.test.js`
- `tests/excel-template.test.js`
- `tests/template-preview.test.js`
