const {displayNumber} = require('../render/js/domain/element-inputs');
const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const JSZip = require('jszip');
const { DOMParser, XMLSerializer } = require('@xmldom/xmldom');
const {
  ELEMENTS_PER_SHEET,
  FIRST_ELEMENT_ROW,
  PRINT_AREA,
  ELEMENT_COLUMNS,
  headerValues,
  number,
  remainingLifeValue,
  nominalDiameter
} = require('./template-map');

const TEMPLATE_PATH = path.resolve(
  __dirname,
  '../../assets/templates/PLANTILLA.xlsx'
);
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACKAGE_REL =
  'http://schemas.openxmlformats.org/package/2006/relationships';
const CONTENT = 'http://schemas.openxmlformats.org/package/2006/content-types';
const XR = 'http://schemas.microsoft.com/office/spreadsheetml/2014/revision';
const VT =
  'http://schemas.openxmlformats.org/officeDocument/2006/docPropsVTypes';
const serializer = new XMLSerializer();
const cellIndexes = new WeakMap();

function xml(text) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text))
    throw new Error('La plantilla contiene declaraciones XML no admitidas.');
  return new DOMParser({
    onError: (level, message) => {
      if (level !== 'warning')
        throw new Error(`XML de plantilla inválido: ${message}`);
    }
  }).parseFromString(text, 'application/xml');
}
function nodes(root, name, namespace = NS) {
  return [...root.getElementsByTagNameNS(namespace, name)];
}
function remove(node) {
  node?.parentNode?.removeChild(node);
}
function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}
function element(doc, name, namespace = NS) {
  return doc.createElementNS(namespace, name);
}
function setText(node, value) {
  clear(node);
  const text = String(value)
    .toWellFormed()
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '');
  node.appendChild(node.ownerDocument.createTextNode(text));
}
function serialize(doc) {
  return serializer.serializeToString(doc);
}
function excelDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime()))
    value = value.toISOString().slice(0, 10);
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:T.*)?$/);
  if (!match) return null;
  const timestamp = Date.UTC(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );
  const date = new Date(timestamp);
  if (date.toISOString().slice(0, 10) !== match.slice(1).join('-')) return null;
  return (timestamp - Date.UTC(1899, 11, 30)) / 86400000;
}
function columnIndex(address) {
  return address
    .match(/^[A-Z]+/)[0]
    .split('')
    .reduce((index, char) => index * 26 + char.charCodeAt(0) - 64, 0);
}
function cellAt(doc, address) {
  let index = cellIndexes.get(doc);
  if (!index) {
    index = new Map(
      nodes(doc, 'c').map(cell => [cell.getAttribute('r'), cell])
    );
    cellIndexes.set(doc, index);
  }
  let cell = index.get(address);
  if (cell) return cell;
  const rowIndex = address.match(/\d+$/)[0];
  const sheetData = nodes(doc, 'sheetData')[0];
  let row = nodes(sheetData, 'row').find(
    candidate => candidate.getAttribute('r') === rowIndex
  );
  if (!row) {
    row = element(doc, 'row');
    row.setAttribute('r', rowIndex);
    const next = [...sheetData.childNodes].find(
      candidate =>
        candidate.nodeType === 1 &&
        Number(candidate.getAttribute('r')) > Number(rowIndex)
    );
    sheetData.insertBefore(row, next || null);
  }
  cell = element(doc, 'c');
  cell.setAttribute('r', address);
  const next = [...row.childNodes].find(
    candidate =>
      candidate.nodeType === 1 &&
      columnIndex(candidate.getAttribute('r')) > columnIndex(address)
  );
  row.insertBefore(cell, next || null);
  index.set(address, cell);
  return cell;
}
function clearCell(cell) {
  for (const child of [...cell.childNodes])
    if (child.nodeType === 1 && ['f', 'v', 'is'].includes(child.localName))
      remove(child);
  cell.removeAttribute('t');
}
function writeCell(doc, address, rawValue, kind = 'text') {
  const cell = cellAt(doc, address);
  clearCell(cell);
  let value = rawValue;
  if (kind === 'number') value = number(value);
  if (kind === 'remainingLife') value = remainingLifeValue(value);
  if (kind === 'nps') value = nominalDiameter(value);
  if (kind === 'date') value = excelDate(value);
  if (kind === 'previous') {
    value =
      typeof value === 'string' && value.trim().toUpperCase() === 'NE'
        ? 'NE'
        : number(value);
  }
  if (
    value === null ||
    value === undefined ||
    value === '' ||
    (typeof value === 'number' && !Number.isFinite(value))
  )
    return;
  if (typeof value === 'number') {
    const v = element(doc, 'v');
    setText(v, value);
    cell.appendChild(v);
  } else {
    // Inline strings keep names beginning with '=' as literal data, never formulas.
    cell.setAttribute('t', 'inlineStr');
    const inline = element(doc, 'is'),
      text = element(doc, 't');
    text.setAttribute('xml:space', 'preserve');
    setText(text, value);
    inline.appendChild(text);
    cell.appendChild(inline);
  }
}
function cleanSheet(doc) {
  for (const formula of nodes(doc, 'f')) {
    if (/#REF!|\[\d+\]/.test(formula.textContent))
      clearCell(formula.parentNode);
  }
  for (const rule of nodes(doc, 'cfRule')) {
    if (
      nodes(rule, 'formula').some(formula =>
        /#REF!|\[\d+\]/.test(formula.textContent)
      )
    )
      remove(rule);
  }
  for (const format of nodes(doc, 'conditionalFormatting'))
    if (!nodes(format, 'cfRule').length) remove(format);
  for (const selection of nodes(doc, 'selection')) {
    selection.setAttribute('activeCell', 'A1');
    selection.setAttribute('sqref', 'A1');
  }
  const properties = nodes(doc, 'sheetPr')[0];
  let page = nodes(properties, 'pageSetUpPr')[0];
  if (!page) {
    page = element(doc, 'pageSetUpPr');
    properties.appendChild(page);
  }
  page.setAttribute('fitToPage', '1');
  const setup = nodes(doc, 'pageSetup')[0];
  setup.removeAttribute('scale');
  setup.setAttribute('fitToWidth', '1');
  setup.setAttribute('fitToHeight', '1');
  // Paper dimensions and orientation otherwise stay exactly as supplied.
}
function fillSheet(doc, payload, page, count) {
  cleanSheet(doc);
  doc.documentElement.setAttributeNS(
    XR,
    'xr:uid',
    `{${randomUUID().toUpperCase()}}`
  );
  for (const [address, value, kind] of headerValues(payload, page + 1, count))
    writeCell(doc, address, value, kind);
  const chunk = payload.elements.slice(
    page * ELEMENTS_PER_SHEET,
    (page + 1) * ELEMENTS_PER_SHEET
  );
  for (let index = 0; index < ELEMENTS_PER_SHEET; index++) {
    for (const [column, key, kind] of ELEMENT_COLUMNS)
      writeCell(
        doc,
        `${column}${FIRST_ELEMENT_ROW + index}`,
        key === 'no' ? displayNumber(chunk[index]?.[key]) : chunk[index]?.[key],
        kind
      );
  }
  const signatures = payload.signatures || {};
  for (const [column, key] of [
    ['C', 'realizo'],
    ['J', 'reviso'],
    ['P', 'aprobo'],
    ['U', 'recibe']
  ]) {
    for (const [row, field] of [
      [54, 'name'],
      [55, 'role'],
      [56, 'qualification']
    ])
      writeCell(doc, `${column}${row}`, signatures[key]?.[field]);
  }
  // The original observation formula refers to the first element of each page.
  const cached = number(chunk[0]?.pmpoKg);
  writeCell(doc, 'J46', cached, 'number');
  if (cached !== null) {
    const cell = cellAt(doc, 'J46'),
      formula = element(doc, 'f');
    setText(formula, 'W28');
    cell.insertBefore(formula, cell.firstChild);
  }
}
function updateAppMetadata(doc, names) {
  const headings = nodes(
    doc,
    'HeadingPairs',
    doc.documentElement.namespaceURI
  )[0];
  const titles = nodes(
    doc,
    'TitlesOfParts',
    doc.documentElement.namespaceURI
  )[0];
  if (headings) {
    clear(headings);
    const vector = element(doc, 'vt:vector', VT);
    vector.setAttribute('size', '2');
    vector.setAttribute('baseType', 'variant');
    for (const [tag, value] of [
      ['lpstr', 'Hojas de cálculo'],
      ['i4', names.length]
    ]) {
      const variant = element(doc, 'vt:variant', VT),
        child = element(doc, `vt:${tag}`, VT);
      setText(child, value);
      variant.appendChild(child);
      vector.appendChild(variant);
    }
    headings.appendChild(vector);
  }
  if (titles) {
    clear(titles);
    const vector = element(doc, 'vt:vector', VT);
    vector.setAttribute('size', String(names.length));
    vector.setAttribute('baseType', 'lpstr');
    for (const name of names) {
      const value = element(doc, 'vt:lpstr', VT);
      setText(value, name);
      vector.appendChild(value);
    }
    titles.appendChild(vector);
  }
}

async function createReportWorkbook(payload) {
  if (!payload || !Array.isArray(payload.elements) || !payload.elements.length)
    throw new Error('Agrega al menos un elemento antes de exportar Excel.');
  if (
    payload.elements.some(
      item => !item || typeof item !== 'object' || Array.isArray(item)
    )
  )
    throw new Error('Los elementos del reporte no tienen un formato válido.');
  const zip = await JSZip.loadAsync(await fs.readFile(TEMPLATE_PATH));
  // La plantilla original permanece intacta; solo la copia usa el recurso de marca.
  zip.file('xl/media/image1.png', await fs.readFile(path.join(__dirname,'../../assets/branding/report-logo.png')));
  const source = await zip.file('xl/worksheets/sheet1.xml').async('string');
  const sourceRels = await zip
    .file('xl/worksheets/_rels/sheet1.xml.rels')
    .async('string');
  const workbook = xml(await zip.file('xl/workbook.xml').async('string'));
  const relationships = xml(
    await zip.file('xl/_rels/workbook.xml.rels').async('string')
  );
  const content = xml(await zip.file('[Content_Types].xml').async('string'));
  const count = Math.ceil(payload.elements.length / ELEMENTS_PER_SHEET);
  const names = Array.from({ length: count }, (_, page) => `B31.3 ${page + 1}`);
  const sheets = nodes(workbook, 'sheets')[0];
  clear(sheets);
  for (const reference of nodes(workbook, 'externalReferences'))
    remove(reference);
  for (const legacy of [...workbook.documentElement.childNodes]) {
    if (
      legacy.localName === 'AlternateContent' ||
      legacy.localName === 'revisionPtr'
    )
      remove(legacy);
  }
  const defined = nodes(workbook, 'definedNames')[0];
  clear(defined);
  for (const relation of nodes(relationships, 'Relationship', PACKAGE_REL)) {
    if (
      /\/(worksheet|externalLink|calcChain)$/.test(
        relation.getAttribute('Type')
      )
    )
      remove(relation);
  }
  for (const override of nodes(content, 'Override', CONTENT)) {
    if (
      /^\/xl\/(?:worksheets\/sheet\d+\.xml|externalLinks\/|calcChain\.xml)/.test(
        override.getAttribute('PartName')
      )
    )
      remove(override);
  }
  zip.remove('xl/externalLinks');
  zip.remove('xl/calcChain.xml');
  const drawing = await zip
    .file('xl/drawings/drawing1.xml')
    .async('nodebuffer');
  const drawingRels = await zip
    .file('xl/drawings/_rels/drawing1.xml.rels')
    .async('nodebuffer');
  const vml = await zip.file('xl/drawings/vmlDrawing1.vml').async('nodebuffer');
  const comments = await zip.file('xl/comments1.xml').async('nodebuffer');
  for (let page = 0; page < count; page++) {
    const id = page + 1,
      name = names[page],
      relationId = `rIdReportSheet${id}`;
    const sheet = element(workbook, 'sheet');
    sheet.setAttribute('name', name);
    sheet.setAttribute('sheetId', String(id));
    sheet.setAttributeNS(REL, 'r:id', relationId);
    sheets.appendChild(sheet);
    const relation = element(relationships, 'Relationship', PACKAGE_REL);
    relation.setAttribute('Id', relationId);
    relation.setAttribute('Type', REL + '/worksheet');
    relation.setAttribute('Target', `worksheets/sheet${id}.xml`);
    relationships.documentElement.appendChild(relation);
    const area = element(workbook, 'definedName');
    area.setAttribute('name', '_xlnm.Print_Area');
    area.setAttribute('localSheetId', String(page));
    setText(area, `'${name}'!${PRINT_AREA}`);
    defined.appendChild(area);
    const doc = xml(source);
    fillSheet(doc, payload, page, count);
    zip.file(`xl/worksheets/sheet${id}.xml`, serialize(doc));
    const rels = xml(sourceRels);
    for (const link of nodes(rels, 'Relationship', PACKAGE_REL)) {
      const type = link.getAttribute('Type').split('/').at(-1);
      if (type === 'drawing')
        link.setAttribute('Target', `../drawings/drawing${id}.xml`);
      if (type === 'vmlDrawing')
        link.setAttribute('Target', `../drawings/vmlDrawing${id}.vml`);
      if (type === 'comments')
        link.setAttribute('Target', `../comments${id}.xml`);
    }
    zip.file(`xl/worksheets/_rels/sheet${id}.xml.rels`, serialize(rels));
    zip.file(`xl/drawings/drawing${id}.xml`, drawing);
    zip.file(`xl/drawings/_rels/drawing${id}.xml.rels`, drawingRels);
    zip.file(`xl/drawings/vmlDrawing${id}.vml`, vml);
    zip.file(`xl/comments${id}.xml`, comments);
    for (const [partName, contentType] of [
      [
        `/xl/worksheets/sheet${id}.xml`,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml'
      ],
      [
        `/xl/drawings/drawing${id}.xml`,
        'application/vnd.openxmlformats-officedocument.drawing+xml'
      ],
      [
        `/xl/comments${id}.xml`,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.comments+xml'
      ]
    ]) {
      if (
        nodes(content, 'Override', CONTENT).some(
          override => override.getAttribute('PartName') === partName
        )
      )
        continue;
      const override = element(content, 'Override', CONTENT);
      override.setAttribute('PartName', partName);
      override.setAttribute('ContentType', contentType);
      content.documentElement.appendChild(override);
    }
  }
  const calculation = nodes(workbook, 'calcPr')[0];
  calculation?.setAttribute('fullCalcOnLoad', '1');
  zip.file('xl/workbook.xml', serialize(workbook));
  zip.file('xl/_rels/workbook.xml.rels', serialize(relationships));
  zip.file('[Content_Types].xml', serialize(content));
  if (zip.file('docProps/app.xml')) {
    const app = xml(await zip.file('docProps/app.xml').async('string'));
    updateAppMetadata(app, names);
    zip.file('docProps/app.xml', serialize(app));
  }
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

module.exports = { createReportWorkbook, TEMPLATE_PATH };
