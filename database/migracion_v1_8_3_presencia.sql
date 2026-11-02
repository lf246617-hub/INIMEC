-- Aplicar UNA VEZ después de 1.8.1/1.8.2, primero sobre una copia respaldada.
-- Presencia de la aplicación; no prolonga actividad ni duración de la sesión.
ALTER TABLE auth_sesiones ADD COLUMN presencia_ms BIGINT NOT NULL DEFAULT 0;
