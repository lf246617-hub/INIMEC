// Vista del área impresa original. El modelo se extrae del XLSX sin modificarlo.
function workbookPreviewDate(value, format) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return '';
  const [year, month, day] = value.split('-');
  const date = new Date(`${value}T00:00:00Z`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  )
    return '';
  if (format.includes('mmmm')) {
    const name = new Intl.DateTimeFormat('es-MX', {
      month: 'long',
      timeZone: 'UTC'
    }).format(date);
    return `${day}/${name}/${year}`;
  }
  return `${month}-${day}-${year.slice(-2)}`;
}
function workbookPreviewValue(value, type, format = '') {
  if (type === 'remainingLife') {
    value = workbookTemplatePreview.remainingLifeValue(value);
    if (value === '>10') return value;
  }
  if (type === 'date') return workbookPreviewDate(value, format);
  if (type === 'text' || (type === 'previous' && value === 'NE'))
    return String(value ?? '');
  const number =
    type === 'nps'
      ? workbookTemplatePreview.nominalDiameter(value)
      : workbookTemplatePreview.number(value);
  if (number === null) return '';
  if (!format) return String(number);
  const pattern = format.match(/[#0,]+(?:\.([0#]+))?/);
  if (!pattern) return String(number);
  const decimals = pattern[1]?.length || 0;
  let rendered = number.toFixed(decimals);
  if (pattern[0].includes(','))
    rendered = Number(rendered).toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  const literal = text =>
    text
      .replace(/"([^"]*)"|\\(.)/g, (_, quoted, escaped) => quoted ?? escaped)
      .replace(/_[^ ]|\*./g, '');
  return (
    literal(format.slice(0, pattern.index)) +
    rendered +
    literal(format.slice(pattern.index + pattern[0].length))
  );
}
function workbookPreviewCells(payload, page, total) {
  const model = workbookTemplatePreview;
  const values = new Map(
    model
      .headerValues(payload, page + 1, total)
      .map(([address, value, type]) => [address, { value, type }])
  );
  const group = (payload.elements || []).slice(
    page * model.elementsPerSheet,
    (page + 1) * model.elementsPerSheet
  );
  for (let index = 0; index < model.elementsPerSheet; index++) {
    for (const [column, key, type] of model.elementColumns) {
      values.set(column + (model.firstElementRow + index), {
        value: key === 'no' && group[index]?.[key] != null ? ElementInputs.displayNumber(group[index][key]) : group[index]?.[key],
        type
      });
    }
  }
  ['realizo', 'reviso', 'aprobo', 'recibe'].forEach((signer, index) => {
    ['name', 'role', 'qualification'].forEach((part, offset) => {
      values.set(['C', 'J', 'P', 'U'][index] + (54 + offset), {
        value: payload.signatures?.[signer]?.[part],
        type: 'text'
      });
    });
  });
  values.set('J46', { value: group[0]?.pmpoKg, type: 'number' });
  return { values, group };
}
function renderWorkbookTemplatePreview(payload) {
  const model = workbookTemplatePreview;
  const total = Math.max(
    1,
    Math.ceil((payload.elements?.length || 0) / model.elementsPerSheet)
  );
  const positions = sizes =>
    sizes.reduce((result, size) => [...result, result.at(-1) + size], [0]);
  const x = positions(model.columns),
    y = positions(model.rows);
  const rows = Array.from({ length: 59 }, (_, row) =>
    model.cells.filter(cell => cell[1] === row)
  );
  $('#reportPreviewPages').innerHTML = Array.from(
    { length: total },
    (_, page) => {
      const { values, group } = workbookPreviewCells(payload, page, total);
      const rowMarkup = row => {
        const isElement = row >= 27 && row <= 41;
        const cells = rows[row]
          .map(([address, r, c, rowspan, colspan, styleId, original]) => {
            const style = model.styles[styleId];
            const dynamic = values.get(address);
            let value = dynamic
              ? workbookPreviewValue(dynamic.value, dynamic.type, style.format)
              : original;
            if (address === 'P51') value = 'APROBÓ:';
            const align =
              style.textAlign === 'general'
                ? dynamic && dynamic.type !== 'text'
                  ? 'right'
                  : 'left'
                : style.textAlign;
            // Excel permite que un rótulo sin ajuste ocupe las celdas vacías contiguas.
            const overflow =
              !dynamic &&
              value &&
              !style.wrap &&
              ['left', 'general'].includes(style.textAlign) &&
              style.right === 'none';
            const next = overflow
              ? rows[row].find(
                  cell => cell[2] > c && (cell[6] || values.get(cell[0])?.value)
                )
              : null;
            const textWidth = overflow ? x[next?.[2] ?? 25] - x[c] - 4 : null;
            const contentStyle = `${textWidth ? `width:${textWidth}px;flex-shrink:0;` : ''}overflow-wrap:${style.wrap ? 'anywhere' : 'normal'};`;
            const content = `<span class="excel-cell-content" style="${contentStyle}"${page === 0 && address === 'E8' ? ' id="pv_numero"' : ''}>${escapeHtml(value)}</span>`;
            const family =
              style.fontFamily === 'Arial Narrow'
                ? 'Arial Narrow,Nimbus Sans Narrow,Arial,sans-serif'
                : `${style.fontFamily},Arial,sans-serif`;
            const css =
              `left:${x[c]}px;top:${y[r]}px;width:${x[c + colspan] - x[c]}px;height:${y[r + rowspan] - y[r]}px;` +
              `font-family:${family};font-size:${style.fontSize}px;font-weight:${style.fontWeight};font-style:${style.fontStyle};color:${style.color};background:${style.background};${overflow ? 'overflow:visible;z-index:1;' : ''}` +
              `border-left:${style.left};border-right:${style.right};border-top:${style.top};border-bottom:${style.bottom};text-align:${align};align-items:${{ center: 'center', top: 'flex-start', bottom: 'flex-end' }[style.verticalAlign] || 'center'};white-space:${style.wrap ? 'pre-wrap' : 'pre'};`;
            return `<td class="excel-cell" data-excel-cell="${address}" aria-colindex="${c + 1}"${rowspan > 1 ? ` rowspan="${rowspan}"` : ''}${colspan > 1 ? ` colspan="${colspan}"` : ''} style="${escapeHtml(css)}">${content}</td>`;
          })
          .join('');
        return `<tr aria-rowindex="${row + 1}"${isElement ? ` data-element-row="${row + 1}"${group[row - 27] ? ' data-filled="true"' : ''}` : ''}>${cells}</tr>`;
      };
      const art = model.art
        .map(item => {
          const css = `left:${item.x}px;top:${item.y}px;width:${item.width}px;height:${item.height}px;${item.fontSize ? `font-size:${item.fontSize}px;` : ''}`;
          return item.image
            ? `<img class="excel-art" style="${css}" src="../../../assets/${item.label === 'INIMEC' ? 'branding/logo.png' : 'templates/' + item.image}" alt="${escapeHtml(item.label)}">`
            : `<div class="excel-art excel-equation" style="${css}" aria-label="${escapeHtml(item.label)}">${item.math}</div>`;
        })
        .join('');
      return `<article class="report-paper template-report"${page === 0 ? ' id="reportPreview"' : ''} data-template-page="${page + 1}" aria-label="Hoja ${page + 1} de ${total}">
      <div class="excel-sheet-viewport"><div class="excel-sheet" style="width:${model.width}px;height:${model.height}px">
        <table class="excel-grid" aria-label="Plantilla Excel, hoja ${page + 1} de ${total}" aria-rowcount="59" aria-colcount="26"><tbody>${Array.from({ length: 27 }, (_, row) => rowMarkup(row)).join('')}</tbody><tbody${page === 0 ? ' id="previewCalcRows"' : ''}>${Array.from({ length: 15 }, (_, row) => rowMarkup(row + 27)).join('')}</tbody><tbody>${Array.from({ length: 17 }, (_, row) => rowMarkup(row + 42)).join('')}</tbody></table>${art}
      </div></div>
    </article>`;
    }
  ).join('');
  fitWorkbookTemplatePreview();
}
function fitWorkbookTemplatePreview() {
  for (const viewport of $$('.excel-sheet-viewport')) {
    const width = viewport.clientWidth;
    if (!width) continue;
    const scale = Math.min(1, width / workbookTemplatePreview.width);
    viewport.style.height = `${workbookTemplatePreview.height * scale}px`;
    viewport.firstElementChild.style.transform = `scale(${scale})`;
  }
}
new ResizeObserver(fitWorkbookTemplatePreview).observe(
  $('#reportPreviewPages')
);
