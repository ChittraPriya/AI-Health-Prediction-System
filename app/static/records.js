// Records table: live search, risk filter, column sorting, detail popup, delete dialog.

(() => {
  const table = document.getElementById("recordsTable");

  // Delete confirmation dialog: point the form at the chosen record.
  document.getElementById("deleteModal").addEventListener("show.bs.modal", (event) => {
    const button = event.relatedTarget;
    document.getElementById("deleteForm").action = button.dataset.action;
    document.getElementById("deleteTarget").textContent = `#${button.dataset.id} (${button.dataset.name})`;
  });

  if (!table) return;

  const tbody = table.tBodies[0];
  const rows = Array.from(tbody.rows);
  const searchInput = document.getElementById("searchInput");
  const visibleCount = document.getElementById("visibleCount");
  const noMatches = document.getElementById("noMatches");

  // ---- Search + risk filter ----
  const applyFilters = () => {
    const query = searchInput.value.trim().toLowerCase();
    const risk = document.querySelector('input[name="riskFilter"]:checked').value;
    let shown = 0;

    rows.forEach((row) => {
      const visible =
        row.dataset.search.includes(query) &&
        (risk === "All" || row.dataset.riskLevel === risk);
      row.hidden = !visible;
      if (visible) shown += 1;
    });

    visibleCount.textContent = shown;
    noMatches.classList.toggle("d-none", shown > 0);
  };

  searchInput.addEventListener("input", applyFilters);
  document.querySelectorAll('input[name="riskFilter"]').forEach((input) =>
    input.addEventListener("change", applyFilters));

  // ---- Column sorting ----
  table.querySelectorAll("th.sortable").forEach((header) => {
    header.tabIndex = 0;
    const sort = () => {
      const key = header.dataset.sort;
      const numeric = header.dataset.type === "number";
      const ascending = header.getAttribute("aria-sort") !== "ascending";

      table.querySelectorAll("th.sortable").forEach((th) => th.removeAttribute("aria-sort"));
      header.setAttribute("aria-sort", ascending ? "ascending" : "descending");

      const value = (row) => (numeric ? parseFloat(row.dataset[key]) : row.dataset[key]);
      rows.sort((a, b) => {
        const [x, y] = [value(a), value(b)];
        const order = numeric ? x - y : x.localeCompare(y);
        return ascending ? order : -order;
      });
      rows.forEach((row) => tbody.appendChild(row));
    };
    header.addEventListener("click", sort);
    header.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); sort(); }
    });
  });

  // ---- Patient detail popup (centered modal, filled from the row's <template>) ----
  const detailModal = new bootstrap.Modal("#detailModal");
  const detailBody = document.getElementById("detailBody");
  const openDetail = (id) => {
    detailBody.replaceChildren(document.getElementById(`detail-${id}`).content.cloneNode(true));
    detailModal.show();
  };

  tbody.addEventListener("click", (event) => {
    const detailButton = event.target.closest("[data-detail]");
    if (detailButton) return openDetail(detailButton.dataset.detail);
    // Clicking elsewhere on a row (not on a control) also opens the details.
    if (!event.target.closest("a, button, form, .dropdown-menu")) {
      openDetail(event.target.closest("tr").dataset.id);
    }
  });
})();
