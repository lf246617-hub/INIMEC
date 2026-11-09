# INIMEC 1.9.2 — Avisos, exportación y recuperación

## Interfaz y flujo

- Los avisos ocultan prefijos de IPC, nombres internos como `value`, tipos de
  datos y trazas. Se conservan las indicaciones necesarias: autenticación,
  conexión, validación, errores de guardado y problemas de cálculo reales.
  Los campos todavía vacíos durante captura no generan el aviso general de
  fórmulas. Las validaciones siguen funcionando; el motor no cambia.
- Se retiran los avisos rutinarios de abrir un reporte, cargar elementos y
  guardar el tema, además de comentarios y explicaciones obvias en archivos
  modificados. Los datos técnicos necesarios para editar fórmulas permanecen.
- Configuración → Exportación de Excel muestra una tarjeta con icono de carpeta,
  la ruta completa y seleccionable en varias líneas, botones Elegir carpeta y
  Usar Documentos, y confirmación discreta. Se conservan los temas claro y oscuro.
- Guardar Excel abre **siempre** el selector nativo de destino, comenzando en
  la carpeta configurada o en Documentos. Se pueden recorrer subcarpetas,
  crear carpetas y cambiar el nombre antes de guardar. Cancelar no escribe ni
  aprueba el reporte. La sustitución de archivos existentes usa la confirmación
  del selector nativo. Una carpeta predeterminada ausente requiere elegir otra
  en Configuración; no se cambia de destino silenciosamente.
- Abrir reporte utiliza el botón principal con icono, mayor contraste y tamaño;
  Eliminar queda como acción secundaria.

## Papelera

Eliminar solicita confirmación y mueve el reporte a **Consultar reportes →
Papelera · Recuperar reportes**. Allí se puede buscar por número o cliente y
recuperar el reporte. La aplicación conserva sus IDs, encabezado, elementos,
mediciones, cálculos guardados, años, firmas y estado. No toca los archivos
Excel exportados ni el catálogo global de firmantes. No hay borrado definitivo
ni vencimiento automático de la papelera.

El número de reporte sigue reservado para evitar duplicados. Si se intenta usar
un número existente, el aviso recomienda revisar también la papelera. ADMIN y
CAPTURISTA pueden recuperar reportes; LECTURA solo ve y recupera los suyos.
Los permisos se verifican en el backend, aunque se invoque directamente el IPC.
Un reporte en la papelera no puede abrirse, exportarse o modificarse por el flujo
normal. Los guardados pendientes comprueban y bloquean la fila activa antes de
escribir para conservar los datos de la papelera. Recuperar elimina únicamente
la marca de eliminación.

**Límite:** los reportes borrados definitivamente con versiones anteriores no
pueden reaparecer con esta actualización. Para ellos se necesita un respaldo.

## Actualización de una instalación existente

La migración añade `reportes.eliminado_en` y un índice. No borra ni reconstruye
la base. **No se ejecutó sobre la base del usuario.**

1. Cerrar INIMEC en los equipos conectados y respaldar `reportes_b31_3`.
2. Actualizar el código. Sobre una base ya actualizada a 1.9.1, importar una sola
   vez `database/migracion_v1_9_2_papelera.sql` desde phpMyAdmin.
3. Desde la carpeta que contiene `package.json`:

   ```powershell
   npm ci
   npm start
   ```

Si se usa la API centralizada, actualizar y reiniciar también el servidor. No
conservar clientes antiguos conectados: todavía utilizan eliminación definitiva.
Para una base nueva y vacía usar `database/instalacion_v1_9_2.sql`; nunca importar
ese archivo sobre una instalación existente.

## Validación y alcance

No se modifican fórmulas, catálogos técnicos, plantilla original, línea base
numérica, dependencias ni arquitectura. `npm run validate` pasó: sintaxis,
ensamblado, **112 pruebas de lógica y 36 de interfaz**. La regresión de cálculos
conserva su línea base. Se añaden casos de mensajes claros,
recuperación con conservación de datos, acceso por rol, guardados pendientes,
rutas largas en ambos temas y selección/cancelación del destino en subcarpetas.

Las pruebas de consultas SQL usan conexiones simuladas, las de interfaz IPC
simulado y las de exportación un selector simulado con archivos temporales reales.
No se presentan como validación integral contra MariaDB ni como prueba del
selector nativo en Windows. Confirmar esos dos puntos después de actualizar una
base de ensayo en el equipo de destino.

## Archivos modificados o creados

- `README.md`
- `database/instalacion_v1_9_2.sql`
- `database/migracion_v1_9_2_papelera.sql`
- `docs/ARQUITECTURA.md`
- `docs/CAMBIOS_1_9_2.md`
- `package-lock.json`
- `package.json`
- `src/database/index.js`
- `src/ipc/export-handlers.js`
- `src/ipc/report-handlers.js`
- `src/preload.js`
- `src/render/css/forms.css`
- `src/render/css/tables.css`
- `src/render/js/manifest.json`
- `src/render/js/modules/auth.js`
- `src/render/js/modules/core.js`
- `src/render/js/modules/formula-settings.js`
- `src/render/js/modules/report-export.js`
- `src/render/js/modules/report-workflow.js`
- `src/render/js/modules/settings.js`
- `src/render/js/ui/icons.js`
- `src/render/js/ui/messages.js`
- `src/render/views/sections/ayuda.html`
- `src/render/views/sections/configuracion.html`
- `src/render/views/sections/consultar.html`
- `src/render/views/shell.html`
- `src/services/backend.js`
- `tests/auth-security.test.js`
- `tests/browser/workflow.test.js`
- `tests/database-guards.test.js`
- `tests/export-handlers.test.js`
- `tests/report-permissions.test.js`
- `tests/user-messages.test.js`
