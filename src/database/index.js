const mysql = require('mysql2/promise');
const dbConfig = require('../config/db-config');

const pool = mysql.createPool(dbConfig);

async function testConnection() {
  const [rows] = await pool.query('SELECT DATABASE() AS databaseName');
  return { connected: true, database: rows[0].databaseName };
}

async function listReports(term = '') {
  const like = `%${term}%`;
  const [rows] = await pool.execute(
    `SELECT id_reporte, numero_reporte, udc, cliente, obra, fecha_reporte, estado, estado_manual, paso_alcanzado, autor_usuario_id
     FROM reportes
     WHERE eliminado_en IS NULL AND (numero_reporte LIKE ? OR udc LIKE ? OR cliente LIKE ? OR obra LIKE ?)
     ORDER BY actualizado_en DESC LIMIT 200`,
    [like, like, like, like]
  );
  return rows;
}

async function getReport(id) {
  const [reports] = await pool.execute('SELECT * FROM reportes WHERE id_reporte = ? AND eliminado_en IS NULL', [id]);
  if (!reports.length) return null;
  const report = reports[0];
  const [equipment] = await pool.execute('SELECT * FROM datos_equipo WHERE id_reporte = ? LIMIT 1', [id]);
  const [operation] = await pool.execute('SELECT * FROM datos_operacion WHERE id_reporte = ? LIMIT 1', [id]);
  const [observations] = await pool.execute('SELECT * FROM observaciones WHERE id_reporte = ? ORDER BY id_observacion', [id]);
  return { report, equipment: equipment[0] || {}, operation: operation[0] || {}, observations };
}

async function saveReport(data) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const r = data.report || {};
    const e = data.equipment || {};
    const o = data.operation || {};
    let id = Number(r.id_reporte) || 0;

    let workflow = {estado:'BORRADOR',estado_manual:0,paso_alcanzado:2};
    if (id) {
      const [states] = await conn.execute('SELECT estado,estado_manual,paso_alcanzado FROM reportes WHERE id_reporte=? AND eliminado_en IS NULL FOR UPDATE', [id]);
      if (!states.length) throw new Error('Reporte no encontrado.');
      workflow = states[0];
    }
    r.estado = workflow.estado;
    await resolveReportSigners(conn, r, id);
    const reportFields = [
      'numero_reporte','udc','obra','cliente','contrato_numero','orden_servicio',
      'isometrico_numero','nombre_linea','tag_sap','caja_numero','pozo',
      'ubicacion_tecnica','area_contractual','localizacion','campo',
      'descripcion_obra','tipo_producto','norma_referencia','fecha_reporte',
      'fecha_inspeccion_inicio','fecha_inspeccion_fin','fecha_inspeccion_previa',
      'anio_construccion','numero_hojas_isometrico','estado','observaciones_generales',
      'firmante_realizo_id','firmante_reviso_id','firmante_aprobo_id','firmante_recibe_id',
      'firmante_realizo_nombre','firmante_realizo_puesto','firmante_realizo_empresa','firmante_reviso_nombre','firmante_reviso_puesto','firmante_reviso_empresa','firmante_aprobo_nombre','firmante_aprobo_puesto','firmante_aprobo_empresa','firmante_recibe_nombre','firmante_recibe_puesto','firmante_recibe_empresa'
    ];
    if (!r.numero_reporte || !String(r.numero_reporte).trim()) throw new Error('El número de reporte es obligatorio.');
    const vals = reportFields.map(k => (r[k] === '' || r[k] === undefined) ? null : r[k]);
    if (id) {
      await conn.execute(`UPDATE reportes SET ${reportFields.map(k => `\`${k}\` = ?`).join(', ')} WHERE id_reporte = ?`, [...vals, id]);
    } else {
      reportFields.push('creado_por','autor_usuario_id');
      vals.push(r.creado_por ?? null, r.autor_usuario_id ?? null);
      const [result] = await conn.execute(
        `INSERT INTO reportes (${reportFields.map(k => `\`${k}\``).join(', ')}) VALUES (${reportFields.map(() => '?').join(', ')})`,
        vals
      );
      id = result.insertId;
    }

    const equipmentFields = [
      'identificador_equipo','tipo_equipo','nombre_linea','isometrico_numero',
      'diametro_nominal_nps','diametro_exterior_pulg','especificacion_material',
      'grupo_material','smys_psi','factor_diseno','factor_junta_e',
      'factor_reduccion_temperatura_w','cedula','espesor_nominal_pulg','espesor_nominal_mm'
    ];
    const eVals = equipmentFields.map(k => (e[k] === '' || e[k] === undefined) ? null : e[k]);
    const [existingE] = await conn.execute('SELECT id_datos_equipo FROM datos_equipo WHERE id_reporte = ? LIMIT 1', [id]);
    if (existingE.length) {
      await conn.execute(`UPDATE datos_equipo SET ${equipmentFields.map(k => `\`${k}\` = ?`).join(', ')} WHERE id_datos_equipo = ?`, [...eVals, existingE[0].id_datos_equipo]);
    } else if (e.identificador_equipo || e.tipo_equipo || e.diametro_nominal_nps) {
      await conn.execute(`INSERT INTO datos_equipo (id_reporte, ${equipmentFields.map(k => `\`${k}\``).join(', ')}) VALUES (?, ${equipmentFields.map(() => '?').join(', ')})`, [id, ...eVals]);
    }

    const operationFields = [
      'presion_operacion','unidad_presion','presion_operacion_psi',
      'temperatura_operacion','unidad_temperatura','temperatura_operacion_f',
      'fluido_servicio','fecha_inicio_operacion','presion_diseno',
      'unidad_presion_diseno','notas'
    ];
    const oVals = operationFields.map(k => (o[k] === '' || o[k] === undefined) ? null : o[k]);
    const [existingO] = await conn.execute('SELECT id_datos_operacion FROM datos_operacion WHERE id_reporte = ? LIMIT 1', [id]);
    if (existingO.length) {
      await conn.execute(`UPDATE datos_operacion SET ${operationFields.map(k => `\`${k}\` = ?`).join(', ')} WHERE id_datos_operacion = ?`, [...oVals, existingO[0].id_datos_operacion]);
    } else if (o.presion_operacion || o.temperatura_operacion || o.fluido_servicio) {
      await conn.execute(`INSERT INTO datos_operacion (id_reporte, ${operationFields.map(k => `\`${k}\``).join(', ')}) VALUES (?, ${operationFields.map(() => '?').join(', ')})`, [id, ...oVals]);
    }

    await conn.commit();
    return { id, workflow, numero_reporte: r.numero_reporte, autor_usuario_id: r.autor_usuario_id, signers: Object.fromEntries(reportFields.filter(key => key.startsWith('firmante_')).map(key => [key,r[key] ?? null])) };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

async function getElements(reportId) {
  const [rows] = await pool.execute(
    `SELECT e.*,
       (SELECT GROUP_CONCAT(CONCAT(m.localidad, ': ', m.espesor_valor, ' ', m.unidad) ORDER BY m.lectura_numero SEPARATOR ' | ')
        FROM mediciones_espesor m WHERE m.id_elemento = e.id_elemento) AS lecturas
     FROM elementos_inspeccion e WHERE e.id_reporte = ? ORDER BY e.id_elemento`,
    [reportId]
  );
  return rows;
}

async function saveElements(payload) {
  const reportId = Number(payload.reportId);
  const elements = Array.isArray(payload.elements) ? payload.elements : [];
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [active] = await conn.execute('SELECT id_reporte FROM reportes WHERE id_reporte=? AND eliminado_en IS NULL FOR UPDATE', [reportId]);
    if (!active.length) throw new Error('El reporte ya no está disponible.');
    for (const item of elements) {
      const num = String(item.numero_elemento || '').trim();
      const desc = String(item.descripcion_elemento || '').trim();
      if (!num || !desc) continue;
      const fields = ['numero_elemento','descripcion_elemento','nivel_inspeccion','diametro_nominal_nps','diametro_exterior_pulg','longitud_inspeccion_m','especificacion_material','espesor_nominal_pulg','espesor_inicial_pulg','espesor_promedio_actual_pulg','espesor_anterior_pulg','tecnica_espesor_actual','notas'];
      const vals = fields.map(k => item[k] === '' || item[k] === undefined ? null : item[k]);
      if (item.id_elemento) {
        await conn.execute(`UPDATE elementos_inspeccion SET ${fields.map(k => `\`${k}\` = ?`).join(', ')} WHERE id_elemento = ? AND id_reporte = ?`, [...vals, Number(item.id_elemento), reportId]);
      } else {
        await conn.execute(`INSERT INTO elementos_inspeccion (id_reporte, ${fields.map(k => `\`${k}\``).join(', ')}) VALUES (?, ${fields.map(() => '?').join(', ')})`, [reportId, ...vals]);
      }
    }
    await conn.commit();
    return await getElements(reportId);
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}


async function saveB313Averages(payload) {
  const reportId = Number(payload.reportId);
  const rows = Array.isArray(payload.elements) ? payload.elements : [];
  if (!reportId) throw new Error('Guarda primero los datos generales del reporte.');
  let updated = 0;
  for (const item of rows) {
    const no = String(item.no || '').trim();
    const average = item.average === '' || item.average == null ? null : Number(item.average);
    if (!no || (average != null && (!Number.isFinite(average) || average <= 0))) continue;
    const [result] = await pool.execute(
      'UPDATE elementos_inspeccion e JOIN reportes r ON r.id_reporte=e.id_reporte SET e.espesor_promedio_actual_pulg = ? WHERE e.id_reporte = ? AND e.numero_elemento = ? AND r.eliminado_en IS NULL',
      [average, reportId, no]
    );
    updated += result.affectedRows;
  }
  return { updated };
}

async function deleteReport(id) {
  const [result] = await pool.execute('UPDATE reportes SET eliminado_en = CURRENT_TIMESTAMP WHERE id_reporte = ? AND eliminado_en IS NULL', [id]);
  if (!result.affectedRows) throw new Error('El reporte ya no está disponible.');
  return { deleted: true };
}

async function listDeletedReports(ownerId = null) {
  const [rows] = await pool.execute(
    `SELECT id_reporte,numero_reporte,cliente,estado,autor_usuario_id,eliminado_en
     FROM reportes WHERE eliminado_en IS NOT NULL${ownerId === null ? '' : ' AND autor_usuario_id = ?'}
     ORDER BY eliminado_en DESC`, ownerId === null ? [] : [ownerId]);
  return rows;
}

async function getDeletedReport(id) {
  const [rows] = await pool.execute('SELECT * FROM reportes WHERE id_reporte = ? AND eliminado_en IS NOT NULL', [id]);
  return rows.length ? {report:rows[0]} : null;
}

async function restoreReport(id) {
  const [result] = await pool.execute('UPDATE reportes SET eliminado_en = NULL WHERE id_reporte = ? AND eliminado_en IS NOT NULL', [id]);
  if (!result.affectedRows) throw new Error('El reporte ya no está en la papelera.');
  return { restored: true };
}

async function updateReportWorkflow({reportId, event, status}) {
  if (!Number.isSafeInteger(Number(reportId)) || Number(reportId) <= 0) throw new Error('Reporte inválido.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [rows] = await conn.execute('SELECT estado,estado_manual,paso_alcanzado FROM reportes WHERE id_reporte=? AND eliminado_en IS NULL FOR UPDATE', [Number(reportId)]);
    if (!rows.length) throw new Error('Reporte no encontrado.');
    const workflow = require('../services/report-workflow').nextReportWorkflow(rows[0],event,status);
    await conn.execute('UPDATE reportes SET estado=?,estado_manual=?,paso_alcanzado=? WHERE id_reporte=?', [workflow.estado,workflow.estado_manual,workflow.paso_alcanzado,Number(reportId)]);
    await conn.commit();
    return workflow;
  } catch (error) {await conn.rollback();throw error;}
  finally {conn.release();}
}

// Validación de esquema de solo lectura. La aplicación nunca aplica migraciones.
// Los errores de conexión conservan su diagnóstico; solo faltantes de esquema
// se convierten en una indicación de revisión manual.
async function verifySchema(sql) {
  try {
    await pool.query(sql);
  } catch (error) {
    if (['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR', 'ER_BAD_DB_ERROR'].includes(error.code)) {
      const missing = new Error('La base de datos no tiene el esquema requerido. No se modificó ninguna tabla. Solicita una revisión de las migraciones y un respaldo antes de continuar.');
      missing.code = 'INIMEC_SCHEMA_REQUIRED';
      throw missing;
    }
    throw error;
  }
}
let catalogSchemaInProgress = null;
async function ensureB313CatalogSchema() {
  if (!catalogSchemaInProgress) {
    catalogSchemaInProgress = verifySchema(
      'SELECT id_catalogo, no_elemento, elemento, diametro_nominal_pulg, especificacion_material FROM catalogo_elementos_b313 LIMIT 0'
    ).catch(error => { catalogSchemaInProgress = null; throw error; });
  }
  return catalogSchemaInProgress;
}

async function listB313Catalog() {
  await ensureB313CatalogSchema();
  const [rows] = await pool.query('SELECT id_catalogo, no_elemento, elemento, diametro_nominal_pulg, especificacion_material FROM catalogo_elementos_b313 ORDER BY no_elemento');
  return rows;
}
async function saveB313Catalog(rows) {
  await ensureB313CatalogSchema();
  if (!Array.isArray(rows)) throw new Error('Formato de catálogo inválido.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    for (const row of rows) {
      const no = String(row.no_elemento ?? '').trim();
      const elemento = String(row.elemento ?? '').trim();
      const d = row.diametro_nominal_pulg === '' || row.diametro_nominal_pulg == null ? null : Number(row.diametro_nominal_pulg);
      if (!no && !elemento && d == null) continue;
      if (!no || !elemento) throw new Error('Cada elemento debe tener No. y descripción.');
      if (d != null && (!Number.isFinite(d) || d <= 0)) throw new Error(`D inválido en el elemento ${no}.`);
      if (row.id_catalogo) {
        await conn.execute('UPDATE catalogo_elementos_b313 SET no_elemento=?, elemento=?, diametro_nominal_pulg=?, especificacion_material=? WHERE id_catalogo=?', [no, elemento, d, String(row.especificacion_material ?? "").trim() || null, Number(row.id_catalogo)]);
      } else {
        await conn.execute('INSERT INTO catalogo_elementos_b313 (no_elemento, elemento, diametro_nominal_pulg, especificacion_material) VALUES (?, ?, ?, ?)', [no, elemento, d, String(row.especificacion_material ?? "").trim() || null]);
      }
    }
    await conn.commit();
    return await listB313Catalog();
  } catch (err) { await conn.rollback(); throw err; } finally { conn.release(); }
}
async function deleteB313Catalog(id) { await ensureB313CatalogSchema(); await pool.execute('DELETE FROM catalogo_elementos_b313 WHERE id_catalogo=?', [Number(id)]); return {deleted:true}; }
async function getB313Diameter(nps) {
  const [rows] = await pool.execute('SELECT diametro_exterior_pulg, verificado FROM catalogo_diametros_exteriores WHERE nps_pulg=? ORDER BY verificado DESC LIMIT 1', [Number(nps)]);
  return rows[0] || null;
}


// Datos propios de cada reporte: comprobar sin crear ni alterar tablas.
let reportWorkspaceReady = null;
async function ensureReportWorkspace() {
  if (!reportWorkspaceReady) {
    reportWorkspaceReady = (async () => {
      await verifySchema('SELECT id_catalogo, id_reporte, no_elemento, elemento, diametro_nominal_pulg, especificacion_material FROM reporte_catalogo_b313 LIMIT 0');
      await verifySchema('SELECT id_reporte, contenido, actualizado_en FROM reporte_b313_borradores LIMIT 0');
    })().catch(error => { reportWorkspaceReady = null; throw error; });
  }
  return reportWorkspaceReady;
}

async function listReportB313Catalog(reportId) {
  await ensureReportWorkspace();
  const [rows] = await pool.execute(`SELECT id_catalogo, no_elemento, elemento, diametro_nominal_pulg, especificacion_material
    FROM reporte_catalogo_b313 WHERE id_reporte = ? ORDER BY id_catalogo`, [Number(reportId)]);
  return rows;
}
async function saveReportB313Catalog({reportId, rows}) {
  await ensureReportWorkspace();
  const id = Number(reportId);
  if (!Number.isInteger(id) || id <= 0 || !Array.isArray(rows)) throw new Error('Reporte o elementos inválidos.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [exists] = await conn.execute('SELECT id_reporte FROM reportes WHERE id_reporte = ? AND eliminado_en IS NULL FOR UPDATE', [id]);
    if (!exists.length) throw new Error('No se encontró el reporte que se intenta guardar.');
    const [previous] = await conn.execute('SELECT id_catalogo,no_elemento FROM reporte_catalogo_b313 WHERE id_reporte = ?', [id]);
    const numbering = require('../render/js/domain/element-inputs');
    const normalized = numbering.numbers(rows.map(row => ({value:row.no_elemento,original:previous.find(old=>Number(old.id_catalogo)===Number(row.id_catalogo))?.no_elemento})));
    if (Object.keys(normalized.errors).length) throw new Error(Object.values(normalized.errors)[0]);
    rows = rows.map((row,index)=>({...row,no_elemento:normalized.values[index]}));
    const seen = new Set();
    for (const r of rows) {
      const no = String(r.no_elemento || '').trim(), name = String(r.elemento || '').trim();
      const nps = r.diametro_nominal_pulg === '' || r.diametro_nominal_pulg == null ? null : Number(r.diametro_nominal_pulg);
      if (!no || !name) throw new Error('Completa el número y el nombre de cada elemento.');
      if (seen.has(no.toLowerCase())) throw new Error('Hay elementos con números repetidos.');
      seen.add(no.toLowerCase());
      if (nps != null && (!Number.isFinite(nps) || nps <= 0)) throw new Error('Diámetro inválido en ' + no);
      await conn.execute(`INSERT INTO reporte_catalogo_b313
        (id_reporte, no_elemento, elemento, diametro_nominal_pulg, especificacion_material)
        VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE no_elemento=VALUES(no_elemento), elemento=VALUES(elemento),
        diametro_nominal_pulg=VALUES(diametro_nominal_pulg), especificacion_material=VALUES(especificacion_material)`,
        [id, no, name, nps, String(r.especificacion_material || '').trim() || null]);
    }
    // Sincronización del catálogo del reporte solamente; no toca otros reportes.
    const old = await conn.execute('SELECT no_elemento FROM reporte_catalogo_b313 WHERE id_reporte = ?', [id]);
    for (const row of old[0]) {
      if (!seen.has(String(row.no_elemento).toLowerCase())) await conn.execute('DELETE FROM reporte_catalogo_b313 WHERE id_reporte=? AND no_elemento=?', [id,row.no_elemento]);
    }
    await conn.commit();
  } catch (err) { await conn.rollback(); throw err; }
  finally { conn.release(); }
  return listReportB313Catalog(id);
}
async function getReportB313Draft(reportId) {
  await ensureReportWorkspace();
  const [rows] = await pool.execute('SELECT contenido FROM reporte_b313_borradores WHERE id_reporte=?', [Number(reportId)]);
  if (!rows.length) return null;
  try { return JSON.parse(rows[0].contenido); }
  catch { throw new Error('No se pudo leer el reporte guardado. Solicita ayuda al administrador.'); }
}
async function saveReportB313Draft({reportId, draft}) {
  await ensureReportWorkspace();
  const id = Number(reportId);
  if (!Number.isInteger(id) || id <= 0 || !draft || !Array.isArray(draft.rows)) throw new Error('Borrador inválido.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [active] = await conn.execute('SELECT id_reporte FROM reportes WHERE id_reporte=? AND eliminado_en IS NULL FOR UPDATE', [id]);
    if (!active.length) throw new Error('El reporte ya no está disponible.');
    await conn.execute(`INSERT INTO reporte_b313_borradores (id_reporte,contenido) VALUES (?,?)
      ON DUPLICATE KEY UPDATE contenido=VALUES(contenido)`, [id, JSON.stringify(draft)]);
    await conn.execute('DELETE FROM reporte_elemento_anios WHERE id_reporte=?', [id]);
    for (const [index, row] of draft.rows.entries()) {
      const year = value => value === '' || value == null || !Number.isInteger(Number(value)) || Number(value) < 1900 || Number(value) > 2100 ? null : Number(value);
      await conn.execute('INSERT INTO reporte_elemento_anios (id_reporte,orden_fila,numero_elemento,anio_inspeccion_previa,anio_construccion) VALUES (?,?,?,?,?)', [id,index,String(row.no || '').slice(0,50),year(row.previousYear),year(row.buildYear)]);
    }
    await conn.commit();
  } catch(error) { await conn.rollback(); throw error; }
  finally { conn.release(); }
  return { saved: true };
}

module.exports = { listDeletedReports, getDeletedReport, restoreReport, updateReportWorkflow, testConnection, listReports, getReport, saveReport, getElements, saveElements, saveB313Averages, deleteReport, listB313Catalog, saveB313Catalog, deleteB313Catalog, getB313Diameter, listReportB313Catalog, saveReportB313Catalog, getReportB313Draft, saveReportB313Draft };

const signerRolesDb = ['realizo','reviso','aprobo','recibe'];
async function listSignerCatalog() {
  const [rows] = await pool.execute('SELECT id,nombre,puesto,empresa,rol,predeterminado FROM firmantes_catalogo WHERE activo=1 ORDER BY nombre,id');
  return rows;
}
async function saveSignerPerson(person) {
  if (!person || !signerRolesDb.includes(person.rol)) throw new Error('Rol de firmante inválido.');
  const values = ['nombre','puesto','empresa'].map(key => String(person[key] || '').trim());
  if (!values[0] || values.some(value => value.length > 200)) throw new Error('Indica un nombre y usa como máximo 200 caracteres por campo.');
  const preferred = [true, 1, '1'].includes(person.predeterminado) ? 1 : 0;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (preferred)
      await conn.execute('UPDATE firmantes_catalogo SET predeterminado=0 WHERE rol=? AND predeterminado=1', [person.rol]);
    let id = Number(person.id);
    if (person.id) {
      const [result] = await conn.execute('UPDATE firmantes_catalogo SET nombre=?,puesto=?,empresa=?,rol=?,predeterminado=? WHERE id=? AND activo=1', [...values,person.rol,preferred,id]);
      if (!result.affectedRows) throw new Error('La persona ya no está disponible.');
    } else {
      const [result] = await conn.execute('INSERT INTO firmantes_catalogo (nombre,puesto,empresa,rol,predeterminado) VALUES (?,?,?,?,?)', [...values,person.rol,preferred]);
      id = result.insertId;
    }
    await conn.commit();
    return { id };
  } catch (error) {
    await conn.rollback();
    if (['ER_DUP_ENTRY', 'ER_LOCK_DEADLOCK'].includes(error.code))
      throw new Error('Otro cambio de firmantes ocurrió al guardar. Actualiza el catálogo y vuelve a intentar.');
    throw error;
  }
  finally { conn.release(); }
}

async function setDefaultSigner({id, enabled}) {
  if (!Number.isSafeInteger(Number(id)) || Number(id) <= 0 || typeof enabled !== 'boolean')
    throw new Error('Firmante o selección inválidos.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [people] = await conn.execute('SELECT id,rol FROM firmantes_catalogo WHERE id=? AND activo=1 FOR UPDATE', [Number(id)]);
    if (!people.length) throw new Error('La persona ya no está disponible.');
    if (enabled) await conn.execute('UPDATE firmantes_catalogo SET predeterminado=0 WHERE rol=? AND predeterminado=1', [people[0].rol]);
    await conn.execute('UPDATE firmantes_catalogo SET predeterminado=? WHERE id=? AND activo=1', [Number(enabled),Number(id)]);
    await conn.commit();
    return {id:Number(id),predeterminado:Number(enabled)};
  } catch (error) {
    await conn.rollback();
    if (['ER_DUP_ENTRY','ER_LOCK_DEADLOCK'].includes(error.code))
      throw new Error('Otro cambio de firmantes ocurrió al guardar. Actualiza el catálogo y vuelve a intentar.');
    throw error;
  }
  finally { conn.release(); }
}
module.exports.setDefaultSigner = setDefaultSigner;
async function deleteSignerPerson(id) {
  await pool.execute('UPDATE firmantes_catalogo SET activo=0,predeterminado=0 WHERE id=?', [Number(id)]);
  return { deleted: true };
}
async function resolveReportSigners(conn, record, id) {
  // Una selección existente conserva la copia histórica, aunque cambie el catálogo.
  let previous = {};
  if (id) { const [rows] = await conn.execute('SELECT * FROM reportes WHERE id_reporte=?', [id]); previous = rows[0] || {}; }
  for (const role of signerRolesDb) {
    const key = `firmante_${role}_id`;
    if (!Object.hasOwn(record,key)) continue;
    const selected = Number(record[key]) || null;
    record[key] = selected;
    let person = null;
    if (selected && selected === Number(previous[key])) {
      person = Object.fromEntries(['nombre','puesto','empresa'].map(part => [part,previous[`firmante_${role}_${part}`]]));
    } else if(selected) {
      const [rows] = await conn.execute('SELECT nombre,puesto,empresa FROM firmantes_catalogo WHERE id=? AND rol=? AND activo=1', [selected,role]);
      if (!rows.length) throw new Error('El firmante seleccionado ya no está disponible para ese rol.');
      person = rows[0];
    }
    for (const part of ['nombre','puesto','empresa']) record[`firmante_${role}_${part}`] = person?.[part] ?? null;
  }
}
module.exports.listSignerCatalog = listSignerCatalog;
module.exports.saveSignerPerson = saveSignerPerson;
module.exports.deleteSignerPerson = deleteSignerPerson;
