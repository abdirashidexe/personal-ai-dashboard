export type Theme = "light" | "dark";
export type SiteStyle = "midcentury" | "minimal";

export const THEME_STORAGE_KEY = "organiser-theme";
export const STYLE_STORAGE_KEY = "organiser-style";

/** Runs in <head> before first paint so the stored/system theme never flashes. */
export const themeInitScript = `(function(){try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.setAttribute("data-theme",t)}catch(e){}try{var s=localStorage.getItem("${STYLE_STORAGE_KEY}");if(s!=="midcentury"&&s!=="minimal"){s="midcentury"}document.documentElement.setAttribute("data-style",s)}catch(e){}})()`;

export function getStoredTheme(): Theme | null {
  try {
    const t = localStorage.getItem(THEME_STORAGE_KEY);
    return t === "light" || t === "dark" ? t : null;
  } catch {
    return null;
  }
}

export function storeTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // storage unavailable — theme still applies for this page view
  }
}

export function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function resolveTheme(): Theme {
  return getStoredTheme() ?? systemTheme();
}

export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
}

// ---------------------------------------------------------------------------
// Site style helpers
// ---------------------------------------------------------------------------

export function getStoredStyle(): SiteStyle | null {
  try {
    const s = localStorage.getItem(STYLE_STORAGE_KEY);
    return s === "midcentury" || s === "minimal" ? s : null;
  } catch {
    return null;
  }
}

export function storeStyle(style: SiteStyle) {
  try {
    localStorage.setItem(STYLE_STORAGE_KEY, style);
  } catch {
    // storage unavailable — style still applies for this page view
  }
}

export function resolveStyle(): SiteStyle {
  return getStoredStyle() ?? "midcentury";
}

export function applyStyle(style: SiteStyle) {
  document.documentElement.setAttribute("data-style", style);
}

export function getCurrentStyle(): SiteStyle {
  const s = document.documentElement.getAttribute("data-style");
  return s === "minimal" ? "minimal" : "midcentury";
}
