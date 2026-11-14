# Prefijo configurable e interruptores compactos

## Uso y compatibilidad

En **Configuración → Prefijo de elementos**, escribe el prefijo y pulsa
**Guardar cambios**. E- sigue siendo el valor inicial. Se recortan espacios
exteriores y se guarda en mayúsculas. Admite hasta 12 caracteres: letras,
dígitos interiores y separadores `-`, `_`, `.` o `/`; no puede terminar en un
dígito para distinguirlo de la numeración. Ejemplos: TUB-, L2/ o ABC.

La preferencia se conserva en `inimec_settings`, en este equipo. Las filas
nuevas usan ese prefijo fijo; los identificadores existentes conservan el suyo
en catálogo, cálculos, guardado, reapertura, previsualización y Excel. Los
números históricos sin prefijo mantienen su almacenamiento anterior cuando la
conversión está apagada y siguen mostrándose con E-. Cambiar la preferencia no
reescribe reportes anteriores ni filas ya capturadas.

Para convertir los elementos del reporte abierto, activa el interruptor
**Aplicar prefijo … a todos los elementos** del catálogo. Cambiar el prefijo en
Configuración desactiva esa conversión para evitar una sustitución implícita al
volver a abrir reportes. El pegado de listas y la protección del prefijo frente
a Retroceso/Suprimir se adaptan a su longitud. El catálogo sigue rechazando
números equivalentes, incluidos E-12 y TUB-012. El límite total del identificador
sigue siendo 50 caracteres. Volver de Configuración conserva las filas en captura.

Los interruptores usan un diseño común de 28 × 16 px, con foco de teclado,
etiqueta clicable y estados independientes. Los comentarios explicativos de
las pantallas se mantienen en su ubicación como comentarios HTML/JavaScript,
sin renderizarse. Se conservan los avisos de validación y la documentación en
Ayuda.

No cambian fórmulas, líneas base de regresión, dependencias, esquema SQL ni la
plantilla original de Excel. No se ejecutaron migraciones ni se accedió a la
base de datos del usuario. Si se utiliza la API remota, actualizar también su
código: el normalizador compartido reconoce los prefijos personalizados.

## Validación

Ejecutar `npm run validate` desde la raíz del proyecto. Si Chromium no se
detecta, indicar su ruta mediante `INIMEC_CHROMIUM_PATH` como explica
`tests/README.md`. Incluye sintaxis, ensamblado de vistas, regresiones de cálculo,
normalización, pegado, duplicados, conservación histórica y exportación XLSX.
Las pruebas de interfaz usan una API simulada; no equivalen a una prueba contra
MariaDB real. Estos comandos son para desarrollo, no para utilizar la aplicación.

## Archivos modificados o creados

- `README.md`
- `docs/PREFIJO_CONFIGURABLE.md`
- `src/render/css/forms.css`
- `src/render/css/preview.css`
- `src/render/js/domain/element-inputs.js`
- `src/render/js/modules/calculos.b313.js` (solo identificador, sin fórmulas)
- `src/render/js/modules/catalog-numbering.js`
- `src/render/js/modules/catalogo.js`
- `src/render/js/modules/element-number-field.js`
- `src/render/js/modules/grid-navigation.js`
- `src/render/js/modules/settings.js`
- `src/render/views/sections/ayuda.html`
- `src/render/views/sections/b313.html`
- `src/render/views/sections/catalogo.html`
- `src/render/views/sections/configuracion.html`
- `src/render/views/sections/elementos.html`
- `src/render/views/sections/equipo.html`
- `src/render/views/sections/firmantes.html`
- `src/render/views/sections/generales.html`
- `src/render/views/sections/inicio.html`
- `src/render/views/sections/preview.html`
- `tests/browser/workflow.test.js`
- `tests/database-guards.test.js`
- `tests/element-inputs.test.js`
- `tests/excel-template.test.js`
