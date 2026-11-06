// Read-only projection of the original worksheet for the local report preview.
// Regenerate when the template or its value map changes; never rewrite the XLSX.
const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const JSZip = require('jszip');
const { DOMParser } = require('@xmldom/xmldom');
const mapping = require('../src/export/template-map');

const root = path.resolve(__dirname, '..');
const target = path.join(root, 'src/render/js/data/excel-template-preview.js');
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const DRAW = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const XDR =
  'http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing';
const MATH = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
const MC = 'http://schemas.openxmlformats.org/markup-compatibility/2006';
const REL =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const nodes = (node, name, namespace = NS) => [
  ...node.getElementsByTagNameNS(namespace, name)
];
const children = node =>
  [...node.childNodes].filter(child => child.nodeType === 1);
const child = (node, name) =>
  children(node).find(item => item.localName === name);
const parse = text => new DOMParser().parseFromString(text, 'application/xml');
const escape = text =>
  String(text).replace(
    /[&<>"']/g,
    char =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        char
      ]
  );
const columnName = index => String.fromCharCode(65 + index);
function addressParts(address) {
  const [, column, row] = address.match(/^([A-Z]+)(\d+)$/);
  return [
    Number(row) - 1,
    [...column].reduce((sum, char) => sum * 26 + char.charCodeAt(0) - 64, 0) - 1
  ];
}
function mathMarkup(node) {
  const type = node.localName;
  if (node.namespaceURI === DRAW || type.endsWith('Pr')) return '';
  if (type === 't') return `<mtext>${escape(node.textContent)}</mtext>`;
  const body = children(node).map(mathMarkup).join('');
  if (type === 'f')
    return `<mfrac><mrow>${mathMarkup(child(node, 'num'))}</mrow><mrow>${mathMarkup(child(node, 'den'))}</mrow></mfrac>`;
  if (type === 'sSub')
    return `<msub><mrow>${mathMarkup(child(node, 'e'))}</mrow><mrow>${mathMarkup(child(node, 'sub'))}</mrow></msub>`;
  if (type === 'sSup')
    return `<msup><mrow>${mathMarkup(child(node, 'e'))}</mrow><mrow>${mathMarkup(child(node, 'sup'))}</mrow></msup>`;
  return body;
}
async function buildModel() {
  const original = await fs.readFile(
    path.join(root, 'assets/templates/PLANTILLA.xlsx')
  );
  const zip = await JSZip.loadAsync(original);
  const sheet = parse(
    await zip.file('xl/worksheets/sheet1.xml').async('string')
  );
  const styles = parse(await zip.file('xl/styles.xml').async('string'));
  const strings = nodes(
    parse(await zip.file('xl/sharedStrings.xml').async('string')),
    'si'
  ).map(si =>
    nodes(si, 't')
      .map(text => text.textContent)
      .join('')
  );
  const theme = parse(await zip.file('xl/theme/theme1.xml').async('string'));
  const scheme = nodes(theme, 'clrScheme', DRAW)[0];
  const themeNames = [
    'lt1',
    'dk1',
    'lt2',
    'dk2',
    'accent1',
    'accent2',
    'accent3',
    'accent4',
    'accent5',
    'accent6',
    'hlink',
    'folHlink'
  ];
  const palette = [
    '000000',
    'FFFFFF',
    'FF0000',
    '00FF00',
    '0000FF',
    'FFFF00',
    'FF00FF',
    '00FFFF'
  ];
  function color(node, fallback = '#000000') {
    if (!node) return fallback;
    let rgb = node.getAttribute('rgb')?.slice(-6);
    if (!rgb && node.hasAttribute('theme')) {
      const entry = child(
        scheme,
        themeNames[Number(node.getAttribute('theme'))]
      );
      const value = children(entry)[0];
      rgb = value.getAttribute('lastClr') || value.getAttribute('val');
    }
    if (!rgb && node.hasAttribute('indexed')) {
      const index = Number(node.getAttribute('indexed'));
      rgb =
        index === 64 ? '000000' : index === 65 ? 'FFFFFF' : palette[index % 8];
    }
    if (!rgb) return fallback;
    const tint = Number(node.getAttribute('tint') || 0);
    if (tint)
      rgb = rgb
        .match(/../g)
        .map(channel => {
          const value = Number.parseInt(channel, 16);
          return Math.round(
            tint < 0 ? value * (1 + tint) : value + (255 - value) * tint
          )
            .toString(16)
            .padStart(2, '0');
        })
        .join('');
    return '#' + rgb;
  }
  const fonts = children(nodes(styles, 'fonts')[0]);
  const fills = children(nodes(styles, 'fills')[0]);
  const borders = children(nodes(styles, 'borders')[0]);
  const formats = Object.fromEntries(
    nodes(styles, 'numFmt').map(node => [
      node.getAttribute('numFmtId'),
      node.getAttribute('formatCode')
    ])
  );
  const xfs = children(nodes(styles, 'cellXfs')[0]);
  const styleList = xfs.map(xf => {
    const font = fonts[Number(xf.getAttribute('fontId'))];
    const fill = child(fills[Number(xf.getAttribute('fillId'))], 'patternFill');
    const border = borders[Number(xf.getAttribute('borderId'))];
    const alignment = child(xf, 'alignment');
    const css = {
      fontFamily: child(font, 'name')?.getAttribute('val') || 'Arial',
      fontSize: (Number(child(font, 'sz')?.getAttribute('val') || 10) * 4) / 3,
      fontWeight: child(font, 'b') ? '700' : '400',
      fontStyle: child(font, 'i') ? 'italic' : 'normal',
      color: color(child(font, 'color')),
      background:
        fill?.getAttribute('patternType') === 'solid'
          ? color(child(fill, 'fgColor'), '#ffffff')
          : 'transparent',
      textAlign: alignment?.getAttribute('horizontal') || 'general',
      verticalAlign: alignment?.getAttribute('vertical') || 'bottom',
      wrap: alignment?.getAttribute('wrapText') === '1',
      format:
        formats[xf.getAttribute('numFmtId')] ||
        { 1: '0', 2: '0.00', 14: 'mm-dd-yy' }[xf.getAttribute('numFmtId')] ||
        ''
    };
    for (const side of ['left', 'right', 'top', 'bottom']) {
      const edge = child(border, side);
      const style = edge?.getAttribute('style');
      css[side] = style
        ? `${{ hair: '.5', thin: '1', medium: '2', thick: '3', double: '3' }[style] || '1'}px ${style === 'double' ? 'double' : /dash|dot/i.test(style) ? 'dashed' : 'solid'} ${color(child(edge, 'color'))}`
        : 'none';
    }
    return css;
  });
  const columns = Array(26).fill(70);
  for (const node of nodes(sheet, 'col')) {
    const width = Math.floor(
      ((256 * Number(node.getAttribute('width')) + Math.floor(128 / 7)) / 256) *
        7
    );
    for (
      let index = Number(node.getAttribute('min')) - 1;
      index < Math.min(26, Number(node.getAttribute('max')));
      index++
    )
      columns[index] = width;
  }
  const rows = Array(59).fill((13.2 * 4) / 3);
  for (const node of nodes(sheet, 'row')) {
    const index = Number(node.getAttribute('r')) - 1;
    if (index < 59)
      rows[index] = (Number(node.getAttribute('ht') || 13.2) * 4) / 3;
  }
  const rawCells = new Map(
    nodes(sheet, 'c').map(cell => [cell.getAttribute('r'), cell])
  );
  const merges = new Map();
  const covered = new Set();
  for (const node of nodes(sheet, 'mergeCell')) {
    const [start, end] = node.getAttribute('ref').split(':');
    const [row, col] = addressParts(start);
    const [lastRow, lastCol] = addressParts(end);
    if (row >= 59 || col >= 26 || lastRow >= 59 || lastCol >= 26) continue;
    merges.set(start, [lastRow - row + 1, lastCol - col + 1, end]);
    for (let r = row; r <= lastRow; r++)
      for (let c = col; c <= lastCol; c++) {
        const address = `${columnName(c)}${r + 1}`;
        if (address !== start) covered.add(address);
      }
  }
  const cells = [];
  const dynamicCells = new Set(
    mapping.headerValues({}, 1, 1).map(([address]) => address)
  );
  dynamicCells.add('J46');
  for (let index = 0; index < mapping.ELEMENTS_PER_SHEET; index++) {
    for (const [column] of mapping.ELEMENT_COLUMNS)
      dynamicCells.add(column + (mapping.FIRST_ELEMENT_ROW + index));
  }
  for (const column of ['C', 'J', 'P', 'U']) {
    for (const row of [54, 55, 56]) dynamicCells.add(column + row);
  }
  const uniqueStyles = [];
  const styleIndexes = new Map();
  for (let row = 0; row < 59; row++)
    for (let col = 0; col < 26; col++) {
      const address = `${columnName(col)}${row + 1}`;
      if (covered.has(address)) continue;
      const cell = rawCells.get(address);
      const merge = merges.get(address);
      const style = { ...styleList[Number(cell?.getAttribute('s') || 9)] };
      if (merge) {
        const endStyle =
          styleList[Number(rawCells.get(merge[2])?.getAttribute('s') || 9)];
        style.right = endStyle.right;
        style.bottom = endStyle.bottom;
      }
      let value =
        nodes(cell || sheet.createElement('c'), 'v')[0]?.textContent || '';
      if (cell?.getAttribute('t') === 's') value = strings[Number(value)] || '';
      if (
        cell?.getAttribute('t') === 'e' ||
        nodes(cell || sheet.createElement('c'), 'f').length
      )
        value = '';
      if (
        !dynamicCells.has(address) &&
        !value &&
        !merge &&
        style.background === 'transparent' &&
        ['left', 'right', 'top', 'bottom'].every(side => style[side] === 'none')
      )
        continue;
      const key = JSON.stringify(style);
      if (!styleIndexes.has(key)) {
        styleIndexes.set(key, uniqueStyles.length);
        uniqueStyles.push(style);
      }
      cells.push([
        address,
        row,
        col,
        merge?.[0] || 1,
        merge?.[1] || 1,
        styleIndexes.get(key),
        value
      ]);
    }
  const drawing = parse(
    await zip.file('xl/drawings/drawing1.xml').async('string')
  );
  const relationships = parse(
    await zip.file('xl/drawings/_rels/drawing1.xml.rels').async('string')
  );
  const targets = Object.fromEntries(
    [...relationships.documentElement.childNodes]
      .filter(node => node.nodeType === 1)
      .map(node => [node.getAttribute('Id'), node.getAttribute('Target')])
  );
  const art = [];
  const sum = (values, end) =>
    values.slice(0, end).reduce((total, value) => total + value, 0);
  for (const anchor of children(drawing.documentElement)) {
    const from = child(anchor, 'from');
    if (!from) continue;
    const col = Number(child(from, 'col').textContent),
      row = Number(child(from, 'row').textContent);
    if (col >= 26 || row >= 59) continue;
    const x =
      sum(columns, col) + Number(child(from, 'colOff').textContent) / 9525;
    const y = sum(rows, row) + Number(child(from, 'rowOff').textContent) / 9525;
    const extent =
      child(anchor, 'ext') ||
      nodes(anchor, 'ext', DRAW).find(node => node.hasAttribute('cx'));
    const width = Number(extent.getAttribute('cx')) / 9525,
      height = Number(extent.getAttribute('cy')) / 9525;
    const picture = nodes(anchor, 'pic', XDR)[0];
    if (picture) {
      const id = nodes(picture, 'blip', DRAW)[0].getAttributeNS(REL, 'embed');
      const media = targets[id].replace('../', 'xl/');
      const filename = media.endsWith('.jpeg')
        ? 'perenco-logo.jpeg'
        : 'inimec-logo.png';
      art.push({
        x,
        y,
        width,
        height,
        image: filename,
        label: filename.startsWith('inimec') ? 'INIMEC' : 'Perenco'
      });
    } else {
      const choice = nodes(anchor, 'Choice', MC)[0];
      const math = nodes(choice, 'oMath', MATH)[0];
      if (!math) continue;
      const fontSize =
        ((Number(
          nodes(choice, 'rPr', DRAW)
            .find(node => node.hasAttribute('sz'))
            ?.getAttribute('sz') || 1200
        ) /
          100) *
          4) /
        3;
      const fallback = nodes(anchor, 'Fallback', MC)[0];
      const label = nodes(fallback, 't', DRAW)
        .map(text => text.textContent)
        .join('');
      art.push({
        x,
        y,
        width,
        height,
        fontSize,
        math: `<math xmlns="http://www.w3.org/1998/Math/MathML" display="inline">${mathMarkup(math)}</math>`,
        label
      });
    }
  }
  return {
    sha256: createHash('sha256').update(original).digest('hex'),
    columns,
    rows,
    width: sum(columns, 26),
    height: sum(rows, 59),
    cells,
    styles: uniqueStyles,
    art,
    elementColumns: mapping.ELEMENT_COLUMNS,
    elementsPerSheet: mapping.ELEMENTS_PER_SHEET,
    firstElementRow: mapping.FIRST_ELEMENT_ROW
  };
}
async function source() {
  const model = await buildModel();
  // These helpers are copied from the export map at generation time to keep the
  // browser projection and generated workbook aligned without a runtime bundler.
  const helpers = [
    'present',
    'first',
    'number',
    'nominalDiameter',
    'remainingLifeValue',
    'headerValues'
  ];
  const mapSource = await fs.readFile(
    path.join(root, 'src/export/template-map.js'),
    'utf8'
  );
  const helperSource = mapSource.slice(
    mapSource.indexOf('function remainingLifeValue('),
    mapSource.indexOf('\nmodule.exports')
  );
  if (!helpers.every(name => helperSource.includes(`function ${name}(`)))
    throw new Error(
      'El mapa de la plantilla cambió; revisar el generador de vista previa.'
    );
  return `// Generated by scripts/build-template-preview.js from PLANTILLA.xlsx; do not edit.\nconst workbookTemplatePreview = (() => {\n${helperSource}\nreturn Object.freeze({ ...${JSON.stringify(model)}, headerValues, number, nominalDiameter, remainingLifeValue });\n})();\n`;
}
if (require.main === module)
  source()
    .then(async value => {
      if (process.argv.includes('--check')) {
        if ((await fs.readFile(target, 'utf8')) !== value)
          throw new Error(
            'Regenera la proyección de la plantilla: node scripts/build-template-preview.js'
          );
        console.log(
          'Proyección de la plantilla: coincide con el original y su mapa.'
        );
      } else await fs.writeFile(target, value);
    })
    .catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
module.exports = { buildModel, source, target };
