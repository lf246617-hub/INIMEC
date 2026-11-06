-- Respaldar antes. Aplicar una vez después de 1.8.4. No elimina datos.
USE reportes_b31_3;
ALTER TABLE firmantes_catalogo
  ADD COLUMN predeterminado TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN rol_predeterminado VARCHAR(16)
    GENERATED ALWAYS AS (CASE WHEN activo=1 AND predeterminado=1 THEN rol ELSE NULL END) STORED,
  ADD UNIQUE KEY uq_firmante_predeterminado (rol_predeterminado);
