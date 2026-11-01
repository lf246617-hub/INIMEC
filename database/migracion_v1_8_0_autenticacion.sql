-- Aplicar UNA VEZ sobre una copia respaldada de la instalación 1.7.x.
-- No elimina usuarios, personal, reportes ni modifica fórmulas.
ALTER TABLE usuarios
 MODIFY rol ENUM('ADMINISTRADOR','ADMIN','CAPTURISTA','INSPECTOR','REVISOR','LECTURA') NOT NULL DEFAULT 'CAPTURISTA',
 ADD COLUMN cambio_clave_obligatorio TINYINT(1) NOT NULL DEFAULT 1;
CREATE TABLE auth_config (
 id TINYINT PRIMARY KEY,
 inicializado TINYINT(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB;
INSERT INTO auth_config (id,inicializado)
 SELECT 1, EXISTS(SELECT 1 FROM usuarios WHERE rol IN ('ADMIN','ADMINISTRADOR') AND hash_contrasena LIKE '$argon2id$%');
CREATE TABLE auth_sesiones (
 id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
 id_usuario BIGINT UNSIGNED NOT NULL,
 dispositivo VARCHAR(100) NOT NULL,
 creada_ms BIGINT NOT NULL,
 expira_ms BIGINT NOT NULL,
 actividad_ms BIGINT NOT NULL,
 rotada_ms BIGINT NOT NULL,
 revocada TINYINT(1) NOT NULL DEFAULT 0,
 FOREIGN KEY (id_usuario) REFERENCES usuarios(id_usuario) ON DELETE CASCADE,
 INDEX idx_sesion_usuario (id_usuario)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE auth_accesos (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 id_usuario BIGINT UNSIGNED NULL,
 evento VARCHAR(40) NOT NULL,
 dispositivo VARCHAR(100) NULL,
 creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX idx_acceso_usuario (id_usuario,creado_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE auth_intentos (
 clave CHAR(64) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 fallos INT NOT NULL DEFAULT 0,
 bloqueo_hasta_ms BIGINT NOT NULL DEFAULT 0
) ENGINE=InnoDB;
