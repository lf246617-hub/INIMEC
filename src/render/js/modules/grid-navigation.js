/* Navegación de la plantilla por coordenadas de celda, independiente del motor. */
(() => {
  const table = document.querySelector('#b313Table');
  if (!table) return;

  let activeCell = null;
  let edit = null;
  let refreshQueued = false;
  const cellSelector = 'tbody td[data-column]';
  const inputSelector = 'input[data-key], select[data-key], textarea[data-key]';
  const help = document.createElement('p');
  help.id = 'b313GridHelp';
  help.className = 'grid-help';
  help.textContent =
    'Flechas: moverse · Enter: bajar · Mayús + Enter: subir · Tab: siguiente dato · F2 o doble clic: editar · Esc: cancelar · Alt + ↓: abrir opciones.';
  table.closest('.b313-table-wrap')?.before(help);
  table.setAttribute('role', 'grid');
  table.setAttribute('aria-label', 'Elementos y resultados del cálculo B31.3');
  table.setAttribute('aria-describedby', help.id);

  function visibleRows() {
    return [...table.tBodies]
      .flatMap(body => [...body.rows])
      .filter(row => !row.hidden);
  }
  function dataCells(row) {
    return [...row.cells].filter(cell => cell.hasAttribute('data-column'));
  }
  function controlFor(cell) {
    const control = cell.querySelector(inputSelector);
    return control && !control.disabled ? control : null;
  }
  function editableControl(cell) {
    const control = controlFor(cell);
    return control && !control.readOnly ? control : null;
  }
  function allCells() {
    return visibleRows().flatMap(dataCells);
  }
  function cellFrom(target) {
    if (!(target instanceof Element) || target.closest('.b313-nominal-menu'))
      return null;
    const cell = target.closest(cellSelector);
    return cell && table.contains(cell) ? cell : null;
  }
  function focusTarget(cell) {
    return controlFor(cell) || cell;
  }
  function setActive(cell) {
    activeCell = cell;
    for (const current of table.querySelectorAll(cellSelector)) {
      const selected = current === cell && !current.parentElement.hidden;
      const control = controlFor(current);
      current.classList.toggle('is-grid-active', selected);
      current.tabIndex = !control && selected ? 0 : -1;
      if (control) control.tabIndex = selected ? 0 : -1;
      // El catálogo nominal se abre con Alt + ↓; su propio foco lo gestiona el popup.
      current
        .querySelector('.b313-nominal-toggle, .b313-struct-toggle')
        ?.setAttribute('tabindex', '-1');
    }
  }
  function focusCell(cell, { select = true } = {}) {
    if (!cell || !cell.isConnected || cell.parentElement.hidden) return;
    setActive(cell);
    const target = focusTarget(cell);
    target.focus({ preventScroll: true });
    cell.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: 'instant'
    });
    if (select && target instanceof HTMLInputElement && !target.readOnly) {
      try {
        target.select();
      } catch {
        /* Tipos sin selección de texto. */
      }
    }
  }
  function finishEdit({ commit = false } = {}) {
    if (!edit) return;
    const current = edit;
    current.cell.classList.remove('is-cell-editing');
    edit = null;
    const previous = current.snapshot.fields.find(
      field => field.control === current.control
    );
    if (commit && previous && current.control.value !== previous.value) {
      // Enter también confirma cuando no hay otra fila y el foco permanece aquí.
      current.control.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }
  function snapshotRow(row) {
    return {
      row,
      dataset: { ...row.dataset },
      fields: [...row.querySelectorAll(inputSelector)].map(control => ({
        control,
        value: control.value,
        dataset: { ...control.dataset }
      }))
    };
  }
  function restoreDataset(element, values) {
    for (const name of Object.keys(element.dataset)) {
      if (!(name in values)) delete element.dataset[name];
    }
    Object.assign(element.dataset, values);
  }
  function beginEdit(cell, { caret = false } = {}) {
    const control = editableControl(cell);
    if (!control) return false;
    if (edit?.cell !== cell) {
      finishEdit();
      edit = { cell, control, snapshot: snapshotRow(cell.parentElement) };
    }
    cell.classList.add('is-cell-editing');
    if (caret && control instanceof HTMLInputElement) {
      try {
        control.setSelectionRange(control.value.length, control.value.length);
      } catch {
        /* Number no admite caret. */
      }
    }
    return true;
  }
  function cancelEdit() {
    if (!edit) return;
    const { cell, snapshot } = edit;
    finishEdit();
    if (!snapshot.row.isConnected) return;
    restoreDataset(snapshot.row, snapshot.dataset);
    for (const { control, value, dataset } of snapshot.fields) {
      if (!control.isConnected) continue;
      control.value = value;
      restoreDataset(control, dataset);
    }
    // No emitir input/change: dispararían autocompletados asíncronos al cancelar.
    // El cálculo actualiza resultados y programa el guardado del estado restaurado.
    if (typeof window.calculateB313 === 'function') window.calculateB313(['previousYear','buildYear'].includes(controlFor(cell)?.dataset.key) ? snapshot.row : null);
    focusCell(cell);
  }
  function verticalCell(cell, direction) {
    const rows = visibleRows();
    const row = rows[rows.indexOf(cell.parentElement) + direction];
    return (
      row &&
      dataCells(row).find(next => next.dataset.column === cell.dataset.column)
    );
  }
  function horizontalCell(cell, direction) {
    const cells = dataCells(cell.parentElement);
    return cells[cells.indexOf(cell) + direction];
  }
  function outsideControl(direction) {
    const candidates = [
      ...document.querySelectorAll(
        'a[href], button, input, select, textarea, summary, [tabindex]'
      )
    ].filter(element => {
      if (
        table.contains(element) ||
        element.contains(table) ||
        element.tabIndex < 0 ||
        element.disabled
      )
        return false;
      if (element.closest('[hidden], [inert], [aria-hidden="true"]'))
        return false;
      const style = getComputedStyle(element);
      if (
        style.visibility !== 'visible' ||
        style.display === 'none' ||
        !element.getClientRects().length
      )
        return false;
      const position = table.compareDocumentPosition(element);
      return Boolean(
        position &
          (direction < 0
            ? Node.DOCUMENT_POSITION_PRECEDING
            : Node.DOCUMENT_POSITION_FOLLOWING)
      );
    });
    return direction < 0 ? candidates.at(-1) : candidates[0];
  }
  function moveTab(cell, direction) {
    const cells = allCells();
    for (
      let index = cells.indexOf(cell) + direction;
      index >= 0 && index < cells.length;
      index += direction
    ) {
      if (editableControl(cells[index])) {
        focusCell(cells[index]);
        return;
      }
    }
    const outside = outsideControl(direction);
    if (outside) outside.focus();
    else document.activeElement?.blur();
  }
  function refresh() {
    refreshQueued = false;
    const rows = visibleRows();
    const cells = rows.flatMap(dataCells);
    const hadFocus = table.contains(document.activeElement);
    if (!cells.includes(activeCell)) activeCell = cells[0] || null;
    table.setAttribute('aria-rowcount', String(rows.length + 1));
    table.setAttribute(
      'aria-colcount',
      String(table.tHead?.rows[0]?.cells.length || 0)
    );
    for (const row of table.tHead?.rows || []) {
      row.setAttribute('role', 'row');
      row.setAttribute('aria-rowindex', '1');
      [...row.cells].forEach((header, index) => {
        header.setAttribute('role', 'columnheader');
        header.setAttribute('aria-colindex', String(index + 1));
        header.scope = 'col';
      });
    }
    rows.forEach((row, index) => {
      row.setAttribute('role', 'row');
      row.setAttribute('aria-rowindex', String(index + 2));
      [...row.cells].forEach((cell, column) => {
        cell.setAttribute('role', 'gridcell');
        cell.setAttribute('aria-colindex', String(column + 1));
        if (cell.hasAttribute('data-column'))
          cell.setAttribute('aria-readonly', String(!editableControl(cell)));
      });
    });
    setActive(activeCell);
    if (hadFocus && document.activeElement.closest('tr')?.hidden && activeCell)
      focusCell(activeCell);
  }

  table.addEventListener('focusin', event => {
    const cell = cellFrom(event.target);
    if (!cell) return;
    if (edit && edit.cell !== cell) finishEdit();
    setActive(cell);
    table.classList.add('has-grid-focus');
  });
  table.addEventListener('focusout', event => {
    if (cellFrom(event.relatedTarget)) return;
    finishEdit();
    table.classList.remove('has-grid-focus');
  });
  table.addEventListener('dblclick', event => {
    const cell = cellFrom(event.target);
    if (!cell) return;
    if (!beginEdit(cell)) focusCell(cell, { select: false });
  });
  table.addEventListener(
    'click',
    event => {
      if (event.target.closest('.b313-struct-toggle'))
        finishEdit({ commit: true });
    },
    true
  );
  table.addEventListener('keydown', event => {
    const cell = cellFrom(event.target);
    if (
      !cell ||
      event.defaultPrevented ||
      event.isComposing ||
      event.ctrlKey ||
      event.metaKey
    )
      return;
    const control = controlFor(cell);
    const key = event.key;
    // Los botones de modo conservan su activación nativa si reciben el foco.
    if (
      event.target.closest('.b313-struct-toggle,[data-reset-global]') &&
      (key === 'Enter' || key === ' ')
    )
      return;
    if (event.altKey) {
      if (key !== 'ArrowDown') return;
      const nominal = cell.querySelector(
        '.b313-nominal-toggle, .b313-struct-toggle'
      );
      if (nominal) {
        event.preventDefault();
        finishEdit();
        // Esperar el scroll producido al enfocar una columna fuera de pantalla.
        requestAnimationFrame(() => {
          if (cell.isConnected && cellFrom(document.activeElement) === cell)
            nominal.click();
        });
      } else if (control instanceof HTMLSelectElement) {
        beginEdit(cell);
        if (typeof control.showPicker === 'function') {
          event.preventDefault();
          try {
            control.showPicker();
          } catch {
            /* La selección nativa sigue disponible con F2. */
          }
        }
      }
      return;
    }
    if (key === 'F2') {
      event.preventDefault();
      if (
        beginEdit(cell, { caret: true }) &&
        control instanceof HTMLSelectElement
      ) {
        try {
          control.showPicker?.();
        } catch {
          /* Navegación nativa con las flechas. */
        }
      }
      return;
    }
    if (key === 'Escape') {
      if (edit?.cell === cell) {
        event.preventDefault();
        cancelEdit();
      }
      return;
    }
    if (key === 'Tab') {
      event.preventDefault();
      finishEdit({ commit: true });
      moveTab(cell, event.shiftKey ? -1 : 1);
      return;
    }
    if (key === 'Enter') {
      event.preventDefault();
      finishEdit({ commit: true });
      focusCell(verticalCell(cell, event.shiftKey ? -1 : 1));
      return;
    }
    if (edit?.cell === cell) return; // Caret y select conservan sus teclas nativas.
    const directions = {
      ArrowUp: -1,
      ArrowDown: 1,
      ArrowLeft: -1,
      ArrowRight: 1
    };
    if (key in directions) {
      event.preventDefault();
      const target =
        key === 'ArrowUp' || key === 'ArrowDown'
          ? verticalCell(cell, directions[key])
          : horizontalCell(cell, directions[key]);
      focusCell(target);
      return;
    }
    if (
      editableControl(cell) &&
      (key.length === 1 || key === 'Backspace' || key === 'Delete')
    ) {
      beginEdit(cell);
    }
  });
  new MutationObserver(() => {
    if (refreshQueued) return;
    refreshQueued = true;
    queueMicrotask(refresh);
  }).observe(table, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['hidden', 'disabled', 'readonly', 'data-column']
  });
  refresh();
})();
