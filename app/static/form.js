// Patient form: live lab range preview, gentle format hints and a loading overlay.
// These are hints only; the server performs the real validation on submit.

(() => {
  const form = document.getElementById("patientForm");
  const ranges = window.NORMAL_RANGES; // field -> [label, unit, min, max]

  // ---- Live lab range preview ----
  const STATUS = {
    low: ["status-low", '<i class="bi bi-arrow-down-short"></i> Low'],
    normal: ["status-normal", '<i class="bi bi-check2"></i> Normal'],
    high: ["status-high", '<i class="bi bi-arrow-up-short"></i> High'],
    invalid: ["status-invalid", '<i class="bi bi-x"></i> Not a number'],
    empty: ["status-empty", "No value"],
  };

  const classify = (field, raw) => {
    if (!raw.trim()) return "empty";
    if (!/^\d+(\.\d+)?$/.test(raw.trim())) return "invalid";
    const value = parseFloat(raw);
    const [, , min, max] = ranges[field];
    return value < min ? "low" : value > max ? "high" : "normal";
  };

  const updatePreview = (input) => {
    const field = input.dataset.lab;
    const badge = document.querySelector(`[data-preview="${field}"] .preview-status`);
    const [cls, html] = STATUS[classify(field, input.value)];
    badge.className = `preview-status ${cls}`;
    badge.innerHTML = html;
  };

  form.querySelectorAll("[data-lab]").forEach((input) => {
    input.addEventListener("input", () => updatePreview(input));
    updatePreview(input);
  });

  // ---- Format hints for date and email ----
  const hints = {
    date_of_birth: [/^\d{2}([/.\-])\d{2}\1\d{4}$/, "Format dd/mm/yyyy", "Use dd/mm/yyyy, e.g. 28/04/1990"],
    email: [/^[^@\s]+@[^@\s]+\.[A-Za-z]{2,}$/, "", "Email should look like name@example.com"],
  };

  Object.entries(hints).forEach(([name, [pattern, ok, warning]]) => {
    const input = document.getElementById(name);
    const hint = document.querySelector(`[data-hint-for="${name}"]`);
    input.addEventListener("input", () => {
      const bad = Boolean(input.value) && !pattern.test(input.value.trim());
      hint.innerHTML = bad ? `<i class="bi bi-exclamation-circle"></i> ${warning}` : ok;
      hint.classList.toggle("hint-warning", bad);
      input.closest(".field").classList.toggle("is-warning", bad);  // red outline too
    });
  });

  // Typing in a field that had a server error clears its red state.
  form.querySelectorAll(".field.is-invalid").forEach((field) =>
    field.addEventListener("input", () => field.classList.remove("is-invalid"), { once: true }));

  // ---- Loading overlay while the server validates and calls the AI ----
  form.addEventListener("submit", () => {
    document.getElementById("submitBtn").disabled = true;
    document.getElementById("aiOverlay").classList.remove("d-none");
  });
})();
