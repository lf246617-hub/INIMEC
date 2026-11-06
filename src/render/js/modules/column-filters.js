// Filtros de presentación compartidos: nunca recalculan, ordenan ni guardan datos.
const sheetFilters = new Map();
const filterText = value =>
  String(value ?? '')
    .trim()
    .toLocaleLowerCase('es');
let closeColumnFilter = () => {};

function createColumnFilters(tableId, dataColumns, counterId, clearId, searchId = null, searchColumn = 0) {
  const table = document.getElementById(tableId);
  const body = table.tBodies[0];
  const searchInput = searchId ? document.getElementById(searchId) : null;
  const dataRows = () => [...body.rows].filter(row => row.cells.length > Math.max(...dataColumns));
  const filters = new Map();
  const buttons = new Map();
  const valueAt = (row, index) => {
    const cell = row.cells[index];
    const control = cell?.querySelector(
      'input[data-key], select[data-key], input[data-field]'
    );
    return String(control ? control.value : cell?.textContent || '').trim();
  };
  const matches = (row, except = -1) =>
    (!searchInput || filterText(valueAt(row, searchColumn)).includes(filterText(searchInput.value))) &&
    [...filters].every(([index, filter]) => {
      if (index === except) return true;
      const value = filterText(valueAt(row, index));
      return (
        value.includes(filter.query) &&
        (filter.values === null || filter.values.has(value))
      );
    });
  function refresh() {
    const rows = dataRows();
    for (const row of rows) row.hidden = !matches(row);
    document.getElementById(counterId).textContent =
      `${rows.filter(row => !row.hidden).length} de ${rows.length} visibles`;
    for (const [index, button] of buttons) {
      const active = filters.has(index);
      button.classList.toggle('is-filtered', active);
      button.title = `${active ? 'Filtro activo: ' : 'Filtrar: '}${button.dataset.columnLabel}`;
      button.setAttribute(
        'aria-label',
        `Filtrar ${button.dataset.columnLabel}${active ? ' (activo)' : ''}`
      );
    }
  }
  function reset() {
    closeColumnFilter();
    filters.clear();
    if (searchInput) searchInput.value = '';
    refresh();
  }
  function open(index, button) {
    closeColumnFilter();
    const original = filters.get(index);
    let selected = original?.values ? new Set(original.values) : null;
    const values = new Map();
    for (const row of dataRows()) {
      if (matches(row, index))
        values.set(filterText(valueAt(row, index)), valueAt(row, index));
    }
    const entries = [...values].sort((a, b) =>
      a[1].localeCompare(b[1], 'es', { numeric: true, sensitivity: 'base' })
    );
    const popup = document.createElement('div');
    popup.className = 'column-filter-popup';
    popup.id = 'column-filter-popup';
    popup.setAttribute('role', 'dialog');
    popup.setAttribute('aria-label', `Filtro: ${button.dataset.columnLabel}`);
    popup.innerHTML =
      '<strong class="column-filter-title"></strong><input type="search" placeholder="Buscar…" aria-label="Buscar valores"><label class="column-filter-option"><input type="checkbox" data-select-all>Seleccionar todos los resultados</label><div class="column-filter-values"></div><button type="button" class="column-filter-clear">Borrar filtro de esta columna</button><div class="column-filter-actions"><button type="button" class="btn btn-secondary" data-cancel>Cancelar</button><button type="button" class="btn btn-primary" data-apply>Aplicar</button></div>';
    popup.querySelector('strong').textContent = button.dataset.columnLabel;
    const search = popup.querySelector('input[type="search"]');
    search.value = original?.query || '';
    const all = popup.querySelector('[data-select-all]');
    const list = popup.querySelector('.column-filter-values');
    const available = () =>
      entries.filter(([key]) => key.includes(filterText(search.value)));
    function renderValues() {
      list.replaceChildren();
      const shown = available();
      for (const [key, value] of shown) {
        const label = document.createElement('label');
        label.className = 'column-filter-option';
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = selected === null || selected.has(key);
        checkbox.addEventListener('change', () => {
          if (selected === null) selected = new Set(values.keys());
          if (checkbox.checked) selected.add(key);
          else selected.delete(key);
          updateAll();
        });
        label.append(checkbox, document.createTextNode(value || '(Vacías)'));
        list.append(label);
      }
      if (!shown.length) list.textContent = 'Sin coincidencias';
      updateAll();
    }
    function updateAll() {
      const shown = available();
      const count = shown.filter(
        ([key]) => selected === null || selected.has(key)
      ).length;
      all.checked = shown.length > 0 && count === shown.length;
      all.indeterminate = count > 0 && count < shown.length;
      all.disabled = !shown.length;
    }
    search.addEventListener('input', renderValues);
    all.addEventListener('change', () => {
      if (selected === null) selected = new Set(values.keys());
      for (const [key] of available()) {
        if (all.checked) selected.add(key);
        else selected.delete(key);
      }
      renderValues();
    });
    const close = (restoreFocus = true) => {
      popup.remove();
      button.setAttribute('aria-expanded', 'false');
      button.removeAttribute('aria-controls');
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('resize', reposition);
      document.removeEventListener('scroll', reposition, true);
      closeColumnFilter = () => {};
      if (restoreFocus) button.focus({ preventScroll: true });
    };
    const outside = event => {
      if (!popup.contains(event.target) && !button.contains(event.target))
        close(false);
    };
    function reposition(event) {
      if (event && popup.contains(event.target)) return;
      const rect = button.getBoundingClientRect();
      const height = popup.offsetHeight;
      popup.style.left = `${Math.max(8, Math.min(rect.right - popup.offsetWidth, innerWidth - popup.offsetWidth - 8))}px`;
      popup.style.top = `${Math.max(8, rect.bottom + height + 8 <= innerHeight ? rect.bottom + 6 : rect.top - height - 6)}px`;
    }
    function apply() {
      const query = filterText(search.value);
      if (!query && selected === null) filters.delete(index);
      else filters.set(index, { query, values: selected });
      refresh();
      close();
    }
    popup.querySelector('[data-apply]').addEventListener('click', apply);
    popup
      .querySelector('[data-cancel]')
      .addEventListener('click', () => close());
    popup
      .querySelector('.column-filter-clear')
      .addEventListener('click', () => {
        filters.delete(index);
        refresh();
        close();
      });
    popup.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
      if (event.key === 'Enter' && event.target === search) {
        event.preventDefault();
        apply();
      }
      if (event.key === 'Tab') {
        const focusable = [...popup.querySelectorAll('input,button')].filter(
          control => !control.disabled
        );
        const first = focusable[0],
          last = focusable.at(-1);
        if (event.shiftKey && event.target === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && event.target === last) {
          event.preventDefault();
          first.focus();
        }
      }
    });
    document.body.append(popup);
    button.setAttribute('aria-expanded', 'true');
    button.setAttribute('aria-controls', popup.id);
    renderValues();
    reposition();
    search.focus();
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', reposition);
    document.addEventListener('scroll', reposition, true);
    closeColumnFilter = close;
  }
  for (const index of dataColumns) {
    const heading = table.tHead.rows[0].cells[index];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'column-filter-button';
    button.dataset.columnLabel = heading.textContent.trim();
    button.dataset.filterColumn = index;
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    button.innerHTML =
      '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 5h6m4 0h6M2 10h2m4 0h10M2 15h10m4 0h2"/><circle cx="10" cy="5" r="2"/><circle cx="6" cy="10" r="2"/><circle cx="14" cy="15" r="2"/></svg>';
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-expanded') === 'true') closeColumnFilter();
      else open(index, button);
    });
    heading.append(button);
    buttons.set(index, button);
  }
  searchInput?.addEventListener('input', refresh);
  body.addEventListener('input', refresh);
  body.addEventListener('change', refresh);
  new MutationObserver(refresh).observe(body, {
    childList: true,
    subtree: true,
    characterData: true
  });
  document.getElementById(clearId).addEventListener('click', reset);
  refresh();
  return { matches, reset };
}

sheetFilters.set(
  'b313',
  createColumnFilters(
    'b313Table',
    Array.from(
      {
        length: document.querySelector('#b313Table thead tr').cells.length - 1
      },
      (_, i) => i + 1
    ),
    'b313VisibleCount',
    'b313ResetFilters'
  )
);
sheetFilters.set(
  'catalogo',
  createColumnFilters(
    'catalogTable',
    [0, 1, 2, 3],
    'catalogVisibleCount',
    'catalogResetFilters'
  )
);
function matchesB313ColumnFilters(row) {
  return sheetFilters.get('b313')?.matches(row) ?? true;
}
function resetColumnFilters() {
  for (const filter of sheetFilters.values()) filter.reset();
}

sheetFilters.set('firmantes', createColumnFilters('signerCatalogTable', [0, 1, 2, 3, 4], 'signerVisibleCount', 'signerResetFilters', 'signerSearch'));
sheetFilters.set('consultar', createColumnFilters('reportsTable', [0, 1, 2, 3, 4, 5], 'reportsVisibleCount', 'reportsResetFilters'));
$('#reportsResetFilters').addEventListener('click', () => {
  $('#searchReports').value = '';
  loadReports();
});
