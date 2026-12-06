import { createContext } from "react";

/** The modes you can pick. System follows the computer's light or dark setting. */
export type Theme = "light" | "dark" | "system";

export interface ThemeState {
  /** The mode you picked. */
  theme: Theme;
  /** The mode on screen: your pick, or the computer's setting for System. */
  resolved: "light" | "dark";
  setTheme: (theme: Theme) => void;
}

/** The light or dark mode, for useTheme (src/hooks/useTheme.ts). */
export const ThemeContext = createContext<ThemeState | null>(null);
