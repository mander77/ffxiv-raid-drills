import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { type Theme, ThemeContext } from "../lib/theme";

/** Where the browser keeps your pick. index.html reads it too, before the page draws. */
const STORAGE_KEY = "raid-drills-theme";

function savedTheme(): Theme {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export interface ThemeProviderProps {
  children: ReactNode;
}

/** Light and dark mode, as in shadcn/ui's dark mode guide for Vite: it keeps your pick in the
    browser and sets the "light" or "dark" class on <html>, which the theme colours in app.css
    follow. With System, it follows the computer's setting, also when that changes. */
export function ThemeProvider({ children }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(savedTheme);
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const resolved = theme === "system" ? (systemDark ? "dark" : "light") : theme;

  // The class sits on <html>, outside React, so an effect keeps it in step.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light", "dark");
    root.classList.add(resolved);
  }, [resolved]);

  // The same function and value until the mode changes, so the components that read the theme
  // do not draw again each time the provider does.
  const setTheme = useCallback((next: Theme): void => {
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage blocked: the pick lasts until the page reloads.
    }
    setThemeState(next);
  }, []);
  const value = useMemo(() => ({ theme, resolved, setTheme }), [theme, resolved, setTheme]);

  return <ThemeContext value={value}>{children}</ThemeContext>;
}
