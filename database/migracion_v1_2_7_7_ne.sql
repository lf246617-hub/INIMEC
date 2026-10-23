-- Migración para permitir el valor literal NE en Espesor anterior.
-- Ejecutar una sola vez en la base existente; realizar respaldo previo.
ALTER TABLE elementos_inspeccion
  MODIFY COLUMN espesor_anterior_pulg VARCHAR(20) NULL;
