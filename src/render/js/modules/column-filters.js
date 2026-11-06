const sheetFilters = new Map();
const filterText = value => String(value ?? '').trim().toLocaleLowerCase('es');
function createColumnFilters(tableId, dataColumns, counterId, clearId, searchId = null) {
  const table = document.getElementById(tableId), body = table.tBodies[0];
  const filters = new Map();
  const labels = new Map(dataColumns.map(index => [index,table.tHead.rows[0].cells[index].textContent.trim()]));
  const rows = () => [...body.rows].filter(row => row.cells.length > Math.max(...dataColumns));
  const valueAt = (row,index) => {
    const cell = row.cells[index];
    const input = cell.querySelector('input[data-key],select[data-key],input[data-field]');
    return String(input ? input.value : cell.dataset.filterValue ?? cell.textContent).trim();
  };
  const toolbar = document.createElement('div');
  toolbar.className = 'filter-toolbar';
  toolbar.dataset.filterTable = tableId;
  toolbar.setAttribute('role','region');
  toolbar.setAttribute('aria-label','Filtros de ' + (table.closest('section')?.querySelector('h2')?.textContent || 'tabla'));
  toolbar.innerHTML = '<div class="filter-controls"><label>Filtrar por<select data-filter-field></select></label><label>Contiene<input type="search" data-filter-query placeholder="Buscar…"></label><details class="filter-values"><summary>Valores</summary><div data-filter-values></div></details></div><div class="filter-chips" aria-label="Filtros activos"></div><div class="filter-empty" hidden><p>No hay resultados que coincidan con los filtros actuales.</p><button type="button" class="text-link" data-empty-clear>Limpiar filtros</button></div>';
  const select = toolbar.querySelector('select'), query = toolbar.querySelector('input');
  const details = toolbar.querySelector('details'), valuesList = toolbar.querySelector('[data-filter-values]');
  const chips = toolbar.querySelector('.filter-chips'), empty = toolbar.querySelector('.filter-empty');
  for (const [index,label] of labels) select.add(new Option(label,index));
  const clear = document.getElementById(clearId), counter = document.getElementById(counterId);
  toolbar.querySelector('.filter-controls').append(clear,counter);
  const search = searchId ? document.getElementById(searchId) : null;
  if (search) {
    const label = search.closest('label') || document.createElement('label');
    if (!search.closest('label')) { label.textContent = 'Buscar'; label.append(search); }
    toolbar.querySelector('.filter-controls').prepend(label);
  }
  const wrap = table.closest('.table-wrap') || table;
  wrap.before(toolbar);
  let timer, queued = false, chipKey = '', activeIndex = Number(select.value);
  const matches = (row, except = -1) => {
    const needle = filterText(search?.value);
    const searchable = tableId === 'reportsTable' ? [0,1,2,3] : tableId === 'usersTable' ? [0,1] : [0];
    return (!needle || searchable.some(index => filterText(valueAt(row,index)).includes(needle))) &&
      [...filters].every(([index,filter]) => index === except ||
        (filterText(valueAt(row,index)).includes(filter.query) && (!filter.values || filter.values.has(filterText(valueAt(row,index))))));
  };
  function renderChips() {
    const key = JSON.stringify([search?.value,[...filters].map(([index,item])=>[index,item.query,item.values && [...item.values]])]);
    if (key === chipKey) return;
    chipKey = key;
    chips.replaceChildren();
    const add = (text,index) => {
      const chip = document.createElement('button');
      chip.type = 'button'; chip.className = 'filter-chip'; chip.textContent = text;
      chip.dataset.removeFilter = index;
      chip.setAttribute('aria-label',`Quitar filtro ${text}`);
      chip.insertAdjacentHTML('beforeend', iconMarkup('x'));
      chips.append(chip);
    };
    if (search?.value) add(`Búsqueda: ${search.value}`,'search');
    for (const [index,filter] of filters) add(`${labels.get(index)}: ${filter.query || ''}${filter.values ? ` · ${filter.values.size} valores` : ''}`,index);
  }
  function renderValues() {
    if (!details.open) return;
    const index = Number(select.value), filter = filters.get(index);
    const values = new Map();
    for (const row of rows()) if (matches(row,index)) {
      const value = valueAt(row,index);
      if (filterText(value).includes(filterText(query.value))) values.set(filterText(value),value);
    }
    const focusValue = valuesList.contains(document.activeElement) ? document.activeElement.dataset.value : null;
    valuesList.replaceChildren();
    const add = (value,text,checked) => {
      const label = document.createElement('label'), input = document.createElement('input');
      input.type = 'checkbox'; input.dataset.value = value; input.checked = checked;
      label.append(input,document.createTextNode(text)); valuesList.append(label);
    };
    add('__all__','Seleccionar todos',!filter?.values);
    for (const [key,value] of [...values].sort((a,b)=>a[1].localeCompare(b[1],'es',{numeric:true,sensitivity:'base'})))
      add(key,value || '(Vacías)',!filter?.values || filter.values.has(key));
    if (focusValue !== null) [...valuesList.querySelectorAll('input')].find(input=>input.dataset.value===focusValue)?.focus({preventScroll:true});
  }
  function refresh() {
    queued = false;
    const data = rows();
    let visible = 0;
    for (const row of data) {const show = matches(row); row.hidden = !show; if (show) visible++;}
    const text = `${visible} de ${data.length} visibles`;
    if (counter.textContent !== text) counter.textContent = text;
    empty.hidden = visible > 0 || (!filters.size && !search?.value);
    renderChips(); renderValues();
  }
  function schedule() { if (!queued) {queued = true; queueMicrotask(refresh);} }
  function apply() {
    clearTimeout(timer); timer = null;
    const index = activeIndex, text = filterText(query.value), prior = filters.get(index);
    if (!text && !prior?.values) filters.delete(index);
    else filters.set(index,{query:text,values:prior?.values || null});
    refresh();
  }
  function reset() {
    clearTimeout(timer); filters.clear(); query.value = ''; if (search) search.value = ''; details.open = false; refresh();
  }
  select.addEventListener('change', () => {if (timer) apply(); activeIndex = Number(select.value); query.value = filters.get(Number(select.value))?.query || ''; renderValues();});
  query.addEventListener('input', () => {clearTimeout(timer);timer = setTimeout(apply,180);});
  query.addEventListener('keydown', event => {
    if (event.key === 'Enter') {event.preventDefault();apply();}
    if (event.key === 'Escape') {event.preventDefault();query.value = '';apply();}
  });
  search?.addEventListener('input', () => {clearTimeout(timer);timer = setTimeout(refresh,180);});
  search?.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === 'Escape') {event.preventDefault();clearTimeout(timer);if(event.key === 'Escape')search.value = '';refresh();}
  });
  details.addEventListener('toggle', renderValues);
  valuesList.addEventListener('change', event => {
    const input = event.target.closest('input'); if (!input) return;
    const index = Number(select.value);
    const filter = filters.get(index) || {query:filterText(query.value),values:null};
    if (input.dataset.value === '__all__') filter.values = input.checked ? null : new Set();
    else {
      if (!filter.values) filter.values = new Set([...valuesList.querySelectorAll('input')].filter(item=>item.dataset.value !== '__all__').map(item=>item.dataset.value));
      if (input.checked) filter.values.add(input.dataset.value); else filter.values.delete(input.dataset.value);
    }
    if (!filter.query && !filter.values) filters.delete(index); else filters.set(index,filter);
    refresh();
  });
  chips.addEventListener('click', event => {
    const button = event.target.closest('[data-remove-filter]'); if (!button) return;
    clearTimeout(timer); timer = null;
    if (button.dataset.removeFilter === 'search') search.value = ''; else filters.delete(Number(button.dataset.removeFilter));
    query.value = filters.get(Number(select.value))?.query || '';refresh();
  });
  clear.addEventListener('click', reset);
  toolbar.querySelector('[data-empty-clear]').addEventListener('click',reset);
  body.addEventListener('input',schedule);body.addEventListener('change',schedule);
  new MutationObserver(schedule).observe(body,{childList:true,subtree:true,characterData:true});
  refresh();
  return {matches,reset,refresh};
}
sheetFilters.set('b313',createColumnFilters('b313Table', Array.from({length:document.querySelector('#b313Table thead tr').cells.length-1},(_,i)=>i+1),'b313VisibleCount','b313ResetFilters'));
sheetFilters.set('catalogo',createColumnFilters('catalogTable',[0,1,2,3],'catalogVisibleCount','catalogResetFilters'));
sheetFilters.set('firmantes',createColumnFilters('signerCatalogTable',[0,1,2,3,4],'signerVisibleCount','signerResetFilters','signerSearch'));
sheetFilters.set('consultar',createColumnFilters('reportsTable',[0,1,2,3,4,5],'reportsVisibleCount','reportsResetFilters','searchReports'));
sheetFilters.set('usuarios',createColumnFilters('usersTable',[0,1,2,3,4],'usersVisibleCount','usersResetFilters','userSearch'));
function matchesB313ColumnFilters(row) {return sheetFilters.get('b313')?.matches(row) ?? true;}
function resetColumnFilters(clearSession = false) { if (clearSession) for (const filter of sheetFilters.values()) filter.reset(); }
