# Arquitectura de INIMEC

## Actualización vigente: inicio sin login

El renderer inicializa desde `modules/startup.js`. El proceso principal llama
al backend directamente, conservando la lista cerrada de operaciones y la
validación de origen IPC, frame principal, aislamiento y sandbox. Ya no hay
servicios de autenticación, tokens, usuarios, perfiles, invitaciones ni roles.
Las escrituras conservan las verificaciones de existencia y papelera; la autoría
histórica no se reemplaza y los nuevos reportes usan autor nulo. MariaDB y los
exportadores no cambian. Las secciones de autenticación 1.8.x siguientes describen
versiones anteriores; consultar [alcance actual](SIN_LOGIN.md).

## Responsabilidades

- `src/main.js`: ventana y ciclo de vida de Electron, carga de configuración local,
  aislamiento del renderer y rechazo de navegación, ventanas y permisos externos.
- `src/config/`: configuración MySQL desde variables del proceso o `.env` local.
- `src/preload.js`: API limitada de operaciones; no expone Node, SQL ni `ipcRenderer`.
- `src/ipc/`: adaptadores entre la API del renderer y persistencia.
- `src/database/index.js`: consultas parametrizadas y transacciones existentes;
  comprobaciones de esquema mediante consultas sin DDL.
- `src/render/views/shell.html`: estructura común y punto de montaje de secciones.
- `src/render/views/sections/`: una pantalla por archivo, con IDs usados por los
  controladores. No cambiar estos IDs sin actualizar sus consumidores y pruebas.
- `src/render/js/data/`: tablas dimensionales y estructurales originales, sin DOM.
- `src/render/js/domain/`: propiedades de tubería y motor de cálculo puro. No debe
  leer controles, guardar datos ni decidir colores o formatos de presentación.
- `src/render/js/modules/`: controladores de pantalla, edición, orden, filtros,
  borradores y preferencias. Consumen las funciones de dominio.
- `src/render/css/`: tokens y estilos separados por responsabilidad.
- `database/`: SQL históricos conservados; no son un paso automático de arranque.
- `tests/`: regresión de dominio, contratos, protección de esquema e interfaz.

## Ejecución y ensamblado

El renderer usa scripts clásicos locales, sin bundler ni llamadas remotas.
`src/render/js/manifest.json` declara el orden: datos → dominio → controladores.
`scripts/build-view.js` valida las rutas, inserta las secciones en el shell e
inyecta los scripts. Produce `src/render/views/index.html`, excluido de Git.
`npm start` y las pruebas generan esa vista; no editarla a mano.

`styles.css` es el índice de estilos. Los tokens controlan color, espaciado y temas;
las reglas de impresión mantienen el reporte sobre papel blanco. No añadir una
segunda hoja completa de compatibilidad ni parches repetidos al final del índice.

## Flujo de datos

```text
Pantallas → preload → IPC → consultas parametrizadas → MySQL
   ↓
Motor de cálculo puro → resultados → previsualización / borrador por reporte
```

El renderer no dispone de Node ni accede directamente a MySQL. El catálogo de
elementos y el borrador se identifican por reporte; el catálogo de firmantes es
global. Cada reporte guarda cuatro IDs y una copia histórica de sus firmas.
La API simulada existe exclusivamente en las pruebas.

## Criterios de mantenimiento

Mantener separados los cambios visuales, las reglas de ingeniería y las consultas.
Al editar una fórmula, añadir casos de ingeniería aprobados y revisar unidades,
fechas, datos faltantes y precisión. La equivalencia con la versión recibida es
una prueba de regresión, no una certificación de su criterio técnico.

Antes de publicar: `npm run validate`. CI ejecuta las comprobaciones sin importar
SQL ni conectarse a una base real. Las pruebas con MySQL y el escritorio de destino
son una aceptación adicional: consultar `tests/README.md`.

## Exportación con plantilla original

`src/render/js/data/template-header-fields.js` declara los campos del encabezado
y sus celdas: 16 visibles y tres fuentes ocultas conservadas por compatibilidad
(servicio, PSI y °F). `modules/template-header.js` genera los
controles de Datos generales y su copia en Completar datos de la plantilla,
sincroniza sus valores y convierte las parejas de presión y temperatura. Los
campos antiguos que dejan de mostrarse se conservan al editar reportes existentes.

`src/render/js/modules/report-export.js` recoge datos y resultados actuales y
solicita la exportación por preload. `modules/template-preview.js` proyecta en el
navegador el área original `A1:Z59`, usando el modelo local extraído del OOXML:
medidas, combinaciones, estilos e imágenes. La vista repite el formato para cada
grupo de 15 elementos; no necesita abrir una suite de Office.

`src/ipc/export-handlers.js` valida el origen, abre el diálogo de destino en la carpeta local configurada o Documentos y
guarda únicamente el Excel sin dar al renderer acceso arbitrario al disco. La
apertura posterior se limita al `.xlsx` que se acaba de generar.

`src/export/excel-template.js` copia el OOXML de `assets/templates/PLANTILLA.xlsx`
y aplica el mapa de `template-map.js`, conservando sus estilos y logotipos.
El original permanece intacto. `pdf-converter.js` y el script de automatización
de Windows se conservan como componentes de la versión anterior, pero el flujo
actual de exportación no los invoca ni genera PDF.

Los valores de plantilla se añaden a `draft.template` en el JSON ya existente,
con recuperación de los borradores anteriores. Las observaciones y las firmas
permanecen separadas de la captura del encabezado. La exportación actualiza el estado del reporte después de guardar el archivo.
La migración 1.7.0 agrega el catálogo global y los años por elemento. El guardado
del borrador escribe JSON y años normalizados en una misma transacción; el JSON
sigue siendo la fuente de recuperación, compatible con borradores anteriores.

## Autenticación y API (1.8.0)

`auth/service.js` aplica las reglas con el repositorio SQL inyectado. Cada petición
consulta sesión, vigencia, usuario y rol. `services/backend.js` es la lista cerrada
de operaciones y permisos, compartida por IPC local y `server/api.js`. El cliente
remoto HTTPS se implementa en `services/remote-backend.js` sin fallback local.

El token se conserva solo en el proceso principal mediante `auth/session-client.js`
y `auth/vault.js` (safeStorage). `ipc/security.js` exige la ventana principal y su
frame local. El renderer recibe únicamente perfil y vencimiento; `modules/auth.js`
controla login, rol visual y actividad humana, sin ser la fuente de autorización.

Los temporizadores de estado no actualizan actividad. La reapertura rota el token
sin extender los límites. Logout elimina datos de pantalla y la selección de
archivos exportados. La exportación revalida antes de escribir tras el diálogo.


## Preferencias y firmantes 1.8.6

`services/export-settings.js` conserva exclusivamente la carpeta de Excel en
userData, accesible por IPC autenticado y elegida mediante diálogo nativo.
`firmantes_catalogo.predeterminado` es global; un índice sobre el rol generado
impide dos predeterminados activos del mismo rol. La migración es manual.


## Interfaz y fórmulas 1.9.0

`data/formula-defaults.js` es la fuente única de expresiones originales.
`domain/expression-parser.js` genera AST aritméticos restringidos;
`domain/formulas.js` valida y compila la configuración usada por el motor,
conversiones y recomendaciones. `services/formula-settings.js` guarda el archivo
local atómicamente, mediante IPC autenticado y escritura exclusiva para ADMIN.
El renderer carga las fórmulas antes de mostrar los módulos. El editor se crea
al abrir su sección; su borrador no modifica el registro activo hasta guardar.
La exportación recibe las expresiones guardadas desde el proceso principal.

Los filtros se construyen en una barra común sobre cada tabla, agrupan eventos
y solo ocultan filas. Su estado dura hasta cerrar sesión. Los iconos SVG se
centralizan en `ui/icons.js`, sin red. Las filas del catálogo de firmantes
reutilizan nodos y la estrella dispone de una operación transaccional que cambia
solo la preferencia de ese rol. El XLSX se carga bajo demanda al exportar.

## Estados de reporte 1.9.1

`services/report-workflow.js` resuelve el estado a partir del paso máximo guardado
(`paso_alcanzado`) y la elección manual (`estado_manual`). `EN_REVISION` se muestra
como «En proceso» para conservar el ENUM. La escritura bloquea la fila en una
transacción. Guardar datos generales conserva el estado actual de la base.
El IPC/API `updateReportWorkflow` verifica sesión y autoría igual que eliminar.
El proceso principal registra la exportación solo después de escribir el XLSX.
Si falla esa actualización, devuelve el archivo y un aviso de estado pendiente.
El renderer serializa cambios de estado por reporte. Eliminar limpia el editor
si corresponde al reporte abierto. Desde 1.9.2, la eliminación marca
`eliminado_en` y conserva los datos asociados para recuperarlos desde la papelera,
sin afectar archivos exportados ni catálogos globales.

Desde 1.9.1, los filtros de cada encabezado preparan la selección en un menú
local. Aplicar/Enter confirma, Cancelar/Escape descarta. No envían escrituras por
IPC y siguen usando los chips y el restablecimiento común sobre la tabla.

## Recuperación y mensajes 1.9.2

La eliminación lógica se aplica en el backend: consultas normales excluyen
`eliminado_en`, el acceso de escritura/exportación rechaza reportes eliminados y
las transacciones de guardado bloquean una fila activa antes de escribir.
`listDeletedReports` limita LECTURA al autor autenticado; `restoreReport` valida
los mismos permisos de autoría y solo borra la marca de eliminación. Los datos,
IDs, firmas, estado y número único se conservan. No se ofrece borrado definitivo.
La interfaz limpia la papelera al cerrar sesión y descarta respuestas antiguas.

`ui/messages.js` adapta los errores para presentación sin modificar el motor de
cálculo. El editor conserva la validación de sintaxis y la configuración de
fórmulas. Los diagnósticos de campos vacíos se omiten en el aviso general durante
captura; los errores de cálculo efectivos continúan visibles en lenguaje claro.
