-- Aplicar UNA VEZ después de 1.8.0, primero sobre una copia respaldada.
-- Solo agrega almacenamiento de invitaciones. No cambia reportes ni fórmulas.
CREATE TABLE auth_invitaciones (
 id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 id_usuario BIGINT UNSIGNED NOT NULL,
 codigo_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 expira_ms BIGINT NOT NULL,
 intentos TINYINT UNSIGNED NOT NULL DEFAULT 0,
 estado ENUM('pendiente','enviada','usada','revocada','fallida') NOT NULL,
 FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
 INDEX idx_invitacion_usuario (id_usuario,estado)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
