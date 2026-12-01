import React from "react";
import {
  IconBookOpen,
  IconCode,
  IconColumns,
  IconInspect,
  IconListTree,
  IconSearch,
  IconSliders,
} from "../../icons.js";
import { ThemeToggle } from "../../components/ThemeToggle.js";
import type { ViewMode } from "./modosVista.js";
import type { ActiveSidebarPanel, SidebarPanelId } from "./paneles.js";
import type { ThemeMode } from "./temas.js";

export interface VistaProps {
  activeView: ViewMode;
  compactWorkspace: boolean;
  onSelectView: (mode: ViewMode) => void;
  activePanel: ActiveSidebarPanel;
  onTogglePanel: (panel: SidebarPanelId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenCommands: () => void;
}

export const Vista: React.FC<VistaProps> = ({
  activeView,
  compactWorkspace,
  onSelectView,
  activePanel,
  onTogglePanel,
  theme,
  onToggleTheme,
  onOpenCommands,
}) => {
  return (
    <>
      <div className="bwjm-ribbon-group">
        <div className="bwjm-ribbon-buttons">
          <button
            type="button"
            className={"bwjm-ribbon-action " + (activeView === "editor" ? "active" : "")}
            aria-pressed={activeView === "editor"}
            title="Editor"
            onClick={() => onSelectView("editor")}
          >
            <IconCode size={17} />
            <span>Editor</span>
          </button>
          {!compactWorkspace && (
            <button
              type="button"
              className={"bwjm-ribbon-action " + (activeView === "split" ? "active" : "")}
              aria-pressed={activeView === "split"}
              title="Dividido"
              onClick={() => onSelectView("split")}
            >
              <IconColumns size={17} />
              <span>Dividido</span>
            </button>
          )}
          <button
            type="button"
            className={"bwjm-ribbon-action " + (activeView === "reader" ? "active" : "")}
            aria-pressed={activeView === "reader"}
            title="Lector"
            onClick={() => onSelectView("reader")}
          >
            <IconBookOpen size={17} />
            <span>Lector</span>
          </button>
        </div>
        <span className="bwjm-ribbon-group-label">Modo de lectura</span>
      </div>

      <div className="bwjm-ribbon-group">
        <div className="bwjm-ribbon-buttons">
          <button
            type="button"
            className={"bwjm-ribbon-action " + (activePanel === "outline" ? "active" : "")}
            aria-pressed={activePanel === "outline"}
            title="Mostrar u ocultar Estructura del documento"
            onClick={() => onTogglePanel("outline")}
          >
            <IconListTree size={17} />
            <span>Estructura del documento</span>
          </button>
          <button
            type="button"
            className={"bwjm-ribbon-action " + (activePanel === "variables" ? "active" : "")}
            aria-pressed={activePanel === "variables"}
            title="Mostrar u ocultar Variables"
            onClick={() => onTogglePanel("variables")}
          >
            <IconSliders size={17} />
            <span>Variables</span>
          </button>
          <button
            type="button"
            className={"bwjm-ribbon-action " + (activePanel === "inspector" ? "active" : "")}
            aria-pressed={activePanel === "inspector"}
            title="Mostrar u ocultar Inspector"
            onClick={() => onTogglePanel("inspector")}
          >
            <IconInspect size={17} />
            <span>Inspector</span>
          </button>
        </div>
        <span className="bwjm-ribbon-group-label">Panel lateral</span>
      </div>

      <div className="bwjm-ribbon-group">
        <div className="bwjm-ribbon-buttons">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
        <span className="bwjm-ribbon-group-label">Tema</span>
      </div>

      <div className="bwjm-ribbon-group">
        <div className="bwjm-ribbon-buttons">
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Comandos · Ctrl+K"
            onClick={onOpenCommands}
          >
            <IconSearch size={17} />
            <span>Comandos</span>
          </button>
        </div>
        <span className="bwjm-ribbon-group-label">Herramientas</span>
      </div>
    </>
  );
};
