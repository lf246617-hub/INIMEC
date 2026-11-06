# v1.2.9.2.6 — Flujo guiado y reporte B31.3

1. Inicio con botón Nuevo reporte; navegación en cuatro pasos: datos generales, catálogo, cálculos y vista previa.
2. Las transiciones desde datos generales esperan el guardado exitoso en MariaDB.
3. El catálogo valida filas y duplicados y espera el guardado real antes de continuar.
4. La vista previa incluye resultados de la tabla B31.3 y se presenta con títulos, nomenclaturas y cuatro espacios de firma inspirados en PLANTILLA.xlsx (hoja B31.3).
5. Impresión A3 horizontal para conservar la tabla técnica; PDF desde diálogo de impresión.
6. Se redujeron los textos explicativos visibles; los comentarios en los archivos fuente siguen intactos.

## Límites actuales
- El catálogo B31.3 existente es compartido; no es todavía una selección independiente por reporte.
- El guardado de cálculos sigue utilizando borrador local y actualización de promedios; no se ha implementado persistencia integral en `calculos_espesor`.
- El diseño conserva los datos de la plantilla, pero no es una reproducción píxel por píxel del archivo Excel original.
- Para exportar el PDF, usar Imprimir / Guardar PDF.
