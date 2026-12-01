/**
 * Gestión de temas de BWJM Studio: exclusivamente Modo Claro ("light") y Modo Oscuro ("dark").
 * La vista del documento científico (.bwjm-sheet) es independiente de este ajuste.
 */

export type ThemeMode = "light" | "dark";

export const THEME_MODE_STORAGE_KEY = "bwjm-studio:theme-mode";
export const DEFAULT_THEME_MODE: ThemeMode = "dark";

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}

export function resolveThemeMode(value: unknown): ThemeMode {
  return isThemeMode(value) ? value : DEFAULT_THEME_MODE;
}

export function readStoredThemeMode(): ThemeMode {
  try {
    if (typeof window === "undefined") return DEFAULT_THEME_MODE;
    return resolveThemeMode(window.localStorage.getItem(THEME_MODE_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME_MODE;
  }
}

export function persistThemeMode(mode: ThemeMode): void {
  try {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(THEME_MODE_STORAGE_KEY, mode);
    }
  } catch {
    // No bloquear el editor si localStorage está deshabilitado
  }
}

export function toggleThemeMode(current: ThemeMode): ThemeMode {
  return current === "dark" ? "light" : "dark";
}
