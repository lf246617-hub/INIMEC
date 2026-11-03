-- Aplicar una vez sobre 1.8.3, primero en una copia respaldada.
-- No asigna reportes históricos a un usuario sin evidencia de autoría.
-- Se conserva el ID incluso si se elimina el acceso del creador.
ALTER TABLE reportes ADD COLUMN autor_usuario_id BIGINT UNSIGNED NULL;
