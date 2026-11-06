-- Migración aditiva para catálogo reutilizable B31.3. No elimina ni modifica tablas existentes.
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

-- Agrega la columna sin modificar ni borrar los registros existentes (MariaDB compatible).
ALTER TABLE catalogo_elementos_b313 ADD COLUMN IF NOT EXISTS especificacion_material VARCHAR(120) DEFAULT NULL;
