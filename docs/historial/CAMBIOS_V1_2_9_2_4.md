# Corrección 1.2.9.2.4 — catálogo B31.3

- Se detecta y crea automáticamente `catalogo_elementos_b313` al acceder a los módulos de catálogo o cálculos B31.3 si falta en la base conectada.
- Si la tabla existe pero le falta `especificacion_material`, se agrega la columna sin borrar registros.
- Las llamadas concurrentes comparten la misma verificación de esquema para evitar repetir operaciones.
- Se conserva esfuerzo S por elemento de la versión anterior: A-106 Gr. B / A-234 Gr. WPB = 20000 psi; A-105 = 23300 psi.
- Opcionalmente ejecutar `database/migracion_v1_2_9_2_4_catalogo_segura.sql` desde phpMyAdmin. **No** ejecutar `database/reportes_b31_3.sql` en base existente (contiene DROP DATABASE).
- No se ha validado conexión real en el servidor MySQL del usuario, ni se han modificado los cálculos estructurales.
