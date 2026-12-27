// Theme + style initialisation — runs synchronously before first paint to prevent flash.
// Keep this file in sync with THEME_STORAGE_KEY / STYLE_STORAGE_KEY in src/lib/theme.ts.
(function () {
  try {
    var key = "organiser-theme";
    var t = localStorage.getItem(key);
    if (t !== "light" && t !== "dark") {
      t = window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    document.documentElement.setAttribute("data-theme", t);
  } catch {
    // localStorage unavailable — default theme stays from HTML attribute.
  }
  try {
    var styleKey = "organiser-style";
    var s = localStorage.getItem(styleKey);
    if (s !== "midcentury" && s !== "minimal") {
      s = "midcentury";
    }
    document.documentElement.setAttribute("data-style", s);
  } catch {
    // localStorage unavailable — default style stays from HTML attribute.
  }
})();
