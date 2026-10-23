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
