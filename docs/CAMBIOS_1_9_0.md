# INIMEC 1.9.0 — Interfaz y fórmulas editables

## Stack y alcance

Electron, JavaScript clásico sin framework, HTML/CSS, IPC autenticado y
MySQL/MariaDB. El motor numérico continúa separado del DOM y de la persistencia.
No se incorporan dependencias, compiladores ni frameworks. No hay migración SQL
nueva sobre 1.8.6 ni se ejecutó SQL sobre la base del usuario.

## Firmantes

La estrella en cada fila guarda la preferencia inmediatamente. Contorno: no
predeterminado; relleno: predeterminado. Tiene nombre accesible y tooltip. Pulsar
una estrella rellena la desmarca. Se conserva **una persona por rol**, según la
aclaración del usuario, usando la columna y el índice de 1.8.6. La operación IPC
solo cambia la preferencia, sin sobrescribir nombres o empresas de un formulario
antiguo. Es transaccional y requiere permiso de escritura. Lector sigue pudiendo
agregar firmantes, pero no cambiar preferencias del catálogo. Las firmas históricas
permanecen iguales. El formulario conserva su estrella sin texto, confirmada al
Guardar persona; la estrella de la lista no necesita ese paso.

## Filtros y presentación

La misma barra aparece sobre Elementos, Cálculos, Firmantes, Consultar reportes y
Usuarios. Seleccionar campo y escribir aplica coincidencia parcial insensible a
mayúsculas después de 180 ms. Valores permite selección múltiple, incluidas celdas
vacías. Los filtros se combinan con AND; los chips los muestran y eliminan.
Enter aplica de inmediato; Escape limpia el texto actual; Tab sigue el orden
visual. Se conserva el foco de los checkboxes al marcar valores. Limpiar todos
borra los filtros y la búsqueda; el estado vacío incluye el mismo restablecimiento.
El estado se conserva durante la navegación y se elimina al cerrar sesión.
Solo se ocultan filas: guardado, Excel, auditoría y cálculos incluyen todas.

Las filas de firmantes mantienen sus nodos y solo actualizan campos modificados.
Los resultados y listas sin cambios no reconstruyen el DOM. Los filtros agrupan
actualizaciones de una misma operación. No se virtualizan tablas editables para
conservar selección, teclado, pegado y exportación. El editor de fórmulas se crea
al abrirlo y el generador de Excel se carga al exportar. Se reducen sombras,
bordes decorativos y variaciones de espaciado. SVG locales de 24×24 y trazo 1.75
sustituyen símbolos dispares; la estrella activa es la excepción de relleno
solicitada. Se conservan logos oficiales y PNG/ICO necesarios para Windows, sin
rediseño ni conversión artificial de imágenes a SVG. Véase ICONS_LICENSE.md,
también incluido en el empaquetado.

## Fórmulas

La fuente única de originales es `src/render/js/data/formula-defaults.js`.
Incluye denominadores, espesores, PMPO, intervalos de años, corrosión ST/LT/NE,
tasa gobernante, TVR, días de próxima inspección/retiro, dictamen, umbral de
Alerta, recomendación nominal, valores automáticos de tabla/esfuerzo y
conversiones de presión/temperatura. Las búsquedas por NPS/material siguen
siendo catálogos; sus valores alimentan las expresiones. Promedio actual es un
dato capturado, no una media calculada por la aplicación. Paginación, formato,
redondeo visual y la presentación TVR >10 no son reglas de ingeniería editables.

Parser aritmético propio limitado a números, variables declaradas, + - * / ^,
paréntesis y min/max/abs/sqrt/floor/ceil/round/log/exp/pow/lt/gte/if. Admite también
× ÷ −. No usa eval ni new Function, no permite propiedades, asignaciones ni acceso
a JavaScript. Limita longitud y profundidad; valida funciones y argumentos. Los
AST se compilan al cargar/guardar y se reutilizan en cada fila. Los valores
faltantes, división entre cero, dominios inválidos y fechas fuera de rango dejan
un resultado vacío con un diagnóstico, sin detener la aplicación.

Los cambios del editor no se usan hasta Guardar cambios de fórmulas. Valida todo
antes de escribir un archivo temporal y reemplazar atómicamente `formulas.json`
en userData (`%APPDATA%\reportes-b31-3` en Windows). No usa localStorage para esta
configuración. Restaurar pide confirmación, devuelve todos los originales al
editor y requiere Guardar para persistir. El botón de guardar se deshabilita
sin cambios o con sintaxis inválida. Las variables y unidades se muestran junto
a cada expresión. Las comparaciones devuelven 0/1 y if evalúa solo la rama elegida.

Supuestos: ADMIN puede editar; otros roles consultan. La configuración pertenece
al equipo/usuario del sistema operativo, igual que la carpeta de Excel, incluso
con API remota. No se distribuye automáticamente a otras computadoras. Las
expresiones guardadas se aplican a todos los reportes al calcular o reabrir,
conservando las selecciones manuales por elemento. No se versionan por reporte.
La plantilla original permanece intacta, incluidas sus ecuaciones impresas;
los resultados de vista previa y Excel usan las expresiones guardadas.

## Actualización y verificación

Sobre 1.8.6, conservar .env y actualizar código; ejecutar `npm ci`, `npm start`.
No repetir crear-admin. Una instalación anterior debe completar las migraciones
previas. `npm run validate` comprueba sintaxis, proyección, regresión y navegador
con IPC simulado; las pruebas de parser/configuración utilizan archivos temporales
reales. Pruebas SQL con pool simulado, sin conexión a la base del usuario.
El build de vistas usa `npm run build:view`. La línea base de cálculo no cambia.

## Archivos modificados y creados

```text
ICONS_LICENSE.md
README.md
docs/ARQUITECTURA.md
docs/CAMBIOS_1_9_0.md
docs/VALIDACION.md
electron-builder.yml
package-lock.json
package.json
src/database/index.js
src/export/template-map.js
src/ipc/export-handlers.js
src/ipc/report-handlers.js
src/main.js
src/preload.js
src/render/css/column-filters.css
src/render/css/forms.css
src/render/css/formulas.css
src/render/css/icons.css
src/render/css/layout.css
src/render/css/styles.css
src/render/css/variables.css
src/render/js/data/excel-template-preview.js
src/render/js/data/formula-defaults.js
src/render/js/domain/b313-calculation.js
src/render/js/domain/expression-parser.js
src/render/js/domain/formulas.js
src/render/js/domain/pipe-properties.js
src/render/js/manifest.json
src/render/js/modules/auth.js
src/render/js/modules/calculos.b313.js
src/render/js/modules/catalogo.js
src/render/js/modules/column-filters.js
src/render/js/modules/core.js
src/render/js/modules/formula-settings.js
src/render/js/modules/report-controls.js
src/render/js/modules/report-export.js
src/render/js/modules/template-header.js
src/render/js/ui/icons.js
src/render/views/sections/ayuda.html
src/render/views/sections/b313.html
src/render/views/sections/catalogo.html
src/render/views/sections/configuracion.html
src/render/views/sections/consultar.html
src/render/views/sections/elementos.html
src/render/views/sections/equipo.html
src/render/views/sections/firmantes.html
src/render/views/sections/generales.html
src/render/views/sections/inicio.html
src/render/views/sections/preview.html
src/render/views/sections/usuarios.html
src/render/views/shell.html
src/services/backend.js
src/services/formula-settings.js
tests/browser/workflow.test.js
tests/database-guards.test.js
tests/formulas.test.js
tests/interface-navigation.test.js
tests/template-preview.test.js
tests/verdict-alert.test.js
```
