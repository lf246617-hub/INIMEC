# Versión 1.2.9.2.11 — Interfaz sin controles repetidos

- La barra superior ahora se posiciona antes del contenido de las pantallas.
- Nuevo reporte aparece únicamente en Inicio; se elimina la acción repetida del encabezado.
- Se oculta el pie de barra lateral fuera de Inicio para una interfaz de captura más limpia.
- Se conserva el código que actualiza internamente el identificador del reporte.
- Se corrige un posible bloqueo de los eventos por el botón inexistente `refreshPreview`.
- Se bloquea el acceso a Catálogo, Cálculos y Reporte final desde la barra lateral sin un reporte activo.
- Se mantienen todos los botones contextuales de guardado y avance.
- Se incluyen comprobaciones estáticas de navegación; la operación MySQL en Windows requiere pruebas locales.
