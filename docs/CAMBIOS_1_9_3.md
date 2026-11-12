# INIMEC 1.9.3 — Números de catálogo y valores globales por nivel

## Alcance

Se mantiene Electron con JavaScript clásico, HTML/CSS, IPC autenticado y MariaDB.
No hay dependencias nuevas, migración SQL ni cambios en las fórmulas, catálogos
normativos, plantilla Excel o línea base de regresión. El controlador de cálculo
resuelve los valores efectivos antes de pasarlos al motor numérico existente.

## Numeración

- En altas escribe solo los dígitos, por ejemplo 12. Al salir de la celda o guardar
  se muestra y guarda E-12. E-12 y e-12 se aceptan sin duplicar el prefijo.
  Se eliminan espacios exteriores y se conservan ceros a la izquierda.
- Se aceptan enteros no negativos escritos con dígitos, hasta 48 caracteres para
  respetar el límite de la columna existente. No se admiten decimales, signos,
  letras ni un prefijo vacío. Las filas completamente vacías siguen siendo
  espacios de captura y no crean elementos.
- No se permiten duplicados dentro de un reporte. 12, E-12 y E-012 identifican
  el mismo número; se señala el error debajo de ambas celdas. La comprobación se
  aplica también en el backend y cancela el guardado antes de insertar filas.
- «Aplicar prefijo E- a todos los elementos» es una preferencia de **este equipo**,
  almacenada junto al tema en `inimec_settings`. Comienza apagada y persiste entre
  aperturas. No depende de la sesión ni se distribuye entre equipos.
- Apagada, conserva números históricos sin editar, incluso códigos como T-1.
  Una edición del número debe cumplir el formato nuevo. Encendida, prepara la
  conversión de los números existentes al cargar. Abrir no escribe la conversión
  en la base: se conserva al guardar. Los reportes ajenos en modo de consulta
  mantienen sus números originales. Apagarla no elimina prefijos ya aplicados.
- Si la normalización masiva encuentra un código incompatible o una colisión,
  no modifica parcialmente el catálogo. Al intentar activarla se mantiene apagada
  y se indican las celdas que requieren corrección. Si ya estaba activa al cargar,
  el aviso indica que no se pudo aplicar a ese catálogo.
- Se actualizan los números correspondientes de las filas de cálculo abiertas,
  conservando datos y resultados. Si existen, se guarda también su borrador al
  guardar los cambios de numeración. No se aplican autocompletados de material o
  esfuerzo como consecuencia de renombrar. Volver al número anterior no deja
  remapeos pendientes que cambien el número otra vez.

## Valores globales

El bloque está inmediatamente debajo de Datos generales para el cálculo.
Incluye Técnica con la que se encontró el tm, Espesor anterior (in) y el ámbito:
Todos los niveles o un nivel presente en el reporte. El espesor mantiene el uso
existente de NE; no se introducen reglas nuevas de cálculo.

La prioridad es: **excepción de la fila → valor del nivel → valor para todos los
niveles**. Una edición por fila, incluido pegar un bloque, la marca como manual.
El botón «Manual · Usar global» restaura la herencia y recalcula. Una excepción
vacía sigue siendo explícita; no se sustituye silenciosamente. Cambiar el nivel
de una fila actualiza sus valores heredados y conserva las excepciones.

Las filas nuevas heredan. Los valores presentes en borradores antiguos se
consideran manuales para conservar sus resultados; pueden incorporarse a la
herencia con Usar global. Los valores por nivel y las marcas `manualTechnique`
y `manualPrevious` se guardan en el JSON existente del borrador de cada reporte.
Se recuperan al abrir, al deshacer una eliminación y al exportar. Reportes nuevos
empiezan con globales vacíos y no arrastran valores de otro reporte.

## Actualización y pruebas

Sobre 1.9.2, actualizar el código, ejecutar `npm ci` y `npm start`. Actualizar
la API si se utiliza una instalación centralizada. **No importar SQL nuevo.**
No se conectó ni se modificó la base del usuario durante este trabajo.

La validación usa `INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate` e
incluye sintaxis, ensamblado de vistas, regresión y pruebas de interfaz: **116
pruebas de lógica y 38 de interfaz aprobadas**. También se repitieron las 18
pruebas de numeración y consultas tras revisar la normalización de mayúsculas
en bases con collation que no distingue mayúsculas. Los casos
nuevos cubren normalización y errores, equivalencia numérica, conservación de
legados, preferencia persistente, conversión sin escrituras al cargar, renombrado
reversible, valores efectivos por nivel, excepciones vacías, restablecimiento,
guardado/reapertura, nuevas filas, exportación y permisos de solo lectura.
Las pruebas SQL usan conexiones simuladas y las de interfaz IPC simulado; no son
una prueba de persistencia integral contra una instalación MariaDB real.

## Archivos modificados o creados

- `README.md`
- `docs/CAMBIOS_1_9_3.md`
- `package-lock.json`
- `package.json`
- `src/database/index.js`
- `src/render/css/forms.css`
- `src/render/js/domain/element-inputs.js`
- `src/render/js/manifest.json`
- `src/render/js/modules/auth.js`
- `src/render/js/modules/calculos.b313.js`
- `src/render/js/modules/catalog-numbering.js`
- `src/render/js/modules/catalogo.js`
- `src/render/js/modules/core.js`
- `src/render/js/modules/level-values.js`
- `src/render/views/sections/ayuda.html`
- `src/render/views/sections/b313.html`
- `src/render/views/sections/catalogo.html`
- `src/render/views/shell.html`
- `tests/browser/workflow.test.js`
- `tests/database-guards.test.js`
- `tests/element-inputs.test.js`
