SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
-- Instalación nueva únicamente. No importar sobre una base existente.
CREATE DATABASE reportes_b31_3 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE reportes_b31_3;
SET FOREIGN_KEY_CHECKS = 1;
CREATE TABLE personal (
  id_personal BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  puesto VARCHAR(100) NULL,
  especialidad VARCHAR(100) NULL,
  numero_certificacion VARCHAR(80) NULL,
  correo VARCHAR(150) NULL,
  telefono VARCHAR(40) NULL,
  activo TINYINT(1) NOT NULL DEFAULT 1,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_personal_correo (correo)
) ENGINE=InnoDB;
CREATE TABLE usuarios (
  id_usuario BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_personal BIGINT UNSIGNED NULL,
  nombre_usuario VARCHAR(80) NOT NULL,
  hash_contrasena VARCHAR(255) NOT NULL,
  rol ENUM('ADMINISTRADOR','CAPTURISTA','INSPECTOR','REVISOR','LECTURA') NOT NULL DEFAULT 'CAPTURISTA',
  activo TINYINT(1) NOT NULL DEFAULT 1,
  ultimo_acceso DATETIME NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_usuario_nombre (nombre_usuario),
  CONSTRAINT fk_usuario_personal FOREIGN KEY (id_personal) REFERENCES personal(id_personal) ON DELETE SET NULL
) ENGINE=InnoDB;
CREATE TABLE reportes (
  id_reporte BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  numero_reporte VARCHAR(80) NOT NULL,
  firmante_realizo_nombre VARCHAR(200) NULL,
  firmante_realizo_puesto VARCHAR(200) NULL,
  firmante_realizo_empresa VARCHAR(200) NULL,
  firmante_reviso_nombre VARCHAR(200) NULL,
  firmante_reviso_puesto VARCHAR(200) NULL,
  firmante_reviso_empresa VARCHAR(200) NULL,
  firmante_aprobo_nombre VARCHAR(200) NULL,
  firmante_aprobo_puesto VARCHAR(200) NULL,
  firmante_aprobo_empresa VARCHAR(200) NULL,
  firmante_recibe_nombre VARCHAR(200) NULL,
  firmante_recibe_puesto VARCHAR(200) NULL,
  firmante_recibe_empresa VARCHAR(200) NULL,

  udc VARCHAR(80) NULL,
  obra VARCHAR(255) NULL,
  cliente VARCHAR(180) NULL,
  contrato_numero VARCHAR(100) NULL,
  orden_servicio VARCHAR(100) NULL,
  isometrico_numero VARCHAR(100) NULL,
  nombre_linea VARCHAR(255) NULL,
  tag_sap VARCHAR(100) NULL,
  caja_numero VARCHAR(100) NULL,
  pozo VARCHAR(120) NULL,
  ubicacion_tecnica VARCHAR(255) NULL,
  area_contractual VARCHAR(180) NULL,
  localizacion VARCHAR(180) NULL,
  campo VARCHAR(180) NULL,
  descripcion_obra TEXT NULL,
  tipo_producto VARCHAR(100) NULL,
  norma_referencia VARCHAR(180) NULL,
  fecha_reporte DATE NULL,
  fecha_inspeccion_inicio DATE NULL,
  fecha_inspeccion_fin DATE NULL,
  fecha_inspeccion_previa DATE NULL,
  anio_construccion SMALLINT NULL,
  numero_hojas_isometrico INT UNSIGNED NULL,
  estado ENUM('BORRADOR','EN_REVISION','APROBADO','CERRADO','CANCELADO') NOT NULL DEFAULT 'BORRADOR',
  observaciones_generales TEXT NULL,
  creado_por BIGINT UNSIGNED NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reportes_numero (numero_reporte),
  KEY idx_reportes_udc (udc),
  KEY idx_reportes_cliente (cliente),
  KEY idx_reportes_fecha (fecha_reporte),
  CONSTRAINT fk_reportes_creador FOREIGN KEY (creado_por) REFERENCES personal(id_personal) ON DELETE SET NULL
) ENGINE=InnoDB;
CREATE TABLE datos_equipo (
  id_datos_equipo BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_reporte BIGINT UNSIGNED NOT NULL,
  identificador_equipo VARCHAR(100) NULL,
  tipo_equipo VARCHAR(100) NULL,
  nombre_linea VARCHAR(255) NULL,
  isometrico_numero VARCHAR(100) NULL,
  diametro_nominal_nps DECIMAL(8,3) NULL,
  diametro_exterior_pulg DECIMAL(10,4) NULL,
  especificacion_material VARCHAR(120) NULL,
  grupo_material VARCHAR(100) NULL,
  smys_psi DECIMAL(12,3) NULL,
  factor_diseno DECIMAL(8,5) NULL,
  factor_junta_e DECIMAL(8,5) NULL DEFAULT 1.00000,
  factor_reduccion_temperatura_w DECIMAL(8,5) NULL DEFAULT 1.00000,
  cedula VARCHAR(40) NULL,
  espesor_nominal_pulg DECIMAL(10,5) NULL,
  espesor_nominal_mm DECIMAL(10,4) NULL,
  fuente_datos VARCHAR(180) NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_equipo_reporte (id_reporte, identificador_equipo),
  KEY idx_equipo_nps (diametro_nominal_nps),
  CONSTRAINT fk_equipo_reporte FOREIGN KEY (id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE datos_operacion (
  id_datos_operacion BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_reporte BIGINT UNSIGNED NOT NULL,
  presion_operacion DECIMAL(14,5) NULL,
  unidad_presion ENUM('kg/cm2','psi','bar','kPa','MPa') NOT NULL DEFAULT 'kg/cm2',
  presion_operacion_psi DECIMAL(14,5) NULL,
  temperatura_operacion DECIMAL(10,4) NULL,
  unidad_temperatura ENUM('C','F') NOT NULL DEFAULT 'C',
  temperatura_operacion_f DECIMAL(10,4) NULL,
  fluido_servicio VARCHAR(120) NULL,
  fecha_inicio_operacion DATE NULL,
  presion_diseno DECIMAL(14,5) NULL,
  unidad_presion_diseno ENUM('kg/cm2','psi','bar','kPa','MPa') NULL,
  notas TEXT NULL,
  CONSTRAINT fk_operacion_reporte FOREIGN KEY (id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE,
  KEY idx_operacion_reporte (id_reporte)
) ENGINE=InnoDB;
CREATE TABLE inspecciones (
  id_inspeccion BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_reporte BIGINT UNSIGNED NOT NULL,
  fecha_inspeccion DATE NOT NULL,
  tipo_inspeccion VARCHAR(100) NULL,
  procedimiento VARCHAR(150) NULL,
  tecnica_principal VARCHAR(80) NULL,
  equipo_medicion VARCHAR(150) NULL,
  marca_equipo VARCHAR(100) NULL,
  modelo_equipo VARCHAR(100) NULL,
  serie_equipo VARCHAR(100) NULL,
  transductor VARCHAR(120) NULL,
  frecuencia_mhz DECIMAL(8,3) NULL,
  block_calibracion VARCHAR(150) NULL,
  condicion_superficie VARCHAR(100) NULL,
  realizado_por BIGINT UNSIGNED NULL,
  revisado_por BIGINT UNSIGNED NULL,
  notas TEXT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inspeccion_reporte FOREIGN KEY (id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE,
  CONSTRAINT fk_inspeccion_realizada FOREIGN KEY (realizado_por) REFERENCES personal(id_personal) ON DELETE SET NULL,
  CONSTRAINT fk_inspeccion_revisada FOREIGN KEY (revisado_por) REFERENCES personal(id_personal) ON DELETE SET NULL,
  KEY idx_inspeccion_fecha (fecha_inspeccion)
) ENGINE=InnoDB;
CREATE TABLE reporte_personal (
  id_reporte_personal BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_reporte BIGINT UNSIGNED NOT NULL,
  id_personal BIGINT UNSIGNED NOT NULL,
  funcion_en_reporte ENUM('CAPTURISTA','INSPECTOR','CALCULISTA','REVISOR','APROBADOR','RESPONSABLE') NOT NULL,
  fecha_asignacion DATE NULL,
  UNIQUE KEY uq_reporte_persona_funcion (id_reporte,id_personal,funcion_en_reporte),
  CONSTRAINT fk_rp_reporte FOREIGN KEY (id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE,
  CONSTRAINT fk_rp_personal FOREIGN KEY (id_personal) REFERENCES personal(id_personal) ON DELETE RESTRICT
) ENGINE=InnoDB;
CREATE TABLE elementos_inspeccion (
  id_elemento BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_reporte BIGINT UNSIGNED NOT NULL,
  id_datos_equipo BIGINT UNSIGNED NULL,
  numero_elemento VARCHAR(40) NOT NULL,
  descripcion_elemento VARCHAR(160) NOT NULL,
  nivel_inspeccion VARCHAR(30) NULL,
  diametro_nominal_nps DECIMAL(8,3) NULL,
  diametro_exterior_pulg DECIMAL(10,4) NULL,
  longitud_inspeccion_m DECIMAL(12,4) NULL,
  especificacion_material VARCHAR(120) NULL,
  espesor_nominal_pulg DECIMAL(10,5) NULL,
  espesor_inicial_pulg DECIMAL(10,5) NULL,
  espesor_promedio_actual_pulg DECIMAL(10,5) NULL,
  espesor_anterior_pulg VARCHAR(20) NULL,
  tecnica_espesor_actual VARCHAR(80) NULL,
  foto_referencia VARCHAR(255) NULL,
  notas TEXT NULL,
  UNIQUE KEY uq_elemento_reporte (id_reporte,numero_elemento),
  KEY idx_elemento_nps (diametro_nominal_nps),
  CONSTRAINT fk_elemento_reporte FOREIGN KEY (id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE,
  CONSTRAINT fk_elemento_equipo FOREIGN KEY (id_datos_equipo) REFERENCES datos_equipo(id_datos_equipo) ON DELETE SET NULL
) ENGINE=InnoDB;
CREATE TABLE mediciones_espesor (
  id_medicion BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_elemento BIGINT UNSIGNED NOT NULL,
  id_inspeccion BIGINT UNSIGNED NULL,
  fecha_medicion DATE NULL,
  localidad VARCHAR(60) NULL,
  lectura_numero SMALLINT UNSIGNED NULL,
  espesor_valor DECIMAL(12,6) NOT NULL,
  unidad ENUM('pulg','mm') NOT NULL DEFAULT 'pulg',
  espesor_pulg DECIMAL(12,6) NULL,
  espesor_mm DECIMAL(12,6) NULL,
  condicion_lectura ENUM('VALIDA','OBSTACULO','NO_MEDIBLE','REPETIR') NOT NULL DEFAULT 'VALIDA',
  observacion VARCHAR(255) NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_medicion_elemento FOREIGN KEY (id_elemento) REFERENCES elementos_inspeccion(id_elemento) ON DELETE CASCADE,
  CONSTRAINT fk_medicion_inspeccion FOREIGN KEY (id_inspeccion) REFERENCES inspecciones(id_inspeccion) ON DELETE SET NULL,
  KEY idx_medicion_elemento_fecha (id_elemento,fecha_medicion)
) ENGINE=InnoDB;
CREATE TABLE historial_espesores (
  id_historial BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_elemento BIGINT UNSIGNED NOT NULL,
  id_inspeccion BIGINT UNSIGNED NULL,
  fecha_registro DATE NOT NULL,
  espesor_minimo_pulg DECIMAL(12,6) NULL,
  espesor_maximo_pulg DECIMAL(12,6) NULL,
  espesor_promedio_pulg DECIMAL(12,6) NULL,
  espesor_minimo_mm DECIMAL(12,6) NULL,
  espesor_maximo_mm DECIMAL(12,6) NULL,
  espesor_promedio_mm DECIMAL(12,6) NULL,
  notas TEXT NULL,
  CONSTRAINT fk_historial_elemento FOREIGN KEY (id_elemento) REFERENCES elementos_inspeccion(id_elemento) ON DELETE CASCADE,
  CONSTRAINT fk_historial_inspeccion FOREIGN KEY (id_inspeccion) REFERENCES inspecciones(id_inspeccion) ON DELETE SET NULL,
  KEY idx_historial_elemento_fecha (id_elemento,fecha_registro)
) ENGINE=InnoDB;
CREATE TABLE calculos_espesor (
  id_calculo BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_elemento BIGINT UNSIGNED NOT NULL,
  id_inspeccion BIGINT UNSIGNED NULL,
  codigo_calculo VARCHAR(60) NOT NULL,
  norma_referencia VARCHAR(180) NULL,
  edicion_norma VARCHAR(40) NULL,
  presion_psi DECIMAL(14,5) NULL,
  presion_kg_cm2 DECIMAL(14,5) NULL,
  diametro_exterior_pulg DECIMAL(10,5) NULL,
  smys_psi DECIMAL(14,5) NULL,
  factor_material DECIMAL(10,6) NULL,
  factor_junta_e DECIMAL(10,6) NULL,
  factor_reduccion_w DECIMAL(10,6) NULL,
  factor_y DECIMAL(10,6) NULL,
  espesor_requerido_presion_pulg DECIMAL(12,6) NULL,
  espesor_minimo_estructural_pulg DECIMAL(12,6) NULL,
  espesor_minimo_alerta_pulg DECIMAL(12,6) NULL,
  espesor_actual_minimo_pulg DECIMAL(12,6) NULL,
  velocidad_corrosion_st_pulg_anio DECIMAL(12,8) NULL,
  velocidad_corrosion_lt_pulg_anio DECIMAL(12,8) NULL,
  velocidad_corrosion_diseno_pulg_anio DECIMAL(12,8) NULL,
  vida_remanente_anios DECIMAL(12,5) NULL,
  pmpo_psi DECIMAL(14,5) NULL,
  pmpo_kg_cm2 DECIMAL(14,5) NULL,
  fecha_proxima_inspeccion DATE NULL,
  fecha_retiro_probable DATE NULL,
  resultado_evaluacion ENUM('PENDIENTE','CUMPLE','NO_CUMPLE','REVISAR') NOT NULL DEFAULT 'PENDIENTE',
  formula_aplicada TEXT NULL,
  observaciones TEXT NULL,
  calculado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_calculo_elemento FOREIGN KEY (id_elemento) REFERENCES elementos_inspeccion(id_elemento) ON DELETE CASCADE,
  CONSTRAINT fk_calculo_inspeccion FOREIGN KEY (id_inspeccion) REFERENCES inspecciones(id_inspeccion) ON DELETE SET NULL,
  KEY idx_calculo_codigo (codigo_calculo),
  KEY idx_calculo_resultado (resultado_evaluacion)
) ENGINE=InnoDB;
CREATE TABLE observaciones (
  id_observacion BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_reporte BIGINT UNSIGNED NOT NULL,
  id_elemento BIGINT UNSIGNED NULL,
  tipo ENUM('HALLAZGO','RECOMENDACION','LIMITACION','NOTA') NOT NULL DEFAULT 'NOTA',
  severidad ENUM('INFORMATIVA','BAJA','MEDIA','ALTA','CRITICA') NOT NULL DEFAULT 'INFORMATIVA',
  descripcion TEXT NOT NULL,
  recomendacion TEXT NULL,
  responsable VARCHAR(150) NULL,
  fecha_compromiso DATE NULL,
  estado ENUM('ABIERTA','EN_PROCESO','ATENDIDA','CERRADA') NOT NULL DEFAULT 'ABIERTA',
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_observacion_reporte FOREIGN KEY (id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE,
  CONSTRAINT fk_observacion_elemento FOREIGN KEY (id_elemento) REFERENCES elementos_inspeccion(id_elemento) ON DELETE SET NULL
) ENGINE=InnoDB;
CREATE TABLE archivos_reporte (
  id_archivo BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_reporte BIGINT UNSIGNED NOT NULL,
  id_elemento BIGINT UNSIGNED NULL,
  tipo_archivo ENUM('PDF','FOTO','ISOMETRICO','ANEXO','OTRO') NOT NULL DEFAULT 'OTRO',
  nombre_archivo VARCHAR(255) NOT NULL,
  ruta_archivo VARCHAR(500) NOT NULL,
  mime_type VARCHAR(100) NULL,
  descripcion VARCHAR(255) NULL,
  hash_sha256 CHAR(64) NULL,
  cargado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_archivo_reporte FOREIGN KEY (id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE,
  CONSTRAINT fk_archivo_elemento FOREIGN KEY (id_elemento) REFERENCES elementos_inspeccion(id_elemento) ON DELETE SET NULL
) ENGINE=InnoDB;
CREATE TABLE catalogo_normas (
  id_norma BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  codigo_norma VARCHAR(80) NOT NULL,
  edicion VARCHAR(40) NULL,
  titulo VARCHAR(255) NULL,
  seccion_referencia VARCHAR(120) NULL,
  alcance TEXT NULL,
  verificada TINYINT(1) NOT NULL DEFAULT 0,
  notas TEXT NULL,
  UNIQUE KEY uq_norma_edicion_seccion (codigo_norma,edicion,seccion_referencia)
) ENGINE=InnoDB;
CREATE TABLE catalogo_diametros_exteriores (
  id_diametro BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  nps_pulg DECIMAL(8,3) NOT NULL,
  diametro_exterior_pulg DECIMAL(10,4) NOT NULL,
  norma_dimensional VARCHAR(80) NULL,
  edicion_norma VARCHAR(40) NULL,
  material_aplicable VARCHAR(120) NULL,
  verificado TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_nps_norma (nps_pulg,norma_dimensional,edicion_norma)
) ENGINE=InnoDB;
CREATE TABLE catalogo_clases_presion (
  id_clase BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  clase_nominal SMALLINT UNSIGNED NOT NULL,
  presion_equivalente_kg_cm2 DECIMAL(12,5) NOT NULL,
  presion_equivalente_psi DECIMAL(12,3) NULL,
  temperatura_referencia_c DECIMAL(8,3) NULL,
  material_grupo VARCHAR(120) NULL,
  edicion_norma VARCHAR(40) NULL,
  verificado TINYINT(1) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_clase_temp_material (clase_nominal,temperatura_referencia_c,material_grupo)
) ENGINE=InnoDB;
CREATE TABLE catalogo_espesor_estructural (
  id_espesor_catalogo BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  material VARCHAR(120) NOT NULL DEFAULT 'Acero al carbono',
  temperatura_c DECIMAL(8,3) NOT NULL DEFAULT 205.000,
  nps_pulg DECIMAL(8,3) NOT NULL,
  presion_equivalente_kg_cm2 DECIMAL(12,5) NOT NULL,
  espesor_minimo_mm DECIMAL(10,4) NOT NULL,
  espesor_minimo_pulg DECIMAL(10,5) NULL,
  edicion_norma VARCHAR(40) NULL,
  validado_tecnicamente TINYINT(1) NOT NULL DEFAULT 0,
  notas VARCHAR(255) NULL,
  UNIQUE KEY uq_espesor_structural (material,temperatura_c,nps_pulg,presion_equivalente_kg_cm2)
) ENGINE=InnoDB;
CREATE TABLE catalogo_formulas (
  id_formula BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  codigo_formula VARCHAR(60) NOT NULL,
  nombre VARCHAR(180) NOT NULL,
  norma_referencia VARCHAR(180) NULL,
  edicion_norma VARCHAR(40) NULL,
  expresion_referencia TEXT NULL,
  descripcion TEXT NULL,
  unidad_entrada VARCHAR(100) NULL,
  unidad_salida VARCHAR(100) NULL,
  requiere_validacion TINYINT(1) NOT NULL DEFAULT 1,
  activa TINYINT(1) NOT NULL DEFAULT 1,
  UNIQUE KEY uq_formula_codigo (codigo_formula)
) ENGINE=InnoDB;
CREATE TABLE historial_cambios (
  id_cambio BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  id_reporte BIGINT UNSIGNED NULL,
  id_personal BIGINT UNSIGNED NULL,
  entidad VARCHAR(80) NOT NULL,
  id_registro VARCHAR(80) NULL,
  accion ENUM('INSERTAR','ACTUALIZAR','ELIMINAR','EXPORTAR','APROBAR') NOT NULL,
  detalle TEXT NULL,
  fecha_cambio TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_cambio_reporte FOREIGN KEY (id_reporte) REFERENCES reportes(id_reporte) ON DELETE SET NULL,
  CONSTRAINT fk_cambio_personal FOREIGN KEY (id_personal) REFERENCES personal(id_personal) ON DELETE SET NULL,
  KEY idx_cambio_fecha (fecha_cambio)
) ENGINE=InnoDB;
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (0.125, 0.4050, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (0.250, 0.5400, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (0.375, 0.6750, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (0.500, 0.8400, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (0.750, 1.0500, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (1.000, 1.3150, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (1.250, 1.6600, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (1.500, 1.9000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (2.000, 2.3750, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (2.500, 2.8750, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (3.000, 3.5000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (3.500, 4.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (4.000, 4.5000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (5.000, 5.5630, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (6.000, 6.6250, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (8.000, 8.6250, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (10.000, 10.7500, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (12.000, 12.7500, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (14.000, 14.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (16.000, 16.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (18.000, 18.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (20.000, 20.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (22.000, 22.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (24.000, 24.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (26.000, 26.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (28.000, 28.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (30.000, 30.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (32.000, 32.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (34.000, 34.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (36.000, 36.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (38.000, 38.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (40.000, 40.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (42.000, 42.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (44.000, 44.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (46.000, 46.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (48.000, 48.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (52.000, 52.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (56.000, 56.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (60.000, 60.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (64.000, 64.0000, 0);
INSERT IGNORE INTO catalogo_diametros_exteriores (nps_pulg, diametro_exterior_pulg, verificado) VALUES (68.000, 68.0000, 0);
INSERT IGNORE INTO catalogo_clases_presion (clase_nominal, presion_equivalente_kg_cm2, presion_equivalente_psi, temperatura_referencia_c, material_grupo, verificado) VALUES (150, 20.03000, 292.000, 205.000, 'Acero al carbono', 0);
INSERT IGNORE INTO catalogo_clases_presion (clase_nominal, presion_equivalente_kg_cm2, presion_equivalente_psi, temperatura_referencia_c, material_grupo, verificado) VALUES (300, 52.02000, 740.000, 205.000, 'Acero al carbono', 0);
INSERT IGNORE INTO catalogo_clases_presion (clase_nominal, presion_equivalente_kg_cm2, presion_equivalente_psi, temperatura_referencia_c, material_grupo, verificado) VALUES (600, 104.04000, 1480.000, 205.000, 'Acero al carbono', 0);
INSERT IGNORE INTO catalogo_clases_presion (clase_nominal, presion_equivalente_kg_cm2, presion_equivalente_psi, temperatura_referencia_c, material_grupo, verificado) VALUES (900, 156.18000, 2220.000, 205.000, 'Acero al carbono', 0);
INSERT IGNORE INTO catalogo_clases_presion (clase_nominal, presion_equivalente_kg_cm2, presion_equivalente_psi, temperatura_referencia_c, material_grupo, verificado) VALUES (1500, 260.33000, 3700.000, 205.000, 'Acero al carbono', 0);
INSERT IGNORE INTO catalogo_clases_presion (clase_nominal, presion_equivalente_kg_cm2, presion_equivalente_psi, temperatura_referencia_c, material_grupo, verificado) VALUES (2500, 433.89000, 6160.000, 205.000, 'Acero al carbono', 0);
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.500, 20.03000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.500, 52.02000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.500, 104.04000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.500, 156.18000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.500, 260.33000, 1.4000, 0.05512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.500, 433.89000, 2.0300, 0.07992, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.750, 20.03000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.750, 52.02000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.750, 104.04000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.750, 156.18000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.750, 260.33000, 1.5200, 0.05984, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 0.750, 433.89000, 2.2900, 0.09016, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.000, 20.03000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.000, 52.02000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.000, 104.04000, 1.4000, 0.05512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.000, 156.18000, 1.4000, 0.05512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.000, 260.33000, 1.7800, 0.07008, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.000, 433.89000, 2.6700, 0.10512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.500, 20.03000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.500, 52.02000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.500, 104.04000, 1.7800, 0.07008, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.500, 156.18000, 1.7800, 0.07008, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.500, 260.33000, 2.2900, 0.09016, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 1.500, 433.89000, 3.6800, 0.14488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 2.000, 20.03000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 2.000, 52.02000, 1.4000, 0.05512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 2.000, 104.04000, 2.0300, 0.07992, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 2.000, 156.18000, 2.0300, 0.07992, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 2.000, 260.33000, 2.9200, 0.11496, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 2.000, 433.89000, 4.5700, 0.17992, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 3.000, 20.03000, 1.6500, 0.06496, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 3.000, 52.02000, 2.4100, 0.09488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 3.000, 104.04000, 3.4300, 0.13504, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 3.000, 156.18000, 3.4300, 0.13504, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 3.000, 260.33000, 4.9500, 0.19488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 3.000, 433.89000, 7.4900, 0.29488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 4.000, 20.03000, 1.5200, 0.05984, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 4.000, 52.02000, 2.4100, 0.09488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 4.000, 104.04000, 3.9400, 0.15512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 4.000, 156.18000, 3.9400, 0.15512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 4.000, 260.33000, 5.7200, 0.22520, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 4.000, 433.89000, 8.8900, 0.35000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 6.000, 20.03000, 1.2700, 0.05000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 6.000, 52.02000, 2.5400, 0.10000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 6.000, 104.04000, 4.4500, 0.17520, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 6.000, 156.18000, 4.8300, 0.19016, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 6.000, 260.33000, 7.4900, 0.29488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 6.000, 433.89000, 12.0700, 0.47520, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 8.000, 20.03000, 1.5200, 0.05984, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 8.000, 52.02000, 2.9200, 0.11496, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 8.000, 104.04000, 5.4600, 0.21496, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 8.000, 156.18000, 6.1000, 0.24016, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 8.000, 260.33000, 9.5300, 0.37520, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 8.000, 433.89000, 15.3700, 0.60512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 10.000, 20.03000, 2.0300, 0.07992, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 10.000, 52.02000, 3.3000, 0.12992, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 10.000, 104.04000, 6.2200, 0.24488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 10.000, 156.18000, 7.3700, 0.29016, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 10.000, 260.33000, 11.5600, 0.45512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 10.000, 433.89000, 18.9200, 0.74488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 12.000, 20.03000, 2.2900, 0.09016, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 12.000, 52.02000, 3.6800, 0.14488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 12.000, 104.04000, 6.8600, 0.27008, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 12.000, 156.18000, 8.5100, 0.33504, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 12.000, 260.33000, 13.4600, 0.52992, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 12.000, 433.89000, 21.9700, 0.86496, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 14.000, 20.03000, 2.2900, 0.09016, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 14.000, 52.02000, 3.9400, 0.15512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 14.000, 104.04000, 7.6200, 0.30000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 14.000, 156.18000, 9.2700, 0.36496, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 14.000, 260.33000, 14.8600, 0.58504, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 14.000, 433.89000, 22.4800, 0.88504, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 16.000, 20.03000, 2.5400, 0.10000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 16.000, 52.02000, 4.4500, 0.17520, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 16.000, 104.04000, 8.3800, 0.32992, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 16.000, 156.18000, 10.4100, 0.40984, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 16.000, 260.33000, 16.6400, 0.65512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 16.000, 433.89000, 25.5300, 1.00512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 18.000, 20.03000, 2.7900, 0.10984, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 18.000, 52.02000, 4.7000, 0.18504, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 18.000, 104.04000, 9.0200, 0.35512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 18.000, 156.18000, 11.5600, 0.45512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 18.000, 260.33000, 18.5400, 0.72992, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 18.000, 433.89000, 28.5800, 1.12520, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 20.000, 20.03000, 3.0500, 0.12008, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 20.000, 52.02000, 5.3300, 0.20984, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 20.000, 104.04000, 9.7800, 0.38504, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 20.000, 156.18000, 12.7000, 0.50000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 20.000, 260.33000, 20.4500, 0.80512, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 20.000, 433.89000, 31.6200, 1.24488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 24.000, 20.03000, 3.5600, 0.14016, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 24.000, 52.02000, 6.2200, 0.24488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 24.000, 104.04000, 11.4300, 0.45000, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 24.000, 156.18000, 15.1100, 0.59488, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 24.000, 260.33000, 24.3800, 0.95984, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_espesor_estructural (material, temperatura_c, nps_pulg, presion_equivalente_kg_cm2, espesor_minimo_mm, espesor_minimo_pulg, validado_tecnicamente, notas) VALUES ('Acero al carbono', 205.000, 24.000, 433.89000, 37.7200, 1.48504, 0, 'Dato transcrito de archivo suministrado; validar contra original');
INSERT IGNORE INTO catalogo_formulas
(codigo_formula,nombre,norma_referencia,edicion_norma,expresion_referencia,descripcion,unidad_entrada,unidad_salida,requiere_validacion)
VALUES
('ESP_PRESION_B313','Espesor requerido por presión interna','ASME B31.3','Confirmar edición','Según ecuación aplicable de la sección 304.1.2','Calcula el espesor requerido por presión con diámetro, presión y factores normativos. Revisar la ecuación exacta del Excel antes de programar.','pulg, psi, factores','pulg',1),
('ESP_ESTRUCTURAL','Espesor mínimo estructural','Tabla D.2a/D.2b del archivo suministrado','Pendiente','Consulta por NPS + presión convertida + temperatura','Busca un valor tabulado; no es una fórmula de diseño por presión.','NPS, kg/cm2, °C','mm o pulg',1),
('CORROSION_ST','Velocidad de corrosión corto plazo','API 570','Confirmar edición','(espesor_anterior - espesor_actual) / tiempo_entre_inspecciones','Calcula pérdida de espesor por año entre dos inspecciones. Evitar tasas negativas sin una regla documentada.','pulg, años','pulg/año',1),
('CORROSION_LT','Velocidad de corrosión largo plazo','API 570','Confirmar edición','(espesor_inicial - espesor_actual) / tiempo_desde_construccion','Calcula pérdida de espesor a largo plazo; validar fechas y criterio de cálculo.','pulg, años','pulg/año',1),
('VIDA_REMANENTE','Vida remanente estimada','API 570','Confirmar edición','(espesor_actual_minimo - espesor_minimo_requerido) / velocidad_corrosion','Estimación en años; requiere espesor mínimo aplicable y tasa de corrosión positiva.','pulg, pulg/año','años',1),
('PMPO','Presión máxima permisible de operación','ASME B31.3 / criterio del proyecto','Confirmar','Según ecuación aplicable y factores','Calcular únicamente después de verificar fórmula, factores, dimensiones y unidades.','pulg, psi, factores','psi o kg/cm2',1);
INSERT IGNORE INTO personal (id_personal, nombre, puesto, especialidad, activo) VALUES (1, 'Usuario de prueba', 'Capturista', 'Integridad mecánica', 1);

INSERT IGNORE INTO reportes (id_reporte, numero_reporte, udc, obra, cliente, nombre_linea, fecha_reporte, fecha_inspeccion_inicio, fecha_inspeccion_fin, norma_referencia, estado, creado_por) VALUES (1, 'DEMO-2026-001', 'UDC-DEMO-001', 'Reporte de demostración', 'Cliente de prueba', 'Línea de prueba', '2026-10-13', '2026-10-13', '2026-10-13', 'API 570 / ASME B31.3 - edición por confirmar', 'BORRADOR', 1);

INSERT IGNORE INTO datos_equipo (id_datos_equipo, id_reporte, identificador_equipo, tipo_equipo, nombre_linea, diametro_nominal_nps, diametro_exterior_pulg, especificacion_material, smys_psi, factor_junta_e, espesor_nominal_pulg, fuente_datos) VALUES (1, 1, 'EQ-DEMO-001', 'Tubería', 'Línea de prueba', 6.000, 6.6250, 'ASTM A106 Gr. B', 35000, 1.00000, 0.28000, 'Dato demostrativo: confirmar especificación real');

INSERT IGNORE INTO datos_operacion (id_datos_operacion, id_reporte, presion_operacion, unidad_presion, temperatura_operacion, unidad_temperatura, fluido_servicio, notas) VALUES (1, 1, 7.00000, 'kg/cm2', 30.0000, 'C', 'Fluido de prueba', 'Valores ilustrativos, no corresponden a una evaluación real.');

INSERT IGNORE INTO inspecciones (id_inspeccion, id_reporte, fecha_inspeccion, tipo_inspeccion, procedimiento, tecnica_principal, equipo_medicion, notas) VALUES (1, 1, '2026-10-13', 'Demostración', 'Procedimiento por confirmar', 'UT', 'Medidor de espesores de prueba', 'Registro ficticio para comprobar relaciones.');

INSERT IGNORE INTO elementos_inspeccion (id_elemento, id_reporte, id_datos_equipo, numero_elemento, descripcion_elemento, diametro_nominal_nps, diametro_exterior_pulg, especificacion_material, espesor_nominal_pulg, espesor_anterior_pulg, tecnica_espesor_actual) VALUES (1, 1, 1, '1', 'CARRETE DEMOSTRATIVO', 6.000, 6.6250, 'ASTM A106 Gr. B', 0.28000, 0.20000, 'UT');

INSERT IGNORE INTO mediciones_espesor
(id_medicion,id_elemento,id_inspeccion,fecha_medicion,localidad,lectura_numero,espesor_valor,unidad,espesor_pulg,espesor_mm,condicion_lectura,observacion)
VALUES
(1,1,1,'2026-10-13','12:00',1,0.190000,'pulg',0.190000,4.826000,'VALIDA','Dato ficticio de ejemplo'),
(2,1,1,'2026-10-13','03:00',2,0.194000,'pulg',0.194000,4.927600,'VALIDA','Dato ficticio de ejemplo'),
(3,1,1,'2026-10-13','06:00',3,0.188000,'pulg',0.188000,4.775200,'VALIDA','Dato ficticio de ejemplo'),
(4,1,1,'2026-10-13','09:00',4,0.192000,'pulg',0.192000,4.876800,'VALIDA','Dato ficticio de ejemplo');

INSERT IGNORE INTO historial_espesores (id_historial, id_elemento, id_inspeccion, fecha_registro, espesor_minimo_pulg, espesor_maximo_pulg, espesor_promedio_pulg, espesor_minimo_mm, espesor_maximo_mm, espesor_promedio_mm, notas) VALUES (1, 1, 1, '2026-10-13', 0.188000, 0.194000, 0.191000, 4.775200, 4.927600, 4.851400, 'Resumen ficticio de las cuatro lecturas de ejemplo');

INSERT IGNORE INTO observaciones (id_observacion, id_reporte, id_elemento, tipo, severidad, descripcion, recomendacion, estado) VALUES (1, 1, 1, 'NOTA', 'INFORMATIVA', 'Registro de demostración para validar el funcionamiento de la base de datos.', 'Reemplazar por hallazgos reales del inspector.', 'ABIERTA');


-- Migración aditiva para catálogo reutilizable B31.3. No elimina ni modifica tablas existentes.
CREATE TABLE IF NOT EXISTS catalogo_elementos_b313 (
  id_catalogo BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  no_elemento VARCHAR(50) NOT NULL,
  elemento VARCHAR(160) NOT NULL,
  diametro_nominal_pulg DECIMAL(8,3) DEFAULT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id_catalogo),
  UNIQUE KEY uq_catalogo_elementos_b313_no (no_elemento)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ejecutar sobre reportes_b31_3; no borra ningún dato.
USE reportes_b31_3;
CREATE TABLE IF NOT EXISTS reporte_catalogo_b313 (
 id_catalogo BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
 id_reporte BIGINT UNSIGNED NOT NULL,
 no_elemento VARCHAR(50) NOT NULL,
 elemento VARCHAR(160) NOT NULL,
 diametro_nominal_pulg DECIMAL(8,3) DEFAULT NULL,
 especificacion_material VARCHAR(120) DEFAULT NULL,
 UNIQUE KEY uq_reporte_elemento (id_reporte,no_elemento),
 CONSTRAINT fk_b313_catalogo_reporte FOREIGN KEY(id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS reporte_b313_borradores (
 id_reporte BIGINT UNSIGNED NOT NULL PRIMARY KEY,
 contenido LONGTEXT NOT NULL,
 actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 CONSTRAINT fk_b313_borrador_reporte FOREIGN KEY(id_reporte) REFERENCES reportes(id_reporte) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

-- Aplicar UNA VEZ después de 1.8.1/1.8.2, primero sobre una copia respaldada.
-- Presencia de la aplicación; no prolonga actividad ni duración de la sesión.
ALTER TABLE auth_sesiones ADD COLUMN presencia_ms BIGINT NOT NULL DEFAULT 0;

-- Aplicar una vez sobre 1.8.3, primero en una copia respaldada.
-- No asigna reportes históricos a un usuario sin evidencia de autoría.
-- Se conserva el ID incluso si se elimina el acceso del creador.
ALTER TABLE reportes ADD COLUMN autor_usuario_id BIGINT UNSIGNED NULL;

-- Respaldar antes. Aplicar una vez después de 1.8.4. No elimina datos.
USE reportes_b31_3;
ALTER TABLE firmantes_catalogo
  ADD COLUMN predeterminado TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN rol_predeterminado VARCHAR(16)
    GENERATED ALWAYS AS (CASE WHEN activo=1 AND predeterminado=1 THEN rol ELSE NULL END) STORED,
  ADD UNIQUE KEY uq_firmante_predeterminado (rol_predeterminado);

-- Aplicar una vez sobre 1.8.6/1.9.0, después de respaldar la base.
USE reportes_b31_3;
ALTER TABLE reportes
  ADD COLUMN estado_manual TINYINT(1) NOT NULL DEFAULT 0,
  ADD COLUMN paso_alcanzado TINYINT UNSIGNED NOT NULL DEFAULT 2;
-- EN_REVISION se muestra como «En proceso»; se conserva el ENUM existente.
UPDATE reportes SET
  paso_alcanzado=CASE WHEN estado='APROBADO' THEN 5 WHEN estado='EN_REVISION' THEN 3 ELSE 2 END,
  estado_manual=CASE WHEN estado IN ('CERRADO','CANCELADO') THEN 1 ELSE 0 END;

-- Aplicar una vez sobre 1.9.1, después de respaldar la base.
USE reportes_b31_3;
ALTER TABLE reportes
  ADD COLUMN eliminado_en DATETIME NULL DEFAULT NULL,
  ADD INDEX idx_reportes_eliminado_en (eliminado_en);
