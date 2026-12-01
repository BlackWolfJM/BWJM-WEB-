import React from "react";
import type { MathMDDiagnostic, MathMDNode } from "@mathmd/ast";
import {
  IconCheck,
  IconInspect,
  IconListTree,
  IconShield,
  IconSliders,
  IconX,
} from "../icons.js";
import { SIDEBAR_PANEL_LABELS, type ActiveSidebarPanel } from "../modules/vista/paneles.js";

export interface OutlineItem {
  level: number;
  text: string;
  lineNumber: number;
}

export function extractDocumentOutline(source: string): OutlineItem[] {
  const lines = source.split("\n");
  const items: OutlineItem[] = [];
  let inCode = false;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().startsWith("```")) {
      inCode = !inCode;
      continue;
    }
    if (inCode) continue;

    const match = /^(#{1,5})\s+(.+)$/.exec(line);
    if (match) {
      items.push({
        level: match[1].length,
        text: match[2].trim(),
        lineNumber: i + 1,
      });
    }
  }
  return items;
}

export interface SidebarProps {
  activePanel: ActiveSidebarPanel;
  onClose: () => void;
  outline: readonly OutlineItem[];
  onNavigateOutline: (item: OutlineItem) => void;
  variables: Readonly<Record<string, number>>;
  wordCount: number;
  charCount: number;
  lineCount: number;
  nodes: readonly MathMDNode[];
  diagnostics: readonly MathMDDiagnostic[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activePanel,
  onClose,
  outline,
  onNavigateOutline,
  variables,
  wordCount,
  charCount,
  lineCount,
  nodes,
  diagnostics,
}) => {
  if (!activePanel) return null;

  const PanelIcon =
    activePanel === "outline"
      ? IconListTree
      : activePanel === "variables"
        ? IconSliders
        : IconInspect;

  const slidersCount = nodes.filter((n) => n.type === "slider").length;
  const plotsCount = nodes.filter((n) => n.type === "plot2d" || n.type === "parametric2d" || n.type === "calculusviz").length;
  const surfacesCount = nodes.filter((n) => n.type === "surface3d" || n.type === "curve3d" || n.type === "crossproduct").length;

  return (
    <aside className="bwjm-sidebar-left" aria-label={SIDEBAR_PANEL_LABELS[activePanel]}>
      <div className="bwjm-sidebar-single-header">
        <div className="bwjm-sidebar-single-title">
          <PanelIcon size={16} />
          <span>{SIDEBAR_PANEL_LABELS[activePanel]}</span>
        </div>
        <button
          type="button"
          className="bwjm-sidebar-close"
          onClick={onClose}
          aria-label="Cerrar panel lateral"
          title="Cerrar panel lateral"
        >
          <IconX size={14} />
        </button>
      </div>

      <div className="bwjm-sidebar-content">
        {activePanel === "outline" && (
          <div className="bwjm-outline-list">
            {outline.length === 0 ? (
              <div className="bwjm-sidebar-empty">No hay encabezados en este documento.</div>
            ) : (
              outline.map((item, idx) => (
                <div
                  key={`${item.lineNumber}-${idx}`}
                  className={`bwjm-outline-item level-${Math.min(item.level, 3)}`}
                  onClick={() => onNavigateOutline(item)}
                >
                  <span className="bwjm-outline-hash">{"#".repeat(item.level)}</span>
                  <span className="bwjm-outline-text">{item.text}</span>
                </div>
              ))
            )}
          </div>
        )}

        {activePanel === "variables" && (
          <div className="bwjm-variables-list">
            {Object.keys(variables).length === 0 ? (
              <div className="bwjm-sidebar-empty">No hay variables o deslizadores activos.</div>
            ) : (
              Object.entries(variables).map(([name, val]) => (
                <div key={name} className="bwjm-variable-row">
                  <span className="bwjm-variable-name">{name}</span>
                  <span className="bwjm-variable-value">{Number(val.toFixed(4))}</span>
                </div>
              ))
            )}
          </div>
        )}

        {activePanel === "inspector" && (
          <div className="bwjm-inspector-panel">
            <div className="bwjm-inspector-section">
              <div className="bwjm-inspector-heading">Métricas de Contenido</div>
              <div className="bwjm-stat-grid">
                <div className="bwjm-stat-card">
                  <span className="bwjm-stat-num">{lineCount}</span>
                  <span className="bwjm-stat-label">Líneas</span>
                </div>
                <div className="bwjm-stat-card">
                  <span className="bwjm-stat-num">{wordCount}</span>
                  <span className="bwjm-stat-label">Palabras</span>
                </div>
                <div className="bwjm-stat-card">
                  <span className="bwjm-stat-num">{charCount}</span>
                  <span className="bwjm-stat-label">Caracteres</span>
                </div>
              </div>
            </div>

            <div className="bwjm-inspector-section">
              <div className="bwjm-inspector-heading">Bloques Científicos Detectados</div>
              <div className="bwjm-blocks-summary">
                <div className="bwjm-block-item">
                  <span>Gráficas 2D</span>
                  <span className="bwjm-block-badge">{plotsCount}</span>
                </div>
                <div className="bwjm-block-item">
                  <span>Escenas 3D</span>
                  <span className="bwjm-block-badge">{surfacesCount}</span>
                </div>
                <div className="bwjm-block-item">
                  <span>Parámetros (slider)</span>
                  <span className="bwjm-block-badge">{slidersCount}</span>
                </div>
              </div>
            </div>

            <div className="bwjm-inspector-section">
              <div className="bwjm-inspector-heading">Diagnósticos del Parser</div>
              {diagnostics.length === 0 ? (
                <div className="bwjm-diag-ok">
                  <IconCheck size={14} />
                  <span>Sintaxis íntegra sin errores</span>
                </div>
              ) : (
                <div className="bwjm-diag-list">
                  {diagnostics.map((diag, i) => (
                    <div key={i} className="bwjm-diag-entry">
                      <span className="bwjm-diag-sev">{diag.severity}</span>
                      <span className="bwjm-diag-txt">{diag.message}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bwjm-inspector-section">
              <div className="bwjm-inspector-heading">Seguridad del Entorno</div>
              <div className="bwjm-security-card">
                <IconShield size={16} />
                <div className="bwjm-security-info">
                  <strong>Motor Seguro BWJM</strong>
                  <p>Evaluación matemática aislada por lista blanca. Acceso al DOM y prototipos estrictamente bloqueado.</p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
