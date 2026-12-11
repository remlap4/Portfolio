// Run before CSS to keep a saved theme from flashing on page navigation.
(() => {
  let theme;
  try {
    theme = localStorage.getItem("portfolio-theme");
  } catch {}
  if (theme !== "light" && theme !== "dark") {
    theme = matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }
  document.documentElement.dataset.theme = theme;
})();
