document.addEventListener('DOMContentLoaded', () => {
  const tooltipElements = document.querySelectorAll('[data-bs-toggle="tooltip"]');
  tooltipElements.forEach((el) => {
    new bootstrap.Tooltip(el, { animation: false });
  });

  const selectAll = document.getElementById('selectAll');
  const filterInput = document.getElementById('tableFilter');
  const noMatchRow = document.getElementById('noFilterMatchRow');
  const rows = Array.from(document.querySelectorAll('#usersTable tbody tr.user-row'));
  const btnBlock = document.getElementById('btnBlock');
  const btnUnblock = document.getElementById('btnUnblock');
  const btnDelete = document.getElementById('btnDelete');

  function getVisibleCheckboxes() {
    return rows
      .filter((row) => !row.classList.contains('d-none'))
      .map((row) => row.querySelector('.user-checkbox'))
      .filter(Boolean);
  }

  function updateToolbarState() {
    const visibleCheckboxes = getVisibleCheckboxes();
    const checkedVisible = visibleCheckboxes.filter((cb) => cb.checked);
    const anyChecked = document.querySelectorAll('.user-checkbox:checked').length > 0;

    if (btnBlock) btnBlock.disabled = !anyChecked;
    if (btnUnblock) btnUnblock.disabled = !anyChecked;
    if (btnDelete) btnDelete.disabled = !anyChecked;

    if (!selectAll) {
      return;
    }

    if (visibleCheckboxes.length === 0) {
      selectAll.checked = false;
      selectAll.indeterminate = false;
      selectAll.disabled = true;
      return;
    }

    selectAll.disabled = false;
    selectAll.checked = checkedVisible.length === visibleCheckboxes.length;
    selectAll.indeterminate = checkedVisible.length > 0 && checkedVisible.length < visibleCheckboxes.length;
  }

  if (selectAll) {
    selectAll.addEventListener('change', () => {
      const visibleCheckboxes = getVisibleCheckboxes();
      visibleCheckboxes.forEach((cb) => {
        cb.checked = selectAll.checked;
      });
      updateToolbarState();
    });
  }

  rows.forEach((row) => {
    const checkbox = row.querySelector('.user-checkbox');
    if (checkbox) {
      checkbox.addEventListener('change', updateToolbarState);
    }
  });

  if (filterInput) {
    filterInput.addEventListener('input', () => {
      const query = filterInput.value.trim().toLowerCase();
      let visibleCount = 0;

      rows.forEach((row) => {
        const text = row.textContent.toLowerCase();
        const matches = text.includes(query);
        row.classList.toggle('d-none', !matches);
        if (!matches) {
          const cb = row.querySelector('.user-checkbox');
          if (cb) cb.checked = false;
        } else {
          visibleCount += 1;
        }
      });

      if (noMatchRow) {
        noMatchRow.classList.toggle('d-none', rows.length === 0 || visibleCount > 0);
      }

      updateToolbarState();
    });
  }

  updateToolbarState();
});
