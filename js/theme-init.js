// Runs in <head> before the page paints, so there is no flash of the wrong theme.
// Not a module on purpose: it must run synchronously.
(function () {
  var theme = "light";
  try {
    theme = localStorage.getItem("theme");
    if (theme !== "light" && theme !== "dark") {
      theme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    }
  } catch (e) {
    /* storage blocked: fall back to light */
  }
  document.documentElement.setAttribute("data-theme", theme);
})();
