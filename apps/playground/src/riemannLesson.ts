import type { CalculusVizNode } from "@mathmd/ast";
import { computeRiemannPartition } from "@mathmd/math";
import { renderToString } from "katex";

/** The Riemann lesson is selected by its persistent block ID, not its filename. */
export const RIEMANN_LESSON_ID = "riemann-interactive";

export interface RiemannLessonStudy {
  a: number;
  n: number;
  intersections: Array<readonly [number, number]>;
  referenceArea: number;
  riemannSum: number;
  absoluteError: number;
  rectangles: ReturnType<typeof computeRiemannPartition>["rectangles"];
}

export interface RiemannLessonScene extends CalculusVizNode {
  polygons: Array<{ points: number[][]; fill: string; role: "riemann-rectangle" }>;
  curves: Array<{ points: number[][]; color: string; label: string; role: string }>;
  markers: Array<{ point: [number, number]; label: string; color: string }>;
}

/**
 * Construct both plotted curves and the midpoint rectangles from one state.
 * A fixed, independent samples setting controls only curve smoothness, never n.
 * Keeping the source as a calculusviz node lets us use the existing SVG
 * curve/polygon layers, with an optional intersection-point overlay.
 */
export function computeRiemannLesson(
  node: CalculusVizNode,
  a: number,
  n: number,
): { scene: RiemannLessonScene; study: RiemannLessonStudy } {
  const end = Number.isFinite(a) && a > 0 ? a : 1;
  const count = Number.isFinite(n) ? Math.max(2, Math.min(50, Math.round(n))) : 10;
  const curveSamples = Math.max(16, Math.min(400, Math.round(node.samples ?? 160)));
  const partition = computeRiemannPartition(
    "a*x", "x^2", [0, end], count, "midpoint", { a: end },
  );
  const referenceArea = end ** 3 / 6;
  const study: RiemannLessonStudy = {
    a: end,
    n: count,
    intersections: [[0, 0], [end, end * end]],
    referenceArea,
    riemannSum: partition.riemannSum,
    absoluteError: Math.abs(partition.riemannSum - referenceArea),
    rectangles: partition.rectangles,
  };

  // Plot both curves to x=2 even when the enclosed region stops earlier;
  // the intersection at (2,4) therefore remains in view for a=2.
  const domainEnd = Math.max(2, end);
  const upper: number[][] = [];
  const lower: number[][] = [];
  for (let i = 0; i <= curveSamples; i++) {
    const x = domainEnd * i / curveSamples;
    upper.push([x, end * x]);
    lower.push([x, x * x]);
  }
  const scene: RiemannLessonScene = {
    ...node,
    curves: [
      { points: upper, color: "#0284c7", label: "f(x) = a·x", role: "upper" },
      { points: lower, color: "#ea580c", label: "g(x) = x²", role: "lower" },
    ],
    polygons: partition.rectangles.map(rect => ({
      points: [
        [rect.x0, rect.yBottom], [rect.x1, rect.yBottom],
        [rect.x1, rect.yTop], [rect.x0, rect.yTop],
      ],
      fill: "#fbbf24",
      role: "riemann-rectangle" as const,
    })),
    markers: [
      { point: [0, 0], label: "(0, 0)", color: "#0f766e" },
      { point: [end, end * end], label: `(${Number(end.toPrecision(10))}, ${Number((end * end).toPrecision(10))})`, color: "#0f766e" },
    ],
  };
  return { study, scene };
}

function numeric(value: number): string {
  return String(Number(value.toPrecision(10)));
}

function renderRiemannTex(tex: string): string {
  try {
    return renderToString(tex, {
      displayMode: false,
      throwOnError: false,
      trust: false,
    });
  } catch {
    return tex;
  }
}

/** Render only educational results; never persist runtime changes to source. */
export function updateRiemannLessonReport(
  report: HTMLElement,
  study: RiemannLessonStudy,
): void {
  report.replaceChildren();
  report.className =
    "bwjm-curve-readout bwjm-circle-report bwjm-calculus-report bwjm-riemann-report";
  report.setAttribute("aria-label", "Resultados de la suma de Riemann");

  const aText = numeric(study.a);
  const aSqText = numeric(study.a ** 2);

  // Header
  const header = document.createElement("div");
  header.className = "bwjm-circle-report-header";
  const h3 = document.createElement("h3");
  h3.textContent = "Aproximación por sumas de Riemann";
  const badge = document.createElement("span");
  badge.className = "bwjm-circle-mode";
  badge.textContent = `${study.n} rectángulos · Punto medio`;
  header.append(h3, badge);
  report.appendChild(header);

  // Main Equation Banner
  const mainEq = document.createElement("div");
  mainEq.className = "bwjm-circle-main-equation";
  const eyebrow = document.createElement("span");
  eyebrow.className = "bwjm-circle-eyebrow";
  eyebrow.textContent = "Suma de Riemann";
  const mathContainer = document.createElement("div");
  mathContainer.className = "bwjm-circle-main-equation-math";
  mathContainer.innerHTML = renderRiemannTex(
    `S_{${study.n}} = \\sum_{i=1}^{${study.n}} |${aText}x_i^* - (x_i^*)^2|\\,\\Delta x = ${numeric(study.riemannSum)}\\text{ u}^2`,
  );
  mainEq.append(eyebrow, mathContainer);
  report.appendChild(mainEq);

  // 3-Column Highlights
  const highlights = document.createElement("dl");
  highlights.className = "bwjm-circle-highlights";

  const makeOutputHighlight = (
    metricKey: string,
    labelText: string,
    visibleText: string,
    rawValue: number,
  ): HTMLElement => {
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    dt.textContent = labelText;
    const dd = document.createElement("dd");
    const output = document.createElement("output");
    output.dataset.riemannMetric = metricKey;
    output.dataset.value = String(rawValue);
    output.textContent = visibleText;
    dd.appendChild(output);
    row.append(dt, dd);
    return row;
  };

  highlights.append(
    makeOutputHighlight(
      "sum",
      "Suma de Riemann (punto medio)",
      `${numeric(study.riemannSum)} u²`,
      study.riemannSum,
    ),
    makeOutputHighlight(
      "reference",
      "Área analítica a³/6",
      `${numeric(study.referenceArea)}${study.a === 1 ? " (1/6)" : study.a === 2 ? " (4/3)" : ""} u²`,
      study.referenceArea,
    ),
    makeOutputHighlight(
      "error",
      "Error absoluto",
      `${numeric(study.absoluteError)} u²`,
      study.absoluteError,
    ),
  );
  report.appendChild(highlights);

  // 2-Column Structured Details
  const detailsGrid = document.createElement("div");
  detailsGrid.className = "bwjm-circle-details";

  const col1 = document.createElement("div");
  col1.className = "bwjm-circle-section";
  const col1H4 = document.createElement("h4");
  col1H4.textContent = "Región e intersecciones";
  const col1Dl = document.createElement("dl");
  col1Dl.className = "bwjm-circle-detail-list";

  const cruceRow = document.createElement("div");
  const cruceDt = document.createElement("dt");
  cruceDt.textContent = "Cruces";
  const cruceDd = document.createElement("dd");
  const cruceOutput = document.createElement("output");
  cruceOutput.dataset.riemannMetric = "intersections";
  cruceOutput.dataset.value = String(study.a);
  cruceOutput.textContent = `(0, 0) y (${aText}, ${aSqText})`;
  cruceDd.appendChild(cruceOutput);
  cruceRow.append(cruceDt, cruceDd);

  const domRow = document.createElement("div");
  const domDt = document.createElement("dt");
  domDt.textContent = "Intervalo cerrado";
  const domDd = document.createElement("dd");
  domDd.innerHTML = `<span class="bwjm-circle-math">${renderRiemannTex(`[0,\\; ${aText}]`)}</span>`;
  domRow.append(domDt, domDd);

  col1Dl.append(cruceRow, domRow);
  col1.append(col1H4, col1Dl);

  const col2 = document.createElement("div");
  col2.className = "bwjm-circle-section";
  const col2H4 = document.createElement("h4");
  col2H4.textContent = "Partición numérica";
  const col2Dl = document.createElement("dl");
  col2Dl.className = "bwjm-circle-detail-list";

  const stepRow = document.createElement("div");
  const stepDt = document.createElement("dt");
  stepDt.textContent = "Ancho de subintervalo (Δx)";
  const stepDd = document.createElement("dd");
  stepDd.innerHTML = `<span class="bwjm-circle-math">${renderRiemannTex(`\\Delta x = \\frac{${aText}}{${study.n}} = ${numeric(study.a / study.n)}`)}</span>`;
  stepRow.append(stepDt, stepDd);

  const relErr =
    study.referenceArea > 1e-12
      ? (study.absoluteError / study.referenceArea) * 100
      : 0;
  const relRow = document.createElement("div");
  const relDt = document.createElement("dt");
  relDt.textContent = "Error relativo";
  const relDd = document.createElement("dd");
  relDd.textContent = `${relErr.toFixed(4)} %`;
  relRow.append(relDt, relDd);

  col2Dl.append(stepRow, relRow);
  col2.append(col2H4, col2Dl);

  detailsGrid.append(col1, col2);
  report.appendChild(detailsGrid);
}
