-- Ejecutar sobre reportes_b31_3; no borra ningún dato.
USE reportes_b31_3;
CREATE TABLE IF NOT EXISTS reporte_catalogo_b313 (
 id_catalogo BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 id_reporte BIGINT UNSIGNED NOT NULL,
 no_elemento VARCHAR(50) NOT NULL,
 elemento VARCHAR(160) NOT NULL,
 diametro_nominal_pulg DECIMAL(8,3) DEFAULT NULL,
 especificacion_material VARCHAR(120) DEFAULT NULL,
 UNIQUE KEY uq_reporte_elemento (id_reporte,no_elemento),
 CONSTRAINT fk_b313_catalogo_reporte FOREIGN KEY(id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS reporte_b313_borradores (
 id_reporte BIGINT UNSIGNED NOT NULL PRIMARY KEY,
 contenido LONGTEXT NOT NULL,
 actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_b313_borrador_reporte FOREIGN KEY(id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
