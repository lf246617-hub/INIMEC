# INIMEC 1.9.1 — Filtros por columna y estados de reportes

## Cambios

- Elementos, Elementos y resultados, Firmantes, Consultar reportes y Usuarios
  recuperan un menú en cada encabezado: búsqueda sin distinguir mayúsculas,
  casillas, selección múltiple, vacíos, seleccionar todos, Aplicar y Cancelar.
  Se conserva el icono local de ajustes, sin embudo ni apariencia de Excel.
  Los filtros se combinan con AND; los chips permiten quitarlos individualmente.
  Enter en la búsqueda del menú aplica; Escape cancela. La búsqueda general
  conserva su aplicación inmediata con una pausa breve y Escape limpia su texto.
  Limpiar todos también borra la búsqueda. Navegar conserva los filtros;
  cerrar sesión los limpia. Solo se ocultan filas; el guardado y la exportación
  incluyen todos los elementos.
- Inicio y Consultar reportes incluyen Eliminar, con confirmación. Se eliminan
  el reporte y sus datos asociados mediante las relaciones existentes de la
  base. Se limpia el editor si el reporte estaba abierto. Los archivos exportados
  y los catálogos globales permanecen. No hay recuperación desde la aplicación.
- El estado automático es Borrador hasta Elementos (paso 2), En proceso al
  entrar a Cálculos (paso 3) y Aprobado al guardar un Excel correctamente.
  Volver a pasos anteriores no retrocede el avance. Cancelar o fallar la
  exportación no aprueba. Si se guarda el Excel pero falla actualizar la base,
  se conserva el archivo y aparece un aviso para que se reintente o corrija el
  estado manualmente.
- La columna Estado permite seleccionar Borrador, En proceso o Aprobado y
  volver a Usar estado automático. La elección manual persiste al navegar,
  guardar y abrir. Una nueva exportación exitosa vuelve a marcar Aprobado.
- Cambios de estado y eliminación verifican sesión y permisos en el backend.
  ADMIN y CAPTURISTA conservan acceso completo; LECTURA solo puede modificar
  o eliminar sus propios reportes. Guardar datos generales conserva el estado
  actual de la base para evitar sobrescribirlo con una copia antigua del editor.
- Ayuda documenta los filtros, estados, eliminación y permisos.

## Base de datos y actualización

No se ejecutó SQL sobre la base del usuario. Se añaden `estado_manual` y
`paso_alcanzado` en `reportes` para conservar la corrección manual y el avance
máximo. El ENUM existente permanece: `EN_REVISION` se muestra como «En proceso».
No se borran tablas ni datos y no se modifican fórmulas, dependencias, plantilla
Excel ni la línea base de regresión.

Para una instalación existente en 1.8.6/1.9.0:

1. Cerrar INIMEC en los equipos que usan la base y respaldar `reportes_b31_3`.
2. Actualizar el código. En phpMyAdmin, seleccionar `reportes_b31_3` e importar
   **una sola vez** `database/migracion_v1_9_1_estado_reportes.sql`.
3. Desde la carpeta que contiene `package.json`, ejecutar:

   ```powershell
   npm ci
   npm start
   ```

Si se usa una API centralizada, actualizar y reiniciar también ese servidor.
No importar el SQL de instalación sobre una base existente. Para una base
completamente nueva usar `database/instalacion_v1_9_1.sql` y seguir la creación
inicial de administrador documentada en README.

La migración conserva los estados históricos: Aprobado inicia con avance 5,
En revisión con avance 3 y los demás con avance 2. Cerrado y Cancelado se
preservan como estados manuales históricos. No hay registro fiable de pasos
visitados o archivos exportados en versiones anteriores: no se infiere una
aprobación a partir de datos de cálculo. Entrar a Cálculos o exportar actualizará
el seguimiento; también puede corregirse desde la lista.

## Verificación

`INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate`: sintaxis y ensamblado
correctos, **108 pruebas de lógica y 35 de interfaz aprobadas**. La regresión
numérica pasa con su línea base original. Se revisaron los filtros en tema claro
y oscuro. Se agregaron pruebas de transiciones, estados manuales, exportación
cancelada/fallida/exitosa, bloqueo transaccional, conservación del estado al guardar,
eliminación y permisos. Las pruebas de base usan conexiones simuladas; las de
interfaz usan IPC simulado. No sustituyen la comprobación de la migración y la
persistencia contra MariaDB en la instalación de destino.

## Archivos modificados o creados

- `README.md`
- `database/instalacion_v1_9_1.sql`
- `database/migracion_v1_9_1_estado_reportes.sql`
- `docs/ARQUITECTURA.md`
- `docs/CAMBIOS_1_9_1.md`
- `package-lock.json`
- `package.json`
- `src/database/index.js`
- `src/ipc/export-handlers.js`
- `src/ipc/report-handlers.js`
- `src/main.js`
- `src/preload.js`
- `src/render/css/column-filters.css`
- `src/render/css/tables.css`
- `src/render/js/manifest.json`
- `src/render/js/modules/auth.js`
- `src/render/js/modules/column-filters.js`
- `src/render/js/modules/core.js`
- `src/render/js/modules/report-export.js`
- `src/render/js/modules/report-workflow.js`
- `src/render/views/sections/ayuda.html`
- `src/render/views/shell.html`
- `src/services/backend.js`
- `src/services/report-workflow.js`
- `tests/browser/workflow.test.js`
- `tests/database-guards.test.js`
- `tests/export-handlers.test.js`
- `tests/report-permissions.test.js`
- `tests/report-workflow.test.js`
