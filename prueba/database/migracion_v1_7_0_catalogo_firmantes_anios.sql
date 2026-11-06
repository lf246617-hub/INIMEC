-- Aplicar una vez después de 1.6.0, sobre la base seleccionada y respaldada.
CREATE TABLE firmantes_catalogo (
 id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 nombre VARCHAR(200) NOT NULL,
 puesto VARCHAR(200) NOT NULL,
 empresa VARCHAR(200) NOT NULL,
 rol ENUM('realizo','reviso','aprobo','recibe') NOT NULL,
 activo TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE reporte_elemento_anios (
 id_reporte BIGINT UNSIGNED NOT NULL,
 orden_fila INT UNSIGNED NOT NULL,
 numero_elemento VARCHAR(50) NOT NULL,
 anio_inspeccion_previa SMALLINT UNSIGNED NULL,
 anio_construccion SMALLINT UNSIGNED NULL,
 PRIMARY KEY (id_reporte, orden_fila),
 FOREIGN KEY (id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
ALTER TABLE reportes
 ADD COLUMN firmante_realizo_id BIGINT UNSIGNED NULL,
 ADD CONSTRAINT fk_firmante_realizo FOREIGN KEY (firmante_realizo_id) REFERENCES firmantes_catalogo(id) ON DELETE SET NULL,
 ADD COLUMN firmante_reviso_id BIGINT UNSIGNED NULL,
 ADD CONSTRAINT fk_firmante_reviso FOREIGN KEY (firmante_reviso_id) REFERENCES firmantes_catalogo(id) ON DELETE SET NULL,
 ADD COLUMN firmante_aprobo_id BIGINT UNSIGNED NULL,
 ADD CONSTRAINT fk_firmante_aprobo FOREIGN KEY (firmante_aprobo_id) REFERENCES firmantes_catalogo(id) ON DELETE SET NULL,
 ADD COLUMN firmante_recibe_id BIGINT UNSIGNED NULL,
 ADD CONSTRAINT fk_firmante_recibe FOREIGN KEY (firmante_recibe_id) REFERENCES firmantes_catalogo(id) ON DELETE SET NULL;
INSERT INTO firmantes_catalogo (nombre,puesto,empresa,rol) SELECT DISTINCT firmante_realizo_nombre,COALESCE(firmante_realizo_puesto,''),COALESCE(firmante_realizo_empresa,''),'realizo' FROM reportes WHERE COALESCE(firmante_realizo_nombre,'') <> '';
UPDATE reportes r JOIN firmantes_catalogo c ON c.rol='realizo' AND c.nombre=r.firmante_realizo_nombre AND c.puesto=COALESCE(r.firmante_realizo_puesto,'') AND c.empresa=COALESCE(r.firmante_realizo_empresa,'') SET r.firmante_realizo_id=c.id;
INSERT INTO firmantes_catalogo (nombre,puesto,empresa,rol) SELECT DISTINCT firmante_reviso_nombre,COALESCE(firmante_reviso_puesto,''),COALESCE(firmante_reviso_empresa,''),'reviso' FROM reportes WHERE COALESCE(firmante_reviso_nombre,'') <> '';
UPDATE reportes r JOIN firmantes_catalogo c ON c.rol='reviso' AND c.nombre=r.firmante_reviso_nombre AND c.puesto=COALESCE(r.firmante_reviso_puesto,'') AND c.empresa=COALESCE(r.firmante_reviso_empresa,'') SET r.firmante_reviso_id=c.id;
INSERT INTO firmantes_catalogo (nombre,puesto,empresa,rol) SELECT DISTINCT firmante_aprobo_nombre,COALESCE(firmante_aprobo_puesto,''),COALESCE(firmante_aprobo_empresa,''),'aprobo' FROM reportes WHERE COALESCE(firmante_aprobo_nombre,'') <> '';
UPDATE reportes r JOIN firmantes_catalogo c ON c.rol='aprobo' AND c.nombre=r.firmante_aprobo_nombre AND c.puesto=COALESCE(r.firmante_aprobo_puesto,'') AND c.empresa=COALESCE(r.firmante_aprobo_empresa,'') SET r.firmante_aprobo_id=c.id;
INSERT INTO firmantes_catalogo (nombre,puesto,empresa,rol) SELECT DISTINCT firmante_recibe_nombre,COALESCE(firmante_recibe_puesto,''),COALESCE(firmante_recibe_empresa,''),'recibe' FROM reportes WHERE COALESCE(firmante_recibe_nombre,'') <> '';
UPDATE reportes r JOIN firmantes_catalogo c ON c.rol='recibe' AND c.nombre=r.firmante_recibe_nombre AND c.puesto=COALESCE(r.firmante_recibe_puesto,'') AND c.empresa=COALESCE(r.firmante_recibe_empresa,'') SET r.firmante_recibe_id=c.id;
