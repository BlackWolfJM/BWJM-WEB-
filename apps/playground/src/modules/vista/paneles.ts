/**
 * Gestión del panel lateral único controlado exclusivamente desde la pestaña Vista.
 *
 * Reglas obligatorias (Sección 9.2):
 * 1. Inicialmente el panel lateral está cerrado (null).
 * 2. Al pulsar una opción ("outline" | "variables" | "inspector"), se abre ese panel.
 * 3. Al pulsar nuevamente la misma opción activa, se cierra (null).
 * 4. Si hay un panel abierto y se pulsa otra opción, se sustituye el contenido
 *    del panel sin abrir una segunda barra.
 * 5. Solo puede estar abierto uno de los tres paneles a la vez.
 */

export type SidebarPanelId = "outline" | "variables" | "inspector";
export type ActiveSidebarPanel = SidebarPanelId | null;

export const INITIAL_SIDEBAR_PANEL: ActiveSidebarPanel = null;

export const SIDEBAR_PANEL_LABELS: Readonly<Record<SidebarPanelId, string>> = {
  outline: "Estructura del documento",
  variables: "Variables",
  inspector: "Inspector",
};

export function toggleSidebarPanel(
  current: ActiveSidebarPanel,
  target: SidebarPanelId,
): ActiveSidebarPanel {
  return current === target ? null : target;
}
