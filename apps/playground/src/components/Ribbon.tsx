import React, { useState } from "react";
import { IconChevronDown } from "../icons.js";
import { Archivo } from "../modules/archivo/Archivo.js";
import { Datos } from "../modules/datos/Datos.js";
import { Inicio } from "../modules/inicio/Inicio.js";
import type { EditorTextController } from "../modules/inicio/herramientasTexto.js";
import { Insertar } from "../modules/insertar/Insertar.js";
import { Vista } from "../modules/vista/Vista.js";
import type { ViewMode } from "../modules/vista/modosVista.js";
import type { ActiveSidebarPanel, SidebarPanelId } from "../modules/vista/paneles.js";
import type { ThemeMode } from "../modules/vista/temas.js";

export type RibbonTab = "Archivo" | "Inicio" | "Insertar" | "Datos" | "Vista";

export type RibbonAction =
  | "new-doc"
  | "open"
  | "save"
  | "export-html"
  | "export-pdf"
  | "export-markdown"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "bold"
  | "italic"
  | "code"
  | "quote"
  | "list"
  | "rule"
  | "formula"
  | "matrix"
  | "table"
  | "picture"
  | "graph"
  | "slider"
  | "data-table"
  | "vectorfield"
  | "riemann"
  | "view-editor"
  | "view-split"
  | "view-reader"
  | "outline"
  | "variables"
  | "inspector"
  | "theme-toggle"
  | "commands";

export interface ActionSpec {
  id: RibbonAction;
  label: string;
  hint?: string;
  icon?: string;
}

export interface RibbonGroup {
  label: string;
  actions: readonly ActionSpec[];
}

const item = (id: RibbonAction, label: string, hint?: string, icon?: string): ActionSpec => ({
  id,
  label,
  hint,
  icon: icon ?? id,
});

/**
 * Registro declarativo canónico de acciones por pestaña (conserva unicidad de IDs para pruebas).
 */
export const RIBBON_GROUPS: Record<RibbonTab, readonly RibbonGroup[]> = {
  Archivo: [
    {
      label: "Documento",
      actions: [
        item("new-doc", "Nuevo"),
        item("open", "Abrir", "Ctrl+O"),
        item("save", "Guardar", "Ctrl+S"),
        item("export-html", "Exportar HTML"),
        item("export-pdf", "Generar PDF", "Ctrl+P"),
        item("export-markdown", "Exportar MD"),
      ],
    },
  ],
  Inicio: [
    {
      label: "Estilos",
      actions: [
        item("h1", "Título 1"),
        item("h2", "Título 2"),
        item("h3", "Título 3"),
        item("h4", "Título 4"),
        item("h5", "Título 5"),
      ],
    },
    {
      label: "Formato",
      actions: [
        item("bold", "Negrita", "Ctrl+B"),
        item("italic", "Cursiva", "Ctrl+I"),
        item("code", "Código"),
        item("quote", "Cita"),
        item("list", "Lista"),
        item("rule", "Separador"),
      ],
    },
  ],
  Insertar: [
    {
      label: "Contenido",
      actions: [
        item("formula", "Fórmula", "Ctrl+Mayús+M"),
        item("matrix", "Matriz"),
        item("table", "Tabla"),
        item("picture", "Imagen"),
      ],
    },
    {
      label: "Gráficos e interactividad",
      actions: [
        item("graph", "Gráficos y superficies"),
        item("slider", "Parámetro"),
      ],
    },
  ],
  Datos: [
    {
      label: "Datos y análisis",
      actions: [
        item("data-table", "Tabla de datos"),
        item("vectorfield", "Campo vectorial"),
        item("riemann", "Riemann"),
      ],
    },
  ],
  Vista: [
    {
      label: "Modo de lectura",
      actions: [
        item("view-editor", "Editor"),
        item("view-split", "Dividido"),
        item("view-reader", "Lector"),
      ],
    },
    {
      label: "Panel lateral",
      actions: [
        item("outline", "Estructura del documento"),
        item("variables", "Variables"),
        item("inspector", "Inspector"),
      ],
    },
    {
      label: "Tema",
      actions: [item("theme-toggle", "Alternar tema claro/oscuro")],
    },
    {
      label: "Herramientas",
      actions: [item("commands", "Comandos", "Ctrl+K")],
    },
  ],
};

const TABS = Object.keys(RIBBON_GROUPS) as RibbonTab[];

export interface RibbonProps {
  editorController: EditorTextController;
  onNewDocument: () => void;
  onOpenFilePicker: () => void;
  onSaveFile: () => void;
  onExportHtml: () => void;
  onExportPdf: () => void;
  onExportMarkdown: () => void;
  onOpenFormulaModal: () => void;
  onPickImage: () => void;
  onOpenGraphModal: () => void;
  onOpenDocument: (filename: string, content: string, lessonKey: string | null) => void;
  activeView: ViewMode;
  compactWorkspace: boolean;
  onSelectView: (mode: ViewMode) => void;
  activePanel: ActiveSidebarPanel;
  onTogglePanel: (panel: SidebarPanelId) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onOpenCommands: () => void;
  collapsed: boolean;
  onCollapseChange: (collapsed: boolean) => void;
}

export const Ribbon: React.FC<RibbonProps> = ({
  editorController,
  onNewDocument,
  onOpenFilePicker,
  onSaveFile,
  onExportHtml,
  onExportPdf,
  onExportMarkdown,
  onOpenFormulaModal,
  onPickImage,
  onOpenGraphModal,
  onOpenDocument,
  activeView,
  compactWorkspace,
  onSelectView,
  activePanel,
  onTogglePanel,
  theme,
  onToggleTheme,
  onOpenCommands,
  collapsed,
  onCollapseChange,
}) => {
  const [tab, setTab] = useState<RibbonTab>("Inicio");
  const toggle = () => onCollapseChange(!collapsed);

  return (
    <section
      className={"bwjm-ribbon " + (collapsed ? "collapsed" : "")}
      aria-label="Cinta de herramientas BWJM"
    >
      <div className="bwjm-ribbon-tabs">
        <div
          className="bwjm-ribbon-tablist"
          role="tablist"
          aria-label="Categorías de herramientas"
        >
          {TABS.map((name) => (
            <button
              key={name}
              type="button"
              role="tab"
              aria-selected={tab === name}
              className={"bwjm-ribbon-tab " + (tab === name ? "selected" : "")}
              onClick={() => {
                setTab(name);
                onCollapseChange(false);
              }}
            >
              {name}
            </button>
          ))}
        </div>
        <button
          type="button"
          className="bwjm-ribbon-collapse"
          onClick={toggle}
          title={
            collapsed
              ? "Mostrar herramientas (Ctrl+F1)"
              : "Ocultar herramientas (Ctrl+F1)"
          }
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Desplegar cinta" : "Contraer cinta"}
        >
          <IconChevronDown size={16} />
          <span>{collapsed ? "Mostrar" : "Ocultar"}</span>
        </button>
      </div>

      {!collapsed && (
        <div
          className="bwjm-ribbon-content"
          role="tabpanel"
          aria-label={"Herramientas de " + tab}
        >
          {tab === "Archivo" && (
            <Archivo
              onNew={onNewDocument}
              onOpen={onOpenFilePicker}
              onSave={onSaveFile}
              onExportHtml={onExportHtml}
              onExportPdf={onExportPdf}
              onExportMarkdown={onExportMarkdown}
            />
          )}
          {tab === "Inicio" && <Inicio editorController={editorController} />}
          {tab === "Insertar" && (
            <Insertar
              editorController={editorController}
              onOpenFormulaModal={onOpenFormulaModal}
              onPickImage={onPickImage}
              onOpenGraphModal={onOpenGraphModal}
            />
          )}
          {tab === "Datos" && (
            <Datos
              editorController={editorController}
              onOpenDocument={onOpenDocument}
            />
          )}
          {tab === "Vista" && (
            <Vista
              activeView={activeView}
              compactWorkspace={compactWorkspace}
              onSelectView={onSelectView}
              activePanel={activePanel}
              onTogglePanel={onTogglePanel}
              theme={theme}
              onToggleTheme={onToggleTheme}
              onOpenCommands={onOpenCommands}
            />
          )}
        </div>
      )}
    </section>
  );
};
