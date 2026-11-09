-- Aplicar una vez sobre 1.9.1, después de respaldar la base.
USE reportes_b31_3;
ALTER TABLE reportes
  ADD COLUMN eliminado_en DATETIME NULL DEFAULT NULL,
  ADD INDEX idx_reportes_eliminado_en (eliminado_en);
