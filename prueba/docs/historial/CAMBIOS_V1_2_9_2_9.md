# Versión 1.2.9.2.9

- Nuevo reporte reinicia formularios, catálogo y cálculos, sin reutilizar elementos anteriores.
- Abrir recupera reportes existentes por ID, junto con su catálogo y borrador de cálculos desde MySQL.
- Catálogos independientes en `reporte_catalogo_b313`; cálculos en `reporte_b313_borradores`.
- Migración automática aditiva; requiere permisos CREATE TABLE. También se incluye SQL manual.
- No se modifica ni elimina el catálogo global histórico. No se importan automáticamente sus elementos a los reportes para evitar mezclas.
- Los archivos de cálculos anteriores guardados solo en localStorage siguen recuperables en el mismo equipo mediante un respaldo de compatibilidad.
