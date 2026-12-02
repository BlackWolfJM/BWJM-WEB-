import type { MathMDDocument, MathMDNode, TimelineNode } from "@mathmd/ast";
import { MathMDCore } from "@mathmd/core";
import {
  buildCalculusNodeReport,
  buildContourNodeReport,
  buildParametric2DNodeReport,
  buildPlot2DNodeReport,
  buildPolar2DNodeReport,
  buildStructuredNodeReport,
  buildSurface3DNodeReport,
  buildVectorField2DNodeReport,
  buildVectorNodeReport,
  describeMathMDNodeHeader,
} from "@mathmd/math";
import {
  parseMarkdown,
  parseMathMD,
  parseMathMDWithMarkdown,
  type MarkdownNode,
} from "@mathmd/parser";
import { PlotlyRenderer } from "@mathmd/renderer-plotly";
import { SVGRenderer } from "@mathmd/renderer-svg";
import { supportsAdaptiveParameters } from "../../adaptiveGraphParameters.js";
import {
  createCrossProductDeterminant,
  createCrossProductReport,
} from "../../CrossProductEditor.js";
import { updateGraphOption } from "../../graphOptionSource.js";
import {
  createInlinePlayback,
  supportsInlinePlayback,
  type InlinePlaybackController,
} from "../../inlineGraphPlayback.js";
import { createMarkdownReader } from "../../markdownReader.js";
import { escapeHtml } from "../../modules/archivo/exportarHTML.js";
import {
  createGraphSettingsPanel,
  supportsGraphSettingsPanel,
} from "../../modules/insertar/graficos/componentes/GraphSettingsPanel.js";
import {
  computeRiemannLesson,
  RIEMANN_LESSON_ID,
  updateRiemannLessonReport,
} from "../../riemannLesson.js";
import { mountConicCard } from "./conicCardRenderer.js";
import { updateLiveScientificAnalysis } from "./liveScientificPanel.js";
import { renderMathToString } from "./mathFormatting.js";
import { renderStructuredReportToDom } from "./structuredReportDom.js";
import {
  mountCheckboxCard,
  mountSliderCard,
  mountTableCard,
  renderStatisticsPanel,
  renderTableBody,
  type TableDataNode,
} from "./tableAndControlCards.js";

const PLOTLY_EXTRA_NODE_TYPES = new Set<string>([
  "vectorarrow",
  "trajectory",
  "particle",
  "frame",
  "field",
  "region",
  "camera",
  "line3d",
  "plane3d",
  "anglebetweenlines",
  "anglebetweenplanes",
  "lineplaneangle",
  "pointplanedistance",
  "pointlinedistance",
  "linesdistance",
  "gradient",
  "tangentplane",
  "point3d",
  "quadric3d",
  "coord3d",
  "limit2d",
  "hessian3d",
  "lagrange",
  "doubleintegral3d",
  "jacobian2d",
  "lineintegral",
  "parametricsurface",
  "vectortheorem3d",
]);

export interface BwjmSheetRenderOptions {
  markdown: string;
  doc?: MathMDDocument;
  markdownRoot?: MarkdownNode;
  activeId?: string;
  setMarkdown?: (updater: (previous: string) => string) => void;
  onVariablesChange?: (variables: Record<string, number>) => void;
}

const IN_PLACE_PATCHABLE_TYPES = new Set<string>([
  "crossproduct",
  "surface3d",
  "curve3d",
  "vector2d",
  "vector3d",
  "plot2d",
  "contour",
  "parametric2d",
  "polar2d",
  "flow2d",
  "vectorfield2d",
  "point2d",
  "datachart",
  ...PLOTLY_EXTRA_NODE_TYPES,
]);

interface RenderedNodeEntry {
  node: MathMDNode;
  sourceSlice: string;
  card: HTMLElement;
  header: HTMLElement;
  body: HTMLElement;
  settingsEl?: HTMLDetailsElement;
  crossReport?: ReturnType<typeof createCrossProductReport>;
  determinant?: ReturnType<typeof createCrossProductDeterminant>;
}

function buildMarkdownSkeleton(markdown: string, doc: MathMDDocument): string {
  const ordered = [...doc.children].sort(
    (a, b) => a.range.start.offset - b.range.start.offset,
  );
  let cursor = 0;
  let out = "";
  for (const node of ordered) {
    const start = node.range.start.offset;
    const end = node.range.end.offset;
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < cursor ||
      end < start ||
      end > markdown.length
    ) {
      return "";
    }
    out += markdown.slice(cursor, start) + `<<BWJM:${node.id}:${node.type}>>`;
    cursor = end;
  }
  const errorCount = doc.diagnostics.filter((d) => d.severity === "error").length;
  return out + markdown.slice(cursor) + `|diag:${errorCount}`;
}

function canPatchNodeInPlace(prev: MathMDNode, next: MathMDNode): boolean {
  if (prev.id !== next.id || prev.type !== next.type) return false;
  if (!IN_PLACE_PATCHABLE_TYPES.has(next.type)) return false;
  const prevAnim = (prev as { animated?: boolean }).animated;
  const nextAnim = (next as { animated?: boolean }).animated;
  if (prevAnim !== nextAnim) return false;
  const prevParticles = (prev as { showParticles?: boolean }).showParticles;
  const nextParticles = (next as { showParticles?: boolean }).showParticles;
  if (prevParticles !== nextParticles) return false;
  if (
    next.type === "curve3d" &&
    ((prev as { showInfo?: boolean }).showInfo !== false) !==
      ((next as { showInfo?: boolean }).showInfo !== false)
  ) {
    return false;
  }
  return true;
}

function renderCardHeaderContents(
  cardHeader: HTMLElement,
  node: MathMDNode,
): void {
  const headerInfo = describeMathMDNodeHeader(node);
  cardHeader.innerHTML = `
    <span class="bwjm-node-tag">
      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>
      ${escapeHtml(headerInfo.tagLabel)}
    </span>
  `;
  if (headerInfo.latex) {
    const formula = document.createElement("div");
    formula.className = "bwjm-node-equation";
    formula.innerHTML = renderMathToString(headerInfo.latex, false);
    if (headerInfo.rawTitle) formula.title = headerInfo.rawTitle;
    cardHeader.appendChild(formula);
  }
}

/**
 * Motor DOM compartido del documento científico interactivo (.bwjm / .jm / .md).
 * Renderiza exactamente la misma hoja interactiva en BWJM Studio (Web),
 * la extensión de Google Chrome y la extensión de Visual Studio Code.
 */
export class BwjmSheetController {
  private core: MathMDCore | null = null;
  private readonly activeTimers = new Map<string, number>();
  private readonly plotlyRenderers = new Map<string, PlotlyRenderer>();
  private readonly svgRenderers = new Map<string, SVGRenderer>();
  private readonly renderedNodes = new Map<string, RenderedNodeEntry>();
  private readonly openGraphSettings = new Set<string>();
  private readonly openCrossProductSteps = new Set<string>();
  private playback: InlinePlaybackController | null = null;
  private liveAnalysis: (() => void) | null = null;
  private riemannUpdate: (() => void) | null = null;
  private svgResizeObserver?: ResizeObserver;
  private svgResizeFrame?: number;
  private currentMarkdown = "";
  private currentDoc: MathMDDocument | null = null;
  private renderedActiveId = "";
  private renderedSkeleton = "";

  constructor(private readonly container: HTMLElement) {}

  private clearTimers(): void {
    this.activeTimers.forEach((id) => window.clearInterval(id));
    this.activeTimers.clear();
  }

  private clearRenderers(): void {
    this.svgResizeObserver?.disconnect();
    this.svgResizeObserver = undefined;
    if (this.svgResizeFrame !== undefined) {
      window.cancelAnimationFrame(this.svgResizeFrame);
      this.svgResizeFrame = undefined;
    }
    this.playback?.dispose();
    this.playback = null;
    this.plotlyRenderers.forEach((renderer) => renderer.destroy());
    this.plotlyRenderers.clear();
    this.svgRenderers.clear();
    this.renderedNodes.clear();
    this.renderedSkeleton = "";
    this.renderedActiveId = "";
  }

  public destroy(): void {
    this.clearTimers();
    this.clearRenderers();
  }

  private tryPatchInPlace(
    doc: MathMDDocument,
    activeId: string,
    markdown: string,
    skeleton: string,
    options: BwjmSheetRenderOptions,
    setMarkdown: (updater: (previous: string) => string) => void,
  ): boolean {
    if (
      !skeleton ||
      this.renderedActiveId !== activeId ||
      this.renderedSkeleton !== skeleton ||
      this.renderedNodes.size !== doc.children.length ||
      !this.container.querySelector(".bwjm-sheet")
    ) {
      return false;
    }

    const changedNodeIds = new Set<string>();
    const rangeShiftedIds = new Set<string>();
    for (const node of doc.children) {
      const entry = this.renderedNodes.get(node.id);
      if (!entry || !entry.card.isConnected) return false;
      const nextSlice = markdown.slice(node.range.start.offset, node.range.end.offset);
      if (nextSlice !== entry.sourceSlice) {
        if (!canPatchNodeInPlace(entry.node, node)) return false;
        changedNodeIds.add(node.id);
      } else if (
        node.range.start.offset !== entry.node.range.start.offset ||
        node.range.end.offset !== entry.node.range.end.offset
      ) {
        rangeShiftedIds.add(node.id);
      }
    }

    if (changedNodeIds.size === 0 && rangeShiftedIds.size === 0) {
      this.currentMarkdown = markdown;
      return true;
    }

    const focusedId =
      document.activeElement instanceof HTMLElement ? document.activeElement.id : "";

    this.currentMarkdown = markdown;
    this.currentDoc = doc;
    const previousVariables = this.core?.getVariables() ?? {};
    const previousCore = this.core;
    this.core = new MathMDCore(doc);

    doc.children.forEach((node) => {
      if (!supportsAdaptiveParameters(node) || !node.paramControls?.enabled) return;
      const previous = previousCore?.getGraphParameters(node.id) ?? {};
      node.paramControls.parameters.forEach((parameter) => {
        const value = previous[parameter.name];
        if (
          value !== undefined &&
          value >= parameter.min &&
          value <= parameter.max
        ) {
          this.core?.setGraphParameter(node.id, parameter.name, value);
        }
      });
    });

    Object.entries(previousVariables).forEach(([name, value]) => {
      if (this.core?.getVariable(name) !== undefined && Number.isFinite(value)) {
        this.core.setVariable(name, value);
      }
    });

    options.onVariablesChange?.(this.core.getVariables());
    const currentVars = this.core.getVariables();

    for (const node of doc.children) {
      const entry = this.renderedNodes.get(node.id);
      if (!entry) continue;
      entry.node = node;
      entry.sourceSlice = markdown.slice(node.range.start.offset, node.range.end.offset);

      const contentChanged = changedNodeIds.has(node.id);
      const rangeChanged = rangeShiftedIds.has(node.id);
      if (!contentChanged && !rangeChanged) continue;

      if (contentChanged) {
        renderCardHeaderContents(entry.header, node);
        const nodeData = this.core.getNodeData(node.id) ?? node;

        const plotlyRenderer = this.plotlyRenderers.get(node.id);
        if (plotlyRenderer) {
          if (node.type === "crossproduct") {
            plotlyRenderer.render({ ...nodeData, hidePlotTitle: true } as never);
          } else if (node.type === "vector3d") {
            plotlyRenderer.render({ ...nodeData, hidePlotTitle: true } as never);
          } else if (node.type === "surface3d" || node.type === "datachart") {
            plotlyRenderer.render(nodeData as never);
          } else if (node.type === "curve3d") {
            const scope = this.core.getGraphScope(node.id);
            const currentT = scope["t"] ?? node.tDomain[1];
            plotlyRenderer.render({
              ...nodeData,
              scope,
              currentT,
              particle: node.animated === true,
              showTNB: node.animated === true && node.showTNB === true,
              showVectors: node.animated === true && node.showVectors === true,
              showLegend: node.showLegend === true,
            } as never);
          } else if (PLOTLY_EXTRA_NODE_TYPES.has(node.type)) {
            const currentT =
              currentVars["t"] ?? (node as { tDomain?: number[] }).tDomain?.[0] ?? 0;
            plotlyRenderer.render({
              ...nodeData,
              scope: currentVars,
              currentT,
              hidePlotTitle: true,
            } as never);
          }
        }

        const svgRenderer = this.svgRenderers.get(node.id);
        if (svgRenderer) {
          svgRenderer.render({ ...nodeData });
        }

        // Actualizar reportes y paneles dependientes de showInfo / showSteps / showDeterminant
        if (node.type === "crossproduct") {
          const crossStepsKey = activeId + ":" + node.id;
          if (!entry.crossReport) {
            entry.crossReport = createCrossProductReport(
              node.showSteps !== false,
              this.openCrossProductSteps.has(crossStepsKey),
              (open) => {
                if (open) this.openCrossProductSteps.add(crossStepsKey);
                else this.openCrossProductSteps.delete(crossStepsKey);
              },
              () => {
                const latest = this.renderedNodes.get(node.id)?.node ?? node;
                if (latest.type !== "crossproduct") return;
                setMarkdown((previous) =>
                  updateGraphOption(
                    previous,
                    latest.range,
                    latest.type,
                    "reverseOrder",
                    !latest.reverseOrder,
                  ),
                );
              },
            );
          }
          const stepsEl = entry.crossReport.element.querySelector("details.bwjm-cross-steps");
          if (stepsEl instanceof HTMLDetailsElement) {
            stepsEl.hidden = node.showSteps === false;
          }
          if (node.showInfo !== false) {
            if (nodeData.crossStudy) {
              entry.crossReport.update(nodeData.crossStudy);
              if (!entry.crossReport.element.isConnected) {
                entry.body.appendChild(entry.crossReport.element);
              }
            }
            if (node.showDeterminant && nodeData.crossDeterminant) {
              if (!entry.determinant) {
                entry.determinant = createCrossProductDeterminant();
              }
              entry.determinant.update(nodeData.crossDeterminant);
              if (!entry.determinant.element.isConnected) {
                entry.body.appendChild(entry.determinant.element);
              }
            } else if (entry.determinant) {
              entry.determinant.element.remove();
              entry.determinant = undefined;
            }
          } else {
            entry.crossReport.element.remove();
            if (entry.determinant) {
              entry.determinant.element.remove();
              entry.determinant = undefined;
            }
          }
        } else {
          const reportSelectorMap: Record<string, string> = {
            surface3d: "bwjm-surface3d-report",
            plot2d: "bwjm-plot2d-report",
            contour: "bwjm-contour-report",
            parametric2d: "bwjm-parametric2d-report",
            polar2d: "bwjm-polar2d-report",
            vectorfield2d: "bwjm-vectorfield-report",
            flow2d: "bwjm-vectorfield-report",
            point2d: "bwjm-point2d-report",
            vector2d: "bwjm-vector-report",
            vector3d: "bwjm-vector-report",
          };
          const reportClass = PLOTLY_EXTRA_NODE_TYPES.has(node.type)
            ? `bwjm-${node.type}-report`
            : reportSelectorMap[node.type];
          if (reportClass) {
            const existingReport = entry.body.querySelector<HTMLElement>(`.${reportClass}`);
            if ((node as { showInfo?: boolean }).showInfo === false) {
              existingReport?.remove();
            } else {
              const structured =
                node.type === "surface3d"
                  ? buildSurface3DNodeReport(nodeData)
                  : node.type === "plot2d"
                    ? buildPlot2DNodeReport(nodeData)
                    : node.type === "contour"
                      ? buildContourNodeReport(nodeData)
                      : node.type === "parametric2d"
                        ? buildParametric2DNodeReport(nodeData)
                        : node.type === "polar2d"
                          ? buildPolar2DNodeReport(nodeData)
                          : node.type === "vectorfield2d" || node.type === "flow2d"
                            ? buildVectorField2DNodeReport(nodeData)
                            : node.type === "vector2d" || node.type === "vector3d"
                              ? buildVectorNodeReport(nodeData)
                              : buildStructuredNodeReport(node, {
                                  ...nodeData,
                                  scope: currentVars,
                                });
              if (structured) {
                const target = existingReport ?? document.createElement("section");
                renderStructuredReportToDom(target, structured, reportClass);
                if (!target.isConnected) {
                  const exportBtn = entry.body.querySelector(".bwjm-export-svg");
                  if (exportBtn) entry.body.insertBefore(target, exportBtn);
                  else entry.body.appendChild(target);
                }
              }
            }
          }
        }
      }

      if (entry.settingsEl && supportsGraphSettingsPanel(node)) {
        const nextSettings = createGraphSettingsPanel({
          node,
          doc,
          openGraphSettings: this.openGraphSettings,
          setMarkdown,
          plotlyRenderers: this.plotlyRenderers,
          crossReport: entry.crossReport,
          determinant: entry.determinant,
        });
        entry.settingsEl.replaceWith(nextSettings);
        entry.settingsEl = nextSettings;
      }
    }

    if (focusedId) {
      const nextFocused = document.getElementById(focusedId);
      if (nextFocused instanceof HTMLElement) {
        nextFocused.focus({ preventScroll: true });
      }
    }

    this.liveAnalysis?.();
    return true;
  }

  public render(options: BwjmSheetRenderOptions): void {
    const parsedBoth =
      !options.doc && !options.markdownRoot
        ? parseMathMDWithMarkdown(options.markdown)
        : undefined;
    const doc = options.doc ?? parsedBoth?.document ?? parseMathMD(options.markdown);
    const activeId = options.activeId ?? "bwjm-doc";

    const setMarkdown =
      options.setMarkdown ??
      ((updater: (previous: string) => string) => {
        const next = updater(this.currentMarkdown);
        if (next !== this.currentMarkdown) {
          this.render({
            ...options,
            markdown: next,
            doc: undefined,
            markdownRoot: undefined,
          });
        }
      });

    const skeleton = buildMarkdownSkeleton(options.markdown, doc);
    if (
      this.tryPatchInPlace(
        doc,
        activeId,
        options.markdown,
        skeleton,
        options,
        setMarkdown,
      )
    ) {
      return;
    }

    this.clearTimers();
    this.clearRenderers();
    this.riemannUpdate = null;

    this.currentMarkdown = options.markdown;
    const markdownRoot =
      options.markdownRoot ?? parsedBoth?.root ?? parseMarkdown(options.markdown);

    const previousVariables = this.core?.getVariables() ?? {};
    const previousCore = this.core;
    this.core = new MathMDCore(doc);

    doc.children.forEach((node) => {
      if (!supportsAdaptiveParameters(node) || !node.paramControls?.enabled) return;
      const previous = previousCore?.getGraphParameters(node.id) ?? {};
      node.paramControls.parameters.forEach((parameter) => {
        const value = previous[parameter.name];
        if (
          value !== undefined &&
          value >= parameter.min &&
          value <= parameter.max
        ) {
          this.core?.setGraphParameter(node.id, parameter.name, value);
        }
      });
    });

    Object.entries(previousVariables).forEach(([name, value]) => {
      if (this.core?.getVariable(name) !== undefined && Number.isFinite(value)) {
        this.core.setVariable(name, value);
      }
    });

    options.onVariablesChange?.(this.core.getVariables());

    const handleVariableChange = (name: string, value: number) => {
      if (!this.core) return;
      const dirtyNodeIds = this.core.setVariable(name, value);
      const currentVars = this.core.getVariables();
      options.onVariablesChange?.(currentVars);

      dirtyNodeIds.forEach((nodeId) => {
        const nodeData = this.core?.getNodeData(nodeId);
        if (!nodeData) return;

        const card = this.container.querySelector(`#node-${nodeId}`);
        if (nodeData.type === "functiontable") {
          const tbody = card?.querySelector("table.bwjm-scientific-table tbody");
          if (tbody instanceof HTMLTableSectionElement) {
            renderTableBody(tbody, nodeData.rows, nodeData.precision);
          }
        }
        if (nodeData.type === "statistics") {
          const report = card?.querySelector(".bwjm-statistics-panel");
          if (report instanceof HTMLElement) renderStatisticsPanel(report, nodeData);
        }
        if (nodeData.type === "vector2d" || nodeData.type === "vector3d") {
          const reportEl = card?.querySelector<HTMLElement>(".bwjm-vector-report");
          if (reportEl) {
            renderStructuredReportToDom(
              reportEl,
              buildVectorNodeReport(nodeData),
              "bwjm-vector-report",
            );
          }
        }
        if (nodeData.type === "calculusviz") {
          const reportEl = card?.querySelector<HTMLElement>(".bwjm-calculus-report");
          const sourceNode = doc.children.find((item) => item.id === nodeId);
          if (reportEl && !reportEl.classList.contains("bwjm-riemann-report")) {
            renderStructuredReportToDom(
              reportEl,
              buildCalculusNodeReport(
                nodeData,
                sourceNode?.type === "calculusviz" ? sourceNode : undefined,
              ),
            );
          }
        }
        if (nodeData.type === "contour") {
          const reportEl = card?.querySelector<HTMLElement>(".bwjm-contour-report");
          if (reportEl) {
            renderStructuredReportToDom(
              reportEl,
              buildContourNodeReport(nodeData),
              "bwjm-contour-report",
            );
          }
        }
        if (nodeData.type === "plot2d") {
          const reportEl = card?.querySelector<HTMLElement>(".bwjm-plot2d-report");
          if (reportEl) {
            renderStructuredReportToDom(
              reportEl,
              buildPlot2DNodeReport(nodeData),
              "bwjm-plot2d-report",
            );
          }
        }
        if (nodeData.type === "surface3d") {
          const reportEl = card?.querySelector<HTMLElement>(".bwjm-surface3d-report");
          if (reportEl) {
            renderStructuredReportToDom(
              reportEl,
              buildSurface3DNodeReport(nodeData),
              "bwjm-surface3d-report",
            );
          }
        }
        if (nodeData.type === "parametric2d") {
          const reportEl = card?.querySelector<HTMLElement>(".bwjm-parametric2d-report");
          if (reportEl) {
            renderStructuredReportToDom(
              reportEl,
              buildParametric2DNodeReport(nodeData),
              "bwjm-parametric2d-report",
            );
          }
        }
        if (nodeData.type === "polar2d") {
          const reportEl = card?.querySelector<HTMLElement>(".bwjm-polar2d-report");
          if (reportEl) {
            renderStructuredReportToDom(
              reportEl,
              buildPolar2DNodeReport(nodeData),
              "bwjm-polar2d-report",
            );
          }
        }
        if (nodeData.type === "vectorfield2d" || nodeData.type === "flow2d") {
          const reportEl = card?.querySelector<HTMLElement>(".bwjm-vectorfield-report");
          if (reportEl) {
            renderStructuredReportToDom(
              reportEl,
              buildVectorField2DNodeReport(nodeData),
              "bwjm-vectorfield-report",
            );
          }
        }

        if (PLOTLY_EXTRA_NODE_TYPES.has(nodeData.type)) {
          const reportEl = card?.querySelector<HTMLElement>(`.bwjm-${nodeData.type}-report`);
          if (reportEl) {
            const structured = buildStructuredNodeReport(nodeData, {
              ...nodeData,
              scope: currentVars,
            });
            if (structured) {
              renderStructuredReportToDom(
                reportEl,
                structured,
                `bwjm-${nodeData.type}-report`,
              );
            }
          }
        }

        const svgRenderer = this.svgRenderers.get(nodeId);
        if (svgRenderer) {
          svgRenderer.render({ ...nodeData });
        }

        const plotlyRenderer = this.plotlyRenderers.get(nodeId);
        if (plotlyRenderer) {
          const currentT =
            currentVars["t"] ?? (nodeData as { tDomain?: number[] }).tDomain?.[1];
          const curveOpts =
            nodeData.type === "curve3d"
              ? {
                  particle: nodeData.animated === true,
                  showVectors:
                    nodeData.animated === true && nodeData.showVectors === true,
                  showTNB: nodeData.animated === true && nodeData.showTNB === true,
                  showLegend: nodeData.showLegend === true,
                }
              : {};
          plotlyRenderer.render({
            ...nodeData,
            scope: this.core?.getGraphScope(nodeId) ?? currentVars,
            currentT,
            hidePlotTitle: PLOTLY_EXTRA_NODE_TYPES.has(nodeData.type),
            ...curveOpts,
          } as never);
        }
      });

      this.plotlyRenderers.forEach((renderer, nodeId) => {
        if (dirtyNodeIds.includes(nodeId)) return;
        const nodeData = this.core?.getNodeData(nodeId);
        if (!nodeData) return;
        const nodeType = (nodeData as { type: string }).type;
        if (
          [
            "curve3d",
            "trajectory",
            "particle",
            "frame",
            "field",
            "region",
            "camera",
            "vectorarrow",
          ].includes(nodeType)
        ) {
          const tDom = (nodeData as { tDomain?: number[] }).tDomain;
          const currentT = currentVars["t"] ?? tDom?.[1] ?? tDom?.[0] ?? 0;
          const curveNode = nodeData as {
            animated?: boolean;
            showTNB?: boolean;
            showVectors?: boolean;
            showLegend?: boolean;
          };
          renderer.render({
            ...nodeData,
            scope: this.core?.getGraphScope(nodeId) ?? currentVars,
            currentT,
            particle: nodeType === "curve3d" && curveNode.animated === true,
            showTNB:
              nodeType === "curve3d" &&
              curveNode.animated === true &&
              curveNode.showTNB === true,
            showVectors:
              nodeType === "curve3d" &&
              curveNode.animated === true &&
              curveNode.showVectors === true,
            showLegend: nodeType === "curve3d" && curveNode.showLegend === true,
          } as never);
        }
      });

      if (name === "a" || name === "n") {
        this.riemannUpdate?.();
      }
      this.liveAnalysis?.();
      window.dispatchEvent(new CustomEvent("bwjm-variable-change"));
    };

    this.container.replaceChildren();

    const sheet = document.createElement("article");
    sheet.className = "bwjm-sheet";

    const mounts = new Map<string, HTMLElement>();
    const rangeKey = (range: MathMDNode["range"]) =>
      range.start.offset + ":" + range.end.offset;
    let inlinePlaybackMounted = false;

    const timelines = doc.children.filter(
      (node) => node.type === "timeline",
    ) as TimelineNode[];

    const svgSizeHandlers = new Map<Element, (width: number) => void>();
    const pendingSvgSizes = new Map<Element, number>();
    this.svgResizeObserver =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver((entries) => {
            for (const entry of entries) {
              pendingSvgSizes.set(entry.target, entry.contentRect.width);
            }
            if (this.svgResizeFrame !== undefined) return;
            this.svgResizeFrame = window.requestAnimationFrame(() => {
              this.svgResizeFrame = undefined;
              pendingSvgSizes.forEach((width, element) =>
                svgSizeHandlers.get(element)?.(width),
              );
              pendingSvgSizes.clear();
            });
          });

    const mountSvg = (
      parent: HTMLElement,
      node: MathMDNode,
      width: number,
      height: number,
      initialData = this.core?.getNodeData(node.id) ?? node,
    ) => {
      const mount = document.createElement("div");
      mount.id = "mount-" + node.id;
      mount.className = "bwjm-svg-plot";
      parent.appendChild(mount);

      const renderer = new SVGRenderer(mount, width, height);
      this.svgRenderers.set(node.id, renderer);
      renderer.render(initialData);

      let renderedWidth = width;
      svgSizeHandlers.set(mount, (availableWidth) => {
        const nextWidth = Math.min(width, Math.floor(availableWidth));
        if (nextWidth <= 0 || nextWidth === renderedWidth) return;
        renderedWidth = nextWidth;
        const nextHeight = Math.max(240, Math.round((nextWidth * height) / width));
        renderer.resize(nextWidth, nextHeight);
        if (node.type === "calculusviz" && node.id === RIEMANN_LESSON_ID) {
          this.riemannUpdate?.();
        } else {
          renderer.render(this.core?.getNodeData(node.id) ?? initialData);
        }
      });
      this.svgResizeObserver?.observe(mount);
    };

    const curveReadouts: Array<[Extract<MathMDNode, { type: "curve3d" }>, HTMLElement]> = [];

    for (const diagnostic of doc.diagnostics) {
      if (
        !diagnostic.range ||
        !diagnostic.blockType ||
        diagnostic.severity !== "error"
      ) {
        continue;
      }
      const key = rangeKey(diagnostic.range);
      let diagnostics = mounts.get(key);
      if (!diagnostics) {
        diagnostics = document.createElement("div");
        mounts.set(key, diagnostics);
      }
      const box = document.createElement("div");
      box.className = "bwjm-diagnostic-box";
      box.innerHTML = `
        <div class="bwjm-diagnostic-title">SINTAXIS INVÁLIDA [${escapeHtml(diagnostic.blockType)}]</div>
        <div class="bwjm-diagnostic-msg">${escapeHtml(diagnostic.message)}</div>
        <div class="bwjm-diagnostic-code">${escapeHtml(options.markdown.slice(diagnostic.range.start.offset, Math.min(diagnostic.range.end.offset, diagnostic.range.start.offset + 400)))}</div>
      `;
      diagnostics.append(box);
    }

    for (const node of doc.children) {
      if (node.type === "timeline") {
        const placeholder = document.createElement("span");
        mounts.set(rangeKey(node.range), placeholder);
        this.renderedNodes.set(node.id, {
          node,
          sourceSlice: options.markdown.slice(node.range.start.offset, node.range.end.offset),
          card: placeholder,
          header: placeholder,
          body: placeholder,
        });
        continue;
      }
      const card = document.createElement("div");
      card.className = "bwjm-node-card";
      card.id = `node-${node.id}`;

      const cardHeader = document.createElement("div");
      cardHeader.className = "bwjm-node-header";
      renderCardHeaderContents(cardHeader, node);
      card.appendChild(cardHeader);

      const cardBody = document.createElement("div");
      cardBody.className = "bwjm-node-body";
      const crossStepsKey = activeId + ":" + node.id;
      const crossReport =
        node.type === "crossproduct"
          ? createCrossProductReport(
              node.showSteps !== false,
              this.openCrossProductSteps.has(crossStepsKey),
              (open) => {
                if (open) this.openCrossProductSteps.add(crossStepsKey);
                else this.openCrossProductSteps.delete(crossStepsKey);
              },
              () => {
                const latest = this.renderedNodes.get(node.id)?.node ?? node;
                if (latest.type !== "crossproduct") return;
                setMarkdown((previous) =>
                  updateGraphOption(
                    previous,
                    latest.range,
                    latest.type,
                    "reverseOrder",
                    !latest.reverseOrder,
                  ),
                );
              },
            )
          : undefined;
      const determinant =
        node.type === "crossproduct" && node.showDeterminant
          ? createCrossProductDeterminant()
          : undefined;

      let settingsDetails: HTMLDetailsElement | undefined;
      if (supportsGraphSettingsPanel(node)) {
        settingsDetails = createGraphSettingsPanel({
          node,
          doc,
          openGraphSettings: this.openGraphSettings,
          setMarkdown,
          plotlyRenderers: this.plotlyRenderers,
          crossReport,
          determinant,
        });
        cardBody.appendChild(settingsDetails);
      }

      try {
        if (node.type === "datatable" || node.type === "functiontable") {
          const tableNode = this.core?.getNodeData(node.id) as TableDataNode;
          mountTableCard(cardBody, node.id, tableNode, () => this.core);
        } else if (node.type === "statistics") {
          const data = this.core?.getNodeData(node.id);
          const report = document.createElement("div");
          report.className = "bwjm-statistics-panel";
          renderStatisticsPanel(report, data);
          cardBody.appendChild(report);
        } else if (node.type === "datachart") {
          const mount = document.createElement("div");
          mount.style.width = "100%";
          mount.style.height = "400px";
          cardBody.appendChild(mount);
          const renderer = new PlotlyRenderer(mount);
          this.plotlyRenderers.set(node.id, renderer);
          renderer.render(this.core.getNodeData(node.id) as never);
        } else if (node.type === "slider") {
          mountSliderCard(
            cardBody,
            node,
            doc,
            this.activeTimers,
            () => this.core,
            handleVariableChange,
          );
        } else if (node.type === "checkbox") {
          mountCheckboxCard(cardBody, node, handleVariableChange);
        } else if (
          node.type === "flow2d" ||
          node.type === "parametric2d" ||
          node.type === "polar2d"
        ) {
          const data = this.core.getNodeData(node.id);
          mountSvg(cardBody, node, 720, 400, data);
          if (node.showInfo !== false) {
            const report = document.createElement("section");
            if (node.type === "parametric2d") {
              renderStructuredReportToDom(
                report,
                buildParametric2DNodeReport(data),
                "bwjm-parametric2d-report",
              );
            } else if (node.type === "polar2d") {
              renderStructuredReportToDom(
                report,
                buildPolar2DNodeReport(data),
                "bwjm-polar2d-report",
              );
            } else {
              renderStructuredReportToDom(
                report,
                buildVectorField2DNodeReport(data),
                "bwjm-vectorfield-report",
              );
            }
            cardBody.appendChild(report);
          }
        } else if (node.type === "calculusviz") {
          if (node.id === RIEMANN_LESSON_ID && node.mode === "area-dx") {
            const vars = this.core.getVariables();
            const initial = computeRiemannLesson(
              node,
              vars["a"] ?? 1,
              vars["n"] ?? 10,
            );
            mountSvg(cardBody, node, 760, 430, initial.scene);
            let report: HTMLElement | null = null;
            if (node.showInfo !== false) {
              report = document.createElement("section");
              updateRiemannLessonReport(report, initial.study);
              cardBody.appendChild(report);
            }
            this.riemannUpdate = () => {
              const current = this.core?.getVariables();
              const renderer = this.svgRenderers.get(node.id);
              if (!current || !renderer) return;
              const view = computeRiemannLesson(
                node,
                current["a"] ?? 1,
                current["n"] ?? 10,
              );
              renderer.render(view.scene);
              if (report) updateRiemannLessonReport(report, view.study);
            };
          } else {
            const data = this.core.getNodeData(node.id);
            if (node.mode === "revolution") {
              const mount = document.createElement("div");
              mount.style.width = "100%";
              mount.style.height = "440px";
              cardBody.appendChild(mount);
              const renderer = new PlotlyRenderer(mount);
              this.plotlyRenderers.set(node.id, renderer);
              renderer.render(data);
            } else {
              mountSvg(cardBody, node, 760, 390, data);
            }
            if (node.showInfo !== false) {
              const report = document.createElement("section");
              renderStructuredReportToDom(report, buildCalculusNodeReport(data, node));
              cardBody.appendChild(report);
            }
          }
        } else if (node.type === "conic") {
          mountConicCard(cardBody, node, this.openGraphSettings, setMarkdown);
        } else if (node.type === "contour") {
          const data = this.core.getNodeData(node.id);
          mountSvg(cardBody, node, 720, 400, data);
          if (node.showInfo !== false) {
            const report = document.createElement("section");
            renderStructuredReportToDom(
              report,
              buildContourNodeReport(data),
              "bwjm-contour-report",
            );
            cardBody.appendChild(report);
          }
        } else if (
          node.type === "plot2d" ||
          node.type === "vectorfield2d" ||
          node.type === "point2d"
        ) {
          const data = this.core.getNodeData(node.id);
          mountSvg(cardBody, node, 720, 360, data);
          if (node.type === "plot2d" && node.showInfo !== false) {
            const report = document.createElement("section");
            renderStructuredReportToDom(
              report,
              buildPlot2DNodeReport(data),
              "bwjm-plot2d-report",
            );
            cardBody.appendChild(report);
          } else if (node.type === "vectorfield2d" && node.showInfo !== false) {
            const report = document.createElement("section");
            renderStructuredReportToDom(
              report,
              buildVectorField2DNodeReport(data),
              "bwjm-vectorfield-report",
            );
            cardBody.appendChild(report);
          } else if (node.type === "point2d" && node.showInfo !== false) {
            const structured = buildStructuredNodeReport(node, data);
            if (structured) {
              const report = document.createElement("section");
              renderStructuredReportToDom(
                report,
                structured,
                "bwjm-point2d-report",
              );
              cardBody.appendChild(report);
            }
          }
        } else if (node.type === "vector2d" || node.type === "vector3d") {
          const data = this.core.getNodeData(node.id);
          if (node.type === "vector3d") {
            const mount = document.createElement("div");
            mount.id = `mount-${node.id}`;
            mount.style.width = "100%";
            mount.style.height = "420px";
            cardBody.appendChild(mount);
            const renderer = new PlotlyRenderer(mount);
            this.plotlyRenderers.set(node.id, renderer);
            renderer.render({ ...data, hidePlotTitle: true });
          } else {
            mountSvg(cardBody, node, 720, 360, data);
          }
          if (node.showInfo !== false) {
            const report = document.createElement("section");
            renderStructuredReportToDom(
              report,
              buildVectorNodeReport(data),
              "bwjm-vector-report",
            );
            cardBody.appendChild(report);
          }
        } else if (node.type === "surface3d" || node.type === "crossproduct") {
          const mount = document.createElement("div");
          mount.id = `mount-${node.id}`;
          mount.style.width = "100%";
          mount.style.height = "420px";
          cardBody.appendChild(mount);

          const renderer = new PlotlyRenderer(mount);
          this.plotlyRenderers.set(node.id, renderer);

          const nodeData = this.core.getNodeData(node.id);
          if (nodeData) {
            renderer.render(
              node.type === "crossproduct"
                ? { ...nodeData, hidePlotTitle: true }
                : nodeData,
            );
            if (node.type === "crossproduct" && node.showInfo !== false) {
              if (crossReport && nodeData.crossStudy) {
                crossReport.update(nodeData.crossStudy);
                cardBody.appendChild(crossReport.element);
              }
              if (determinant && nodeData.crossDeterminant) {
                determinant.update(nodeData.crossDeterminant);
                cardBody.appendChild(determinant.element);
              }
            }
            if (node.type === "surface3d" && node.showInfo !== false) {
              const report = document.createElement("section");
              renderStructuredReportToDom(
                report,
                buildSurface3DNodeReport(nodeData),
                "bwjm-surface3d-report",
              );
              cardBody.appendChild(report);
            }
          }
        } else if (node.type === "curve3d") {
          const mount = document.createElement("div");
          mount.id = `mount-${node.id}`;
          mount.style.width = "100%";
          mount.style.height = "420px";
          cardBody.appendChild(mount);

          const renderer = new PlotlyRenderer(mount);
          this.plotlyRenderers.set(node.id, renderer);

          const nodeData = this.core.getNodeData(node.id) || node;
          const currentVars = this.core.getGraphScope(node.id);
          const currentT = currentVars["t"] ?? node.tDomain[1];
          renderer.render({
            ...nodeData,
            scope: currentVars,
            currentT,
            particle: node.animated === true,
            showTNB: node.animated === true && node.showTNB === true,
            showVectors: node.animated === true && node.showVectors === true,
            showLegend: node.showLegend === true,
          } as never);
        } else if (PLOTLY_EXTRA_NODE_TYPES.has(node.type)) {
          const mount = document.createElement("div");
          mount.id = `mount-${node.id}`;
          mount.style.width = "100%";
          mount.style.height = "440px";
          cardBody.appendChild(mount);

          const renderer = new PlotlyRenderer(mount);
          this.plotlyRenderers.set(node.id, renderer);

          const nodeData = this.core.getNodeData(node.id) || node;
          const currentVars = this.core.getVariables();
          const currentT =
            currentVars["t"] ?? (node as { tDomain?: number[] }).tDomain?.[0] ?? 0;
          renderer.render({
            ...nodeData,
            scope: currentVars,
            currentT,
            hidePlotTitle: true,
          } as never);
          if ((node as { showInfo?: boolean }).showInfo !== false) {
            const structured = buildStructuredNodeReport(node, {
              ...nodeData,
              scope: currentVars,
            });
            if (structured) {
              const report = document.createElement("section");
              renderStructuredReportToDom(
                report,
                structured,
                `bwjm-${node.type}-report`,
              );
              cardBody.appendChild(report);
            }
          }
        }

        if (node.type === "curve3d" && node.showInfo !== false) {
          const panel = document.createElement("div");
          panel.className = "bwjm-live-analysis-panel bwjm-curve-readout";
          cardBody.appendChild(panel);
          curveReadouts.push([node, panel]);
        }
        if (!inlinePlaybackMounted && supportsInlinePlayback(node)) {
          const implicitDomain: [number, number] =
            "tDomain" in node && Array.isArray(node.tDomain)
              ? [node.tDomain[0], node.tDomain[1]]
              : "thetaDomain" in node && Array.isArray(node.thetaDomain)
                ? [node.thetaDomain[0], node.thetaDomain[1]]
                : "tMax" in node && typeof node.tMax === "number"
                  ? [0, node.tMax]
                  : [0, 2 * Math.PI];
          const effectiveTimelines: readonly TimelineNode[] =
            timelines.length > 0
              ? timelines
              : [
                  {
                    id: `implicit-timeline-${node.id}`,
                    type: "timeline",
                    name: "t",
                    domain: implicitDomain,
                    default: implicitDomain[0],
                    speed: 1,
                    loop: true,
                    autoplay: false,
                    controls: [],
                    range: node.range,
                  },
                ];
          const transport = createInlinePlayback(
            effectiveTimelines,
            () => this.core?.getVariables() ?? {},
            (name, value) => handleVariableChange(name, value),
          );
          cardBody.appendChild(transport.element);
          this.playback = transport;
          inlinePlaybackMounted = true;
        }

        const svgRenderer = this.svgRenderers.get(node.id);
        if (svgRenderer) {
          const exportButton = document.createElement("button");
          exportButton.type = "button";
          exportButton.className = "bwjm-export-svg";
          exportButton.textContent = "↓ Exportar SVG";
          exportButton.title = "Guardar el gráfico como imagen vectorial editable";
          exportButton.onclick = () => {
            const svg = svgRenderer.getElement().cloneNode(true) as SVGSVGElement;
            svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
            const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
              type: "image/svg+xml;charset=utf-8",
            });
            const url = URL.createObjectURL(blob);
            const anchor = document.createElement("a");
            anchor.href = url;
            anchor.download = node.id + ".svg";
            anchor.click();
            URL.revokeObjectURL(url);
          };
          cardBody.appendChild(exportButton);
        }
      } catch (error) {
        const warning = document.createElement("div");
        warning.className = "bwjm-graph-runtime-warning";
        const description = error instanceof Error ? error.message : String(error);
        warning.textContent =
          "No se pudo graficar: " +
          description +
          (supportsAdaptiveParameters(node)
            ? ". Define los coeficientes al insertar la gráfica o con un parámetro del documento."
            : "");
        cardBody.appendChild(warning);
      }

      card.appendChild(cardBody);
      this.renderedNodes.set(node.id, {
        node,
        sourceSlice: options.markdown.slice(node.range.start.offset, node.range.end.offset),
        card,
        header: cardHeader,
        body: cardBody,
        settingsEl: settingsDetails,
        crossReport,
        determinant,
      });
      const key = rangeKey(node.range);
      const diagnostic = mounts.get(key);
      if (diagnostic) diagnostic.append(card);
      else mounts.set(key, card);
    }

    const renderMarkdown = createMarkdownReader(
      markdownRoot,
      renderMathToString,
      mounts,
      options.markdown,
    );
    for (const node of markdownRoot.children ?? []) {
      const rendered = renderMarkdown(node);
      if (!rendered) continue;
      if (node.position && mounts.has(rangeKey(node.position))) {
        sheet.append(rendered);
      } else {
        const prose = document.createElement("div");
        prose.className = "bwjm-prose-block";
        prose.append(rendered);
        sheet.append(prose);
      }
    }

    const livePanel = document.createElement("div");
    livePanel.className = "bwjm-live-analysis-panel";
    sheet.appendChild(livePanel);

    const runLiveAnalysis = () => {
      updateLiveScientificAnalysis({
        doc: this.currentDoc ?? doc,
        getCore: () => this.core,
        curveReadouts,
        livePanel,
      });
    };

    this.currentDoc = doc;
    this.liveAnalysis = runLiveAnalysis;
    runLiveAnalysis();

    this.container.appendChild(sheet);
    this.renderedActiveId = activeId;
    this.renderedSkeleton = skeleton;
  }
}
