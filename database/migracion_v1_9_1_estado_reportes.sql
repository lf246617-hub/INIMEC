-- Aplicar una vez sobre 1.8.6/1.9.0, después de respaldar la base.
USE reportes_b31_3;
ALTER TABLE reportes
  ADD COLUMN estado_manual TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN paso_alcanzado TINYINT UNSIGNED NOT NULL DEFAULT 2;
-- EN_REVISION se muestra como «En proceso»; se conserva el ENUM existente.
UPDATE reportes SET
  paso_alcanzado=CASE WHEN estado='APROBADO' THEN 5 WHEN estado='EN_REVISION' THEN 3 ELSE 2 END,
  estado_manual=CASE WHEN estado IN ('CERRADO','CANCELADO') THEN 1 ELSE 0 END;
