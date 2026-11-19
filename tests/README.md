# Validación

## Preparación

Usa Node.js 24 (`.nvmrc`), `npm ci` y `npm run install:electron` para preparar la aplicación de escritorio. Electron descarga el binario oficial y comprueba su integridad. Si la red requiere un proxy compatible con las variables del proceso, Node 24 permite `NODE_USE_ENV_PROXY=1`.

Para las pruebas de interfaz, instala Chromium con `node node_modules/playwright-core/cli.js install chromium`, o indica una instalación existente mediante `INIMEC_CHROMIUM_PATH`. En Linux, la opción `--with-deps` del instalador de Playwright también instala bibliotecas del sistema y puede requerir permisos de administrador.

## Comandos automáticos

- `npm run check`: comprueba la sintaxis de JavaScript y ensambla la vista desde las secciones y el manifiesto.
- `npm test`: ejecuta todas las pruebas Node, incluidas las once regresiones recibidas, el motor puro, la paridad contra el algoritmo original, las comprobaciones de esquema de solo lectura y la integridad de los siete SQL originales.
- `npm run test:ui`: abre Chromium y prueba el flujo de reporte, el catálogo, cálculos, dictamen manual, vista final, separación entre reportes, tema persistente, navegación con teclado y errores de conexión. También verifica el autocompletado del catálogo, la geometría de sus celdas, el selector nominal en ambos temas y la conservación de precisión de presión aunque psi se presente con dos decimales. Comprueba los parámetros y años independientes por fila, su prioridad frente a los generales y su conservación al guardar, restaurar o deshacer. La navegación de hoja cubre flechas, Tab, Enter, filtros, celdas calculadas y edición de texto/selectores sin crear filas implícitas.
- El catálogo estructural se coteja con un fixture independiente de la imagen D.2a: 22 NPS × 6 clases (132 espesores), incluyendo selección entre clases. Las pruebas verifican el modo manual por elemento, valores inválidos sin sustitución automática, retorno al catálogo, borradores antiguos, guardar/restaurar/deshacer y teclado/temas.
- `npm run validate`: ejecuta los tres comandos anteriores. La misma secuencia se ejecuta en GitHub Actions.

Las pruebas de interfaz usan un sustituto de IPC en memoria y un servidor estático local limitado a la prueba. **No utilizan MySQL ni escriben datos reales.** Las capturas se generan en `test-results/` y no se versionan. Las guardias SQL se prueban con un pool simulado; el SHA-256 confirma que los scripts recibidos no se editaron. Esto no acredita la conexión a una base de datos existente, su esquema ni la aceptación de resultados por ingeniería.

## Aceptación con una base autorizada

Estas comprobaciones requieren una base de pruebas respaldada y expresamente autorizada. No se ejecutan durante las pruebas automáticas:

1. Iniciar `npm start` y comprobar la conexión. Si el esquema está incompleto, revisar el mensaje; la aplicación no aplica migraciones automáticamente.
2. Crear, guardar y volver a abrir un reporte, su equipo y sus condiciones de operación.
3. Añadir, editar y eliminar elementos; comprobar el guardado y la separación de datos entre dos reportes.
4. Pegar una tabla desde Excel, comprobar el borrador y deshacer una eliminación.
5. Corregir el encabezado desde Reporte final, reabrir el reporte y guardar el Excel; revisar formato y distribución de 15 elementos por hoja con un caso representativo.
6. Contrastar fórmulas, fechas de inspección y retiro con casos aprobados por ingeniería.

## Inicio directo y columna fija

`npm run validate` incluye pruebas de autoría histórica sin cuentas, disponibilidad
de reportes/papelera, aislamiento IPC, API sin tokens y arranque del proceso
principal con Electron simulado. Las pruebas de login y correo se retiraron junto
con esas funciones; las líneas base de cálculo no cambiaron. Chromium comprueba
el arranque directo, guardado/reapertura/exportación, controles globales
reubicados, preferencia de prefijo heredada y la columna No. durante desplazamiento
y filtrado. No se ejecutó una instancia nativa de Electron ni una base real.
