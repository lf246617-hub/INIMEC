# Versión 1.2.9.2.5 — conexión al respaldo real

- Configuración predeterminada: MariaDB `127.0.0.1:3306`, base `reportes_b31_3`, usuario `root`.
- `.env.example` y migración opcional adaptados a `reportes_b31_3`.
- La tabla `catalogo_elementos_b313` está PRESENTE en el respaldo aportado (8 registros; incluye `especificacion_material`). No es necesario ejecutar la migración del catálogo en esa base.
- No se modifica, borra ni importa automáticamente el respaldo SQL.
- La aplicación permite cambiar las variables INIMEC_DB_* si difiere la configuración de la máquina.
- Se conservan las asignaciones de esfuerzo permisible por elemento de la versión anterior.

ATENCIÓN: No ejecutar `database/reportes_b31_3.sql` sobre la base actual: contiene `DROP DATABASE IF EXISTS reportes_b31_3`.
Esta entrega sólo corrige el destino de conexión y la documentación. No se ha probado en el servidor MariaDB local del usuario.
