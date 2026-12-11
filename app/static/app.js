// Shared behaviour for every page: theme toggle and flash-message toasts.

(() => {
  const root = document.documentElement;
  const toggle = document.getElementById("themeToggle");

  const renderIcon = () => {
    const dark = root.dataset.bsTheme === "dark";
    toggle.querySelector("i").className = dark ? "bi bi-sun" : "bi bi-moon-stars";
    toggle.querySelector("span").textContent = dark ? "Light mode" : "Dark mode";
  };

  toggle.addEventListener("click", () => {
    root.dataset.bsTheme = root.dataset.bsTheme === "dark" ? "light" : "dark";
    localStorage.setItem("theme", root.dataset.bsTheme);
    renderIcon();
  });
  renderIcon();

  // Notifications: show each one, and hide it when its countdown bar finishes.
  // The bar's CSS animation pauses on hover, so the toast stays while you read it.
  document.querySelectorAll(".toast").forEach((el) => {
    const toast = bootstrap.Toast.getOrCreateInstance(el);
    el.querySelector(".toast-progress")?.addEventListener("animationend", () => toast.hide());
    toast.show();
  });
})();
