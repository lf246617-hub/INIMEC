USE reportes_b31_3;

CREATE TABLE IF NOT EXISTS detalle_medicion_me (
  id_detalle BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  id_reporte BIGINT UNSIGNED NOT NULL,
  orden_fila INT NOT NULL DEFAULT 1,
  datos_json JSON NOT NULL,
  PRIMARY KEY (id_detalle),
  KEY idx_detalle_medicion_reporte (id_reporte),
  CONSTRAINT fk_detalle_medicion_me_reporte
    FOREIGN KEY (id_reporte) REFERENCES reportes(id_reporte)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
