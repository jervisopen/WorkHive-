import { useEffect, useState } from "react";

// Light (day) and dark (night) themes. The choice lives on <html data-theme>, is remembered in
// localStorage, and starts on day for every new visitor. index.html applies it before the first paint
// so the page never flashes the wrong theme. Changing it fires "fl-theme" so the pixel scenes
// can redraw in the new light.
const KEY = "fl-theme";
const META = { dark: "#100e24", light: "#eef4ff" };

export const getTheme = () => (document.documentElement.dataset.theme === "light" ? "light" : "dark");

export const setTheme = (theme) => {
  const t = theme === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(KEY, t);
  } catch (e) {
    // private mode: the choice lasts for this visit only
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", META[t]);
  window.dispatchEvent(new CustomEvent("fl-theme", { detail: t }));
};

export const useTheme = () => {
  const [theme, set] = useState(getTheme);
  useEffect(() => {
    const on = () => set(getTheme());
    window.addEventListener("fl-theme", on);
    return () => window.removeEventListener("fl-theme", on);
  }, []);
  return [theme, () => setTheme(theme === "light" ? "dark" : "light")];
};
