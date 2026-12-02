import type { CrossProductNode, MathMDNode, Plane3DNode, Plane3DSubSpec } from "@mathmd/ast";
import {
  angleBetweenLines, angleBetweenPlanes, compileExpression, computeCoord3DStudy,
  computeCrossProductArea, computeCrossProductDistributivity, computeCrossProductScene,
  computeHessian3DStudy, computeKinematics, computeLagrangeStudy, computeLimit2DStudy,
  computeParallelepipedVolume, computePlaneFromPoints, computePlaneFromVectors,
  computeQuadric3DStudy, evaluateExpression, identifyConicFromMode, isFiniteVector,
  linePlaneAngle, linePlaneIntersection, linesDistance, planePlaneIntersection,
  pointLineDistance, pointPlaneDistance, sampleParametricTrajectory, sampleSurface,
  computeDoubleIntegral3DStudy, computeJacobian2DStudy, computeLineIntegralStudy,
  computeParametricSurfaceStudy, computeVectorTheorem3DStudy,
} from "@mathmd/math";
import type {
  AngleBetweenLinesInfo, CollapseStudy, ConicInfo, CrossProductScene, LinesDistanceInfo,
  ParallelepipedVolumeInfo, Vector3, VectorStudyResult,
} from "@mathmd/math";

function getX(pos: { x: number; y: number; z: number } | [number, number, number]): number {
  return Array.isArray(pos) ? pos[0] : pos.x;
}
function getY(pos: { x: number; y: number; z: number } | [number, number, number]): number {
  return Array.isArray(pos) ? pos[1] : pos.y;
}
function getZ(pos: { x: number; y: number; z: number } | [number, number, number]): number {
  return Array.isArray(pos) ? pos[2] : pos.z;
}

function evalScalar2D(expr: string, x: number, y: number, scope: Record<string, number> = {}): number {
  return evaluateExpression(compileExpression(expr), { ...scope, x, y });
}

function computeGrad2D(
  expr: string,
  x0: number,
  y0: number,
  h = 1e-5,
  scope: Record<string, number> = {},
): [number, number] {
  const compiled = compileExpression(expr);
  const fx =
    (evaluateExpression(compiled, { ...scope, x: x0 + h, y: y0 }) -
      evaluateExpression(compiled, { ...scope, x: x0 - h, y: y0 })) /
    (2 * h);
  const fy =
    (evaluateExpression(compiled, { ...scope, x: x0, y: y0 + h }) -
      evaluateExpression(compiled, { ...scope, x: x0, y: y0 - h })) /
    (2 * h);
  return [fx, fy];
}

function buildPlaneMeshCoords(
  point: Vector3,
  normal: Vector3,
  xDomain: [number, number] = [-5, 5],
  yDomain: [number, number] = [-5, 5],
  samples = 15,
): { meshX: number[][]; meshY: number[][]; meshZ: number[][] } {
  const [px, py, pz] = point;
  const [nx, ny, nz] = normal;
  const [xMin, xMax] = xDomain;
  const [yMin, yMax] = yDomain;
  const meshX: number[][] = [];
  const meshY: number[][] = [];
  const meshZ: number[][] = [];

  if (Math.abs(nz) > 1e-8) {
    for (let i = 0; i <= samples; i++) {
      const x = xMin + (i / samples) * (xMax - xMin);
      const rowX: number[] = [];
      const rowY: number[] = [];
      const rowZ: number[] = [];
      for (let j = 0; j <= samples; j++) {
        const y = yMin + (j / samples) * (yMax - yMin);
        const z = pz - (nx * (x - px) + ny * (y - py)) / nz;
        rowX.push(x);
        rowY.push(y);
        rowZ.push(z);
      }
      meshX.push(rowX);
      meshY.push(rowY);
      meshZ.push(rowZ);
    }
    return { meshX, meshY, meshZ };
  }

  // Vertical plane (nz ≈ 0): parameterize with orthonormal basis e1, e2 ⊥ n
  const magN = Math.hypot(nx, ny, nz) || 1;
  const uN: Vector3 = [nx / magN, ny / magN, nz / magN];
  const e1: Vector3 = [-uN[1], uN[0], 0];
  const e2: Vector3 = [0, 0, 1];
  for (let i = 0; i <= samples; i++) {
    const u = xMin + (i / samples) * (xMax - xMin);
    const rowX: number[] = [];
    const rowY: number[] = [];
    const rowZ: number[] = [];
    for (let j = 0; j <= samples; j++) {
      const v = yMin + (j / samples) * (yMax - yMin);
      rowX.push(px + u * e1[0] + v * e2[0]);
      rowY.push(py + u * e1[1] + v * e2[1]);
      rowZ.push(pz + u * e1[2] + v * e2[2]);
    }
    meshX.push(rowX);
    meshY.push(rowY);
    meshZ.push(rowZ);
  }
  return { meshX, meshY, meshZ };
}

function resolvePlane(node: Plane3DNode | Plane3DSubSpec): { point: Vector3; normal: Vector3 } | { error: string } {
  const point: Vector3 = node.point ?? [0, 0, 0];
  const mode = node.mode ?? "point-normal";

  if (mode === "three-points" || mode === "point-vectors" || mode === "parametric") {
    const plane = mode === "three-points"
      ? computePlaneFromPoints(node.pointA ?? [0, 0, 0], node.pointB ?? [1, 0, 0], node.pointC ?? [0, 1, 0])
      : computePlaneFromVectors(point, node.vectorU ?? [1, 0, 0], node.vectorV ?? [0, 1, 0]);
    return plane.isValid ? { point: plane.point, normal: plane.normal } : { error: plane.explanation };
  }

  const normal: Vector3 = mode === "general"
    ? [node.A ?? 1, node.B ?? 0, node.C ?? 0]
    : node.normal ?? [1, 1, 1];
  if (!isFiniteVector(normal, 3) || normal.every(component => component === 0)) {
    return { error: "El vector normal debe ser finito y distinto de cero." };
  }
  if (mode === "general") {
    const length = Math.hypot(...normal);
    const signedDistance = -(node.D ?? 0) / length;
    return { point: normal.map(component => (component / length) * signedDistance) as Vector3, normal };
  }
  return { point, normal };
}

export interface PlotlyApi {
  newPlot(element: HTMLElement, data: unknown[], layout: object, config: object): Promise<unknown>;
  react(element: HTMLElement, data: unknown[], layout: object, config: object): Promise<unknown>;
  relayout(element: HTMLElement, update: object): Promise<unknown>;
  purge(element: HTMLElement): void;
  Plots: { resize(element: HTMLElement): void };
  toImage?(
    element: HTMLElement,
    options: {
      format: "png" | "svg" | "jpeg" | "webp";
      width?: number;
      height?: number;
      scale?: number;
    },
  ): Promise<string>;
}

type PlotlyFrameVector = {
  start: { x: number; y: number; z: number } | Vector3;
  end: { x: number; y: number; z: number } | Vector3;
  color?: string;
};

type PlotlyFrameNode = Extract<MathMDNode, { type: "frame" }> & {
  T?: PlotlyFrameVector & { curvatureType?: string; curvatureValue?: number };
  N?: PlotlyFrameVector & { curvatureType?: string };
  B?: PlotlyFrameVector & { torsionType?: string; torsionValue?: number };
};

type PlotlyRenderNode = (Exclude<MathMDNode, { type: "frame" }> | PlotlyFrameNode) & {
  points?: any;
  scope?: Record<string, number>;
  currentT?: number;
  particle?: boolean;
  showVectors?: boolean;
  showTNB?: boolean;
  samples?: number;
  origin?: number[];
  vector?: number[];
  end?: number[];
  tipPoints?: number[][];
  layer?: string;
  visible?: boolean;
  position?: { x: number; y: number; z: number } | [number, number, number];
  trail?: ({ x: number; y: number; z: number } | [number, number, number])[];
  isStationary?: boolean;
  isDegenerate?: boolean;
  vectors?: { position: number[]; vector: number[]; magnitude: number }[];
  dimensions?: 2 | 3;
  chartX?: Array<string | number | boolean | null>;
  chartY?: Array<string | number | boolean | null>;
  trend?: { slope: number; intercept: number; r2: number } | null;
  error?: string;
  crossScene?: CrossProductScene;
  functionValue?: number;
  gradient?: [number, number];
  magnitude?: number;
};

let cachedPlotly: PlotlyApi | null = null;
let cachedPlotlyPromise: Promise<PlotlyApi> | null = null;

function importPlotlySingleton(): Promise<PlotlyApi> {
  if (cachedPlotly) {
    return Promise.resolve(cachedPlotly);
  }
  if (!cachedPlotlyPromise) {
    cachedPlotlyPromise = import("plotly.js-dist-min")
      .then((module) => {
        const api = (module as unknown as { default?: PlotlyApi }).default ?? (module as unknown as PlotlyApi);
        if (!api || typeof api.newPlot !== "function") {
          throw new Error("Módulo de Plotly inválido o incompleto.");
        }
        cachedPlotly = api;
        return api;
      })
      .catch((error) => {
        cachedPlotlyPromise = null;
        throw error;
      });
  }
  return cachedPlotlyPromise;
}

/**
 * Precarga el motor Plotly 3D en segundo plano para evitar esperas en la primera
 * gráfica 3D y prevenir errores de chunk obsoleto tras despliegues en GitHub Pages.
 */
export function preloadPlotly(): Promise<void> {
  return importPlotlySingleton()
    .then(() => undefined)
    .catch(() => undefined);
}

export interface SerializedPlotlyFigure {
  data: unknown[];
  layout: Record<string, unknown>;
  config: Record<string, unknown>;
}

/**
 * Extrae una copia serializable segura (JSON) de la configuración { data, layout, config }
 * de un elemento Plotly activo para exportación HTML interactiva.
 */
export function extractPlotlyFigureSpec(
  plotElement: HTMLElement,
): SerializedPlotlyFigure | null {
  const candidate = plotElement as unknown as {
    data?: unknown;
    layout?: unknown;
    _context?: unknown;
  };
  if (!Array.isArray(candidate.data) || candidate.data.length === 0) {
    return null;
  }
  try {
    const safeClone = <T>(value: T): T =>
      JSON.parse(
        JSON.stringify(value, (_key, val) =>
          typeof val === "function" || typeof val === "symbol" ? undefined : val,
        ),
      ) as T;
    const rawLayout =
      candidate.layout && typeof candidate.layout === "object"
        ? (candidate.layout as Record<string, unknown>)
        : {};
    const layoutCopy = safeClone(rawLayout);
    delete layoutCopy.width;
    delete layoutCopy.height;
    return {
      data: safeClone(candidate.data),
      layout: { ...layoutCopy, autosize: true },
      config: {
        responsive: true,
        displayModeBar: true,
        displaylogo: false,
      },
    };
  } catch {
    return null;
  }
}

/**
 * Captura una imagen PNG de alta resolución (2x por defecto) de una gráfica Plotly
 * (incluyendo escenas WebGL 3D + ejes + leyendas SVG) usando Plotly.toImage.
 */
export async function capturePlotlySnapshot(
  plotElement: HTMLElement,
  options?: { width?: number; height?: number; scale?: number },
): Promise<string | null> {
  const rect = plotElement.getBoundingClientRect?.();
  const width = Math.max(320, Math.round(options?.width ?? (rect?.width || 720)));
  const height = Math.max(240, Math.round(options?.height ?? (rect?.height || 420)));
  const scale = options?.scale ?? 2;

  try {
    const plotly = cachedPlotly ?? (await importPlotlySingleton());
    if (typeof plotly.toImage === "function") {
      const dataUrl = await plotly.toImage(plotElement, {
        format: "png",
        width,
        height,
        scale,
      });
      if (typeof dataUrl === "string" && dataUrl.startsWith("data:image/")) {
        return dataUrl;
      }
    }
  } catch {
    // Continuar con fallback de canvas directo si Plotly.toImage falla
  }

  const canvas = plotElement.querySelector?.("canvas");
  if (canvas && typeof canvas.toDataURL === "function") {
    try {
      const fallbackUrl = canvas.toDataURL("image/png");
      if (fallbackUrl && fallbackUrl.startsWith("data:image/")) {
        return fallbackUrl;
      }
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Plotly Renderer for MathMD 3D visualizations
 * Handles surface3d blocks
 */
export class PlotlyRenderer {
  private plotlyDiv: HTMLDivElement;
  private layout: any = {};
  private config: any = {};
  private data: any[] = [];
  private plotly: PlotlyApi | null;
  private plotlyPromise: Promise<PlotlyApi> | null = null;
  private hasPlot = false;
  private destroyed = false;

  constructor(container: HTMLElement, plotly: PlotlyApi | null = null) {
    this.plotly = plotly ?? cachedPlotly;
    this.plotlyDiv = document.createElement("div");
    this.plotlyDiv.style.width = "100%";
    this.plotlyDiv.style.height = "100%";
    this.plotlyDiv.style.position = "relative";
    container.appendChild(this.plotlyDiv);

    this.layout = {
      title: "",
      scene: {
        xaxis: { title: "X", showgrid: true, zeroline: true, showbackground: true },
        yaxis: { title: "Y", showgrid: true, zeroline: true, showbackground: true },
        zaxis: { title: "Z", showgrid: true, zeroline: true, showbackground: true },
        camera: { eye: { x: 1.5, y: 1.5, z: 1.5 } },
        aspectmode: "cube"
      },
      legend: {
        orientation: "h",
        x: 0.5,
        y: -0.02,
        xanchor: "center",
        yanchor: "top",
        bgcolor: "rgba(255, 255, 255, 0.92)",
        bordercolor: "#e2e8f0",
        borderwidth: 1,
        font: { size: 11, color: "#0f172a" }
      },
      margin: { l: 0, r: 0, b: 48, t: 30 }
    };

    this.config = {
      responsive: true,
      displayModeBar: true,
      displaylogo: false,
      modeBarButtonsToRemove: [
        "sendDataToCloud",
        "autoScale2d",
        "resetScale2d",
        "hoverClosestCartesian",
        "hoverCompareCartesian"
      ]
    };
  }

  /**
   * Render a MathMD node to Plotly
   */
  render(node: PlotlyRenderNode): void {
    this.data = [];
    // Reset state between renders (important when switching graphs and documents).
    this.layout.showlegend = false;
    this.layout.title = { text: "" };
    if (this.layout.legend) {
      this.layout.legend.y = -0.02;
    }
    delete this.layout.xaxis;
    delete this.layout.yaxis;

    switch (node.type) {
      case "calculusviz":
        this.renderCalculusViz(node as any);
        break;

      case "datachart":
        this.renderDataChart(node as any);
        break;

      case "surface3d":
        this.renderSurface3D(node as any);
        break;

      case "curve3d":
        this.renderCurve3D(node as any);
        break;

      case "trajectory":
        this.renderTrajectory(node as any);
        break;

      case "particle":
        this.renderParticle(node as any);
        break;

      case "frame":
        this.renderFrame(node as any);
        break;

      case "field":
        this.renderField(node as any);
        break;

      case "region":
        this.renderRegion(node as any);
        break;

      case "camera":
        this.renderCamera(node as any);
        break;

      case "vector3d":
        this.renderVector3D(node as any);
        break;

      case "vectorarrow":
        this.renderVectorArrow(node as any);
        break;

      case "crossproduct":
        this.renderCrossProduct(node);
        break;

      case "line3d":
        this.renderLine3D(node);
        break;

      case "plane3d":
        this.renderPlane3D(node);
        break;

      case "anglebetweenlines":
        this.renderAngleBetweenLines(node);
        break;

      case "anglebetweenplanes":
        this.renderAngleBetweenPlanes(node);
        break;

      case "lineplaneangle":
        this.renderLinePlaneAngle(node);
        break;

      case "pointplanedistance":
        this.renderPointPlaneDistance(node);
        break;

      case "pointlinedistance":
        this.renderPointLineDistance(node);
        break;

      case "linesdistance":
        this.renderLinesDistance(node);
        break;

      case "gradient":
        this.renderGradient(node);
        break;

      case "tangentplane":
        this.renderTangentPlane(node);
        break;

      case "point3d":
        this.renderPoint3D(node);
        break;

      case "quadric3d":
        this.renderQuadric3D(node);
        break;

      case "coord3d":
        this.renderCoord3D(node);
        break;

      case "limit2d":
        this.renderLimit2D(node);
        break;

      case "hessian3d":
        this.renderHessian3D(node);
        break;

      case "lagrange":
        this.renderLagrange(node);
        break;

      case "doubleintegral3d":
        this.renderDoubleIntegral3D(node);
        break;

      case "jacobian2d":
        this.renderJacobian2D(node);
        break;

      case "lineintegral":
        this.renderLineIntegral(node);
        break;

      case "parametricsurface":
        this.renderParametricSurface(node);
        break;

      case "vectortheorem3d":
        this.renderVectorTheorem3D(node);
        break;

      case "conic":
        this.renderConic(node);
        break;

      default:
        this.renderError(`Unsupported 3D node type: ${node.type}`);
        break;
    }

    const is2DPlot = node.type === "jacobian2d" || node.type === "lineintegral";
    if (is2DPlot && this.layout.legend) {
      // Place 2D horizontal legend below the X-axis ticks and axis title so it never overlaps them
      this.layout.legend.y = -0.22;
    }

    if ((node as any).hidePlotTitle) {
      this.layout.title = { text: "" };
      this.layout.margin = is2DPlot
        ? { l: 52, r: 16, b: this.layout.showlegend ? 96 : 44, t: 8 }
        : { l: 0, r: 0, b: this.layout.showlegend ? 56 : 0, t: 8 };
    }

    void this.updatePlot();
  }

  private renderCalculusViz(node: Extract<PlotlyRenderNode, { type: "calculusviz" }> & {
    mesh?: { x:number[][]; y:number[][]; z:number[][] };
    innerMesh?: { x:number[][]; y:number[][]; z:number[][] };
    error?: string;
  }): void {
    if (node.error) { this.renderError(node.error); return; }
    if (node.mode !== "revolution" || !node.mesh) {
      this.renderError("Esta visualización no tiene malla tridimensional.");
      return;
    }
    const trace = (mesh: {x:number[][];y:number[][];z:number[][]}, color:string, name:string, opacity:number) => ({
      type: "surface", x:mesh.x, y:mesh.y, z:mesh.z,
      colorscale:[[0,color],[1,color]], showscale:false, opacity, name,
      hovertemplate:"x: %{x:.3f}<br>y: %{y:.3f}<br>z: %{z:.3f}<extra></extra>",
    });
    this.data = [trace(node.mesh,node.color ?? "#6366f1","Superficie exterior",0.84)];
    if (node.innerMesh) this.data.push(trace(node.innerMesh,"#38bdf8","Superficie interior",0.48));
    this.layout.title={text:"Sólido de revolución ("+(node.method??"washers")+")",x:0.5};
    this.layout.scene.aspectmode="data";
    this.layout.margin={l:0,r:0,b:0,t:40};
  }

  private renderDataChart(node: Extract<PlotlyRenderNode, { type: "datachart" }>): void {
    if (node.error) {
      this.renderError(node.error);
      return;
    }
    const x = node.chartX ?? [];
    const y = node.chartY ?? [];
    const kind = node.kind;
    const color = node.color ?? "#2563eb";
    const name = node.title ?? node.yColumn ?? node.xColumn;
    const trace: any = {
      name,
      x: [...x],
      y: [...y],
      marker: { color },
      line: { color, width: 2.5 },
    };
    if (kind === "scatter") {
      trace.type = "scatter";
      trace.mode = "markers";
    } else if (kind === "line" || kind === "area" || kind === "step") {
      trace.type = "scatter";
      trace.mode = "lines+markers";
      if (kind === "area") trace.fill = "tozeroy";
      if (kind === "step") trace.line.shape = "hv";
    } else if (kind === "bar") {
      trace.type = "bar";
    } else if (kind === "histogram") {
      trace.type = "histogram";
      trace.nbinsx = node.bins ?? 20;
      delete trace.y;
    } else if (kind === "box") {
      trace.type = "box";
      trace.y = [...x];
      delete trace.x;
    } else if (kind === "pie") {
      trace.type = "pie";
      trace.labels = [...x];
      trace.values = [...y];
      delete trace.x;
      delete trace.y;
    }
    this.data = [trace];
    if (node.trend && (kind === "scatter" || kind === "line")) {
      const nums = x.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
      if (nums.length >= 2) {
        const xMin = Math.min(...nums);
        const xMax = Math.max(...nums);
        this.data.push({ type: "scatter", mode: "lines", name: "Regresión lineal",
          x: [xMin, xMax], y: [node.trend.intercept + node.trend.slope * xMin, node.trend.intercept + node.trend.slope * xMax],
          line: { color: "#e11d48", dash: "dash", width: 2 } });
      }
    }
    this.layout.title = { text: name, x: 0.5 };
    this.layout.xaxis = { title: node.xColumn, zeroline: true, showgrid: true };
    this.layout.yaxis = { title: node.yColumn ?? "", zeroline: true, showgrid: true };
    this.layout.margin = { l: 55, r: 18, b: 55, t: 54 };
    this.layout.showlegend = this.data.length > 1;
  }

  private renderCurve3D(node: Extract<PlotlyRenderNode, { type: "curve3d" }>): void {
    const { x, y, z, tDomain, color } = node;
    const samples = node.samples || 200;
    const scope = node.scope || {};
    try {
      const trajectory = node.points ?? sampleParametricTrajectory(
        { x, y, z },
        tDomain,
        samples,
        scope
      );

      const xs = trajectory.map((p: any) => Array.isArray(p) ? p[0] : p.x);
      const ys = trajectory.map((p: any) => Array.isArray(p) ? p[1] : p.y);
      const zs = trajectory.map((p: any) => Array.isArray(p) ? p[2] : p.z);

      const curveTrace = {
        type: "scatter3d",
        mode: "lines",
        x: xs,
        y: ys,
        z: zs,
        line: {
          color: color || "#38bdf8",
          width: 5
        },
        name: `r(t)`
      };

      const traces: any[] = [curveTrace];

      if (node.animated === true || node.particle === true) {
        const particleT = node.currentT ?? tDomain[1];
        const kin = computeKinematics({ x, y, z }, particleT, scope);
        traces.push({
          type: "scatter3d",
          mode: "markers",
          x: [kin.position.x],
          y: [kin.position.y],
          z: [kin.position.z],
          marker: {
            size: 8,
            color: "#f43f5e"
          },
          name: "Particula"
        });

        if (node.showVectors) {
          const vScale = 0.5;
          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: [kin.position.x, kin.position.x + kin.velocity.x * vScale],
            y: [kin.position.y, kin.position.y + kin.velocity.y * vScale],
            z: [kin.position.z, kin.position.z + kin.velocity.z * vScale],
            line: { color: "#10b981", width: 4 },
            name: "v(t)"
          });
          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: [kin.position.x, kin.position.x + kin.acceleration.x * vScale],
            y: [kin.position.y, kin.position.y + kin.acceleration.y * vScale],
            z: [kin.position.z, kin.position.z + kin.acceleration.z * vScale],
            line: { color: "#f59e0b", width: 4 },
            name: "a(t)"
          });
        }

        if (node.showTNB) {
          const frameLen = 0.8;
          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: [kin.position.x, kin.position.x + kin.tangent.x * frameLen],
            y: [kin.position.y, kin.position.y + kin.tangent.y * frameLen],
            z: [kin.position.z, kin.position.z + kin.tangent.z * frameLen],
            line: { color: "#06b6d4", width: 5 },
            name: "T"
          });
          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: [kin.position.x, kin.position.x + kin.normal.x * frameLen],
            y: [kin.position.y, kin.position.y + kin.normal.y * frameLen],
            z: [kin.position.z, kin.position.z + kin.normal.z * frameLen],
            line: { color: "#a855f7", width: 5 },
            name: "N"
          });
          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: [kin.position.x, kin.position.x + kin.binormal.x * frameLen],
            y: [kin.position.y, kin.position.y + kin.binormal.y * frameLen],
            z: [kin.position.z, kin.position.z + kin.binormal.z * frameLen],
            line: { color: "#ec4899", width: 5 },
            name: "B"
          });
        }
      }

      this.data = traces;
      // The document card already contains the typeset equation.
      this.layout.title = { text: "" };
      this.layout.margin = { l: 0, r: 0, b: 0, t: 8 };
      this.layout.showlegend = node.showLegend === true;
      this.layout.scene.aspectmode = "data";
    } catch (error: any) {
      this.renderError(`Error rendering curve3d: ${error?.message || String(error)}`);
    }
  }

  /** Spatial vector studies share the existing Plotly camera and a single 3D scene. */
  private renderVector3D(node: Extract<PlotlyRenderNode,{type:"vector3d"}> & {
    study?: VectorStudyResult;
  }): void {
    if (node.error) { this.renderError(node.error); return; }
    const start = node.origin ?? [0, 0, 0];
    const end = node.end ?? start.map((x,i)=>x+(node.vector?.[i]??0));
    const arrows = node.study?.arrows ?? [{
      label: node.label ?? "u", start, end, role: "primary" as const
    }];
    const all = arrows.flatMap(a=>[a.start,a.end]);
    const extent = Math.max(1,...[0,1,2].map(i=>
      Math.max(...all.map(p=>p[i]))-Math.min(...all.map(p=>p[i]))));
    const palette:Record<string,string> = {
      primary: node.color && /^#[\da-f]{6}$/i.test(node.color) ? node.color : "#2563eb",
      secondary: "#d97706", result: "#059669", guide: "#64748b"
    };
    const traces:any[]=[];
    for (const vector of arrows) {
      const d=vector.end.map((x,i)=>x-vector.start[i]);
      const mag=Math.hypot(...d);
      if (mag <= 1e-12 && vector.role === "guide") continue;
      const c=palette[vector.role]??"#2563eb";
      traces.push({
        type:"scatter3d",mode:"lines+markers",
        x:[vector.start[0],vector.end[0]],
        y:[vector.start[1],vector.end[1]],
        z:[vector.start[2],vector.end[2]],
        line:{color:c,width:vector.role==="result"?8:5,
          dash:vector.dashed?"dash":"solid"},
        marker:{color:c,size:3},
        name:vector.label
      });
      if (mag>1e-12 && !vector.dashed) {
        traces.push({
          type:"cone",x:[vector.end[0]],y:[vector.end[1]],z:[vector.end[2]],
          u:[d[0]/mag],v:[d[1]/mag],w:[d[2]/mag],
          anchor:"tip",sizemode:"absolute",sizeref:extent*0.18,
          colorscale:[[0,c],[1,c]],showscale:false,
          showlegend:false,hoverinfo:"skip"
        });
      }
    }
    this.data=traces;
    this.layout.scene.aspectmode="data";
    if ((node as any).hidePlotTitle) {
      this.layout.title = { text: "" };
      this.layout.margin = {
        l: 0,
        r: 0,
        b: this.layout.showlegend ? 56 : 0,
        t: 8,
      };
    } else {
      this.layout.title={text:node.study?.topic ?? (node.label??"Vector 3D"),x:0.5};
    }
    this.layout.showlegend=true;
    this.layout.uirevision=node.id;
  }

  private renderVectorArrow(node: Extract<PlotlyRenderNode, { type: "vectorarrow" }>): void {
    if (node.visible === false) {
      this.renderError("Vector arrow hidden");
      return;
    }
    try {
      const { origin, end, tipPoints, color } = node;
      const o = origin ?? [0, 0, 0];
      const e = end ?? [1, 0, 0];
      const vecColor = color ?? "#0284c7";
      
      const traces: any[] = [];
      
      traces.push({
        type: "scatter3d",
        mode: "lines",
        x: [o[0], e[0]],
        y: [o[1], e[1]],
        z: [o[2], e[2]],
        line: {
          color: vecColor,
          width: 6
        },
        name: node.label ?? "Vector"
      });
      
      if (tipPoints && tipPoints.length > 0) {
        const tipXs = tipPoints.map((p: number[]) => p[0]);
        const tipYs = tipPoints.map((p: number[]) => p[1]);
        const tipZs = tipPoints.map((p: number[]) => p[2]);
        
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: tipXs,
          y: tipYs,
          z: tipZs,
          line: {
            color: vecColor,
            width: 6
          },
          name: `${node.label ?? "Vector"} tip`,
          showlegend: false
        });
      }
      
      traces.push({
        type: "scatter3d",
        mode: "markers",
        x: [o[0]],
        y: [o[1]],
        z: [o[2]],
        marker: {
          size: 5,
          color: vecColor,
          symbol: "circle"
        },
        name: "Origen",
        showlegend: false
      });

      this.data = traces;
      this.layout.title = {
        text: `Vector ${node.label ?? ""}`,
        x: 0.5,
        xanchor: "center"
      };
      this.layout.scene.aspectmode = "data";
    } catch (error: any) {
      this.renderError(`Error rendering vectorarrow: ${error?.message || String(error)}`);
    }
  }

  /** Render Line3D: r(t) = P + t·v with point, direction, and optional segment. */
  private renderLine3D(node: Extract<PlotlyRenderNode, { type: "line3d" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    const { point = [0, 0, 0], direction = [1, 0, 0], tDomain = [-10, 10], 
      showPoint = true, showDirection = true, showSegment = false, segmentT = [0, 1],
      color = "#0284c7", colorPoint = "#10b981", colorDirection = "#f59e0b",
      labelPoint = "P", labelDirection = "v", label = "r(t) = P + t·v",
      paramName = "t" } = node;

    const [px, py, pz] = point;
    const [vx, vy, vz] = direction;
    const [tMin, tMax] = tDomain;
    const [tSegMin, tSegMax] = segmentT;

    const isZeroDir = vx === 0 && vy === 0 && vz === 0;
    if (isZeroDir) {
      this.layout.title = { text: "Error: Vector director nulo (0, 0, 0). No se puede definir la recta." };
      return;
    }

    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;

    const traces: any[] = [];

    // Recta completa (línea extendida en tDomain)
    const samples = 50;
    const lineX: number[] = [];
    const lineY: number[] = [];
    const lineZ: number[] = [];
    for (let i = 0; i <= samples; i++) {
      const t = tMin + (i / samples) * (tMax - tMin);
      lineX.push(px + t * vx);
      lineY.push(py + t * vy);
      lineZ.push(pz + t * vz);
    }
    traces.push({
      type: "scatter3d", mode: "lines",
      x: lineX, y: lineY, z: lineZ,
      line: { color, width: 4, dash: "solid" },
      name: `r(${paramName}) = P + ${paramName}·v`,
      hovertemplate: `x: %{x:.3f}<br>y: %{y:.3f}<br>z: %{z:.3f}<br>${paramName}: ${tMin}..${tMax}<extra></extra>`,
      showlegend: true,
    });

    // Segmento opcional
    if (showSegment) {
      const segX: number[] = [];
      const segY: number[] = [];
      const segZ: number[] = [];
      for (let i = 0; i <= 20; i++) {
        const t = tSegMin + (i / 20) * (tSegMax - tSegMin);
        segX.push(px + t * vx);
        segY.push(py + t * vy);
        segZ.push(pz + t * vz);
      }
      traces.push({
        type: "scatter3d", mode: "lines",
        x: segX, y: segY, z: segZ,
        line: { color, width: 8, dash: "solid" },
        name: `Segmento [${tSegMin}, ${tSegMax}]`,
        showlegend: true,
      });
    }

    // Punto P
    if (showPoint) {
      traces.push({
        type: "scatter3d", mode: "markers+text",
        x: [px], y: [py], z: [pz],
        text: [labelPoint], textposition: "top center",
        marker: { color: colorPoint, size: 6 },
        name: `Punto P (${px}, ${py}, ${pz})`,
        showlegend: true,
      });
    }

    // Vector director v (mostrado desde P)
    if (showDirection) {
      const extent = Math.max(Math.abs(vx), Math.abs(vy), Math.abs(vz));
      traces.push({
        type: "scatter3d", mode: "lines+markers+text",
        x: [px, px + vx], y: [py, py + vy], z: [pz, pz + vz],
        text: ["", labelDirection], textposition: "top center",
        line: { color: colorDirection, width: 5 }, marker: { color: colorDirection, size: 3 },
        name: `Vector director v = (${vx}, ${vy}, ${vz})`,
        hovertext: [`P (${px}, ${py}, ${pz})`, `v = (${vx}, ${vy}, ${vz})`],
        hoverinfo: "text",
      });
      if (extent > 0) {
        traces.push({
          type: "cone", x: [px + vx], y: [py + vy], z: [pz + vz],
          u: [vx / extent], v: [vy / extent], w: [vz / extent],
          anchor: "tip", sizemode: "absolute", sizeref: extent * 0.17,
          colorscale: [[0, colorDirection], [1, colorDirection]], showscale: false,
          showlegend: false, hoverinfo: "skip",
        });
      }
    }

    // Ecuaciones en el título
    const symParts: string[] = [];
    if (vx !== 0) symParts.push(`(x − ${px}) / ${vx}`);
    if (vy !== 0) symParts.push(`(y − ${py}) / ${vy}`);
    if (vz !== 0) symParts.push(`(z − ${pz}) / ${vz}`);
    const symmetric = symParts.join(" = ");

    this.layout.title = {
      text: `${label}<br>Vectorial: r(t) = (${px}, ${py}, ${pz}) + t·(${vx}, ${vy}, ${vz})<br>Simétrica: ${symmetric}`,
      x: 0.5,
    };

    this.data = traces;
  }

  /** Render Plane3D: supports multiple modes (point-normal, three-points, point-vectors, parametric, general). */
  private renderPlane3D(node: Extract<PlotlyRenderNode, { type: "plane3d" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    
    const geometry = resolvePlane(node);
    if ("error" in geometry) { this.renderError(geometry.error); return; }
    const { point, normal } = geometry;
    const mode = node.mode ?? "point-normal";
    const label = node.label ?? "Plano";
    const labelPoint = mode === "three-points" ? "A" : mode === "general" ? "P₀" : node.labelPoint ?? "P";
    const defaultNormalLabel = mode === "three-points" ? "n = AB × AC" : mode === "general"
      ? "n = (A, B, C)" : mode === "point-normal" ? "n" : "n = u × v";
    const labelNormal = node.labelNormal ?? defaultNormalLabel;
    const labelU = node.labelU ?? "u";
    const labelV = node.labelV ?? "v";

    const { xDomain = [-5, 5], yDomain = [-5, 5],
      showPoint = true, showNormal = true, showIntercepts = true,
      color = "#6366f1", colorPoint = "#10b981", colorNormal = "#f59e0b",
      opacity = 0.3 } = node;

    const [px, py, pz] = point;
    const [nx, ny, nz] = normal;
    const [xMin, xMax] = node.xDomain ?? [-5, 5];
    const [yMin, yMax] = node.yDomain ?? [-5, 5];

    const isZeroNormal = nx === 0 && ny === 0 && nz === 0;
    if (isZeroNormal) {
      this.layout.title = { text: "Error: Vector normal nulo (0, 0, 0). No se puede definir el plano." };
      return;
    }

    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;

    const traces: any[] = [];

    // Malla del plano (superficie)
    const { meshX, meshY, meshZ } = buildPlaneMeshCoords(
      point,
      normal,
      [xMin, xMax],
      [yMin, yMax],
      15,
    );

    traces.push({
      type: "surface",
      x: meshX, y: meshY, z: meshZ,
      colorscale: [[0, color], [1, color]],
      showscale: false,
      opacity,
      name: label,
      hovertemplate: "x: %{x:.3f}<br>y: %{y:.3f}<br>z: %{z:.3f}<extra></extra>",
    });

    // Punto P
    if (node.showPoint !== false) {
      traces.push({
        type: "scatter3d", mode: "markers+text",
        x: [point[0]], y: [point[1]], z: [point[2]],
        text: [node.labelPoint ?? "P"], textposition: "top center",
        marker: { color: "#10b981", size: 6 },
        name: `Punto ${node.labelPoint ?? "P"} (${point.map(v => v.toFixed(3)).join(", ")})`,
        showlegend: true,
      });
    }

    // Vector normal n
    if (node.showNormal !== false) {
      const extent = Math.max(Math.abs(normal[0]), Math.abs(normal[1]), Math.abs(normal[2]));
      traces.push({
        type: "scatter3d", mode: "lines+markers+text",
        x: [point[0], point[0] + normal[0]], y: [point[1], point[1] + normal[1]], z: [point[2], point[2] + normal[2]],
        text: ["", node.labelNormal ?? "n"], textposition: "top center",
        line: { color: "#f59e0b", width: 5 }, marker: { color: "#f59e0b", size: 3 },
        name: `Normal ${node.labelNormal ?? "n"} = (${normal.map(v => v.toFixed(3)).join(", ")})`,
        hovertext: [`P (${point.map(v => v.toFixed(3)).join(", ")})`, `n = (${normal.map(v => v.toFixed(3)).join(", ")})`],
        hoverinfo: "text",
      });
      if (extent > 0) {
        traces.push({
          type: "cone", x: [point[0] + normal[0]], y: [point[1] + normal[1]], z: [point[2] + normal[2]],
          u: [normal[0] / extent], v: [normal[1] / extent], w: [normal[2] / extent],
          anchor: "tip", sizemode: "absolute", sizeref: extent * 0.17,
          colorscale: [[0, "#f59e0b"], [1, "#f59e0b"]], showscale: false,
          showlegend: false, hoverinfo: "skip",
        });
      }
    }

    // Interceptos con ejes
    if (node.showIntercepts !== false) {
      const D = -(normal[0] * point[0] + normal[1] * point[1] + normal[2] * point[2]);
      if (normal[0] !== 0 && normal[1] !== 0 && normal[2] !== 0) {
        const ix = -D / normal[0];
        const iy = -D / normal[1];
        const iz = -D / normal[2];
        traces.push({
          type: "scatter3d", mode: "markers+text",
          x: [ix, 0, 0], y: [0, iy, 0], z: [0, 0, iz],
          text: [`x = ${ix.toFixed(2)}`, `y = ${iy.toFixed(2)}`, `z = ${iz.toFixed(2)}`],
          textposition: "top center",
          marker: { color: "#f59e0b", size: 5, symbol: "diamond" },
          name: "Interceptos ejes",
          showlegend: true,
        });
      }
    }

    // Ecuaciones en el título
    const D = -(normal[0] * point[0] + normal[1] * point[1] + normal[2] * point[2]);
    const normalEq = `(${normal[0]})·(x − ${point[0]}) + (${normal[1]})·(y − ${point[1]}) + (${normal[2]})·(z − ${point[2]}) = 0`;
    const generalEq = `${normal[0]}·x + ${normal[1]}·y + ${normal[2]}·z + ${D} = 0`;

    this.layout.title = {
      text: `${node.label ?? "Plano"}<br>Normal: n·(X − P) = 0 => ${normalEq}<br>General: ${generalEq}`,
      x: 0.5,
    };

    this.data = traces;
  }

  private renderAngleBetweenLines(node: Extract<PlotlyRenderNode, { type: "anglebetweenlines" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    const { line1, line2, showArc = true, showProjection = false, 
      colorLine1 = "#0284c7", colorLine2 = "#ea580c", colorArc = "#e11d48",
      labelLine1 = "L₁", labelLine2 = "L₂", labelArc = "Ángulo" } = node;

    const info: AngleBetweenLinesInfo = angleBetweenLines(line1.direction, line2.direction);
    const point1 = line1.point ?? [0, 0, 0];
    const point2 = line2.point ?? [0, 0, 0];
    const [px1, py1, pz1] = point1;
    const [px2, py2, pz2] = point2;

    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;

    const traces: any[] = [];

    // Recta 1
    const [vx1, vy1, vz1] = line1.direction;
    const tMin1 = line1.tDomain?.[0] ?? -5;
    const tMax1 = line1.tDomain?.[1] ?? 5;
    const line1X: number[] = [];
    const line1Y: number[] = [];
    const line1Z: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = tMin1 + (i / 20) * (tMax1 - tMin1);
      line1X.push(px1 + t * vx1);
      line1Y.push(py1 + t * vy1);
      line1Z.push(pz1 + t * vz1);
    }
    traces.push({
      type: "scatter3d", mode: "lines",
      x: line1X, y: line1Y, z: line1Z,
      line: { color: colorLine1, width: 4 },
      name: labelLine1,
      showlegend: true,
    });

    // Recta 2
    const [vx2, vy2, vz2] = line2.direction;
    const tMin2 = line2.tDomain?.[0] ?? -5;
    const tMax2 = line2.tDomain?.[1] ?? 5;
    const line2X: number[] = [];
    const line2Y: number[] = [];
    const line2Z: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = tMin2 + (i / 20) * (tMax2 - tMin2);
      line2X.push(px2 + t * vx2);
      line2Y.push(py2 + t * vy2);
      line2Z.push(pz2 + t * vz2);
    }
    traces.push({
      type: "scatter3d", mode: "lines",
      x: line2X, y: line2Y, z: line2Z,
      line: { color: colorLine2, width: 4 },
      name: labelLine2,
      showlegend: true,
    });

    // Arco del ángulo
    if (showArc && info.angleRad > 1e-12 && info.angleRad < Math.PI - 1e-12) {
      const center = [px1, py1, pz1];
      const v1 = line1.direction;
      const v2 = line2.direction;
      const mag1 = Math.hypot(...v1);
      const mag2 = Math.hypot(...v2);
      const u1 = [v1[0]/mag1, v1[1]/mag1, v1[2]/mag1];
      const u2 = [v2[0]/mag2, v2[1]/mag2, v2[2]/mag2];
      const dot = u1[0]*u2[0] + u1[1]*u2[1] + u1[2]*u2[2];
      const theta = Math.acos(Math.max(-1, Math.min(1, dot)));
      const cross = [
        u1[1]*u2[2] - u1[2]*u2[1],
        u1[2]*u2[0] - u1[0]*u2[2],
        u1[0]*u2[1] - u1[1]*u2[0]
      ];
      const crossMag = Math.hypot(...cross);
      if (crossMag > 1e-12) {
        const n = [cross[0]/crossMag, cross[1]/crossMag, cross[2]/crossMag];
        const radius = Math.min(mag1, mag2) * 0.3;
        const arcPoints = 20;
        const arcX: number[] = [];
        const arcY: number[] = [];
        const arcZ: number[] = [];
        for (let step = 0; step <= arcPoints; step++) {
          const angle = (theta * step) / arcPoints;
          const ca = Math.cos(angle);
          const sa = Math.sin(angle);
          arcX.push(center[0] + radius * (ca * u1[0] + sa * n[0]));
          arcY.push(center[1] + radius * (ca * u1[1] + sa * n[1]));
          arcZ.push(center[2] + radius * (ca * u1[2] + sa * n[2]));
        }
        traces.push({
          type: "scatter3d", mode: "lines",
          x: arcX, y: arcY, z: arcZ,
          line: { color: colorArc, width: 6, dash: "solid" },
          name: labelArc,
          showlegend: true,
        });
      }
    }

    // Etiquetas
    traces.push({
      type: "scatter3d", mode: "markers+text",
      x: [px1, px2], y: [py1, py2], z: [pz1, pz2],
      text: [labelLine1, labelLine2], textposition: "top center",
      marker: { color: [colorLine1, colorLine2], size: 5 },
      name: "Puntos base",
      showlegend: false,
    });

    // Título con ángulos
    const acuteDeg = info.acuteAngleDeg.toFixed(1);
    const orientedDeg = info.angleDeg.toFixed(1);
    this.layout.title = {
      text: `Ángulo entre rectas<br>Ángulo agudo: ${acuteDeg}° | Orientado: ${orientedDeg}°${info.isPerpendicular ? " ⊥" : info.isParallel ? " ∥" : ""}`,
      x: 0.5,
    };

    this.data = traces;
  }

  private renderAngleBetweenPlanes(node: Extract<PlotlyRenderNode, { type: "anglebetweenplanes" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    const {
      plane1,
      plane2,
      showDiedro = true,
      showNormals = true,
      showIntersection = true,
      colorPlane1 = "#6366f1",
      colorPlane2 = "#0ea5e9",
      colorNormal1 = "#10b981",
      colorNormal2 = "#f59e0b",
      colorDiedro = "#e11d48",
      labelPlane1 = "Π₁",
      labelPlane2 = "Π₂",
      labelNormal1 = "n₁",
      labelNormal2 = "n₂",
    } = node;

    const firstPlane = resolvePlane(plane1 as Plane3DNode);
    const secondPlane = resolvePlane(plane2 as Plane3DNode);
    if ("error" in firstPlane) { this.renderError(firstPlane.error); return; }
    if ("error" in secondPlane) { this.renderError(secondPlane.error); return; }
    const info = angleBetweenPlanes(firstPlane.normal, secondPlane.normal);
    const inter = planePlaneIntersection(
      firstPlane.point,
      firstPlane.normal,
      secondPlane.point,
      secondPlane.normal,
    );

    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;

    const traces: any[] = [];

    const mesh1 = buildPlaneMeshCoords(
      firstPlane.point,
      firstPlane.normal,
      plane1.xDomain ?? [-5, 5],
      plane1.yDomain ?? [-5, 5],
      12,
    );
    traces.push({
      type: "surface",
      x: mesh1.meshX,
      y: mesh1.meshY,
      z: mesh1.meshZ,
      colorscale: [[0, colorPlane1], [1, colorPlane1]],
      showscale: false,
      opacity: 0.32,
      name: labelPlane1,
      showlegend: true,
    });

    const mesh2 = buildPlaneMeshCoords(
      secondPlane.point,
      secondPlane.normal,
      plane2.xDomain ?? [-5, 5],
      plane2.yDomain ?? [-5, 5],
      12,
    );
    traces.push({
      type: "surface",
      x: mesh2.meshX,
      y: mesh2.meshY,
      z: mesh2.meshZ,
      colorscale: [[0, colorPlane2], [1, colorPlane2]],
      showscale: false,
      opacity: 0.32,
      name: labelPlane2,
      showlegend: true,
    });

    const anchor: Vector3 =
      inter.type === "line" && inter.linePoint ? inter.linePoint : firstPlane.point;

    if (showNormals) {
      const addNormalTrace = (p: Vector3, n: Vector3, col: string, lbl: string) => {
        const extent = Math.max(Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])) || 1;
        traces.push({
          type: "scatter3d",
          mode: "lines+markers+text",
          x: [p[0], p[0] + n[0]],
          y: [p[1], p[1] + n[1]],
          z: [p[2], p[2] + n[2]],
          text: ["", lbl],
          textposition: "top center",
          line: { color: col, width: 5 },
          marker: { color: col, size: 3 },
          name: `${lbl} = (${n.map((v) => v.toFixed(2)).join(", ")})`,
        });
        traces.push({
          type: "cone",
          x: [p[0] + n[0]],
          y: [p[1] + n[1]],
          z: [p[2] + n[2]],
          u: [n[0] / extent],
          v: [n[1] / extent],
          w: [n[2] / extent],
          anchor: "tip",
          sizemode: "absolute",
          sizeref: extent * 0.17,
          colorscale: [[0, col], [1, col]],
          showscale: false,
          showlegend: false,
          hoverinfo: "skip",
        });
      };
      addNormalTrace(anchor, firstPlane.normal, colorNormal1, labelNormal1);
      addNormalTrace(anchor, secondPlane.normal, colorNormal2, labelNormal2);
    }

    if (showIntersection && inter.type === "line" && inter.linePoint && inter.lineDirection) {
      const [ix, iy, iz] = inter.linePoint;
      const [dx, dy, dz] = inter.lineDirection;
      const magD = Math.hypot(dx, dy, dz) || 1;
      const ux = dx / magD;
      const uy = dy / magD;
      const uz = dz / magD;
      traces.push({
        type: "scatter3d",
        mode: "lines",
        x: [ix - 4 * ux, ix + 4 * ux],
        y: [iy - 4 * uy, iy + 4 * uy],
        z: [iz - 4 * uz, iz + 4 * uz],
        line: { color: "#0f172a", width: 6, dash: "dash" },
        name: "Intersección Π₁ ∩ Π₂",
        showlegend: true,
      });
    }

    if (showDiedro && info.angleRad > 1e-8 && info.angleRad < Math.PI - 1e-8) {
      const n1 = firstPlane.normal;
      const n2 = secondPlane.normal;
      const m1 = Math.hypot(...n1) || 1;
      const m2 = Math.hypot(...n2) || 1;
      const u1: Vector3 = [n1[0] / m1, n1[1] / m1, n1[2] / m1];
      const u2: Vector3 = [n2[0] / m2, n2[1] / m2, n2[2] / m2];
      const dot = Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1] + u1[2] * u2[2]));
      const theta = Math.acos(dot);
      const orthoRaw: Vector3 = [
        u2[0] - dot * u1[0],
        u2[1] - dot * u1[1],
        u2[2] - dot * u1[2],
      ];
      const orthoMag = Math.hypot(...orthoRaw);
      if (orthoMag > 1e-8) {
        const e2: Vector3 = [
          orthoRaw[0] / orthoMag,
          orthoRaw[1] / orthoMag,
          orthoRaw[2] / orthoMag,
        ];
        const radius = 1.4;
        const arcX: number[] = [];
        const arcY: number[] = [];
        const arcZ: number[] = [];
        for (let step = 0; step <= 24; step++) {
          const ang = (theta * step) / 24;
          const ca = Math.cos(ang);
          const sa = Math.sin(ang);
          arcX.push(anchor[0] + radius * (ca * u1[0] + sa * e2[0]));
          arcY.push(anchor[1] + radius * (ca * u1[1] + sa * e2[1]));
          arcZ.push(anchor[2] + radius * (ca * u1[2] + sa * e2[2]));
        }
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: arcX,
          y: arcY,
          z: arcZ,
          line: { color: colorDiedro, width: 6 },
          name: `Ángulo diedro (${info.acuteAngleDeg.toFixed(1)}°)`,
          showlegend: true,
        });
      }
    }

    this.layout.title = {
      text: `Ángulo entre planos<br>Ángulo agudo: ${info.acuteAngleDeg.toFixed(1)}° | Entre normales: ${info.angleDeg.toFixed(1)}°`,
      x: 0.5,
    };
    this.data = traces;
  }

  private renderLinePlaneAngle(node: Extract<PlotlyRenderNode, { type: "lineplaneangle" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    const {
      line,
      plane,
      showProjection = true,
      showPerpendicular = true,
      colorLine = "#0284c7",
      colorPlane = "#6366f1",
      colorProjection = "#10b981",
      colorPerpendicular = "#f59e0b",
      labelLine = "L",
      labelPlane = "Π",
      labelProjection = "Proyección",
    } = node;

    const geometry = resolvePlane(plane as Plane3DNode);
    if ("error" in geometry) { this.renderError(geometry.error); return; }
    const { point: planePoint, normal: planeNormal } = geometry;
    const linePoint = line.point;
    const lineDir = line.direction;
    const info = linePlaneAngle(lineDir, planeNormal);
    const inter = linePlaneIntersection(linePoint, lineDir, planePoint, planeNormal);

    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;

    const traces: any[] = [];

    const tInter = inter.type === "point" && inter.parameter !== undefined ? inter.parameter : 0;
    const tMin = line.tDomain?.[0] ?? Math.min(-5, tInter - 2);
    const tMax = line.tDomain?.[1] ?? Math.max(5, tInter + 2);
    const lineX: number[] = [];
    const lineY: number[] = [];
    const lineZ: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = tMin + (i / 20) * (tMax - tMin);
      lineX.push(linePoint[0] + t * lineDir[0]);
      lineY.push(linePoint[1] + t * lineDir[1]);
      lineZ.push(linePoint[2] + t * lineDir[2]);
    }
    traces.push({
      type: "scatter3d",
      mode: "lines",
      x: lineX,
      y: lineY,
      z: lineZ,
      line: { color: colorLine, width: 5 },
      name: labelLine,
      showlegend: true,
    });

    const anchor: Vector3 =
      inter.type === "point" && inter.intersectionPoint
        ? inter.intersectionPoint
        : planePoint;
    const baseX = plane.xDomain ?? [-5, 5];
    const baseY = plane.yDomain ?? [-5, 5];
    const effXDomain: [number, number] = plane.xDomain ?? [
      Math.min(baseX[0], anchor[0] - 2),
      Math.max(baseX[1], anchor[0] + 2),
    ];
    const effYDomain: [number, number] = plane.yDomain ?? [
      Math.min(baseY[0], anchor[1] - 2),
      Math.max(baseY[1], anchor[1] + 2),
    ];

    const { meshX, meshY, meshZ } = buildPlaneMeshCoords(
      planePoint,
      planeNormal,
      effXDomain,
      effYDomain,
      12,
    );
    traces.push({
      type: "surface",
      x: meshX,
      y: meshY,
      z: meshZ,
      colorscale: [[0, colorPlane], [1, colorPlane]],
      showscale: false,
      opacity: 0.3,
      name: labelPlane,
      showlegend: true,
    });

    if (showProjection) {
      const projX: number[] = [];
      const projY: number[] = [];
      const projZ: number[] = [];
      const nMagSq =
        planeNormal[0] ** 2 + planeNormal[1] ** 2 + planeNormal[2] ** 2 || 1;
      for (let i = 0; i <= 20; i++) {
        const t = tMin + (i / 20) * (tMax - tMin);
        const px = linePoint[0] + t * lineDir[0];
        const py = linePoint[1] + t * lineDir[1];
        const pz = linePoint[2] + t * lineDir[2];
        const w = [px - planePoint[0], py - planePoint[1], pz - planePoint[2]];
        const nDotW =
          planeNormal[0] * w[0] + planeNormal[1] * w[1] + planeNormal[2] * w[2];
        projX.push(px - (nDotW / nMagSq) * planeNormal[0]);
        projY.push(py - (nDotW / nMagSq) * planeNormal[1]);
        projZ.push(pz - (nDotW / nMagSq) * planeNormal[2]);
      }
      traces.push({
        type: "scatter3d",
        mode: "lines",
        x: projX,
        y: projY,
        z: projZ,
        line: { color: colorProjection, width: 4, dash: "dash" },
        name: labelProjection,
        showlegend: true,
      });
    }

    if (inter.type === "point" && inter.intersectionPoint) {
      traces.push({
        type: "scatter3d",
        mode: "markers+text",
        x: [anchor[0]],
        y: [anchor[1]],
        z: [anchor[2]],
        text: ["I = L ∩ Π"],
        textposition: "top center",
        marker: { color: "#e11d48", size: 6 },
        name: `Intersección (${anchor.map((v) => v.toFixed(2)).join(", ")})`,
        showlegend: true,
      });
    }

    if (showPerpendicular) {
      const extent =
        Math.max(
          Math.abs(planeNormal[0]),
          Math.abs(planeNormal[1]),
          Math.abs(planeNormal[2]),
        ) || 1;
      traces.push({
        type: "scatter3d",
        mode: "lines+markers+text",
        x: [anchor[0], anchor[0] + planeNormal[0]],
        y: [anchor[1], anchor[1] + planeNormal[1]],
        z: [anchor[2], anchor[2] + planeNormal[2]],
        text: ["", "n"],
        textposition: "top center",
        line: { color: colorPerpendicular, width: 5 },
        marker: { color: colorPerpendicular, size: 3 },
        name: `Normal n = (${planeNormal.map((v) => v.toFixed(2)).join(", ")})`,
        showlegend: true,
      });
      traces.push({
        type: "cone",
        x: [anchor[0] + planeNormal[0]],
        y: [anchor[1] + planeNormal[1]],
        z: [anchor[2] + planeNormal[2]],
        u: [planeNormal[0] / extent],
        v: [planeNormal[1] / extent],
        w: [planeNormal[2] / extent],
        anchor: "tip",
        sizemode: "absolute",
        sizeref: extent * 0.17,
        colorscale: [[0, colorPerpendicular], [1, colorPerpendicular]],
        showscale: false,
        showlegend: false,
        hoverinfo: "skip",
      });
    }

    this.layout.title = {
      text: `Ángulo recta-plano: ${info.angleDeg.toFixed(1)}°`,
      x: 0.5,
    };
    this.data = traces;
  }

  private renderPointPlaneDistance(node: Extract<PlotlyRenderNode, { type: "pointplanedistance" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    const { point, plane, showPerpendicular = true, showFoot = true,
      colorPoint = "#0284c7", colorPlane = node.color ?? "#6366f1", colorPerpendicular = "#f59e0b",
      labelPoint = "P", labelPlane = "Π", labelFoot = "H" } = node;

    const geometry = resolvePlane(plane);
    if ("error" in geometry) { this.renderError(geometry.error); return; }
    const pointCoords: Vector3 = [getX(point), getY(point), getZ(point)];
    const info = pointPlaneDistance(pointCoords, geometry.point, geometry.normal);

    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;

    const traces: any[] = [];

    // Plano 3D: expandir dominio automáticamente para cubrir siempre el pie H de la perpendicular
    const footPt = info.footOfPerpendicular ?? geometry.point;
    const baseX = plane.xDomain ?? [-5, 5];
    const baseY = plane.yDomain ?? [-5, 5];
    const effXDomain: [number, number] = plane.xDomain ?? [
      Math.min(baseX[0], footPt[0] - 2, geometry.point[0] - 2),
      Math.max(baseX[1], footPt[0] + 2, geometry.point[0] + 2),
    ];
    const effYDomain: [number, number] = plane.yDomain ?? [
      Math.min(baseY[0], footPt[1] - 2, geometry.point[1] - 2),
      Math.max(baseY[1], footPt[1] + 2, geometry.point[1] + 2),
    ];
    const { meshX, meshY, meshZ } = buildPlaneMeshCoords(
      geometry.point,
      geometry.normal,
      effXDomain,
      effYDomain,
      12,
    );
    traces.push({
      type: "surface",
      x: meshX,
      y: meshY,
      z: meshZ,
      colorscale: [[0, colorPlane], [1, colorPlane]],
      showscale: false,
      opacity: 0.48,
      name: labelPlane,
      showlegend: true,
    });

    // Punto P
    traces.push({
      type: "scatter3d", mode: "markers+text",
      x: [pointCoords[0]], y: [pointCoords[1]], z: [pointCoords[2]],
      text: [labelPoint], textposition: "top center",
      marker: { color: colorPoint, size: 8 },
      name: labelPoint,
      showlegend: true,
    });

    // Perpendicular y pie H
    if (showPerpendicular && info.footOfPerpendicular) {
      const foot = info.footOfPerpendicular;
      traces.push({
        type: "scatter3d", mode: showFoot ? "lines+markers+text" : "lines",
        x: [pointCoords[0], foot[0]], y: [pointCoords[1], foot[1]], z: [pointCoords[2], foot[2]],
        text: showFoot ? ["", labelFoot] : undefined, textposition: "top center",
        line: { color: colorPerpendicular, width: 4, dash: "dash" },
        marker: { color: colorPerpendicular, size: 5 },
        name: `Perpendicular (d = ${info.distance.toFixed(3)})`,
        showlegend: true,
      });
    } else if (showFoot && info.footOfPerpendicular) {
      const foot = info.footOfPerpendicular;
      traces.push({
        type: "scatter3d", mode: "markers+text",
        x: [foot[0]], y: [foot[1]], z: [foot[2]],
        text: [labelFoot], textposition: "top center",
        marker: { color: colorPerpendicular, size: 6 },
        name: labelFoot,
        showlegend: true,
      });
    }

    this.layout.title = {
      text: `Distancia punto-plano: ${info.distance.toFixed(4)}`,
      x: 0.5,
    };
    this.data = traces;
  }

  private renderPointLineDistance(node: Extract<PlotlyRenderNode, { type: "pointlinedistance" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    const { point, line, showPerpendicular = true, showFoot = true,
      colorPoint = "#0284c7", colorLine = node.color ?? "#10b981", colorPerpendicular = "#f59e0b",
      labelPoint = "P", labelLine = "L", labelFoot = "H" } = node;

    const pointCoords: Vector3 = [getX(point), getY(point), getZ(point)];
    const info = pointLineDistance(pointCoords, line.point, line.direction);

    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;

    const traces: any[] = [];

    // Recta: garantizar que el intervalo t cubra el pie de la perpendicular H
    const linePoint = line.point ?? [0, 0, 0];
    const lineDir = line.direction;
    const tFoot = Number.isFinite(info.parameter) ? info.parameter : 0;
    const tMin = line.tDomain?.[0] ?? Math.min(-5, tFoot - 2);
    const tMax = line.tDomain?.[1] ?? Math.max(5, tFoot + 2);
    const lineX: number[] = [];
    const lineY: number[] = [];
    const lineZ: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = tMin + (i / 20) * (tMax - tMin);
      lineX.push(linePoint[0] + t * lineDir[0]);
      lineY.push(linePoint[1] + t * lineDir[1]);
      lineZ.push(linePoint[2] + t * lineDir[2]);
    }
    traces.push({
      type: "scatter3d", mode: "lines",
      x: lineX, y: lineY, z: lineZ,
      line: { color: colorLine, width: 4 },
      name: labelLine,
      showlegend: true,
    });

    // Punto
    traces.push({
      type: "scatter3d", mode: "markers+text",
      x: [pointCoords[0]], y: [pointCoords[1]], z: [pointCoords[2]],
      text: [labelPoint], textposition: "top center",
      marker: { color: colorPoint, size: 8 },
      name: labelPoint,
      showlegend: true,
    });

    // Perpendicular
    if (showPerpendicular && info.footOfPerpendicular) {
      const foot = info.footOfPerpendicular;
      traces.push({
        type: "scatter3d", mode: showFoot ? "lines+markers+text" : "lines",
        x: [pointCoords[0], foot[0]], y: [pointCoords[1], foot[1]], z: [pointCoords[2], foot[2]],
        text: showFoot ? ["", labelFoot] : undefined, textposition: "top center",
        line: { color: colorPerpendicular, width: 4, dash: "dash" },
        marker: { color: colorPerpendicular, size: 5 },
        name: `Perpendicular (d = ${info.distance.toFixed(3)})`,
        showlegend: true,
      });
    } else if (showFoot && info.footOfPerpendicular) {
      const foot = info.footOfPerpendicular;
      traces.push({
        type: "scatter3d", mode: "markers+text",
        x: [foot[0]], y: [foot[1]], z: [foot[2]],
        text: [labelFoot], textposition: "top center",
        marker: { color: colorPerpendicular, size: 6 },
        name: labelFoot,
        showlegend: true,
      });
    }

    this.layout.title = {
      text: `Distancia punto-recta: ${info.distance.toFixed(4)}`,
      x: 0.5,
    };
    this.data = traces;
  }

  private renderLinesDistance(node: Extract<PlotlyRenderNode, { type: "linesdistance" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    const { line1, line2, showClosestPoints = true, showCommonPerpendicular = true,
      colorLine1 = "#0284c7", colorLine2 = "#ea580c", colorPerpendicular = "#f59e0b",
      labelLine1 = "L₁", labelLine2 = "L₂" } = node;

    const info: LinesDistanceInfo = linesDistance(line1.point, line1.direction, line2.point, line2.direction);

    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;

    const traces: any[] = [];

    // Recta 1
    const p1 = line1.point ?? [0, 0, 0];
    const v1 = line1.direction;
    const v1Sq = v1[0] * v1[0] + v1[1] * v1[1] + v1[2] * v1[2] || 1;
    const cp1 = info.closestPoints?.onLine1 ?? p1;
    const t1Foot = ((cp1[0] - p1[0]) * v1[0] + (cp1[1] - p1[1]) * v1[1] + (cp1[2] - p1[2]) * v1[2]) / v1Sq;
    const tMin1 = line1.tDomain?.[0] ?? Math.min(-5, t1Foot - 2);
    const tMax1 = line1.tDomain?.[1] ?? Math.max(5, t1Foot + 2);
    const l1X: number[] = [];
    const l1Y: number[] = [];
    const l1Z: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = tMin1 + (i / 20) * (tMax1 - tMin1);
      l1X.push(p1[0] + t * v1[0]);
      l1Y.push(p1[1] + t * v1[1]);
      l1Z.push(p1[2] + t * v1[2]);
    }
    traces.push({
      type: "scatter3d", mode: "lines",
      x: l1X, y: l1Y, z: l1Z,
      line: { color: colorLine1, width: 4 },
      name: labelLine1,
      showlegend: true,
    });

    // Recta 2
    const p2 = line2.point ?? [0, 0, 0];
    const v2 = line2.direction;
    const v2Sq = v2[0] * v2[0] + v2[1] * v2[1] + v2[2] * v2[2] || 1;
    const cp2 = info.closestPoints?.onLine2 ?? p2;
    const t2Foot = ((cp2[0] - p2[0]) * v2[0] + (cp2[1] - p2[1]) * v2[1] + (cp2[2] - p2[2]) * v2[2]) / v2Sq;
    const tMin2 = line2.tDomain?.[0] ?? Math.min(-5, t2Foot - 2);
    const tMax2 = line2.tDomain?.[1] ?? Math.max(5, t2Foot + 2);
    const l2X: number[] = [];
    const l2Y: number[] = [];
    const l2Z: number[] = [];
    for (let i = 0; i <= 20; i++) {
      const t = tMin2 + (i / 20) * (tMax2 - tMin2);
      l2X.push(p2[0] + t * v2[0]);
      l2Y.push(p2[1] + t * v2[1]);
      l2Z.push(p2[2] + t * v2[2]);
    }
    traces.push({
      type: "scatter3d", mode: "lines",
      x: l2X, y: l2Y, z: l2Z,
      line: { color: colorLine2, width: 4 },
      name: labelLine2,
      showlegend: true,
    });

    // Perpendicular común y puntos más cercanos H1, H2 (sin duplicar texto si ambos están activos)
    if (showCommonPerpendicular && info.closestPoints) {
      traces.push({
        type: "scatter3d", mode: showClosestPoints ? "lines+markers+text" : "lines",
        x: [cp1[0], cp2[0]], y: [cp1[1], cp2[1]], z: [cp1[2], cp2[2]],
        text: showClosestPoints ? ["H₁", "H₂"] : undefined, textposition: "top center",
        line: { color: colorPerpendicular, width: 4, dash: "dash" },
        marker: { color: colorPerpendicular, size: 5 },
        name: `Perpendicular común (d = ${info.distance.toFixed(3)})`,
        showlegend: true,
      });
    } else if (showClosestPoints && info.closestPoints) {
      traces.push({
        type: "scatter3d", mode: "markers+text",
        x: [cp1[0], cp2[0]], y: [cp1[1], cp2[1]], z: [cp1[2], cp2[2]],
        text: ["H₁", "H₂"], textposition: "top center",
        marker: { color: colorPerpendicular, size: 6 },
        name: "Puntos más cercanos",
        showlegend: true,
      });
    }

    this.layout.title = {
      text: `Distancia entre rectas: ${info.distance.toFixed(4)}`,
      x: 0.5,
    };
    this.data = traces;
  }

  private renderGradient(node: Extract<PlotlyRenderNode, { type: "gradient" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const [x0, y0] = node.point;
      const scope = node.scope ?? {};
      const xDomain = node.xDomain ?? [x0 - 3, x0 + 3];
      const yDomain = node.yDomain ?? [y0 - 3, y0 + 3];
      const z0 = Number.isFinite(node.functionValue)
        ? (node.functionValue as number)
        : evalScalar2D(node.function, x0, y0, scope);
      const [fx, fy] = node.gradient ?? computeGrad2D(node.function, x0, y0, 1e-5, scope);
      const color = node.color ?? "#e11d48";
      const traces: any[] = [];

      if (node.showSurface !== false) {
        const mesh = sampleSurface(node.function, xDomain, yDomain, 28, 28, scope);
        traces.push({
          type: "surface",
          x: mesh.x,
          y: mesh.y,
          z: mesh.z,
          colorscale: "Viridis",
          showscale: false,
          opacity: 0.72,
          contours: node.showLevelCurves !== false
            ? { z: { show: true, usecolormap: true, project: { z: true } } }
            : undefined,
          name: `f(x, y) = ${node.function}`,
        });
      }

      // Punto de evaluación P0(x0, y0, f(x0, y0))
      traces.push({
        type: "scatter3d",
        mode: "markers+text",
        x: [x0],
        y: [y0],
        z: [z0],
        text: [`P₀(${x0}, ${y0})`],
        textposition: "top center",
        marker: { color: "#0284c7", size: 7 },
        name: "P₀",
        showlegend: true,
      });

      // Vector gradiente ∇f(x0, y0) normalizado en 3D para que no se salga de la caja
      const gradNorm = Math.hypot(fx, fy);
      if (gradNorm > 1e-9) {
        const span = Math.max(0.9, (xDomain[1] - xDomain[0]) * 0.25);
        const dir3d = [fx, fy, fx * fx + fy * fy];
        const norm3d = Math.hypot(dir3d[0], dir3d[1], dir3d[2]) || 1;
        const dx = (dir3d[0] / norm3d) * span;
        const dy = (dir3d[1] / norm3d) * span;
        const dz = (dir3d[2] / norm3d) * span;
        const gx = x0 + dx;
        const gy = y0 + dy;
        const gz = z0 + dz;
        traces.push({
          type: "scatter3d",
          mode: "lines+markers+text",
          x: [x0, gx],
          y: [y0, gy],
          z: [z0, gz],
          text: ["", "∇f"],
          textposition: "top center",
          line: { color, width: 6 },
          marker: { color, size: 3 },
          name: `∇f = (${fx.toFixed(2)}, ${fy.toFixed(2)})`,
          showlegend: true,
        });
        traces.push({
          type: "cone",
          x: [gx],
          y: [gy],
          z: [gz],
          u: [dir3d[0] / norm3d],
          v: [dir3d[1] / norm3d],
          w: [dir3d[2] / norm3d],
          anchor: "tip",
          sizemode: "absolute",
          sizeref: span * 0.22,
          colorscale: [[0, color], [1, color]],
          showscale: false,
          showlegend: false,
          hoverinfo: "skip",
        });
      }

      // Vector dirección u opcional para derivada direccional
      if (node.direction && Math.hypot(node.direction[0], node.direction[1]) > 1e-9) {
        const [uxRaw, uyRaw] = node.direction;
        const uNorm = Math.hypot(uxRaw, uyRaw);
        const ux = uxRaw / uNorm;
        const uy = uyRaw / uNorm;
        const du = fx * ux + fy * uy;
        const uSpan = Math.max(0.8, (xDomain[1] - xDomain[0]) * 0.22);
        const uNorm3d = Math.hypot(ux, uy, du) || 1;
        const uDx = (ux / uNorm3d) * uSpan;
        const uDy = (uy / uNorm3d) * uSpan;
        const uDz = (du / uNorm3d) * uSpan;
        traces.push({
          type: "scatter3d",
          mode: "lines+markers+text",
          x: [x0, x0 + uDx],
          y: [y0, y0 + uDy],
          z: [z0, z0 + uDz],
          text: ["", "u"],
          textposition: "top center",
          line: { color: "#f59e0b", width: 5, dash: "dash" },
          marker: { color: "#f59e0b", size: 4 },
          name: `Dᵤf = ${du.toFixed(3)}`,
          showlegend: true,
        });
      }

      this.layout.scene.aspectmode = "auto";
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = {
        text: `∇f(${x0}, ${y0}) = (${fx.toFixed(3)}, ${fy.toFixed(3)})`,
        x: 0.5,
      };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar gradiente: ${err?.message || String(err)}`);
    }
  }

  private renderTangentPlane(node: Extract<PlotlyRenderNode, { type: "tangentplane" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const [x0, y0] = node.point;
      const scope = node.scope ?? {};
      const xDomain = node.xDomain ?? [x0 - 3, x0 + 3];
      const yDomain = node.yDomain ?? [y0 - 3, y0 + 3];
      const z0 = Number.isFinite(node.functionValue)
        ? (node.functionValue as number)
        : evalScalar2D(node.function, x0, y0, scope);
      const [fx, fy] = node.gradient ?? computeGrad2D(node.function, x0, y0, 1e-5, scope);
      const planeColor = node.color ?? "#f59e0b";

      const surfaceMesh = sampleSurface(node.function, xDomain, yDomain, 28, 28, scope);
      const traces: any[] = [
        {
          type: "surface",
          x: surfaceMesh.x,
          y: surfaceMesh.y,
          z: surfaceMesh.z,
          colorscale: "Viridis",
          showscale: false,
          opacity: 0.72,
          name: `z = ${node.function}`,
        },
      ];

      // Malla del plano tangente z = z0 + fx(x - x0) + fy(y - y0)
      const halfSpanX = Math.max(1, (xDomain[1] - xDomain[0]) * 0.35);
      const halfSpanY = Math.max(1, (yDomain[1] - yDomain[0]) * 0.35);
      const { meshX, meshY, meshZ } = buildPlaneMeshCoords(
        [x0, y0, z0],
        [-fx, -fy, 1],
        [x0 - halfSpanX, x0 + halfSpanX],
        [y0 - halfSpanY, y0 + halfSpanY],
        10,
      );
      traces.push({
        type: "surface",
        x: meshX,
        y: meshY,
        z: meshZ,
        colorscale: [[0, planeColor], [1, planeColor]],
        showscale: false,
        opacity: 0.56,
        name: "Plano tangente",
        showlegend: true,
      });

      // Punto de tangencia P0
      traces.push({
        type: "scatter3d",
        mode: "markers+text",
        x: [x0],
        y: [y0],
        z: [z0],
        text: [`P₀(${x0}, ${y0}, ${z0.toFixed(2)})`],
        textposition: "top center",
        marker: { color: "#e11d48", size: 7 },
        name: "Punto de tangencia P₀",
        showlegend: true,
      });

      // Vector normal n = (-fx, -fy, 1)
      if (node.showNormal !== false) {
        const nNorm = Math.hypot(fx, fy, 1) || 1;
        const nScale = Math.max(1.2, halfSpanX * 0.75) / nNorm;
        const nx = -fx * nScale;
        const ny = -fy * nScale;
        const nz = 1 * nScale;
        traces.push({
          type: "scatter3d",
          mode: "lines+markers+text",
          x: [x0, x0 + nx],
          y: [y0, y0 + ny],
          z: [z0, z0 + nz],
          text: ["", "n"],
          textposition: "top center",
          line: { color: "#0284c7", width: 5 },
          marker: { color: "#0284c7", size: 4 },
          name: `Normal (-fₓ, -fᵧ, 1)`,
          showlegend: true,
        });
      }

      this.layout.scene.aspectmode = "auto";
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = {
        text: `Plano tangente en (${x0}, ${y0})`,
        x: 0.5,
      };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar plano tangente: ${err?.message || String(err)}`);
    }
  }

  private renderPoint3D(node: Extract<PlotlyRenderNode, { type: "point3d" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    const { x, y, z, label = "P", color = "#0284c7", showProjections = true } = node;
    const traces: any[] = [
      {
        type: "scatter3d",
        mode: "markers+text",
        x: [x],
        y: [y],
        z: [z],
        text: [`${label}(${x}, ${y}, ${z})`],
        textposition: "top center",
        marker: { color, size: 8 },
        name: `${label}(${x}, ${y}, ${z})`,
        showlegend: true,
      },
    ];

    if (showProjections) {
      // Proyecciones ortogonales a los planos coordenados y ejes
      traces.push({
        type: "scatter3d",
        mode: "lines+markers",
        x: [x, x, x, 0, NaN, x, 0, NaN, x, x],
        y: [y, y, 0, 0, NaN, y, y, NaN, 0, y],
        z: [z, 0, 0, 0, NaN, 0, 0, NaN, z, z],
        line: { color: "#94a3b8", width: 3, dash: "dash" },
        marker: { color: "#64748b", size: 4 },
        name: "Proyecciones coordenadas",
        showlegend: true,
      });
      // Vector posición desde el origen
      traces.push({
        type: "scatter3d",
        mode: "lines",
        x: [0, x],
        y: [0, y],
        z: [0, z],
        line: { color, width: 3, dash: "dot" },
        name: `Radio vector ‖r‖ = ${Math.hypot(x, y, z).toFixed(3)}`,
        showlegend: true,
      });
    }

    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;
    this.layout.title = {
      text: `Punto 3D: ${label}(${x}, ${y}, ${z})`,
      x: 0.5,
    };
    this.data = traces;
  }

  private renderQuadric3D(node: Extract<PlotlyRenderNode, { type: "quadric3d" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const study = computeQuadric3DStudy(node);
      const surfaceColor = node.color ?? "#6366f1";
      const traces: any[] = [];

      study.meshes.forEach((mesh, index) => {
        traces.push({
          type: "surface",
          x: mesh.x,
          y: mesh.y,
          z: mesh.z,
          colorscale: [[0, surfaceColor], [1, surfaceColor]],
          showscale: false,
          opacity: 0.68,
          name: mesh.name,
          showlegend: index === 0,
        });
      });

      if (node.showTracePlane !== false) {
        traces.push({
          type: "surface",
          x: study.tracePlaneMesh.x,
          y: study.tracePlaneMesh.y,
          z: study.tracePlaneMesh.z,
          colorscale: [[0, "#f59e0b"], [1, "#f59e0b"]],
          showscale: false,
          opacity: 0.24,
          name: study.tracePlaneMesh.name,
          showlegend: true,
        });
      }

      if (node.showTraceCurve !== false) {
        study.traceCurves.forEach((curve, idx) => {
          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: curve.x,
            y: curve.y,
            z: curve.z,
            line: { color: "#e11d48", width: 6 },
            name: curve.name,
            showlegend: idx === 0,
          });
        });
      }

      this.layout.scene.aspectmode = "data";
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = { text: study.title, x: 0.5 };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar cuádrica 3D: ${err?.message || String(err)}`);
    }
  }

  private renderCoord3D(node: Extract<PlotlyRenderNode, { type: "coord3d" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const study = computeCoord3DStudy(node);
      const [x, y, z] = study.cartesian;
      const pointColor = node.color ?? "#0284c7";
      const traces: any[] = [];

      if (node.showSurfaces !== false) {
        const surfColors = ["#6366f1", "#10b981"];
        study.constantSurfaces.forEach((surf, idx) => {
          const col = surfColors[idx % surfColors.length]!;
          traces.push({
            type: "surface",
            x: surf.x,
            y: surf.y,
            z: surf.z,
            colorscale: [[0, col], [1, col]],
            showscale: false,
            opacity: idx === 0 ? 0.25 : 0.2,
            name: surf.name,
            showlegend: true,
          });
        });
      }

      if (node.showProjections !== false) {
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: [0, x, x, NaN, 0, x],
          y: [0, y, y, NaN, 0, y],
          z: [0, 0, z, NaN, 0, z],
          line: { color: "#64748b", width: 3, dash: "dash" },
          name: "Proyecciones (r, ρ, z)",
          showlegend: true,
        });
      }

      traces.push({
        type: "scatter3d",
        mode: "markers+text",
        x: [x],
        y: [y],
        z: [z],
        text: [`P(${x}, ${y}, ${z})`],
        textposition: "bottom center",
        marker: { color: pointColor, size: 8 },
        name: `Punto P`,
        showlegend: true,
      });

      if (node.showBasis !== false) {
        const basisLen = Math.max(0.8, study.spherical.rho * 0.35);
        for (const bv of study.basisVectors) {
          const bx = x + bv.vec[0] * basisLen;
          const by = y + bv.vec[1] * basisLen;
          const bz = z + bv.vec[2] * basisLen;
          traces.push({
            type: "scatter3d",
            mode: "lines+text",
            x: [x, bx],
            y: [y, by],
            z: [z, bz],
            text: ["", bv.label],
            textposition: "top center",
            line: { color: bv.color, width: 5 },
            name: bv.label,
            showlegend: true,
          });
          traces.push({
            type: "cone",
            x: [bx],
            y: [by],
            z: [bz],
            u: [bv.vec[0]],
            v: [bv.vec[1]],
            w: [bv.vec[2]],
            anchor: "tip",
            sizemode: "absolute",
            sizeref: basisLen * 0.24,
            colorscale: [[0, bv.color], [1, bv.color]],
            showscale: false,
            showlegend: false,
            hoverinfo: "skip",
          });
        }
      }

      this.layout.scene.aspectmode = "data";
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = {
        text: study.system === "cylindrical" ? "Coordenadas Cilíndricas" : "Coordenadas Esféricas",
        x: 0.5,
      };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar coordenadas 3D: ${err?.message || String(err)}`);
    }
  }

  private renderLimit2D(node: Extract<PlotlyRenderNode, { type: "limit2d" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const [x0, y0] = node.point;
      const radius = node.radius ?? 2;
      const scope = node.scope ?? {};
      const study = computeLimit2DStudy({
        functionExpr: node.function,
        point: node.point,
        slopes: node.slopes,
        parabolas: node.parabolas,
        radius,
        scope,
      });
      const traces: any[] = [];

      if (node.showSurface !== false) {
        const mesh = sampleSurface(
          node.function,
          [x0 - radius, x0 + radius],
          [y0 - radius, y0 + radius],
          32,
          32,
          scope,
        );
        // Recortar picos extremos cerca de singularidades para mantener la superficie legible
        const clampedZ = mesh.z.map((row) =>
          row.map((val) => (!Number.isFinite(val) || Math.abs(val) > 12 ? Number.NaN : val)),
        );
        traces.push({
          type: "surface",
          x: mesh.x,
          y: mesh.y,
          z: clampedZ,
          colorscale: "Viridis",
          showscale: false,
          opacity: 0.62,
          name: `f(x, y) = ${node.function}`,
          showlegend: false,
        });
      }

      if (node.showPaths !== false) {
        for (const p of study.paths) {
          if (p.x.length < 2) continue;
          const limTxt = Number.isFinite(p.limitValue) ? p.limitValue.toFixed(2) : "?";
          const shortLabel =
            p.kind === "line" ? `m=${p.paramValue}` : `k=${p.paramValue}`;
          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: p.x,
            y: p.y,
            z: p.z.map((v) => Math.max(-12, Math.min(12, v))),
            line: { color: p.color, width: 5, dash: p.kind === "parabola" ? "dash" : "solid" },
            name: `${shortLabel} (≈${limTxt})`,
            showlegend: true,
          });
        }
      }

      if (study.existsNumerically && study.estimatedLimit !== null) {
        traces.push({
          type: "scatter3d",
          mode: "markers+text",
          x: [x0],
          y: [y0],
          z: [study.estimatedLimit],
          text: [`L ≈ ${study.estimatedLimit.toFixed(3)}`],
          textposition: "top center",
          marker: { color: "#10b981", size: 8, symbol: "circle-open" },
          name: "Límite candidato",
          showlegend: true,
        });
      }

      this.layout.scene.aspectmode = "auto";
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = { text: study.statusBadge, x: 0.5 };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar límite multivariable: ${err?.message || String(err)}`);
    }
  }

  private renderHessian3D(node: Extract<PlotlyRenderNode, { type: "hessian3d" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const [x0, y0] = node.point;
      const scope = node.scope ?? {};
      const xDomain = node.xDomain ?? [x0 - 3, x0 + 3];
      const yDomain = node.yDomain ?? [y0 - 3, y0 + 3];
      const study = computeHessian3DStudy({
        functionExpr: node.function,
        point: node.point,
        scope,
      });

      const surfaceMesh = sampleSurface(node.function, xDomain, yDomain, 30, 30, scope);
      const traces: any[] = [
        {
          type: "surface",
          x: surfaceMesh.x,
          y: surfaceMesh.y,
          z: surfaceMesh.z,
          colorscale: "Viridis",
          showscale: false,
          opacity: 0.72,
          contours:
            node.showContours !== false
              ? { z: { show: true, usecolormap: true, project: { z: true } } }
              : undefined,
          name: `z = ${node.function}`,
          showlegend: false,
        },
      ];

      if (node.showTaylor !== false) {
        const spanX = Math.max(0.8, (xDomain[1] - xDomain[0]) * 0.28);
        const spanY = Math.max(0.8, (yDomain[1] - yDomain[0]) * 0.28);
        const nT = 14;
        const tx: number[][] = [];
        const ty: number[][] = [];
        const tz: number[][] = [];
        for (let i = 0; i <= nT; i++) {
          const yVal = y0 - spanY + (i / nT) * (2 * spanY);
          const rx: number[] = [];
          const ry: number[] = [];
          const rz: number[] = [];
          for (let j = 0; j <= nT; j++) {
            const xVal = x0 - spanX + (j / nT) * (2 * spanX);
            rx.push(xVal);
            ry.push(yVal);
            rz.push(study.evalTaylor2(xVal, yVal));
          }
          tx.push(rx);
          ty.push(ry);
          tz.push(rz);
        }
        const tColor = node.color ?? "#f59e0b";
        traces.push({
          type: "surface",
          x: tx,
          y: ty,
          z: tz,
          colorscale: [[0, tColor], [1, tColor]],
          showscale: false,
          opacity: 0.52,
          name: "Taylor 2.º orden T₂(x, y)",
          showlegend: true,
        });
      }

      const ptColor =
        study.classification === "local-min"
          ? "#10b981"
          : study.classification === "local-max"
            ? "#e11d48"
            : study.classification === "saddle"
              ? "#f59e0b"
              : "#0284c7";
      traces.push({
        type: "scatter3d",
        mode: "markers+text",
        x: [x0],
        y: [y0],
        z: [study.z0],
        text: [`P₀(${x0}, ${y0})`],
        textposition: "top center",
        marker: { color: ptColor, size: 8 },
        name: study.classificationLabel,
        showlegend: true,
      });

      this.layout.scene.aspectmode = "auto";
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = { text: study.classificationLabel, x: 0.5 };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar Hessiana 3D: ${err?.message || String(err)}`);
    }
  }

  private renderLagrange(node: Extract<PlotlyRenderNode, { type: "lagrange" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const scope = node.scope ?? {};
      const xDomain = node.xDomain ?? [-3, 3];
      const yDomain = node.yDomain ?? [-3, 3];
      const study = computeLagrangeStudy({
        objectiveExpr: node.objective,
        constraintExpr: node.constraint,
        constraintValue: node.constraintValue,
        xDomain,
        yDomain,
        scope,
      });
      const traces: any[] = [];

      if (node.showSurface !== false) {
        const mesh = sampleSurface(node.objective, xDomain, yDomain, 28, 28, scope);
        traces.push({
          type: "surface",
          x: mesh.x,
          y: mesh.y,
          z: mesh.z,
          colorscale: "Viridis",
          showscale: false,
          opacity: 0.68,
          contours: { z: { show: true, usecolormap: true, project: { z: true } } },
          name: `f(x, y) = ${node.objective}`,
          showlegend: false,
        });
      }

      if (study.constraintSegments.length > 0) {
        const curveColor = node.color ?? "#e11d48";
        const cx: number[] = [];
        const cy: number[] = [];
        const cz: number[] = [];
        study.constraintSegments.forEach((seg, idx) => {
          if (idx > 0) {
            cx.push(Number.NaN);
            cy.push(Number.NaN);
            cz.push(Number.NaN);
          }
          for (const p of seg) {
            cx.push(p[0]);
            cy.push(p[1]);
            cz.push(p[2]);
          }
        });
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: cx,
          y: cy,
          z: cz,
          line: { color: curveColor, width: 6 },
          name: `Restricción ${node.constraint} = ${node.constraintValue}`,
          showlegend: true,
        });
      }

      const addExtremum = (
        pt: typeof study.maxPoint,
        tag: string,
        markerColor: string,
        textPos: "top center" | "bottom center",
        showGradLegend: boolean,
      ) => {
        if (!pt) return;
        traces.push({
          type: "scatter3d",
          mode: "markers+text",
          x: [pt.x],
          y: [pt.y],
          z: [pt.fVal],
          text: [`${tag} (${pt.fVal.toFixed(2)})`],
          textposition: textPos,
          marker: { color: markerColor, size: 8 },
          name: `${tag} (${pt.fVal.toFixed(2)})`,
          showlegend: true,
        });
        if (node.showGradients !== false) {
          const span = Math.max(0.6, (xDomain[1] - xDomain[0]) * 0.16);
          const fNorm = Math.hypot(pt.gradF[0], pt.gradF[1]) || 1;
          const gNorm = Math.hypot(pt.gradG[0], pt.gradG[1]) || 1;
          const fxu = pt.gradF[0] / fNorm;
          const fyu = pt.gradF[1] / fNorm;
          const gxu = pt.gradG[0] / gNorm;
          const gyu = pt.gradG[1] / gNorm;
          const fTipX = pt.x + fxu * span;
          const fTipY = pt.y + fyu * span;
          const gTipX = pt.x + gxu * span * 0.85;
          const gTipY = pt.y + gyu * span * 0.85;

          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: [pt.x, fTipX],
            y: [pt.y, fTipY],
            z: [pt.fVal, pt.fVal],
            line: { color: "#0284c7", width: 5 },
            name: "∇f",
            showlegend: showGradLegend,
          });
          traces.push({
            type: "cone",
            x: [fTipX],
            y: [fTipY],
            z: [pt.fVal],
            u: [fxu],
            v: [fyu],
            w: [0],
            anchor: "tip",
            sizemode: "absolute",
            sizeref: span * 0.24,
            colorscale: [[0, "#0284c7"], [1, "#0284c7"]],
            showscale: false,
            showlegend: false,
            hoverinfo: "skip",
          });
          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: [pt.x, gTipX],
            y: [pt.y, gTipY],
            z: [pt.fVal, pt.fVal],
            line: { color: "#f59e0b", width: 4, dash: "dash" },
            name: "∇g",
            showlegend: showGradLegend,
          });
          traces.push({
            type: "cone",
            x: [gTipX],
            y: [gTipY],
            z: [pt.fVal],
            u: [gxu],
            v: [gyu],
            w: [0],
            anchor: "tip",
            sizemode: "absolute",
            sizeref: span * 0.2,
            colorscale: [[0, "#f59e0b"], [1, "#f59e0b"]],
            showscale: false,
            showlegend: false,
            hoverinfo: "skip",
          });
        }
      };

      addExtremum(study.maxPoint, "Máx", "#10b981", "top center", true);
      addExtremum(study.minPoint, "Mín", "#0284c7", "bottom center", !study.maxPoint);

      this.layout.scene.aspectmode = "auto";
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = {
        text: `Lagrange: ${node.objective} s.a. ${node.constraint} = ${node.constraintValue}`,
        x: 0.5,
      };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar Lagrange: ${err?.message || String(err)}`);
    }
  }

  private renderDoubleIntegral3D(node: Extract<PlotlyRenderNode, { type: "doubleintegral3d" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const scope = node.scope ?? {};
      const study = computeDoubleIntegral3DStudy({
        functionExpr: node.function,
        regionType: node.regionType,
        xDomain: node.xDomain,
        yDomain: node.yDomain,
        yLower: node.yLower,
        yUpper: node.yUpper,
        rDomain: node.rDomain,
        thetaDomain: node.thetaDomain,
        nx: node.nx,
        ny: node.ny,
        scope,
      });
      const traces: any[] = [];

      if (node.showSurface !== false) {
        traces.push({
          type: "surface",
          x: study.surfaceMesh.x,
          y: study.surfaceMesh.y,
          z: study.surfaceMesh.z,
          colorscale: "Viridis",
          showscale: false,
          opacity: 0.52,
          name: `z = ${node.function}`,
          showlegend: false,
        });
      }

      if (node.showPrisms !== false && study.prisms.length > 0) {
        const buildPrismBatch = (
          prisms: typeof study.prisms,
          color: string,
          wireColor: string,
          name: string,
        ) => {
          if (prisms.length === 0) return;
          const vx: number[] = [];
          const vy: number[] = [];
          const vz: number[] = [];
          const ii: number[] = [];
          const jj: number[] = [];
          const kk: number[] = [];
          const wireX: number[] = [];
          const wireY: number[] = [];
          const wireZ: number[] = [];

          for (const p of prisms) {
            const base = vx.length;
            const c = p.corners;
            const z0 = 0;
            const z1 = p.zTop;
            // 4 bottom vertices (0..3), 4 top vertices (4..7)
            for (let k = 0; k < 4; k++) {
              vx.push(c[k]![0]);
              vy.push(c[k]![1]);
              vz.push(z0);
            }
            for (let k = 0; k < 4; k++) {
              vx.push(c[k]![0]);
              vy.push(c[k]![1]);
              vz.push(z1);
            }
            const tris: Array<[number, number, number]> = [
              [4, 5, 6], [4, 6, 7], // top
              [0, 1, 5], [0, 5, 4], // side 0
              [1, 2, 6], [1, 6, 5], // side 1
              [2, 3, 7], [2, 7, 6], // side 2
              [3, 0, 4], [3, 4, 7], // side 3
            ];
            for (const [a, b, d] of tris) {
              ii.push(base + a);
              jj.push(base + b);
              kk.push(base + d);
            }
            for (let k = 0; k <= 4; k++) {
              const pt = c[k % 4]!;
              wireX.push(pt[0]);
              wireY.push(pt[1]);
              wireZ.push(z1);
            }
            wireX.push(Number.NaN);
            wireY.push(Number.NaN);
            wireZ.push(Number.NaN);
          }

          traces.push({
            type: "mesh3d",
            x: vx,
            y: vy,
            z: vz,
            i: ii,
            j: jj,
            k: kk,
            color,
            opacity: 0.48,
            flatshading: true,
            name,
            showlegend: true,
          });
          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: wireX,
            y: wireY,
            z: wireZ,
            line: { color: wireColor, width: 2.5 },
            showlegend: false,
            hoverinfo: "skip",
          });
        };

        const posPrisms = study.prisms.filter((p) => p.zTop >= 0);
        const negPrisms = study.prisms.filter((p) => p.zTop < 0);
        buildPrismBatch(posPrisms, node.color ?? "#38bdf8", "#0369a1", "Prismas positivos (+V)");
        buildPrismBatch(negPrisms, "#f43f5e", "#9f1239", "Prismas negativos (−V)");
      }

      if (node.showBase !== false && study.baseBoundary.length > 1) {
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: study.baseBoundary.map((p) => p[0]),
          y: study.baseBoundary.map((p) => p[1]),
          z: study.baseBoundary.map(() => 0),
          line: { color: "#0f172a", width: 4 },
          name: "Frontera región R (z=0)",
          showlegend: true,
        });
      }

      this.layout.scene.aspectmode = "auto";
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = { text: `∬ f dA ≈ ${study.integralValue.toFixed(3)}`, x: 0.5 };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar integral doble 3D: ${err?.message || String(err)}`);
    }
  }

  private renderJacobian2D(node: Extract<PlotlyRenderNode, { type: "jacobian2d" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const study = computeJacobian2DStudy({
        xExpr: node.xExpr,
        yExpr: node.yExpr,
        uDomain: node.uDomain,
        vDomain: node.vDomain,
        point: node.point,
        gridLines: node.gridLines,
        scope: node.scope ?? {},
      });
      const traces: any[] = [];
      const mainColor = node.color ?? "#4f46e5";

      const batchCurves = (curves: typeof study.sourceCurves) => {
        const bx: number[] = [];
        const by: number[] = [];
        curves.forEach((c, idx) => {
          if (idx > 0) {
            bx.push(Number.NaN);
            by.push(Number.NaN);
          }
          bx.push(...c.x);
          by.push(...c.y);
        });
        return { x: bx, y: by };
      };

      if (node.showSourceGrid !== false) {
        const src = batchCurves(study.sourceCurves);
        traces.push({
          type: "scatter",
          mode: "lines",
          x: src.x,
          y: src.y,
          line: { color: "#94a3b8", width: 1.5, dash: "dot" },
          name: "Malla origen (u, v)",
          showlegend: true,
        });
      }

      const img = batchCurves(study.imageCurves);
      traces.push({
        type: "scatter",
        mode: "lines",
        x: img.x,
        y: img.y,
        line: { color: mainColor, width: 2 },
        name: "Malla transformada T(u, v)",
        showlegend: true,
      });

      if (node.showJacobianCell !== false) {
        traces.push({
          type: "scatter",
          mode: "lines",
          fill: "toself",
          fillcolor: "rgba(245, 158, 11, 0.34)",
          x: study.imageCell.map((p) => p[0]),
          y: study.imageCell.map((p) => p[1]),
          line: { color: "#d97706", width: 2.5 },
          name: `Celda |J| ≈ ${study.absDetAtPoint.toFixed(2)}`,
          showlegend: true,
        });
        const [x0, y0] = study.imagePoint;
        traces.push({
          type: "scatter",
          mode: "lines+markers",
          x: [x0, x0 + study.tu[0]],
          y: [y0, y0 + study.tu[1]],
          line: { color: "#e11d48", width: 3 },
          marker: { color: "#e11d48", size: 6 },
          name: "T_u",
          showlegend: true,
        });
        traces.push({
          type: "scatter",
          mode: "lines+markers",
          x: [x0, x0 + study.tv[0]],
          y: [y0, y0 + study.tv[1]],
          line: { color: "#10b981", width: 3 },
          marker: { color: "#10b981", size: 6 },
          name: "T_v",
          showlegend: true,
        });
      }

      this.layout.xaxis = { title: "x / u", zeroline: true, showgrid: true };
      this.layout.yaxis = { title: "y / v", zeroline: true, showgrid: true, scaleanchor: "x", scaleratio: 1 };
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = { text: `Jacobiano |J| ≈ ${study.absDetAtPoint.toFixed(3)}`, x: 0.5 };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar Jacobiano 2D: ${err?.message || String(err)}`);
    }
  }

  private renderLineIntegral(node: Extract<PlotlyRenderNode, { type: "lineintegral" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const study = computeLineIntegralStudy({
        fieldP: node.fieldP,
        fieldQ: node.fieldQ,
        scalarExpr: node.scalarExpr,
        xExpr: node.xExpr,
        yExpr: node.yExpr,
        tDomain: node.tDomain,
        closed: node.closed,
        scope: node.scope ?? {},
      });
      const traces: any[] = [];
      const curveColor = node.color ?? "#e11d48";

      if (study.isClosed && node.showCurlMap !== false && study.curlGrid) {
        traces.push({
          type: "heatmap",
          x: study.curlGrid.x,
          y: study.curlGrid.y,
          z: study.curlGrid.z,
          colorscale: "RdBu",
          opacity: 0.42,
          showscale: false,
          hovertemplate: "x: %{x:.2f}<br>y: %{y:.2f}<br>rot F: %{z:.2f}<extra></extra>",
          name: "Rotacional (Q_x − P_y)",
          showlegend: false,
        });
      }

      if (node.showField !== false && study.fieldArrows.length > 0) {
        const ax: number[] = [];
        const ay: number[] = [];
        for (const a of study.fieldArrows) {
          const x1 = a.x + a.dx;
          const y1 = a.y + a.dy;
          const head = 0.28;
          const leftX = x1 - head * (a.dx + 0.5 * a.dy);
          const leftY = y1 - head * (a.dy - 0.5 * a.dx);
          const rightX = x1 - head * (a.dx - 0.5 * a.dy);
          const rightY = y1 - head * (a.dy + 0.5 * a.dx);
          ax.push(a.x, x1, Number.NaN, leftX, x1, rightX, Number.NaN);
          ay.push(a.y, y1, Number.NaN, leftY, y1, rightY, Number.NaN);
        }
        traces.push({
          type: "scatter",
          mode: "lines",
          x: ax,
          y: ay,
          line: { color: "#64748b", width: 1.5 },
          name: "Campo F(x, y)",
          showlegend: true,
          hoverinfo: "skip",
        });
      }

      // Oriented curve C
      traces.push({
        type: "scatter",
        mode: "lines",
        x: study.curveX,
        y: study.curveY,
        line: { color: curveColor, width: 4 },
        name: study.isClosed ? "Frontera cerrada ∂D" : "Trayectoria C",
        showlegend: true,
      });

      // Orientation arrows along C (scaled proportionally to curve bounding span)
      const nPts = study.curveX.length;
      if (nPts > 12) {
        const xSpan = Math.max(...study.curveX) - Math.min(...study.curveX);
        const ySpan = Math.max(...study.curveY) - Math.min(...study.curveY);
        const curveSpan = Math.max(xSpan, ySpan, 1);
        const s = Math.max(0.06, curveSpan * 0.045);
        const ox: number[] = [];
        const oy: number[] = [];
        const idxs = [Math.floor(nPts * 0.2), Math.floor(nPts * 0.45), Math.floor(nPts * 0.7), Math.floor(nPts * 0.92)];
        for (const idx of idxs) {
          const p0x = study.curveX[idx - 1]!;
          const p0y = study.curveY[idx - 1]!;
          const p1x = study.curveX[idx]!;
          const p1y = study.curveY[idx]!;
          const dx = p1x - p0x;
          const dy = p1y - p0y;
          const len = Math.hypot(dx, dy) || 1;
          const ux = (dx / len) * s;
          const uy = (dy / len) * s;
          ox.push(p1x - ux - 0.5 * uy, p1x, p1x - ux + 0.5 * uy, Number.NaN);
          oy.push(p1y - uy + 0.5 * ux, p1y, p1y - uy - 0.5 * ux, Number.NaN);
        }
        traces.push({
          type: "scatter",
          mode: "lines",
          x: ox,
          y: oy,
          line: { color: "#0f172a", width: 3 },
          name: "Orientación dr",
          showlegend: true,
          hoverinfo: "skip",
        });
      }

      if (nPts > 0) {
        traces.push({
          type: "scatter",
          mode: "markers",
          x: [study.curveX[0]!],
          y: [study.curveY[0]!],
          marker: { color: "#10b981", size: 9, line: { color: "#ffffff", width: 1.5 } },
          name: "Inicio r(t₀)",
          showlegend: true,
        });
      }

      this.layout.xaxis = { title: "x", zeroline: true, showgrid: true };
      this.layout.yaxis = { title: "y", zeroline: true, showgrid: true, scaleanchor: "x", scaleratio: 1 };
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = { text: `W ≈ ${study.workIntegral.toFixed(3)}`, x: 0.5 };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar integral de línea: ${err?.message || String(err)}`);
    }
  }

  private renderParametricSurface(node: Extract<PlotlyRenderNode, { type: "parametricsurface" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const study = computeParametricSurfaceStudy({
        xExpr: node.xExpr,
        yExpr: node.yExpr,
        zExpr: node.zExpr,
        uDomain: node.uDomain,
        vDomain: node.vDomain,
        point: node.point,
        field: node.field,
        orientation: node.orientation,
        scope: node.scope ?? {},
      });
      const traces: any[] = [
        {
          type: "surface",
          x: study.mesh.x,
          y: study.mesh.y,
          z: study.mesh.z,
          colorscale: "Viridis",
          showscale: false,
          opacity: 0.72,
          name: "Superficie r(u, v)",
          showlegend: false,
        },
      ];

      if (node.showGridCurves !== false) {
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: study.uCurve.x,
          y: study.uCurve.y,
          z: study.uCurve.z,
          line: { color: "#f59e0b", width: 5 },
          name: "Curva u = u₀",
          showlegend: true,
        });
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: study.vCurve.x,
          y: study.vCurve.y,
          z: study.vCurve.z,
          line: { color: "#0284c7", width: 5 },
          name: "Curva v = v₀",
          showlegend: true,
        });
      }

      const [px, py, pz] = study.point3D;
      traces.push({
        type: "scatter3d",
        mode: "markers+text",
        x: [px],
        y: [py],
        z: [pz],
        text: ["P₀"],
        textposition: "bottom center",
        marker: { color: "#e11d48", size: 7 },
        name: "r(u₀, v₀)",
        showlegend: true,
      });

      const flatX = study.mesh.x.flat().filter(Number.isFinite);
      const flatY = study.mesh.y.flat().filter(Number.isFinite);
      const flatZ = study.mesh.z.flat().filter(Number.isFinite);
      const surfDiag = Math.max(
        1,
        Math.hypot(
          Math.max(...flatX, 0) - Math.min(...flatX, 0),
          Math.max(...flatY, 0) - Math.min(...flatY, 0),
          Math.max(...flatZ, 0) - Math.min(...flatZ, 0),
        ),
      );

      if (node.showNormal !== false) {
        const nLen = surfDiag * 0.16;
        const [nx, ny, nz] = study.unitNormal;
        const tipX = px + nx * nLen;
        const tipY = py + ny * nLen;
        const tipZ = pz + nz * nLen;
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: [px, tipX],
          y: [py, tipY],
          z: [pz, tipZ],
          line: { color: "#10b981", width: 6 },
          name: "Normal n",
          showlegend: true,
        });
        traces.push({
          type: "cone",
          x: [tipX],
          y: [tipY],
          z: [tipZ],
          u: [nx],
          v: [ny],
          w: [nz],
          anchor: "tip",
          sizemode: "absolute",
          sizeref: nLen * 0.28,
          colorscale: [[0, "#10b981"], [1, "#10b981"]],
          showscale: false,
          showlegend: false,
          hoverinfo: "skip",
        });
      }

      if (node.showField !== false && study.fieldSamples.length > 0) {
        const fx: number[] = [];
        const fy: number[] = [];
        const fz: number[] = [];
        const cx: number[] = [];
        const cy: number[] = [];
        const cz: number[] = [];
        const cu: number[] = [];
        const cv: number[] = [];
        const cw: number[] = [];
        const len = surfDiag * 0.12;
        for (const s of study.fieldSamples) {
          const m = Math.hypot(s.vec[0], s.vec[1], s.vec[2]) || 1;
          const ux = s.vec[0] / m;
          const uy = s.vec[1] / m;
          const uz = s.vec[2] / m;
          const tx = s.pos[0] + ux * len;
          const ty = s.pos[1] + uy * len;
          const tz = s.pos[2] + uz * len;
          fx.push(s.pos[0], tx, Number.NaN);
          fy.push(s.pos[1], ty, Number.NaN);
          fz.push(s.pos[2], tz, Number.NaN);
          cx.push(tx);
          cy.push(ty);
          cz.push(tz);
          cu.push(ux);
          cv.push(uy);
          cw.push(uz);
        }
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: fx,
          y: fy,
          z: fz,
          line: { color: "#e11d48", width: 3 },
          name: "Campo F",
          showlegend: true,
        });
        traces.push({
          type: "cone",
          x: cx,
          y: cy,
          z: cz,
          u: cu,
          v: cv,
          w: cw,
          anchor: "tip",
          sizemode: "absolute",
          sizeref: len * 0.28,
          colorscale: [[0, "#e11d48"], [1, "#e11d48"]],
          showscale: false,
          showlegend: false,
          hoverinfo: "skip",
        });
      }

      this.layout.scene.aspectmode = "data";
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = { text: `Área(S) ≈ ${study.surfaceArea.toFixed(3)}`, x: 0.5 };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar superficie parametrizada: ${err?.message || String(err)}`);
    }
  }

  private renderVectorTheorem3D(node: Extract<PlotlyRenderNode, { type: "vectortheorem3d" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    try {
      const study = computeVectorTheorem3DStudy({
        theorem: node.theorem,
        shape: node.shape,
        radius: node.radius,
        height: node.height,
        field: node.field,
        scope: node.scope ?? {},
      });
      const traces: any[] = [];
      const surfColor = node.color ?? (study.theorem === "gauss" ? "#6366f1" : "#0284c7");

      study.meshes.forEach((mesh, idx) => {
        traces.push({
          type: "surface",
          x: mesh.x,
          y: mesh.y,
          z: mesh.z,
          colorscale: [[0, surfColor], [1, surfColor]],
          showscale: false,
          opacity: study.theorem === "gauss" ? 0.36 : 0.58,
          name: study.theorem === "gauss" ? `Frontera ∂E (${study.shape})` : `Superficie S (${study.shape})`,
          showlegend: idx === 0,
        });
      });

      if (node.showBoundary !== false && study.boundaryCurve) {
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: study.boundaryCurve.x,
          y: study.boundaryCurve.y,
          z: study.boundaryCurve.z,
          line: { color: "#e11d48", width: 6 },
          name: "Frontera orientada ∂S",
          showlegend: true,
        });
        // Add 4 orientation cones along ∂S
        const nB = study.boundaryCurve.x.length;
        const bx: number[] = [];
        const by: number[] = [];
        const bz: number[] = [];
        const bu: number[] = [];
        const bv: number[] = [];
        const bw: number[] = [];
        for (const frac of [0.12, 0.37, 0.62, 0.87]) {
          const i = Math.max(1, Math.min(nB - 1, Math.floor(nB * frac)));
          const dx = study.boundaryCurve.x[i]! - study.boundaryCurve.x[i - 1]!;
          const dy = study.boundaryCurve.y[i]! - study.boundaryCurve.y[i - 1]!;
          const dz = study.boundaryCurve.z[i]! - study.boundaryCurve.z[i - 1]!;
          const m = Math.hypot(dx, dy, dz) || 1;
          bx.push(study.boundaryCurve.x[i]!);
          by.push(study.boundaryCurve.y[i]!);
          bz.push(study.boundaryCurve.z[i]!);
          bu.push(dx / m);
          bv.push(dy / m);
          bw.push(dz / m);
        }
        traces.push({
          type: "cone",
          x: bx,
          y: by,
          z: bz,
          u: bu,
          v: bv,
          w: bw,
          anchor: "tip",
          sizemode: "absolute",
          sizeref: Math.max(0.15, (node.radius ?? 2) * 0.12),
          colorscale: [[0, "#e11d48"], [1, "#e11d48"]],
          showscale: false,
          showlegend: false,
          hoverinfo: "skip",
        });
      }

      const addVectorBatch = (
        samples: Array<{ pos: Vector3; dir: Vector3 }>,
        color: string,
        name: string,
        len: number,
      ) => {
        if (samples.length === 0) return;
        const lx: number[] = [];
        const ly: number[] = [];
        const lz: number[] = [];
        const cx: number[] = [];
        const cy: number[] = [];
        const cz: number[] = [];
        const cu: number[] = [];
        const cv: number[] = [];
        const cw: number[] = [];
        for (const s of samples) {
          const m = Math.hypot(s.dir[0], s.dir[1], s.dir[2]) || 1;
          const ux = s.dir[0] / m;
          const uy = s.dir[1] / m;
          const uz = s.dir[2] / m;
          const tx = s.pos[0] + ux * len;
          const ty = s.pos[1] + uy * len;
          const tz = s.pos[2] + uz * len;
          lx.push(s.pos[0], tx, Number.NaN);
          ly.push(s.pos[1], ty, Number.NaN);
          lz.push(s.pos[2], tz, Number.NaN);
          cx.push(tx);
          cy.push(ty);
          cz.push(tz);
          cu.push(ux);
          cv.push(uy);
          cw.push(uz);
        }
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: lx,
          y: ly,
          z: lz,
          line: { color, width: 4 },
          name,
          showlegend: true,
        });
        traces.push({
          type: "cone",
          x: cx,
          y: cy,
          z: cz,
          u: cu,
          v: cv,
          w: cw,
          anchor: "tip",
          sizemode: "absolute",
          sizeref: len * 0.28,
          colorscale: [[0, color], [1, color]],
          showscale: false,
          showlegend: false,
          hoverinfo: "skip",
        });
      };

      const scaleRef = Math.max(0.5, node.radius ?? 2, (node.height ?? 2) * 0.5);
      if (node.showNormals !== false) {
        addVectorBatch(study.normalSamples, "#10b981", "Normales exteriores n", scaleRef * 0.28);
      }
      if (node.showField !== false) {
        addVectorBatch(
          study.fieldSamples.map((s) => ({ pos: s.pos, dir: s.vec })),
          "#f59e0b",
          "Campo F",
          scaleRef * 0.3,
        );
      }

      this.layout.scene.aspectmode = "data";
      this.layout.uirevision = node.id;
      this.layout.showlegend = true;
      this.layout.title = {
        text: study.theorem === "gauss" ? "Teorema de Gauss" : "Teorema de Stokes",
        x: 0.5,
      };
      this.data = traces;
    } catch (err: any) {
      this.renderError(`Error al renderizar teorema vectorial: ${err?.message || String(err)}`);
    }
  }

  private renderConic(node: Extract<PlotlyRenderNode, { type: "conic" }>): void {
    if (node.error) { this.renderError(node.error); return; }
    const { 
      conicType = "ellipse", mode = "center-radius",
      xDomain = [-5, 5], yDomain = [-5, 5],
      showFocus = true, showDirectrix = true, showCenter = true,
      showVertices = true, showAxes = true, showAsymptotes = true, showDirectrices = true,
      color = "#6366f1", colorFocus = "#10b981", colorDirectrix = "#f59e0b",
      colorCenter = "#10b981", colorVertices = "#f59e0b", colorAxes = "#6366f1",
      colorAsymptotes = "#ec4899",
      opacity = 0.3, labelFocus = "F", labelDirectrix = "D", labelCenter = "C",
      labelVertices = "V", label = "Cónica" } = node;

    let info: ConicInfo;
    try {
      info = identifyConicFromMode(mode, node);
    } catch (error) {
      this.renderError(error instanceof Error ? error.message : String(error));
      return;
    }
    if (!info.isValid) { this.renderError(info.explanation); return; }
    const colorDirectrices = node.colorDirectrix ?? "#64748b";

    // For now, render a basic ellipse/circle/parabola/hyperbola
    const [xMin, xMax] = node.xDomain ?? [-5, 5];
    const [yMin, yMax] = node.yDomain ?? [-5, 5];
    
    const isCircle = info.type === "circle";
    const isEllipse = info.type === "ellipse";
    const isParabola = info.type === "parabola";
    const isHyperbola = info.type === "hyperbola";

    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;

    const traces: any[] = [];

    if (isCircle || isEllipse) {
      // Render ellipse/circle using parametric form
      const center = info.center ?? [0, 0];
      const a = info.radius ?? info.semiMajorAxis ?? 1;
      const b = info.radius ?? info.semiMinorAxis ?? 1;
      const rotation = info.rotation ?? 0;
      const [cx, cy] = center;
      const xData: number[] = [];
      const yData: number[] = [];
      for (let i = 0; i <= 100; i++) {
        const t = (i / 100) * 2 * Math.PI;
        const x = a * Math.cos(t);
        const y = b * Math.sin(t);
        const xr = cx + x * Math.cos(rotation) - y * Math.sin(rotation);
        const yr = cy + x * Math.sin(rotation) + y * Math.cos(rotation);
        xData.push(xr);
        yData.push(yr);
      }
      
      traces.push({
        type: "scatter", mode: "lines",
        x: xData, y: yData,
        line: { color: color, width: 3 },
        name: label,
        showlegend: true,
      });

      // Center
      if (node.showCenter !== false) {
        traces.push({
          type: "scatter", mode: "markers+text",
          x: [cx], y: [cy],
          text: [node.labelCenter ?? "C"], textposition: "top center",
          marker: { color: node.colorCenter ?? "#10b981", size: 8 },
          name: "Centro",
          showlegend: true,
        });
      }

      // Foci
      if (node.showFocus !== false && info.foci) {
        info.foci.forEach((f, i) => {
          traces.push({
            type: "scatter", mode: "markers+text",
            x: [f[0]], y: [f[1]],
            text: [`F${i+1}`], textposition: "top center",
            marker: { color: "#f59e0b", size: 8 },
            name: `Foco ${i+1}`,
            showlegend: true,
          });
        });
      }

      // Vertices
      if (node.showVertices !== false && info.vertices) {
        info.vertices.forEach((v, i) => {
          traces.push({
            type: "scatter", mode: "markers+text",
            x: [v[0]], y: [v[1]],
            text: [`V${i+1}`], textposition: "top center",
            marker: { color: "#f59e0b", size: 6 },
            name: `Vértice ${i+1}`,
            showlegend: true,
          });
        });
      }
    } else if (isParabola) {
      // Parabola rendering - y² = 4px or x² = 4py form
      const vertex = info.vertices?.[0] ?? [0, 0];
      const focus = info.focus ?? [0, 0];
      const directrix = info.directrix;
      const p = info.focalDistance ?? 1; // focal parameter
      
      // Determine orientation from focus-directrix
      const isVertical = directrix && directrix.A === 0; // horizontal directrix -> vertical parabola
      const focalLength = p;
      
      // Parabola: y² = 4px (horizontal) or x² = 4py (vertical)
      const samples = 100;
      const xData: number[] = [];
      const yData: number[] = [];
      
      if (isVertical) {
        // x² = 4py
        const p = focalLength;
        for (let i = -samples; i <= samples; i++) {
          const y = (i / samples) * 10 * Math.sign(p);
          const x = Math.sqrt(Math.abs(4 * p * y)) * (i >= samples/2 ? 1 : -1);
          xData.push(vertex[0] + x);
          yData.push(vertex[1] + y);
        }
      } else {
        // y² = 4px
        const p = focalLength;
        for (let i = -samples; i <= samples; i++) {
          const x = (i / samples) * 10 * Math.sign(p);
          const y = Math.sqrt(Math.abs(4 * p * x)) * (i >= samples/2 ? 1 : -1);
          xData.push(vertex[0] + x);
          yData.push(vertex[1] + y);
        }
      }
      
      traces.push({
        type: "scatter", mode: "lines",
        x: xData, y: yData,
        line: { color: color, width: 3 },
        name: label,
        showlegend: true,
      });
      
      // Focus
      if (node.showFocus !== false) {
        traces.push({
          type: "scatter", mode: "markers+text",
          x: [focus[0]], y: [focus[1]],
          text: [labelFocus ?? "F"], textposition: "top center",
          marker: { color: colorFocus ?? "#10b981", size: 8 },
          name: "Foco",
          showlegend: true,
        });
      }
      
      // Directrix
      if (node.showDirectrix !== false && directrix) {
        const { A, B, C } = directrix;
        if (Math.abs(B) > 1e-12) {
          const xMin = -5, xMax = 5;
          const x1 = -5, x2 = 5;
          const y1 = -(A * x1 + C) / B;
          const y2 = -(A * x2 + C) / B;
          traces.push({
            type: "scatter", mode: "lines",
            x: [x1, x2], y: [y1, y2],
            line: { color: colorDirectrix, width: 2, dash: "dash" },
            name: "Directriz",
            showlegend: true,
          });
        }
      }
    } else if (isHyperbola) {
      // Hyperbola rendering
      const center = info.center ?? [0, 0];
      const a = info.semiMajorAxis ?? 1;
      const b = info.semiMinorAxis ?? 1;
      const rotation = info.rotation ?? 0;
      const [cx, cy] = center;
      const cos = Math.cos(rotation);
      const sin = Math.sin(rotation);
      
      // Hyperbola: x²/a² - y²/b² = 1 (or y²/a² - x²/b² = 1)
      // Two branches
      const samples = 100;
      const branch1X: number[] = [];
      const branch1Y: number[] = [];
      const branch2X: number[] = [];
      const branch2Y: number[] = [];
      
      // Determine orientation
      const isHorizontal = info.asymptotes && info.asymptotes[0].slope !== Infinity;
      
      for (let i = -samples; i <= samples; i++) {
        const t = (i / samples) * 5; // parameter
        let x, y;
        if (isHorizontal) {
          x = a * Math.cosh(t);
          y = b * Math.sinh(t);
        } else {
          x = a * Math.sinh(t);
          y = b * Math.cosh(t);
        }
        // Rotate
        const xr = cx + x * cos - y * sin;
        const yr = cy + x * sin + y * cos;
        branch1X.push(xr);
        branch1Y.push(yr);
        branch2X.push(cx - x * cos + y * sin);
        branch2Y.push(cy - x * sin - y * cos);
      }
      
      traces.push({
        type: "scatter", mode: "lines",
        x: branch1X, y: branch1Y,
        line: { color: color, width: 3 },
        name: `${label} (rama 1)`,
        showlegend: true,
      });
      traces.push({
        type: "scatter", mode: "lines",
        x: branch2X, y: branch2Y,
        line: { color: color, width: 3 },
        name: `${label} (rama 2)`,
        showlegend: true,
      });
      
      // Asymptotes
      if (node.showAsymptotes !== false && info.asymptotes) {
        info.asymptotes.forEach((asym, i) => {
          const xMin = xDomain[0], xMax = xDomain[1];
          const y1 = asym.slope * (xDomain[0] - center[0]) + center[1] + asym.intercept;
          const y2 = asym.slope * (xDomain[1] - center[0]) + center[1] + asym.intercept;
          traces.push({
            type: "scatter", mode: "lines",
            x: [xDomain[0], xDomain[1]], y: [y1, y2],
            line: { color: colorAsymptotes ?? "#ec4899", width: 2, dash: "dash" },
            name: `Asíntota ${i+1}`,
            showlegend: true,
          });
        });
      }
      
      // Directrices
      if (node.showDirectrices !== false && info.directrices) {
        info.directrices.forEach((dir, i) => {
          const { A, B, C } = dir;
          if (Math.abs(B) > 1e-12) {
            const x1 = xDomain[0], x2 = xDomain[1];
            const y1 = -(A * x1 + C) / B;
            const y2 = -(A * x2 + C) / B;
            traces.push({
              type: "scatter", mode: "lines",
              x: [x1, x2], y: [y1, y2],
              line: { color: colorDirectrices, width: 1, dash: "dot" },
              name: `Directriz ${i+1}`,
              showlegend: true,
            });
          }
        });
      }
      
      // Center
      if (node.showCenter !== false) {
        traces.push({
          type: "scatter", mode: "markers+text",
          x: [center[0]], y: [center[1]],
          text: [node.labelCenter ?? "C"], textposition: "top center",
          marker: { color: colorCenter ?? "#10b981", size: 8 },
          name: "Centro",
          showlegend: true,
        });
      }
      
      // Foci
      if (node.showFocus !== false && info.foci) {
        info.foci.forEach((f, i) => {
          traces.push({
            type: "scatter", mode: "markers+text",
            x: [f[0]], y: [f[1]],
            text: [`F${i+1}`], textposition: "top center",
            marker: { color: colorFocus ?? "#f59e0b", size: 8 },
            name: `Foco ${i+1}`,
            showlegend: true,
          });
        });
      }
      
      // Vertices
      if (node.showVertices !== false && info.vertices) {
        info.vertices.forEach((v, i) => {
          traces.push({
            type: "scatter", mode: "markers+text",
            x: [v[0]], y: [v[1]],
            text: [`V${i+1}`], textposition: "top center",
            marker: { color: colorVertices ?? "#f59e0b", size: 6 },
            name: `Vértice ${i+1}`,
            showlegend: true,
          });
        });
      }
      
      // Asymptotes (for both hyperbola and parabola if applicable)
      if (isHyperbola && node.showAsymptotes !== false && info.asymptotes) {
        info.asymptotes.forEach((asym, i) => {
          const xMin = xDomain[0], xMax = xDomain[1];
          const y1 = asym.slope * (xDomain[0] - center[0]) + center[1] + asym.intercept;
          const y2 = asym.slope * (xDomain[1] - center[0]) + center[1] + asym.intercept;
          traces.push({
            type: "scatter", mode: "lines",
            x: [xDomain[0], xDomain[1]], y: [y1, y2],
            line: { color: colorAsymptotes ?? "#ec4899", width: 2, dash: "dash" },
            name: `Asíntota ${i+1}`,
            showlegend: true,
          });
        });
      }
      
      // Directrices for hyperbola
      if (isHyperbola && node.showDirectrices !== false && info.directrices) {
        info.directrices.forEach((dir, i) => {
          const { A, B, C } = dir;
          if (Math.abs(B) > 1e-12) {
            const x1 = xDomain[0], x2 = xDomain[1];
            const y1 = -(A * x1 + C) / B;
            const y2 = -(A * x2 + C) / B;
            traces.push({
              type: "scatter", mode: "lines",
              x: [xDomain[0], xDomain[1]], y: [y1, y2],
              line: { color: colorDirectrices, width: 1, dash: "dot" },
              name: `Directriz ${i+1}`,
              showlegend: true,
            });
          }
        });
      }
      
      // Vertices for hyperbola
      if (node.showVertices !== false && info.vertices) {
        info.vertices.forEach((v, i) => {
          traces.push({
            type: "scatter", mode: "markers+text",
            x: [v[0]], y: [v[1]],
            text: [`V${i+1}`], textposition: "top center",
            marker: { color: colorVertices ?? "#f59e0b", size: 6 },
            name: `Vértice ${i+1}`,
            showlegend: true,
          });
        });
      }
      
      // Foci for hyperbola
      if (node.showFocus !== false && info.foci) {
        info.foci.forEach((f, i) => {
          traces.push({
            type: "scatter", mode: "markers+text",
            x: [f[0]], y: [f[1]],
            text: [`F${i+1}`], textposition: "top center",
            marker: { color: colorFocus ?? "#f59e0b", size: 8 },
            name: `Foco ${i+1}`,
            showlegend: true,
          });
        });
      }
    }

    this.layout.title = {
      text: `${node.label ?? "Cónica"}: ${info.type} (${info.mode})`,
      x: 0.5,
    };

    this.data = traces;
  }

  private renderTrajectory(node: Extract<PlotlyRenderNode, { type: "trajectory" }>): void {
    const { x, y, z, tDomain, color, samples } = node;
    const scope = node.scope || {};
    const sampleCount = samples || 200;
    try {
      const trajectory = node.points ?? sampleParametricTrajectory(
        { x, y, z },
        tDomain,
        sampleCount,
        scope
      );

      const xs = trajectory.map((p: any) => Array.isArray(p) ? p[0] : p.x);
      const ys = trajectory.map((p: any) => Array.isArray(p) ? p[1] : p.y);
      const zs = trajectory.map((p: any) => Array.isArray(p) ? p[2] : p.z);

      const curveTrace = {
        type: "scatter3d",
        mode: "lines",
        x: xs,
        y: ys,
        z: zs,
        line: {
          color: color || "#38bdf8",
          width: 5
        },
        name: `r(t)`
      };

      this.data = [curveTrace];
      this.layout.title = {
        text: `Trayectoria r(t) = (${x}, ${y}, ${z})`,
        x: 0.5,
        xanchor: "center"
      };
      this.layout.scene.aspectmode = "data";
    } catch (error: any) {
      this.renderError(`Error rendering trajectory: ${error?.message || String(error)}`);
    }
  }

  private renderParticle(node: Extract<PlotlyRenderNode, { type: "particle" }>): void {
    try {
      const { position, trail, currentT, size, color, showTrail } = node;
      const traces: any[] = [];

      if (position) {
        traces.push({
          type: "scatter3d",
          mode: "markers",
          x: [getX(position)],
          y: [getY(position)],
          z: [getZ(position)],
          marker: {
            size: size ?? 8,
            color: color ?? "#f43f5e"
          },
          name: `Partícula (t=${currentT?.toFixed(2) ?? "?"})`
        });
      }

      if (showTrail !== false && trail && trail.length > 0) {
        const trailXs = trail.map(getX);
        const trailYs = trail.map(getY);
        const trailZs = trail.map(getZ);
        
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: trailXs,
          y: trailYs,
          z: trailZs,
          line: {
            color: color ?? "#f43f5e",
            width: 3,
            dash: "dot"
          },
          name: "Estela",
          showlegend: false
        });
      }

      this.data = traces;
      this.layout.title = {
        text: `Partícula en t=${currentT?.toFixed(2) ?? "?"}`,
        x: 0.5,
        xanchor: "center"
      };
      this.layout.scene.aspectmode = "data";
    } catch (error: any) {
      this.renderError(`Error rendering particle: ${error?.message || String(error)}`);
    }
  }

  private renderFrame(node: Extract<PlotlyRenderNode, { type: "frame" }>): void {
    try {
      const { T, N, B, position, currentT, isStationary, isDegenerate } = node;
      const traces: any[] = [];

      if (position) {
        traces.push({
          type: "scatter3d",
          mode: "markers",
          x: [getX(position)],
          y: [getY(position)],
          z: [getZ(position)],
          marker: { size: 6, color: "#6366f1" },
          name: `Posición t=${currentT?.toFixed(2) ?? "?"}`,
          showlegend: false
        });
      }

      const addVector = (vec: any, name: string, color: string, showLegend = true) => {
        if (!vec) return;
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: [getX(vec.start), getX(vec.end)],
          y: [getY(vec.start), getY(vec.end)],
          z: [getZ(vec.start), getZ(vec.end)],
          line: { color, width: 5 },
          name,
          showlegend: showLegend
        });
      };

      if (T) addVector(T, `T (κ=${T.curvatureType ?? "num"}: ${T.curvatureValue?.toFixed(3) ?? "?"})`, "#06b6d4");
      if (N) addVector(N, `N (${N.curvatureType ?? "num"})`, "#a855f7");
      if (B) addVector(B, `B (τ=${B.torsionType ?? "num"}: ${B.torsionValue?.toFixed(3) ?? "?"})`, "#ec4899");

      if (isStationary) {
        traces.push({
          type: "scatter3d",
          mode: "text",
          x: [position ? getX(position) : 0],
          y: [position ? getY(position) : 0],
          z: [position ? getZ(position) + 0.5 : 0.5],
          text: ["Punto estacionario - Frenet indefinido"],
          textfont: { color: "#f59e0b", size: 12 },
          showlegend: false
        });
      } else if (isDegenerate) {
        traces.push({
          type: "scatter3d",
          mode: "text",
          x: [position ? getX(position) : 0],
          y: [position ? getY(position) : 0],
          z: [position ? getZ(position) + 0.5 : 0.5],
          text: ["Curvatura/torsión degenerada - marco auxiliar"],
          textfont: { color: "#f59e0b", size: 12 },
          showlegend: false
        });
      }

      this.data = traces;
      this.layout.title = {
        text: `Marco de Frenet en t=${currentT?.toFixed(2) ?? "?"}`,
        x: 0.5,
        xanchor: "center"
      };
      this.layout.scene.aspectmode = "data";
    } catch (error: any) {
      this.renderError(`Error rendering frame: ${error?.message || String(error)}`);
    }
  }

  private renderField(node: Extract<PlotlyRenderNode, { type: "field" }>): void {
    try {
      const { vectors, dimensions, color } = node;
      const traces: any[] = [];
      const vecColor = color ?? "#0284c7";

      if (vectors && vectors.length > 0) {
        const maxVectors = 500;
        const step = Math.max(1, Math.floor(vectors.length / maxVectors));
        
        const lineSegments: { x: number[]; y: number[]; z: number[] }[] = [];
        const coneX: number[] = [];
        const coneY: number[] = [];
        const coneZ: number[] = [];
        const coneU: number[] = [];
        const coneV: number[] = [];
        const coneW: number[] = [];
        
        for (let i = 0; i < vectors.length; i += step) {
          const v = vectors[i];
          const pos = v.position;
          const vec = v.vector;
          const mag = v.magnitude;
          
          if (mag === 0) continue;
          
          const scale = 0.3 / Math.max(0.1, mag); // Normalize length
          const end = [
            pos[0] + vec[0] * scale,
            pos[1] + vec[1] * scale,
            pos[2] + vec[2] * scale
          ];
          
          lineSegments.push({
            x: [pos[0], end[0], NaN],
            y: [pos[1], end[1], NaN],
            z: [pos[2], end[2], NaN]
          });
          coneX.push(end[0]);
          coneY.push(end[1]);
          coneZ.push(end[2]);
          coneU.push(vec[0] / mag);
          coneV.push(vec[1] / mag);
          coneW.push(vec[2] / mag);
        }
        
        if (lineSegments.length > 0) {
          const allX = lineSegments.flatMap(s => s.x);
          const allY = lineSegments.flatMap(s => s.y);
          const allZ = lineSegments.flatMap(s => s.z);
          
          traces.push({
            type: "scatter3d",
            mode: "lines",
            x: allX,
            y: allY,
            z: allZ,
            line: { color: vecColor, width: 2.5 },
            name: `Campo ${dimensions}D`,
            showlegend: true
          });
          traces.push({
            type: "cone",
            x: coneX,
            y: coneY,
            z: coneZ,
            u: coneU,
            v: coneV,
            w: coneW,
            anchor: "tip",
            sizemode: "absolute",
            sizeref: 0.24,
            colorscale: [[0, vecColor], [1, vecColor]],
            showscale: false,
            showlegend: false,
            hoverinfo: "skip"
          });
        }
      }

      this.data = traces;
      this.layout.title = {
        text: `Campo Vectorial ${dimensions}D`,
        x: 0.5,
        xanchor: "center"
      };
      this.layout.scene.aspectmode = "data";
    } catch (error: any) {
      this.renderError(`Error rendering field: ${error?.message || String(error)}`);
    }
  }

  private renderRegion(node: Extract<PlotlyRenderNode, { type: "region" }>): void {
    try {
      const { boundary, fillColor, fillOpacity, orientation } = node;
      const traces: any[] = [];
      
      let regionType = "unknown";
      let center: [number, number] = [0, 0];
      let radius = 1;
      let xRange: [number, number] = [-1, 1];
      let yRange: [number, number] = [-1, 1];
      
      if (boundary.startsWith("disk")) {
        regionType = "disk";
        const match = boundary.match(/disk\s*\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\s*\)/);
        if (match) {
          center = [parseFloat(match[1]), parseFloat(match[2])];
          radius = parseFloat(match[3]);
        }
      } else if (boundary.startsWith("rectangle")) {
        regionType = "rectangle";
        const match = boundary.match(/rectangle\s*\(\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^,]+)\s*,\s*([^)]+)\s*\)/);
        if (match) {
          xRange = [parseFloat(match[1]), parseFloat(match[2])];
          yRange = [parseFloat(match[3]), parseFloat(match[4])];
        }
      }
      
      const regionFillColor = fillColor ?? "#6366f1";
      const regionFillOpacity = fillOpacity ?? 0.2;
      
      if (regionType === "disk") {
        const thetaCount = 32;
        const rCount = 8;
        const verticesX: number[] = [];
        const verticesY: number[] = [];
        const verticesZ: number[] = [];
        const facesI: number[] = [];
        const facesJ: number[] = [];
        const facesK: number[] = [];
        
        verticesX.push(center[0]);
        verticesY.push(center[1]);
        verticesZ.push(0);
        
        for (let r = 1; r <= rCount; r++) {
          const rVal = (r / rCount) * radius;
          for (let t = 0; t < thetaCount; t++) {
            const theta = (t / thetaCount) * 2 * Math.PI;
            verticesX.push(center[0] + rVal * Math.cos(theta));
            verticesY.push(center[1] + rVal * Math.sin(theta));
            verticesZ.push(0);
          }
        }
        
        for (let t = 0; t < thetaCount; t++) {
          const nextT = (t + 1) % thetaCount;
          facesI.push(0);
          facesJ.push(1 + t);
          facesK.push(1 + nextT);
        }
        
        for (let r = 1; r < rCount; r++) {
          for (let t = 0; t < thetaCount; t++) {
            const nextT = (t + 1) % thetaCount;
            const base = 1 + (r - 1) * thetaCount;
            const nextBase = 1 + r * thetaCount;
            
            facesI.push(base + t);
            facesJ.push(nextBase + t);
            facesK.push(base + nextT);
            
            facesI.push(base + nextT);
            facesJ.push(nextBase + t);
            facesK.push(nextBase + nextT);
          }
        }
        
        traces.push({
          type: "mesh3d",
          x: verticesX,
          y: verticesY,
          z: verticesZ,
          i: facesI,
          j: facesJ,
          k: facesK,
          color: regionFillColor,
          opacity: regionFillOpacity,
          flatshading: true,
          name: `Región: ${boundary}`,
          showlegend: true
        });
        
        const boundaryCount = 64;
        const boundaryX: number[] = [];
        const boundaryY: number[] = [];
        const boundaryZ: number[] = [];
        for (let i = 0; i <= boundaryCount; i++) {
          const theta = (i / boundaryCount) * 2 * Math.PI;
          boundaryX.push(center[0] + radius * Math.cos(theta));
          boundaryY.push(center[1] + radius * Math.sin(theta));
          boundaryZ.push(0);
        }
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: boundaryX,
          y: boundaryY,
          z: boundaryZ,
          line: { color: "#6366f1", width: 4 },
          name: "Frontera",
          showlegend: false
        });
        
      } else if (regionType === "rectangle") {
        const verticesX = [xRange[0], xRange[1], xRange[1], xRange[0]];
        const verticesY = [yRange[0], yRange[0], yRange[1], yRange[1]];
        const verticesZ = [0, 0, 0, 0];
        
        traces.push({
          type: "mesh3d",
          x: verticesX,
          y: verticesY,
          z: verticesZ,
          i: [0],
          j: [1],
          k: [2],
          color: regionFillColor,
          opacity: regionFillOpacity,
          flatshading: true,
          name: `Región: ${boundary}`,
          showlegend: true
        });
        
        traces.push({
          type: "mesh3d",
          x: verticesX,
          y: verticesY,
          z: verticesZ,
          i: [0],
          j: [2],
          k: [3],
          color: regionFillColor,
          opacity: regionFillOpacity,
          flatshading: true,
          showlegend: false
        });
        
        const boundaryX = [xRange[0], xRange[1], xRange[1], xRange[0], xRange[0]];
        const boundaryY = [yRange[0], yRange[0], yRange[1], yRange[1], yRange[0]];
        const boundaryZ = [0, 0, 0, 0, 0];
        traces.push({
          type: "scatter3d",
          mode: "lines",
          x: boundaryX,
          y: boundaryY,
          z: boundaryZ,
          line: { color: "#6366f1", width: 4 },
          name: "Frontera",
          showlegend: false
        });
        
      } else {
        traces.push({
          type: "scatter3d",
          mode: "text",
          x: [0],
          y: [0],
          z: [0],
          text: [`Región: ${boundary}\nOrientación: ${orientation ?? "ccw"}\n(Formato: disk(cx,cy,r) o rectangle(xmin,xmax,ymin,ymax))`],
          textfont: { color: fillColor ?? "#6366f1", size: 14 },
          showlegend: false
        });
      }
      
      this.data = traces;
      this.layout.title = {
        text: `Región para Green/Stokes (${orientation ?? "ccw"})`,
        x: 0.5,
        xanchor: "center"
      };
      this.layout.scene.aspectmode = "data";
    } catch (error: any) {
      this.renderError(`Error rendering region: ${error?.message || String(error)}`);
    }
  }

  private renderCamera(node: Extract<PlotlyRenderNode, { type: "camera" }>): void {
    try {
      const { mode, target, eye, up } = node;
      const traces: any[] = [];
      
      const cameraMode = mode ?? "fixed";
      let cameraLayout: any = {};
      
      if (cameraMode === "follow" && target) {
        traces.push({
          type: "scatter3d",
          mode: "text",
          x: [0],
          y: [0],
          z: [0],
          text: [`Cámara: follow\nTarget: ${target}\n(Seguimiento dinámico pendiente)`],
          textfont: { color: "#6366f1", size: 12 },
          showlegend: false
        });
        cameraLayout = {
          eye: eye ? { x: eye[0], y: eye[1], z: eye[2] } : { x: 1.5, y: 1.5, z: 1.5 },
          up: up ? { x: up[0], y: up[1], z: up[2] } : { x: 0, y: 0, z: 1 }
        };
      } else if (cameraMode === "orbit") {
        traces.push({
          type: "scatter3d",
          mode: "text",
          x: [0],
          y: [0],
          z: [0],
          text: [`Cámara: orbit\nTarget: ${target ?? "origin"}\n(Órbita automática pendiente)`],
          textfont: { color: "#6366f1", size: 12 },
          showlegend: false
        });
        cameraLayout = {
          eye: eye ? { x: eye[0], y: eye[1], z: eye[2] } : { x: 2, y: 2, z: 2 },
          up: up ? { x: up[0], y: up[1], z: up[2] } : { x: 0, y: 0, z: 1 }
        };
      } else {
        traces.push({
          type: "scatter3d",
          mode: "text",
          x: [0],
          y: [0],
          z: [0],
          text: [`Cámara: fixed\nPosición fija`],
          textfont: { color: "#6366f1", size: 12 },
          showlegend: false
        });
        cameraLayout = {
          eye: eye ? { x: eye[0], y: eye[1], z: eye[2] } : { x: 1.5, y: 1.5, z: 1.5 },
          up: up ? { x: up[0], y: up[1], z: up[2] } : { x: 0, y: 0, z: 1 }
        };
      }
      
      this.data = traces;
      this.layout.title = {
        text: `Cámara (${cameraMode})`,
        x: 0.5,
        xanchor: "center"
      };
      if (Object.keys(cameraLayout).length > 0) {
        this.layout.scene.camera = cameraLayout;
      }
      this.layout.scene.aspectmode = "data";
    } catch (error: any) {
      this.renderError(`Error rendering camera: ${error?.message || String(error)}`);
    }
  }

  /**
   * Render a surface3d node
   */
  private renderSurface3D(node: Extract<PlotlyRenderNode, { 
    type: "surface3d"; 
    equation: string; 
    xDomain: [number, number]; 
    yDomain: [number, number]; 
    samples?: number; 
    contours?: boolean; 
    contourColor?: string;
    color?: string;
  }>): void {
    const { equation, xDomain, yDomain, samples = 50, contours = false, color,
      contourColor = "#fbbf24" } = node;
    const { showscale = false, colorscale, reversescale = false, opacity } = node as any;
    
    try {
      const surfaceData = node.points ?? sampleSurface(
        equation,
        xDomain,
        yDomain,
        samples,
        samples
      );
      
      const { x, y, z } = surfaceData;
      
      const surfaceTrace = {
        type: "surface",
        x: x,
        y: y,
        z: z,
        colorscale: colorscale || (color ? [[0, color], [1, color]] : "Viridis"),
        showscale: showscale,
        reversescale: reversescale,
        opacity: opacity,
        contours: contours ? {
          z: { show: true, usemap: false, color: contourColor, width: 2 }
        } : undefined
      };
      
      this.data = [surfaceTrace];
      
      // Formula is typeset by the document header with KaTeX; do not display raw math here.
      this.layout.title = { text: "" };
      this.layout.margin = { l: 0, r: 0, b: 0, t: 8 };
      
      // Plotly computes the actual 3D ratio including z, avoiding distorted flat surfaces.
      this.layout.scene.aspectmode = "data";
      
    } catch (error: any) {
      this.renderError(`Error rendering surface3d: ${error?.message || String(error)}`);
    }
  }

  /** Draw both vectors, their oriented normal and the generated parallelogram. */
  private renderCrossProduct(node: CrossProductNode & { 
    crossScene?: CrossProductScene, 
    volumeInfo?: ParallelepipedVolumeInfo,
    collapseInfo?: CollapseStudy,
    effectiveW?: Vector3
  }): void {
    const { u, v, w, origin = [0, 0, 0], showPlane = true, showNormal = true, showArea = true, showTriangle = false, showVolume = false,
      showCollapse = false, collapseFactor = 0, collapseTarget = "coplanar",
      colorU = "#0284c7", colorNormal = "#10b981", colorPlane = "#cbd5e1", colorTriangle = "#f59e0b", colorVolume = "#8b5cf6",
      planeOpacity = 0.4, labelU = "u", labelV = "v", labelW = "w", labelNormal, reverseOrder = false,
      showRightHand = false, showAnticommutative = false, showDistributive = false } = node;
    const [ox, oy, oz] = origin && isFiniteVector(origin, 3) ? origin : [0, 0, 0];
    const operation = reverseOrder ? "v × u" : "u × v";
    const normalLabel = reverseOrder && labelNormal && labelNormal !== "u × v"
      ? labelNormal + " (" + operation + ")" : (reverseOrder ? operation : labelNormal ?? operation);
    
    // Usar effectiveW si está disponible (para animación de colapso), sino w original
    const effectiveW = node.effectiveW ?? w;
    const scene = node.crossScene ?? computeCrossProductScene(u, v, reverseOrder, effectiveW, origin);
    this.layout.scene.aspectmode = "data";
    this.layout.uirevision = node.id;
    this.layout.showlegend = true;
    if (scene.error !== undefined) {
      this.layout.title = { text: scene.error };
      return;
    }

    const arrows: Array<{ end: Vector3; color: string; label: string }> = [
      { end: u, color: colorU, label: labelU },
      { end: v, color: "#ea580c", label: labelV },
    ];
    if (showNormal && scene.opposite) {
      arrows.push({ end: scene.normal, color: colorNormal, label: normalLabel });
    }
    for (const { end: [x, y, z], color, label } of arrows) {
      const isNormal = scene.opposite && label === normalLabel;
      const hover = isNormal
        ? `${label}: (${x}, ${y}, ${z}) | ⊥ plano (u·n = 0, v·n = 0)`
        : `${label}: (${x}, ${y}, ${z})`;
      this.data.push({
        type: "scatter3d", mode: "lines+markers+text",
        x: [ox, ox + x], y: [oy, oy + y], z: [oz, oz + z],
        text: ["", label], textposition: "top center",
        hovertext: [`(${ox}, ${oy}, ${oz})`, hover],
        hoverinfo: "text",
        line: { color, width: 5 }, marker: { color, size: 3 }, name: label,
      });
      const extent = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
      if (extent > 0) {
        this.data.push({
          type: "cone", x: [ox + x], y: [oy + y], z: [oz + z],
          u: [x / extent], v: [y / extent], w: [z / extent],
          anchor: "tip", sizemode: "absolute", sizeref: extent * 0.17,
          colorscale: [[0, color], [1, color]], showscale: false,
          showlegend: false, hoverinfo: "skip",
        });
      }
    }

    if (showNormal && showAnticommutative && scene.opposite) {
      const oppOrder = reverseOrder ? "u × v" : "v × u";
      const oppLabel = `${oppOrder} = −(${operation})`;
      const oppNormal: Vector3 = [-scene.normal[0], -scene.normal[1], -scene.normal[2]];
      const oppColor = "#a855f7";
      this.data.push({
        type: "scatter3d", mode: "lines+markers+text",
        x: [ox, ox + oppNormal[0]], y: [oy, oy + oppNormal[1]], z: [oz, oz + oppNormal[2]],
        text: ["", oppLabel], textposition: "top center",
        hovertext: [`(${ox}, ${oy}, ${oz})`, `${oppLabel}: (${oppNormal[0]}, ${oppNormal[1]}, ${oppNormal[2]}) | Anticonmutatividad: intercambio de orden`],
        hoverinfo: "text",
        line: { color: oppColor, width: 5, dash: "dash" },
        marker: { color: oppColor, size: 3 },
        name: `Normal opuesta (${oppOrder})`,
      });
      const extent = Math.max(Math.abs(oppNormal[0]), Math.abs(oppNormal[1]), Math.abs(oppNormal[2]));
      if (extent > 0) {
        this.data.push({
          type: "cone", x: [ox + oppNormal[0]], y: [oy + oppNormal[1]], z: [oz + oppNormal[2]],
          u: [oppNormal[0] / extent], v: [oppNormal[1] / extent], w: [oppNormal[2] / extent],
          anchor: "tip", sizemode: "absolute", sizeref: extent * 0.17,
          colorscale: [[0, oppColor], [1, oppColor]], showscale: false,
          showlegend: false, hoverinfo: "skip",
        });
      }
    }

    if (showDistributive) {
      const vecW: Vector3 = (w && isFiniteVector(w, 3)) ? w : [0, 1, 1];
      const vPlusW: Vector3 = [v[0] + vecW[0], v[1] + vecW[1], v[2] + vecW[2]];
      const dist = computeCrossProductDistributivity(u, v, vecW);

      this.data.push({
        type: "scatter3d", mode: "lines+markers+text",
        x: [ox, ox + vecW[0]], y: [oy, oy + vecW[1]], z: [oz, oz + vecW[2]],
        text: ["", labelW], textposition: "top center",
        hovertext: [`(${ox}, ${oy}, ${oz})`, `${labelW}: (${vecW[0]}, ${vecW[1]}, ${vecW[2]})`],
        hoverinfo: "text",
        line: { color: "#06b6d4", width: 4 }, marker: { color: "#06b6d4", size: 3 }, name: labelW,
      });
      const extentW = Math.max(Math.abs(vecW[0]), Math.abs(vecW[1]), Math.abs(vecW[2]));
      if (extentW > 0) {
        this.data.push({
          type: "cone", x: [ox + vecW[0]], y: [oy + vecW[1]], z: [oz + vecW[2]],
          u: [vecW[0] / extentW], v: [vecW[1] / extentW], w: [vecW[2] / extentW],
          anchor: "tip", sizemode: "absolute", sizeref: extentW * 0.17,
          colorscale: [[0, "#06b6d4"], [1, "#06b6d4"]], showscale: false,
          showlegend: false, hoverinfo: "skip",
        });
      }

      const labelVPlusW = `${labelV} + ${labelW}`;
      this.data.push({
        type: "scatter3d", mode: "lines+markers+text",
        x: [ox, ox + vPlusW[0]], y: [oy, oy + vPlusW[1]], z: [oz, oz + vPlusW[2]],
        text: ["", labelVPlusW], textposition: "top center",
        hovertext: [`(${ox}, ${oy}, ${oz})`, `${labelVPlusW}: (${vPlusW[0]}, ${vPlusW[1]}, ${vPlusW[2]}) | Suma vectorial`],
        hoverinfo: "text",
        line: { color: "#d97706", width: 4, dash: "dot" }, marker: { color: "#d97706", size: 3 }, name: labelVPlusW,
      });
      const extentVW = Math.max(Math.abs(vPlusW[0]), Math.abs(vPlusW[1]), Math.abs(vPlusW[2]));
      if (extentVW > 0) {
        this.data.push({
          type: "cone", x: [ox + vPlusW[0]], y: [oy + vPlusW[1]], z: [oz + vPlusW[2]],
          u: [vPlusW[0] / extentVW], v: [vPlusW[1] / extentVW], w: [vPlusW[2] / extentVW],
          anchor: "tip", sizemode: "absolute", sizeref: extentVW * 0.17,
          colorscale: [[0, "#d97706"], [1, "#d97706"]], showscale: false,
          showlegend: false, hoverinfo: "skip",
        });
      }

      const uCrossVW = dist.uCrossSum;
      const extentUCross = Math.max(Math.abs(uCrossVW[0]), Math.abs(uCrossVW[1]), Math.abs(uCrossVW[2]));
      if (extentUCross > 0) {
        this.data.push({
          type: "scatter3d", mode: "lines+markers+text",
          x: [ox, ox + uCrossVW[0]], y: [oy, oy + uCrossVW[1]], z: [oz, oz + uCrossVW[2]],
          text: ["", "u × (v + w)"], textposition: "top center",
          hovertext: [`(${ox}, ${oy}, ${oz})`, `u × (v + w): (${uCrossVW[0]}, ${uCrossVW[1]}, ${uCrossVW[2]}) = (u × v) + (u × w)`],
          hoverinfo: "text",
          line: { color: "#059669", width: 5 }, marker: { color: "#059669", size: 3 }, name: "u × (v + w) (Distributividad)",
        });
        this.data.push({
          type: "cone", x: [ox + uCrossVW[0]], y: [oy + uCrossVW[1]], z: [oz + uCrossVW[2]],
          u: [uCrossVW[0] / extentUCross], v: [uCrossVW[1] / extentUCross], w: [uCrossVW[2] / extentUCross],
          anchor: "tip", sizemode: "absolute", sizeref: extentUCross * 0.17,
          colorscale: [[0, "#059669"], [1, "#059669"]], showscale: false,
          showlegend: false, hoverinfo: "skip",
        });
      }
    }

    if (showPlane && scene.opposite) {
      const [x, y, z] = scene.opposite;
      this.data.push({
        type: "mesh3d",
        x: [ox, ox + u[0], ox + x, ox + v[0]], y: [oy, oy + u[1], oy + y, oy + v[1]], z: [oz, oz + u[2], oz + z, oz + v[2]],
        i: [0, 0], j: reverseOrder ? [2, 3] : [1, 2], k: reverseOrder ? [1, 2] : [2, 3],
        color: colorPlane, opacity: planeOpacity, flatshading: true,
        name: "Plano generado", showlegend: true,
      });

      if (showArea && scene.area > 0) {
        this.data.push({
          type: "scatter3d", mode: "text",
          x: [ox + x / 2], y: [oy + y / 2], z: [oz + z / 2],
          text: [`Área = ${Number(scene.area.toPrecision(5))}`],
          textposition: "middle center",
          name: "Etiqueta de área",
          showlegend: false,
          hoverinfo: "text",
        });
      }
    }

    if (showTriangle && scene.opposite) {
      this.data.push({
        type: "mesh3d",
        x: [ox, ox + u[0], ox + v[0]], y: [oy, oy + u[1], oy + v[1]], z: [oz, oz + u[2], oz + v[2]],
        i: [0], j: reverseOrder ? [2] : [1], k: reverseOrder ? [1] : [2],
        color: colorTriangle, opacity: 0.55, flatshading: true,
        name: "Triángulo sustentado", showlegend: true,
      });

      if (showArea && scene.area > 0) {
        const triArea = Number(scene.triangleArea.toPrecision(5));
        this.data.push({
          type: "scatter3d", mode: "text",
          x: [ox + (u[0] + v[0]) / 3], y: [oy + (u[1] + v[1]) / 3], z: [oz + (u[2] + v[2]) / 3],
          text: [`Área triángulo = ${triArea}`],
          textposition: "middle center",
          name: "Etiqueta área triángulo",
          showlegend: false,
          hoverinfo: "text",
        });
      }
    }

    // Visualización del paralelepípedo con el tercer vector w
    if (showVolume && w && scene.opposite && isFiniteVector(w, 3)) {
      const [px, py, pz] = [ox + u[0], oy + u[1], oz + u[2]];
      const [qx, qy, qz] = [ox + v[0], oy + v[1], oz + v[2]];
      const [rx, ry, rz] = [ox + w[0], oy + w[1], oz + w[2]];
      const [sx, sy, sz] = [ox + u[0] + v[0] + w[0], oy + u[1] + v[1] + w[1], oz + u[2] + v[2] + w[2]];
      const [tx, ty, tz] = [ox + u[0] + w[0], oy + u[1] + w[1], oz + u[2] + w[2]];
      const [ux, uy, uz] = [ox + v[0] + w[0], oy + v[1] + w[1], oz + v[2] + w[2]];

      // 6 caras del paralelepípedo (8 vértices: O, P, Q, R, S, T, U, S)
      // Vértices: O(ox,oy,oz), P(px,py,pz), Q(qx,qy,qz), R(rx,ry,rz)
      //           S(sx,sy,sz), T(tx,ty,tz), U(ux,uy,uz)
      const faces = [
        // Cara base: u, v en el origen (O, P, S, T)
        { x: [ox, px, sx, tx], y: [oy, py, sy, ty], z: [oz, pz, sz, tz], name: "Base (u,v)" },
        // Cara superior: u, v desplazada por w (R, Q, U, S) - wait, let me reorder
        // Actually: top face is Q (v), R (w), U (v+w), S (u+v+w)
        // But we need the face parallel to base: R (w), U (v+w), S (u+v+w), T (u+w)
        { x: [rx, ux, sx, tx], y: [ry, uy, sy, ty], z: [rz, uz, sz, tz], name: "Superior (u,v)+w" },
        // Cara lateral: u, w en v=0 (O, P, T, R)
        { x: [ox, px, tx, rx], y: [oy, py, ty, ry], z: [oz, pz, tz, rz], name: "Lateral (u,w)" },
        // Cara lateral opuesta: u, w en v (Q, S, U, U?) -> Q, S, U, R? wait
        // The face parallel to u,w at v: Q(v), S(u+v), U(u+v+w), R(w) -> Q, S, U, R
        { x: [qx, sx, ux, rx], y: [qy, sy, uy, ry], z: [qz, sz, uz, rz], name: "Lateral (u,w)+v" },
        // Cara lateral: v, w en u=0 (O, Q, U, R)
        { x: [ox, qx, ux, rx], y: [oy, qy, uy, ry], z: [oz, qz, uz, rz], name: "Lateral (v,w)" },
        // Cara lateral opuesta: v, w en u (P, S, U, T)
        { x: [px, sx, ux, tx], y: [py, sy, uy, ty], z: [pz, sz, uz, tz], name: "Lateral (v,w)+u" },
      ];

      for (const face of faces) {
        const faceVertices: number[] = [];
        face.x.forEach((xi, i) => faceVertices.push(xi));
        this.data.push({
          type: "mesh3d",
          x: face.x, y: face.y, z: face.z,
          i: [0, 0], j: [1, 2], k: [2, 3],
          color: colorVolume, opacity: 0.25, flatshading: true,
          name: face.name, showlegend: true,
        });
      }

      // El renderizador también admite nodos directos sin los datos precalculados de Core.
      const volInfo = node.volumeInfo ?? computeParallelepipedVolume(u, v, w);
      const centroidX = (ox + px + qx + rx + tx + ux + sx) / 7;
      const centroidY = (oy + py + qy + ry + ty + uy + sy) / 7;
      const centroidZ = (oz + pz + qz + rz + tz + uz + sz) / 7;
      const volText = volInfo.orientation === "positive"
        ? `V = ${Number(volInfo.volumeAbsolute.toPrecision(5))} (FIRMADO > 0)`
        : volInfo.orientation === "negative"
          ? `V = ${Number(volInfo.volumeAbsolute.toPrecision(5))} (FIRMADO < 0)`
          : `V = 0 (degenerado)`;
      this.data.push({
        type: "scatter3d", mode: "text",
        x: [centroidX], y: [centroidY], z: [centroidZ],
        text: [volText],
        textposition: "middle center",
        name: "Volumen paralelepípedo",
        showlegend: false,
        hoverinfo: "text",
      });
    }

    // Visualización de animación de colapso (T017)
    if (showCollapse && node.collapseInfo && effectiveW && scene.opposite) {
      const collapseInfo: CollapseStudy = node.collapseInfo;
      const percent = collapseInfo.volumeOriginal > 0 
        ? (collapseInfo.volumeAtFactor / collapseInfo.volumeOriginal * 100).toFixed(1)
        : "0";
      
      // Flecha del vector w interpolado (mostrar estado actual)
      const wExtent = Math.max(Math.abs(effectiveW[0]), Math.abs(effectiveW[1]), Math.abs(effectiveW[2]));
      if (wExtent > 1e-12) {
        this.data.push({
          type: "scatter3d", mode: "lines+markers+text",
          x: [ox, ox + effectiveW[0]], y: [oy, oy + effectiveW[1]], z: [oz, oz + effectiveW[2]],
          text: ["", `${labelW} (${(collapseInfo.factor * 100).toFixed(0)}%)`], textposition: "top center",
          hovertext: [`(${ox}, ${oy}, ${oz})`, `w interpolado: (${effectiveW[0].toFixed(3)}, ${effectiveW[1].toFixed(3)}, ${effectiveW[2].toFixed(3)})`],
          hoverinfo: "text",
          line: { color: "#f59e0b", width: 4, dash: "dash" }, marker: { color: "#f59e0b", size: 3 }, name: `w (${(collapseInfo.factor * 100).toFixed(0)}%)`,
        });
        this.data.push({
          type: "cone", x: [ox + effectiveW[0]], y: [oy + effectiveW[1]], z: [oz + effectiveW[2]],
          u: [effectiveW[0] / wExtent], v: [effectiveW[1] / wExtent], w: [effectiveW[2] / wExtent],
          anchor: "tip", sizemode: "absolute", sizeref: wExtent * 0.17,
          colorscale: [[0, "#f59e0b"], [1, "#f59e0b"]], showscale: false,
          showlegend: false, hoverinfo: "skip",
        });
      }
      
      // Etiqueta de estado de colapso
      const centroidX = (ox + (ox + u[0] + v[0] + effectiveW[0]) / 2) / 2;
      const centroidY = (oy + (oy + u[1] + v[1] + effectiveW[1]) / 2) / 2;
      const centroidZ = (oz + (oz + u[2] + v[2] + effectiveW[2]) / 2) / 2;
      this.data.push({
        type: "scatter3d", mode: "text",
        x: [centroidX], y: [centroidY], z: [centroidZ],
        text: [`Colapso: ${(collapseInfo.factor * 100).toFixed(1)}% | Vol: ${collapseInfo.volumeAtFactor.toFixed(4)} (${percent}%)`],
        textposition: "middle center",
        name: "Estado colapso",
        showlegend: false,
        hoverinfo: "text",
        textfont: { color: collapseInfo.isCollapsed ? "#ef4444" : "#f59e0b", size: 12 },
      });

      // Si está colapsado, mostrar mensaje
      if (collapseInfo.isCollapsed) {
        this.data.push({
          type: "scatter3d", mode: "text",
          x: [ox], y: [oy], z: [oz + 1],
          text: ["⚠ PARELEPÍPEDO COLAPSADO: Volumen = 0 (coplanar)"],
          textposition: "middle center",
          name: "Advertencia colapso",
          showlegend: false,
          hoverinfo: "text",
          textfont: { color: "#ef4444", size: 14 },
        });
      }
    }

    if (showRightHand && scene.opposite) {
      const firstVec = reverseOrder ? v : u;
      const secondVec = reverseOrder ? u : v;
      const magA = Math.hypot(...firstVec);
      const magB = Math.hypot(...secondVec);
      const magN = Math.hypot(...scene.normal);
      if (magA > 1e-12 && magB > 1e-12 && magN > 1e-12) {
        const aHat: Vector3 = [firstVec[0] / magA, firstVec[1] / magA, firstVec[2] / magA];
        const dotAB = (firstVec[0] * secondVec[0] + firstVec[1] * secondVec[1] + firstVec[2] * secondVec[2]) / (magA * magB);
        const clampedDot = Math.max(-1, Math.min(1, dotAB));
        const theta = Math.acos(clampedDot);
        const dotASecond = secondVec[0] * aHat[0] + secondVec[1] * aHat[1] + secondVec[2] * aHat[2];
        const perpVec: Vector3 = [
          secondVec[0] - dotASecond * aHat[0],
          secondVec[1] - dotASecond * aHat[1],
          secondVec[2] - dotASecond * aHat[2],
        ];
        const magPerp = Math.hypot(...perpVec);
        if (magPerp > 1e-12 && theta > 1e-4) {
          const aPerpHat: Vector3 = [perpVec[0] / magPerp, perpVec[1] / magPerp, perpVec[2] / magPerp];
          const radius = Math.min(magA, magB) * 0.45;
          const arcPoints = 24;
          const arcX: number[] = [];
          const arcY: number[] = [];
          const arcZ: number[] = [];
          for (let step = 0; step <= arcPoints; step++) {
            const angle = (theta * step) / arcPoints;
            const ca = Math.cos(angle);
            const sa = Math.sin(angle);
            arcX.push(ox + radius * (ca * aHat[0] + sa * aPerpHat[0]));
            arcY.push(oy + radius * (ca * aHat[1] + sa * aPerpHat[1]));
            arcZ.push(oz + radius * (ca * aHat[2] + sa * aPerpHat[2]));
          }
          const arcName = reverseOrder ? "Giro v → u" : "Giro u → v";
          const arcColor = "#e11d48";
          this.data.push({
            type: "scatter3d", mode: "lines",
            x: arcX, y: arcY, z: arcZ,
            line: { color: arcColor, width: 6, dash: "solid" },
            name: arcName,
            hoverinfo: "name",
          });

          const endX = arcX[arcX.length - 1];
          const endY = arcY[arcY.length - 1];
          const endZ = arcZ[arcZ.length - 1];
          const tanX = -Math.sin(theta) * aHat[0] + Math.cos(theta) * aPerpHat[0];
          const tanY = -Math.sin(theta) * aHat[1] + Math.cos(theta) * aPerpHat[1];
          const tanZ = -Math.sin(theta) * aHat[2] + Math.cos(theta) * aPerpHat[2];
          const magTan = Math.hypot(tanX, tanY, tanZ);
          if (magTan > 0) {
            this.data.push({
              type: "cone", x: [endX], y: [endY], z: [endZ],
              u: [tanX / magTan], v: [tanY / magTan], w: [tanZ / magTan],
              anchor: "tip", sizemode: "absolute", sizeref: radius * 0.25,
              colorscale: [[0, arcColor], [1, arcColor]], showscale: false,
              showlegend: false, hoverinfo: "skip",
            });
          }

          const thumbLength = radius * 1.3;
          const nHat: Vector3 = [scene.normal[0] / magN, scene.normal[1] / magN, scene.normal[2] / magN];
          const thumbTip: Vector3 = [ox + thumbLength * nHat[0], oy + thumbLength * nHat[1], oz + thumbLength * nHat[2]];
          this.data.push({
            type: "scatter3d", mode: "lines+markers+text",
            x: [ox, thumbTip[0]], y: [oy, thumbTip[1]], z: [oz, thumbTip[2]],
            text: ["", "Pulgar"], textposition: "top center",
            line: { color: arcColor, width: 6 },
            marker: { color: arcColor, size: 4 },
            name: "Pulgar (mano derecha)",
          });
          this.data.push({
            type: "cone", x: [thumbTip[0]], y: [thumbTip[1]], z: [thumbTip[2]],
            u: [nHat[0]], v: [nHat[1]], w: [nHat[2]],
            anchor: "tip", sizemode: "absolute", sizeref: radius * 0.25,
            colorscale: [[0, arcColor], [1, arcColor]], showscale: false,
            showlegend: false, hoverinfo: "skip",
          });
        }
      }
    }

    let areaSubtitle = "";
    if (showArea) {
      const area = computeCrossProductArea(u, v, origin, scene);
      if (area.isZero) {
        areaSubtitle = "<br>Área: ‖u×v‖ = 0 (magnitud nula)";
      } else if (area.isParallel) {
        areaSubtitle = "<br>Área: ‖u×v‖ = 0 (vectores paralelos, sen(θ) = 0): no hay normal única por esos vectores";
      } else {
        areaSubtitle = `<br>Área: ‖u×v‖ = ‖u‖·‖v‖·sen(θ) = ${Number(area.area.toPrecision(7))} (θ ≈ ${area.thetaDeg.toFixed(1)}°)`;
        if (showTriangle) {
          areaSubtitle += ` | Área triángulo = ${Number(area.triangleArea.toPrecision(7))}`;
        }
      }
    }

    const warningText = scene.warning ?? `Los vectores son paralelos o nulos (${operation} = 0): no hay normal única por esos vectores`;
    const title = scene.opposite
      ? (node.showSteps || reverseOrder ? `Producto cruz (${operation})` : "Producto cruz")
      : warningText;
    if ((node as any).hidePlotTitle) {
      this.layout.title = { text: "" };
      this.layout.margin = {
        l: 0,
        r: 0,
        b: this.layout.showlegend ? 56 : 0,
        t: 8,
      };
    } else {
      this.layout.title = {
        text: showArea ? `${title}${areaSubtitle}` : title,
      };
    }
  }


  /**
   * Render error message
   */
  private renderError(message: string): void {
    this.data = [{
      type: "scatter3d",
      x: [0],
      y: [0],
      z: [0],
      mode: "text",
      text: [message],
      textposition: "middle center",
      showlegend: false
    }];
    
    this.layout.title = { text: "Render Error", x: 0.5 };
    this.layout.scene = { 
      xaxis: { visible: false }, 
      yaxis: { visible: false }, 
      zaxis: { visible: false } 
    };
  }
  
  /**
   * Update the Plotly plot
   */
  private loadPlotly(): Promise<PlotlyApi> {
    if (cachedPlotly) {
      return Promise.resolve(cachedPlotly);
    }
    if (!this.plotlyPromise) {
      this.plotlyPromise = importPlotlySingleton().catch((error) => {
        this.plotlyPromise = null;
        throw error;
      });
    }
    return this.plotlyPromise;
  }

  private renderFallbackStatus(message: string, allowReload = false): void {
    if (this.destroyed || typeof document === "undefined") return;
    this.hasPlot = false;
    this.plotlyDiv.replaceChildren?.();
    const box = document.createElement("div");
    box.setAttribute?.("role", "status");
    box.style.cssText =
      "display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;height:100%;min-height:200px;padding:18px;text-align:center;color:#475569;font-family:system-ui,-apple-system,sans-serif;font-size:0.88rem;line-height:1.45;background:rgba(148,163,184,0.08);border:1px dashed rgba(100,116,139,0.35);border-radius:8px;box-sizing:border-box;";
    const text = document.createElement("p");
    text.style.margin = "0";
    text.textContent = message;
    box.appendChild?.(text);
    if (allowReload && typeof window !== "undefined") {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "Recargar página";
      btn.style.cssText =
        "cursor:pointer;padding:6px 12px;border-radius:6px;border:1px solid #0284c7;background:#0284c7;color:#ffffff;font-size:0.82rem;font-weight:600;";
      btn.addEventListener?.("click", () => window.location.reload());
      box.appendChild?.(btn);
    }
    this.plotlyDiv.appendChild?.(box);
  }

  private applyPlot(plotly: PlotlyApi): void {
    const handlePlotError = (error: unknown) => {
      const detail = error instanceof Error ? error.message : String(error ?? "");
      const isWebgl = /webgl|context/i.test(detail);
      this.renderFallbackStatus(
        isWebgl
          ? "Tu navegador bloqueó WebGL para esta gráfica 3D. En Brave, haz clic en el icono del león (Escudos) y desactiva el bloqueo estricto de huellas digitales para este sitio, o activa la aceleración gráfica."
          : `No se pudo renderizar la gráfica 3D (${detail || "error de motor gráfico"}).`,
        !isWebgl,
      );
    };

    if (this.hasPlot) {
      Promise.resolve(plotly.react(this.plotlyDiv, this.data, this.layout, this.config)).catch(
        handlePlotError,
      );
    } else {
      this.plotlyDiv.replaceChildren?.();
      this.hasPlot = true;
      Promise.resolve(plotly.newPlot(this.plotlyDiv, this.data, this.layout, this.config)).catch(
        handlePlotError,
      );
    }
  }

  private updatePlot(): void {
    if (this.plotly) {
      this.applyPlot(this.plotly);
      return;
    }

    if (typeof document !== "undefined" && (this.plotlyDiv.childElementCount ?? 0) === 0) {
      const loading = document.createElement("div");
      loading.style.cssText =
        "display:flex;align-items:center;justify-content:center;height:100%;min-height:180px;color:#64748b;font-family:system-ui,-apple-system,sans-serif;font-size:0.86rem;";
      loading.textContent = "Cargando motor gráfico 3D…";
      this.plotlyDiv.appendChild?.(loading);
    }

    void this.loadPlotly()
      .then((plotly) => {
        this.plotly = plotly;
        if (!this.destroyed) this.applyPlot(plotly);
      })
      .catch(() => {
        this.renderFallbackStatus(
          "No se pudo cargar el motor gráfico 3D (puede haberse publicado una versión nueva de BWJM Web). Recarga la página con Ctrl + Shift + R.",
          true,
        );
      });
  }
  
  /**
   * Reset camera to default position
   */
  resetCamera(): void {
    if (this.hasPlot && this.plotly) {
      this.layout.scene.camera = { eye: { x: 1.5, y: 1.5, z: 1.5 } };
      void this.plotly.relayout(this.plotlyDiv, this.layout);
    }
  }
  
  /**
   * Get the Plotly div for external manipulation
   */
  getElement(): HTMLDivElement {
    return this.plotlyDiv;
  }
  
  /**
   * Resize the renderer
   */
  resize(width: number, height: number): void {
    this.plotlyDiv.style.width = `${width}px`;
    this.plotlyDiv.style.height = `${height}px`;
    if (this.hasPlot && this.plotly) {
      this.plotly.Plots.resize(this.plotlyDiv);
    }
  }
  
  /**
   * Destroy the renderer and clean up
   */
  destroy(): void {
    this.destroyed = true;
    if (this.hasPlot && this.plotly) {
      this.plotly.purge(this.plotlyDiv);
      this.hasPlot = false;
    }
  }
}
