# Versión 1.8.5 — Perfil editable, dictamen Alerta, ayuda y formato de TVR

## Perfil

Configuración del perfil permite guardar nombre completo, usuario, correo,
puesto, especialidad, número de certificación y teléfono. Usa las columnas
existentes de personal y usuarios; no requiere tablas ni columnas nuevas.
El rol y la habilitación de cuentas siguen reservados a la administración.

El backend identifica al usuario desde la sesión y no acepta un ID o rol del
formulario para cambiar otra cuenta o conceder permisos. Valida campos
obligatorios, formato, longitudes y unicidad de usuario/correo. El guardado es
transaccional: si un dato falla, no deja cambios parciales. Cambiar usuario o
correo revoca códigos pendientes asociados a los datos anteriores. Conserva
contraseña, rol y sesiones, y registra PERFIL_EDITADO.

El encabezado refleja el nombre actualizado. El sondeo de sesión no reemplaza
campos mientras se editan. Cancelar cambios restaura los últimos datos guardados.

## Dictamen y TVR

La propuesta automática del dictamen es **Alerta** cuando el TVR calculado es
estrictamente menor a 5 años, incluidos cero y valores negativos. Con TVR igual
a 5 o superior se conserva el criterio existente por espesor. La comparación
utiliza el valor completo, antes del redondeo visual.

Se retira Pendiente de las opciones de dictamen y se sustituye por Alerta;
las selecciones manuales antiguas de ese valor pasan a Alerta. Las filas
automáticas se vuelven a evaluar con la regla actual.
Los datos numéricos ausentes siguen sin inventarse y mantienen sus avisos.
Las opciones son Alerta, CUMPLE y NO CUMPLE. Una elección manual se conserva
al recalcular, guardar, abrir y exportar.

Las fórmulas numéricas de espesores, corrosión, TVR, fechas y PMPO no cambian.
El motor base y su referencia de regresión siguen intactos; una política pura
adicional propone el dictamen solicitado a partir del resultado. Las pruebas
nuevas verifican esta propuesta, además de la regresión original por espesor.

## Excel y previsualización

Según la aclaración del usuario, la regla corresponde a **TVR (años)**, columna S,
entre corrosión LT y próxima inspección. Cuando TVR > 10, el Excel contiene el
texto `>10`. Con TVR <= 10 contiene el valor numérico completo, con el formato
decimal original de la celda. Exactamente 10 permanece numérico. Los vacíos o
resultados no finitos permanecen vacíos.

La previsualización usa la misma regla. La tabla de cálculo, las fechas y los
valores guardados conservan los resultados completos. No se modifica el archivo
PLANTILLA.xlsx original ni se agrega una columna TVS.

## Usuarios, ayuda y catálogos

- Usuarios incorpora búsqueda inmediata por nombre completo o nombre de usuario,
  con coincidencia parcial sin distinguir mayúsculas. Conserva la consulta al
  actualizar la presencia. La pantalla y su consulta siguen siendo exclusivas
  de ADMIN.
- Ayuda aparece en el menú principal, antes de Configuración. Incluye la función
  de los módulos y consultas sobre reportes, filtros, teclado, parámetros por
  elemento, dictámenes, permisos, recuperación y sesiones.
- Agregar una fila al catálogo inicializa su código con E- y coloca el cursor
  al final. Los códigos guardados se mantienen. El prefijo solo no basta para
  guardar un elemento. Agregar un elemento en cálculos también deja el cursor
  después de su prefijo existente.

## Actualizar desde 1.8.4

Actualizar los archivos conservando `.env` y ejecutar en la carpeta de package.json:

```powershell
npm ci
npm start
```

**No hay migración SQL nueva ni es necesario repetir crear-admin.** Si se usa
API centralizada, actualizar servidor y clientes. Instalaciones anteriores a
1.8.4 deben completar sus migraciones previas; esta entrega no las aplica
automáticamente. No se ha conectado ni modificado la base del usuario.

Se mantienen dependencias, arquitectura y empaquetado. Véanse las pruebas y
sus límites en [VALIDACION.md](VALIDACION.md).

## Archivos de la entrega

```text
README.md
docs/CAMBIOS_1_8_5.md
docs/VALIDACION.md
package-lock.json
package.json
scripts/build-template-preview.js
scripts/build-view.js
src/auth/repository.js
src/auth/service.js
src/export/excel-template.js
src/export/template-map.js
src/main.js
src/preload.js
src/render/css/auth.css
src/render/css/layout.css
src/render/js/data/excel-template-preview.js
src/render/js/domain/b313-calculation.js
src/render/js/modules/auth.js
src/render/js/modules/calculos.b313.js
src/render/js/modules/catalogo.js
src/render/js/modules/core.js
src/render/js/modules/template-preview.js
src/render/views/sections/ayuda.html
src/render/views/sections/perfil.html
src/render/views/sections/usuarios.html
src/render/views/shell.html
src/services/backend.js
tests/browser/workflow.test.js
tests/excel-template.test.js
tests/integration/auth-mariadb.test.js
tests/template-preview.test.js
tests/verdict-alert.test.js
```
