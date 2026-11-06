-- Opcional: el programa ahora realiza esta migración automáticamente al acceder al catálogo.
-- Ejecutar sobre la base correcta desde phpMyAdmin si el usuario MySQL no tiene CREATE/ALTER.
-- NO contiene DROP, DELETE, ni TRUNCATE.
USE reportes_b31_3;
CREATE TABLE IF NOT EXISTS catalogo_elementos_b313 (
  id_catalogo BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  no_elemento VARCHAR(50) NOT NULL,
  elemento VARCHAR(160) NOT NULL,
  diametro_nominal_pulg DECIMAL(8,3) DEFAULT NULL,
  especificacion_material VARCHAR(120) DEFAULT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_catalogo),
  UNIQUE KEY uq_catalogo_elementos_b313_no (no_elemento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
-- Si ya existe la tabla con estructura vieja y sin especificacion_material,
-- ejecutar SOLO una vez la sentencia siguiente (descomentar):
-- ALTER TABLE catalogo_elementos_b313 ADD COLUMN especificacion_material VARCHAR(120) DEFAULT NULL;
