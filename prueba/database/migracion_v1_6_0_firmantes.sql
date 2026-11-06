-- Ejecutar una sola vez sobre la base existente, después de respaldarla.
-- Añade doce campos opcionales; no modifica mediciones ni cálculos.
ALTER TABLE reportes
  ADD COLUMN firmante_realizo_nombre VARCHAR(200) NULL,
  ADD COLUMN firmante_realizo_puesto VARCHAR(200) NULL,
  ADD COLUMN firmante_realizo_empresa VARCHAR(200) NULL,
  ADD COLUMN firmante_reviso_nombre VARCHAR(200) NULL,
  ADD COLUMN firmante_reviso_puesto VARCHAR(200) NULL,
  ADD COLUMN firmante_reviso_empresa VARCHAR(200) NULL,
  ADD COLUMN firmante_aprobo_nombre VARCHAR(200) NULL,
  ADD COLUMN firmante_aprobo_puesto VARCHAR(200) NULL,
  ADD COLUMN firmante_aprobo_empresa VARCHAR(200) NULL,
  ADD COLUMN firmante_recibe_nombre VARCHAR(200) NULL,
  ADD COLUMN firmante_recibe_puesto VARCHAR(200) NULL,
  ADD COLUMN firmante_recibe_empresa VARCHAR(200) NULL;
