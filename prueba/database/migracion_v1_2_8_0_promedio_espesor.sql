-- Migración v1.2.8.0: almacenar el promedio de espesor actual por elemento.
-- Ejecutar en la base de datos usada por INIMEC Reportes B31.3.
SET @db_name = DATABASE();
SET @column_exists = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = @db_name AND TABLE_NAME = 'elementos_inspeccion'
    AND COLUMN_NAME = 'espesor_promedio_actual_pulg'
);
SET @ddl = IF(@column_exists = 0,
  'ALTER TABLE elementos_inspeccion ADD COLUMN espesor_promedio_actual_pulg DECIMAL(10,5) NULL AFTER espesor_inicial_pulg',
  'SELECT ''La columna espesor_promedio_actual_pulg ya existe'' AS resultado');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
