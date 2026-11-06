# Validación de la entrega 1.3.0

Validación local del 23 de octubre de 2026, con Node 24.19.0, npm 11.9.0,
Electron 44.7.0 y Chromium del entorno. No se utilizó una base MySQL real.

| Comprobación | Resultado |
| --- | --- |
| Regresiones del ZIP antes del cambio | 11 archivos de pruebas aprobados |
| Instalación con lock e integridad normal | `npm ci` aprobado; binario oficial de Electron instalado con su comprobación de integridad |
| Sintaxis y ensamblado | `npm run check` aprobado |
| Pruebas Node finales | `npm test`: 20 pruebas aprobadas, 0 fallidas, 0 omitidas |
| Equivalencia del motor extraído | 256 casos × 21 resultados coinciden con la referencia del ZIP |
| Protección de SQL | SHA-256 de los 7 archivos coincide con el ZIP |
| Comprobación de esquema | Pool simulado confirma ausencia de DDL y error explícito ante faltantes |
| Flujo del renderer | 3 pruebas de navegador aprobadas, 0 fallidas, 0 omitidas |
| Dependencias | `npm audit`: 0 vulnerabilidades reportadas en esta revisión |

## Pruebas de interfaz realizadas

Se ejecutaron mediante `INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate`.
Después de corregir la lectura del espesor actual en la vista previa se repitieron
las tres pruebas UI y la comprobación de sintaxis afectada, con resultado correcto.

- Datos generales → catálogo → cálculos → vista final, con API IPC en memoria.
- Regla `NE`, esfuerzo sugerido, resultados y dictamen manual conservado.
- Auditoría y redondeo por operación, borrado y recuperación mediante deshacer.
- Fallo de guardado de borrador impide avanzar y no informa éxito.
- Reporte nuevo separado de filas y pila de deshacer anteriores.
- Espesor actual capturado presente en el documento final.
- Tema persistente, teclado y ventana de 768 px sin desbordamiento de página.
- Conexión simulada fallida sin presentar datos como guardados.
- Modo de impresión oculta controles y muestra el reporte; capturas revisadas de
  inicio claro, cálculos oscuros, formulario y documento sobre fondo blanco.

Las capturas se generan localmente en `test-results/` y están excluidas de Git.
El ensamblador se comprobó repetible. La referencia original de cálculo utilizada
por la prueba está en `tests/fixtures/` y no se carga en la aplicación.

## Límites y aceptación pendiente

No se ejecutaron SQL, migraciones ni pruebas contra una base existente. No se
verificó la conexión real, los permisos MySQL, la persistencia extremo a extremo
ni la compatibilidad de un esquema concreto. La impresión se comprobó en CSS de
navegador; queda revisar el PDF y su paginación con reportes representativos del
usuario. Los resultados requieren casos aprobados por ingeniería.

El arranque nativo de Electron no se pudo validar en este host: su sandbox Linux
no está disponible y, en el intento headless de diagnóstico, incluso una aplicación
mínima ajena a INIMEC terminó con SIGSEGV. Se mantuvo la seguridad del arranque
normal. La ventana de escritorio y el puente preload/IPC deben probarse en una
sesión gráfica compatible (por ejemplo, el equipo Windows de destino).

GitHub Actions queda configurado para repetir `npm run validate`; un resultado
local no acredita que una ejecución remota de Actions haya terminado ni que una
publicación del entorno cloud haya sido activada.

## Revisión 1.3.1

`npm run validate` vuelve a pasar: 20 pruebas Node y 4 pruebas UI, sin fallos ni
omisiones. Se conservan los 256 casos de equivalencia y los siete SQL originales.

La nueva regresión de navegador comprueba autocompletado desde el catálogo,
celdas de 38 px y texto nominal visible, selección del catálogo por encima del
recorte de la tabla, desplazamiento real del menú con buscador visible y contraste
legible en ambos temas. También verifica el cambio de paleta del menú lateral,
presión vacía al iniciar un reporte nuevo y redondeo visual de PSI sin perder
precisión al calcular, guardar o restaurar un borrador.

Se retiró la sección de verificación detallada del DOM, junto con sus selectores
y lógica de presentación. La cobertura del motor y la comparación con el original
continúan en las pruebas Node. Los límites de validación con MySQL real y Electron
nativo indicados arriba siguen vigentes.

## Revisión 1.3.2

`npm run validate` pasa con 24 pruebas Node y 6 pruebas de interfaz, sin fallos ni
omisiones. La equivalencia con las fórmulas recibidas se conserva en los 256 casos,
comprobados tanto con el año general legado como con el mismo año explícito en
la fila. Los siete SQL siguen intactos.

Se comprobaron PSI con dos decimales y precisión interna, posición del resumen,
años y factor E por elemento, prioridad de celdas vacías/manuales, cambios de
valores generales, restauración de borradores antiguos y nuevos, y deshacer.
La navegación cubre flechas entre entradas y resultados, Enter/Shift+Enter vertical,
Tab/Shift+Tab entre filas y salida de tabla, filtros, F2/doble clic, Escape,
selectores nativos y uso del catálogo nominal mediante teclado. Enter confirma
el autocompletado incluso cuando existe una sola fila.

También se verificó que pasar por el número de elemento sin cambiarlo no vuelve
a aplicar el catálogo ni sobrescribe el material/esfuerzo editados por el usuario.
Las pruebas usan una API simulada; no se conectó la base de datos XAMPP ni se
modificó su esquema.

## Revisión 1.3.3

`npm run validate` pasa con 31 pruebas Node y 7 de interfaz: 38 pruebas sin fallos
ni omisiones. La tabla suministrada se coteja con una transcripción independiente
de las 132 entradas (22 NPS × 6 clases) y se verifican las fronteras de clase,
fracciones NPS y los tamaños que antes faltaban.

Se comprobó el espesor estructural automático y manual: prioridad del manual en
espesor requerido/alerta/vida/dictamen, ausencia de fallback al catálogo ante un
manual vacío/cero/inválido, independencia de tb y PMPO, manual fuera de tabla,
retorno al catálogo actual, conservación ante cambios de NPS/presión, borradores,
restauración/deshacer, compatibilidad de datos anteriores, teclado y ambos temas.

La equivalencia de los casos anteriores se mantiene y los siete SQL originales
conservan sus hashes. No se cambiaron consultas de persistencia ni esquema; el
modo se guarda en el JSON de borrador existente. La validación funcional sigue
usando una API simulada, sin conexión a una base XAMPP real.

## Revisión 1.4.0 · Excel editable y PDF original

Pasaron `npm run check`, 56 pruebas Node y 9 pruebas de interfaz: **65 pruebas sin
fallos ni omisiones**. Se validó el libro XLSX para 1/15/16/25/45/46 elementos,
15 filas por hoja, mapeo de encabezados y resultados, tipos numéricos/fechas,
campos vacíos, firmas, texto literal, retiro de referencias rotas/vínculos y
conservación de estilos, imágenes, combinaciones y márgenes.

También se probaron los diálogos y archivos: cancelación sin escribir,
confirmación de reemplazo, escritura atómica, bloqueo de exportaciones simultáneas,
validación del origen IPC y apertura limitada a archivos generados. Un fallo de
PDF conserva el XLSX y no expone un PDF anterior como nuevo. Se comprobó la
limpieza de instancias y la ausencia de acumulación de listeners por ventana.

Las pruebas UI cubren 25 elementos en dos vistas y 45 en tres, exportación de
filas ocultas por filtros, preservación de presión precisa y resultados, datos
exclusivos de plantilla y firmantes dentro del borrador, restauración y reinicio
sin mezclar reportes, éxito/cancelación/error y resultado parcial sin PDF.

Además de los procesos simulados en las pruebas, se realizaron conversiones
**reales con LibreOffice** desde libros generados con la plantilla:

- 25 elementos: 2 páginas, elementos 1–15 y 16–25.
- 45 elementos: 3 páginas, elementos 1–15, 16–30 y 31–45.

Se revisaron texto y raster de los PDF: numeración, encabezados, 15 filas por
página y los logotipos originales. El XLSX conserva su SHA-256 después de
convertirse. La plantilla fuente también permanece idéntica a la adjunta.
El formato de fecha conserva la plantilla y puede mostrar los nombres de mes
según el idioma del motor local.

Excel COM se comprobó mediante pruebas de comandos/procesos; no se pudo ejecutar
Microsoft Excel en este host Linux. La ventana nativa de Electron y una conexión
XAMPP real siguen requiriendo aceptación en el escritorio de destino. No se
modificaron SQL, esquema, catálogos de base de datos ni consultas de persistencia.

Se añadieron JSZip y xmldom para conservar el paquete OOXML. El lock actualiza
Electron a 44.9.3 y undici dentro de sus rangos compatibles para corregir avisos
del registro; `npm audit` terminó sin vulnerabilidades reportadas. El binario de
Electron se reinstaló con la verificación de integridad oficial activa.

## Revisión 1.7.0 · 26 de octubre de 2026

`npm ci` y `INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate` terminaron
correctamente: sintaxis y ensamblado válidos, **63 pruebas Node y 15 pruebas de
interfaz**, sin fallos ni omisiones. No se añadieron dependencias.

La regresión mantiene los 256 casos × 2 modos × 21 resultados sin modificar la
línea base ni los archivos del motor de dominio. Los siete SQL originales y
`assets/templates/PLANTILLA.xlsx` conservan sus bytes.

La cobertura nueva comprueba CRUD del catálogo global, varios candidatos por rol,
selección individual, recuperación del reporte, independencia entre reportes,
conservación histórica al eliminar una persona y validación del rol en el servidor.
Comprueba además las 16 etiquetas visibles en su orden, HOJA / DE vacío en Excel
y vista previa, orden numérico al insertar y renumerar, prioridad de años por fila
y uso del general ante celdas vacías. Una prueba instrumenta el motor para verificar
que editar un año solo lo invoca para esa fila y compara su resultado con el del
cálculo completo. Se mantienen las pruebas de filtros combinados y navegación.

Las pruebas de base comprueban SQL parametrizado, firma histórica, transacción
conjunta de JSON y años normalizados y rollback ante fallos. **Usan conexiones
simuladas:** no se ejecutaron migraciones ni se comprobó MySQL/XAMPP real.
La aceptación con la base y el escritorio Windows del usuario queda pendiente.

## Revisión 1.7.1 · Filtros en encabezados

`npm ci` y `INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate` terminaron
correctamente: sintaxis y ensamblado válidos, **63 pruebas Node y 16 pruebas de
interfaz**, sin fallos ni omisiones. No se añadieron dependencias.

Se probaron filtros por encabezado en cálculos y en Elementos (paso 2), búsqueda
parcial sin distinguir mayúsculas, selección múltiple, valores vacíos, combinación
de cuatro columnas, indicador activo, borrado individual/global, cancelación y
Escape con devolución del foco. Enter en el paso 2 salta filas ocultas. Se verificó
que los valores, resultados, borradores, guardado y exportación conservan todas
las filas. Los filtros se limpian al iniciar otro reporte.

Se revisaron capturas de ambos temas y se verificaron contraste y límites del
panel desplegable en una ventana de 900 × 760. El panel no queda recortado por
el desplazamiento de la tabla. Las capturas locales están en `test-results/`.

El motor, la línea base de cálculo, los SQL y la plantilla original no tienen
cambios. Las pruebas usan IPC simulado y Chromium; no se ejecutó MySQL real ni
se probó la ventana nativa de Electron en Windows. No hay cambios de esquema ni
migraciones que ejecutar para pasar de 1.7.0 a 1.7.1.

## Revisión 1.8.0 · 1 de noviembre de 2026

Con Node 24.19.0 y npm 11.9.0, `npm ci` y
`INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate` terminaron correctamente:
sintaxis y ensamblado válidos, **74 pruebas Node y 20 pruebas de interfaz**, sin
fallos ni omisiones. `npm audit --omit=dev` no reportó vulnerabilidades en las
dependencias de producción en esta revisión.

Las pruebas de seguridad comprueban Argon2id, permisos de las operaciones,
rechazo de IPC desde otro origen o frame, cifrado y restauración del cliente con
almacén simulado, rotación, cierre offline con revocación pendiente y ausencia de
fallback al fallar la API. Cubren además captura oculta de contraseña en el CLI,
recursos PNG/ICO y revalidación de autorización después del diálogo de exportación.
Las pruebas de interfaz usan API simulada y comprueban login, contraseña visible,
temas, cambio obligatorio, administración, restricciones de LECTURA y limpieza al
expirar la sesión, además de los flujos previos del reporte.

También pasaron **3 pruebas de integración con MariaDB 11.8.6 real**, en una
instancia temporal separada, mediante
`INIMEC_TEST_DB_PORT=23316 npm run test:auth-db`. Crearon bases de ensayo con nombres
aleatorios y aplicaron la migración nueva sobre el esquema anterior. Comprobaron
conservación de un reporte existente, inicialización única, hashes, acceso,
contraseñas temporales, permisos, cambio de rol, desactivación, restablecimiento,
rotación, revocación por equipo y por contraseña, límites de inactividad/duración
y bloqueo de intentos. El CLI se ejecutó con entrada inyectada: esto comprueba su
lógica contra MariaDB, no una sesión interactiva de CMD en Windows. Las operaciones
de reporte usadas para comprobar autorización en esa suite están simuladas.

El motor de dominio, las referencias de regresión y los siete SQL originales
permanecen sin cambios. La comparación de cálculo conserva los 256 casos × 2 modos
× 21 resultados. La plantilla fuente también permanece idéntica; su SHA-256 es
`14c959cf5c43d7d818625cc9f9710f7ce761bdfac314788d9b378f08461ffa97`.

La prueba nativa `npm run test:electron-session` está preparada para abrir dos
procesos Electron independientes y verificar persistencia con safeStorage real,
usando un backend simulado. Este host Linux detuvo Electron con SIGTRAP antes de
completarla. No se desactivó el sandbox. El intento de construir NSIS tampoco
terminó por una incompatibilidad del runtime Wine; no se entrega el archivo
intermedio como instalador válido. El flujo de GitHub Actions **Instalador Windows**
ejecutará la prueba nativa y la construcción en Windows. Su resultado remoto y la
aceptación en el equipo del usuario deben comprobarse separadamente.

No se conectó ni migró la base XAMPP/Synology del usuario. Los recursos de marca
se generaron y validaron a partir del PNG existente en la plantilla; aplicar la
imagen oficial exacta del mensaje requiere disponer de ese original como archivo.
Consultar [Despliegue 1.8.0](DESPLIEGUE_1_8_0.md) para actualizar, instalar y probar.

## Revisión 1.8.1 · 1 de noviembre de 2026

`npm ci` y `INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate` completados:
**76 pruebas Node y 22 de interfaz**, sin fallos ni omisiones. Sintaxis y
ensamblado correctos. `npm audit --omit=dev` reportó cero vulnerabilidades de
producción en esta revisión.

Se comprobó cerrar sesión y volver a entrar varias veces en el mismo documento,
sin recarga, así como descartar una respuesta de actividad anterior al cierre.
Se verificó el rango 8–12 al crear/cambiar contraseña, manteniendo la validación
de contraseñas históricas más largas sin truncarlas. La interfaz de invitación
incluye correo/usuario, confirmación de contraseña y activación desde el login.

**4 pruebas adicionales pasaron con MariaDB 11.8.6 real de ensayo** mediante
`INIMEC_TEST_DB_PORT=23316 npm run test:auth-db`. La cobertura nueva verifica permiso
ADMIN, cuenta inactiva antes de activar, código almacenado como hash, vencimiento
de 24 horas, uso único incluso con dos activaciones simultáneas, rechazo del código
anterior tras reenvío, límite de cinco intentos y revocación al editar/restablecer
la cuenta. Un fallo de envío invalida el código y permite reintentar.

El correo de esas pruebas está simulado: se comprobó el mensaje producido por
Nodemailer y su configuración TLS, pero **no se hizo una entrega real a Gmail**.
Eso requiere configurar la cuenta emisora y un destinatario de prueba. No se
accedió a la base del usuario. Las pruebas UI se ejecutaron en Chromium con IPC
simulado; queda comprobar el escritorio Electron de destino.

El motor de cálculo, su línea base y la plantilla Excel original no tienen
cambios. Las regresiones de reportes y cálculos siguen pasando sin actualizar
sus resultados esperados. Los SQL anteriores permanecen intactos; se agregaron
la migración 1.8.1 y el esquema separado para nuevas instalaciones.

## Revisión 1.8.2 · 1 de noviembre de 2026

`npm ci` y `INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate` completados:
**80 pruebas Node y 22 de interfaz**, sin fallos ni omisiones. Sintaxis y
ensamblado correctos; regresión de cálculos aprobada con la misma línea base.

Las pruebas nuevas comprueban la clasificación de errores SMTP (autenticación,
DNS, conexión, TLS/certificados, direcciones, límites temporales y rechazo), sin
exponer respuestas originales, direcciones, contraseñas o códigos de invitación.
Se verifican los puertos/modos TLS, la normalización de espacios de contraseñas de
aplicación de Gmail y el cierre del transporte tras éxito o error. Se comprueba
que `probar-correo` invoque solo la verificación y no envíe mensajes.

El transporte de estas pruebas es simulado. No se comprobaron las credenciales,
la conectividad de la computadora del usuario ni una entrega real a Gmail. El
diagnóstico debe ejecutarse en ese equipo para conocer su causa concreta.
No se accedió a MariaDB ni se cambió ningún SQL en esta revisión. Las fórmulas,
sus referencias de prueba y la plantilla Excel original permanecen intactas.

## Revisión 1.8.3 · 1 de noviembre de 2026

`npm ci` y `INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate` completados:
**80 pruebas Node y 24 de interfaz**, sin fallos ni omisiones. Sintaxis y
ensamblado correctos. El motor y las referencias de cálculo no se modificaron.

Las pruebas UI reproducen editar → Nuevo / cancelar → invitar, comprobando que
la invitación no lleva el ID anterior, estado ni contraseña. Comprueban un solo
botón de envío, conservación de la edición durante consultas de presencia,
recuperación por correo, confirmación/cancelación de eliminación y presencia
marcada como no comprobada ante errores. El navegador usa IPC simulado.

**5 pruebas adicionales pasaron contra MariaDB 11.8.6 de ensayo**, mediante
`INIMEC_TEST_DB_PORT=23316 npm run test:auth-db`. Se aplicó la migración nueva
solo en bases aleatorias de esa instancia. Se verificaron sesiones simultáneas,
desconexión, caducidad e inactividad sin prolongarlas mediante el sondeo; edición
sin deshabilitar cuentas; recuperación de una cuenta activa por correo y desbloqueo
de intentos; eliminación con rechazo de tokens/códigos anteriores y conservación
del reporte y su referencia a personal. Se comprobó que reinvitar a la persona
crea un acceso nuevo y reutiliza su registro histórico. Los intentos sin sesión,
con rol LECTURA y de eliminación de la propia cuenta fueron rechazados.

Los correos de integración están simulados. No se enviaron correos reales, no se
eliminaron usuarios ni se migró la base XAMPP/Synology del usuario. La prueba de
escritorio Electron en su equipo es independiente de las pruebas de Chromium.
La plantilla Excel fuente y los SQL anteriores permanecen intactos.


## Entrega 1.8.4 — 3 de noviembre de 2026

Validación con Node 24.19.0 y Chromium en Linux:

- `npm ci` completado; dependencias sin cambios (solo versión 1.8.4 en package y lock).
- `INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate`: sintaxis correcta,
  85 pruebas Node y 27 pruebas UI aprobadas, sin fallidas ni omitidas.
- Regresión de cálculo intacta: 256 casos × 2 modos × 21 resultados coinciden
  con la referencia. No se modificó la línea base, el dominio ni la plantilla Excel.
- Autorización directa de todos los guardados por reporte, eliminación y
  exportación; no se confía en autor o rol enviado por el renderer. Lector puede
  agregar firmantes, sin editar/eliminar personas existentes.
- UI con API simulada: creación, reapertura y exportación de reporte propio por
  Lector; reportes ajenos deshabilitados; nuevo reporte recupera edición;
  filtros consultables; menús se cierran fuera/al salir; configuración al pie;
  perfil, toggles de todas las contraseñas, recuperación, confirmación/cancelación
  del logout y nuevo login sin recarga. Capturas de login claro/oscuro revisadas.
- `INIMEC_TEST_DB_PORT=23316 npm run test:auth-db`: 7 pruebas aprobadas en
  MariaDB 11.8.6 aislada. La migración 1.8.4 conserva un reporte previo sin autor;
  creación y reapertura guardan el autor auténtico, los intentos de modificar
  reportes ajenos se rechazan y los datos permanecen idénticos.
- Recuperación por usuario/correo con códigos de 24 horas: destino tomado de la
  base, reintentos limitados, cuentas desactivadas/ausentes sin envío, contraseñas
  y sesiones conservadas hasta confirmar; código de un solo uso y revocación de
  sesiones al cambiar contraseña. El transporte de correo está simulado.
- `instalacion_v1_8_4.sql` importado correctamente en otra base nueva de ensayo,
  verificando la columna nullable de autor.

No se accedió a XAMPP/Synology del usuario ni se ejecutaron migraciones sobre sus
bases. No se verificó entrega real de correo Gmail ni el escritorio Windows.
Se conservan arquitectura, dependencias y configuración del empaquetador.

## Entrega 1.8.5 — 3 de noviembre de 2026

- `npm ci` completado con el lockfile; no se agregaron ni actualizaron dependencias.
- `INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate`: sintaxis correcta,
  89 pruebas Node y 31 de interfaz aprobadas, cero fallidas/omitidas. Después se
  amplió únicamente la documentación visible de Ayuda y se repitió `npm run check`.
- La referencia de cálculo no cambió. Sus 256 casos × 2 modos × 21 resultados
  conservan el criterio base por espesor; pruebas adicionales verifican la nueva
  propuesta de dictamen Alerta para TVR < 5 y la sustitución de Pendiente.
- UI: límite exacto de 5 años, edición manual conservada durante recálculo y
  reapertura, dictamen exportado, TVR >10 solo en Excel/previsualización, búsqueda
  de ADMIN por nombre/usuario, Ayuda navegable y prefijo E- con caret al final.
  Una fila sin datos salvo el prefijo no se guarda como elemento.
- Perfil: edición de los siete campos, nombre actualizado en encabezado, cancelar
  restaura los datos guardados y el sondeo no borra cambios sin guardar. El rol
  no es editable desde el perfil. Capturas de perfil y ayuda revisadas.
- `INIMEC_TEST_DB_PORT=23316 npm run test:auth-db`: 8 pruebas aprobadas en
  MariaDB 11.8.6 aislada. Guardado transaccional del perfil, nuevo login recupera
  todos sus campos, validación y duplicados sin cambios parciales, rechazo de
  sesión inválida y protección ante intentos de cambiar otro usuario, rol o estado.
  Cambiar usuario/correo revoca los códigos de recuperación pendientes anteriores.
- Excel: valores mayores a 10 como texto >10; 10, decimales, cero y negativos
  como números completos; vacíos/no finitos en blanco. Se conserva el estilo de
  las celdas, paginación y hash de PLANTILLA.xlsx. La vista previa es reproducible.

Las pruebas UI usan IPC simulado; las de persistencia usan MariaDB de ensayo.
No se conectó a XAMPP/Synology del usuario ni se ejecutó SQL en su base. No hay
migración nueva para 1.8.5. No se probó entrega real de correo o escritorio Windows
como parte de esta actualización.


## Entrega 1.8.6

Verificados sintaxis, regresión original de cálculo sin cambios y 93 pruebas Node,
además de 32 pruebas de interfaz con Chromium e IPC simulado. Cobertura nueva:
carpeta local persistente, Excel directo, cancelación y reemplazo, autorización,
estrella por rol, conservación de firmas históricas y filtros combinados.
Los tests SQL usan un pool simulado; no se ejecutó la migración sobre MariaDB
ni se modificó la base del usuario. Las preferencias y la escritura del Excel
se verifican con archivos temporales reales. No se generó instalador Windows.


## Entrega 1.9.0

`INIMEC_CHROMIUM_PATH=/usr/bin/chromium npm run validate`: sintaxis y ensamblado,
100 pruebas Node y 33 de navegador aprobadas. El motor con expresiones originales
mantiene paridad exacta de 256 casos × 2 modos × 21 resultados con la referencia
original, sin editar la línea base. Se verifica parser restringido, errores de
sintaxis/dominio, división entre cero, variables ausentes, persistencia atómica,
permisos IPC de fórmulas, guardado/restauración explícitos, aplicación de expresiones
personalizadas y estrella transaccional por rol. Filtros: teclado, chips, vacíos,
persistencia de navegación y guardado de filas ocultas.

Electron Builder generó `dist/linux-unpacked` para Linux x64. Las salidas quedan
excluidas de Git. No se generó ni ejecutó instalador Windows. Las pruebas de
interfaz simulan IPC y las SQL usan un pool simulado: no se modificó ni se migró
la base del usuario. Los tests de archivos/configuración sí escriben temporales
reales. Logotipos, plantilla original y siete SQL históricos conservan integridad.
