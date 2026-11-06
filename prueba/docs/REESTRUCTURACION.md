# Reestructuración 1.3.0

## Objetivo

Reducir archivos duplicados y puntos de edición, conservar los datos y facilitar
cambios visuales y funcionales con pruebas de regresión. Se aplican separación de
responsabilidades, configuración externa, dependencias bloqueadas, revisión por
Git y comprobaciones automatizadas. No se declara certificación de normas de
calidad ni de cálculo de ingeniería.

## Inventario de limpieza

| Archivos del ZIP | Tratamiento y motivo |
| --- | --- |
| `src/renderer/` (3 archivos) | Retirado: interfaz antigua sin referencias desde `main.js`, preload, ensamblador ni pruebas activas. La interfaz en uso es `src/render/`. |
| `src/render/js/app.js` | Retirado: archivo vacío sin referencias. |
| `src/database.js` | Retirado: alias de una sola línea; `main.js` referencia directamente `src/database/index.js`. |
| `src/render/views/index.html` | Se genera automáticamente; excluido de Git para evitar editar dos fuentes. |
| `src/render/css/*.css` | Reemplazadas las hojas duplicadas y la cascada acumulativa por módulos legibles con un índice único. |
| `CAMBIOS_*.md`, `README.txt` | Conservados en `docs/historial/` como referencia histórica; no son las instrucciones actuales. |
| SQL, catálogos JSON/CSV y referencia XLSX | Conservados. Los siete SQL tienen SHA-256 registrado y no se ejecutaron. |
| Dependencias, cachés, logs, `.env`, respaldos y salidas | Excluidos de Git; no forman parte del código a revisar. |

El ZIP recibido queda fuera del repositorio. No se suben copias de la aplicación
antigua ni paquetes binarios generados. Las notas históricas pueden describir
migraciones, fórmulas o instrucciones sustituidas; se conservan como antecedentes.

## Cambios de estructura y comportamiento

- Tablas de referencia fuera del controlador de cálculos; funciones de propiedades
  y motor sin DOM; orden de carga declarado en un manifiesto.
- Pantallas parciales conservadas y ensamblado determinista con validación de rutas.
- Estilos por responsabilidad, tipografía del sistema sin conexión externa, temas
  claro/oscuro, controles con foco visible, tablas desplazables e impresión blanca.
- `.env` local soportado antes de crear el pool MySQL, con prioridad para variables
  ya exportadas; sin credenciales en el repositorio.
- Ventana Electron con aislamiento y sandbox explícitos, bloqueo de nuevas ventanas,
  navegación y permisos; política de contenido para recursos locales.
- Versión SemVer unificada en `1.3.0`, lock sincronizado, comandos de validación y CI.
- Comprobaciones de esquema sin `CREATE` ni `ALTER` automáticos. Es el único cambio
  al adaptador de persistencia; no cambia el esquema ni los SQL. Véase
  [Seguridad de datos](SEGURIDAD_DATOS.md).

## Validación y alcance

Las 11 pruebas del ZIP pasan antes de la reestructura. Se conservan sus aserciones
relevantes y se actualizan las rutas para la extracción modular. Se añaden pruebas
sobre cálculo puro, esquema sin DDL y flujos de interfaz con API en memoria.
La comparación de resultados con la versión recibida cubre entradas válidas,
`NE`, faltantes y NPS no disponible; no se sustituyen resultados por constantes
para hacer pasar pruebas.

El reporte de resultados y los comandos reproducibles están en
[VALIDACION.md](VALIDACION.md). Las pruebas de interfaz simuladas no prueban una
conexión MySQL real, sus permisos ni el guardado en una base de producción.

## Errores de interfaz corregidos durante la revisión

- El repintado de resultados eliminaba el selector editable de dictamen. Ahora se
  conserva el control y un dictamen manual no cancela el cálculo.
- La auditoría tomaba incorrectamente una fila del DOM y su selector de redondeo
  desplazaba resultados al omitir el espesor estructural. Ahora cada selector
  formatea el resultado de su propia operación.
- La pila de deshacer sobrevivía al cambio de reporte. Ahora se reinicia por
  espacio de trabajo y no restaura elementos de un reporte anterior.
- El espesor actual no aparecía en el reporte final debido a una clave distinta
  entre la entrada y la vista previa. Ahora se muestra el valor capturado.
- Se distingue guardado pendiente, completado y fallido; el fallo del borrador
  impide avanzar a la vista final. Se descartan respuestas tardías en los
  principales flujos de cambio de reporte para evitar repintar un editor distinto.

Estas correcciones afectan a presentación y coordinación de la interfaz; no
cambian las ecuaciones de ingeniería ni requieren una migración de datos.
