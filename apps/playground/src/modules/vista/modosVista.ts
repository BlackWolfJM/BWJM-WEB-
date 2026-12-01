/**
 * Gestión de modos de visualización: Editor, Dividido y Lector.
 */

export type ViewMode = "editor" | "split" | "reader";

export const COMPACT_WORKSPACE_QUERY = "(max-width: 960px)";

export function subscribeToCompactWorkspace(listener: () => void): () => void {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {};
  }
  const query = window.matchMedia(COMPACT_WORKSPACE_QUERY);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export function isCompactWorkspace(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return false;
  }
  return window.matchMedia(COMPACT_WORKSPACE_QUERY).matches;
}

export function resolveEffectiveViewMode(
  desktopView: ViewMode,
  compactView: Exclude<ViewMode, "split">,
  compact: boolean,
): ViewMode {
  return compact ? compactView : desktopView;
}
