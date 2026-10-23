# Arquitectura de INIMEC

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

El renderer no dispone de Node ni accede directamente a MySQL. Los datos de
catálogo y borrador se identifican por reporte; se conservan los contratos de
persistencia anteriores. La API simulada existe exclusivamente en las pruebas.

## Criterios de mantenimiento

Mantener separados los cambios visuales, las reglas de ingeniería y las consultas.
Al editar una fórmula, añadir casos de ingeniería aprobados y revisar unidades,
fechas, datos faltantes y precisión. La equivalencia con la versión recibida es
una prueba de regresión, no una certificación de su criterio técnico.

Antes de publicar: `npm run validate`. CI ejecuta las comprobaciones sin importar
SQL ni conectarse a una base real. Las pruebas con MySQL y el escritorio de destino
son una aceptación adicional: consultar `tests/README.md`.
