import { expressionToLatex } from "./latex.js";
import { compileExpression, evaluateExpression } from "./mathEngine.js";
import type { ReportStepItem } from "./nodeReports.js";
import type { Vector3 } from "./vectorOps.js";

const fmt = (n: number): string =>
  !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));

const fmtAngleLatex = (rad: number): string => {
  if (Math.abs(rad) < 1e-4) return "0";
  if (Math.abs(rad - Math.PI / 2) < 1e-3) return "\\frac{\\pi}{2}";
  if (Math.abs(rad - Math.PI) < 1e-3) return "\\pi";
  if (Math.abs(rad - (3 * Math.PI) / 2) < 1e-3) return "\\frac{3\\pi}{2}";
  if (Math.abs(rad - 2 * Math.PI) < 1e-3) return "2\\pi";
  return fmt(rad);
};

function cross3(a: Vector3, b: Vector3): Vector3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function dot3(a: Vector3, b: Vector3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function norm3(a: Vector3): number {
  return Math.hypot(a[0], a[1], a[2]);
}

// ============================================================================
// 1. INTEGRALES DOBLES 3D (Rectangular, Tipo I, Polar)
// ============================================================================

export type DoubleIntegralRegionKind = "rect" | "type1" | "polar";

export interface RiemannPrism3D {
  corners: Array<[number, number]>;
  xc: number;
  yc: number;
  zTop: number;
  area: number;
  volume: number;
}

export interface DoubleIntegral3DStudyResult {
  functionExpr: string;
  regionType: DoubleIntegralRegionKind;
  integralValue: number;
  riemannSum: number;
  absoluteError: number;
  regionArea: number;
  averageValue: number;
  nx: number;
  ny: number;
  surfaceMesh: { x: number[][]; y: number[][]; z: number[][] };
  baseBoundary: Array<[number, number]>;
  prisms: RiemannPrism3D[];
  latexIntegral: string;
  plainIntegral: string;
  steps: ReportStepItem[];
}

export function computeDoubleIntegral3DStudy(input: {
  functionExpr: string;
  regionType?: DoubleIntegralRegionKind;
  xDomain?: [number, number];
  yDomain?: [number, number];
  yLower?: string;
  yUpper?: string;
  rDomain?: [number, number];
  thetaDomain?: [number, number];
  nx?: number;
  ny?: number;
  scope?: Record<string, number>;
}): DoubleIntegral3DStudyResult {
  const regionType: DoubleIntegralRegionKind = input.regionType ?? "rect";
  const scope = input.scope ?? {};
  const nx = Math.min(24, Math.max(2, Math.round(input.nx ?? 6)));
  const ny = Math.min(24, Math.max(2, Math.round(input.ny ?? 6)));

  const fComp = compileExpression(input.functionExpr);
  const f = (x: number, y: number): number => {
    const val = evaluateExpression(fComp, { ...scope, x, y });
    return Number.isFinite(val) ? val : 0;
  };

  const xDom: [number, number] = input.xDomain ?? [0, 2];
  const yDom: [number, number] = input.yDomain ?? [0, 2];
  const rDom: [number, number] = input.rDomain ?? [0, 2];
  const thDom: [number, number] = input.thetaDomain ?? [0, 2 * Math.PI];

  const yLowComp = input.yLower ? compileExpression(input.yLower) : null;
  const yUpComp = input.yUpper ? compileExpression(input.yUpper) : null;
  const evalYLow = (x: number): number =>
    yLowComp ? evaluateExpression(yLowComp, { ...scope, x }) : yDom[0];
  const evalYUp = (x: number): number =>
    yUpComp ? evaluateExpression(yUpComp, { ...scope, x }) : yDom[1];

  // High-resolution 2D midpoint quadrature (36 x 36)
  const qx = 36;
  const qy = 36;
  let integralValue = 0;
  let regionArea = 0;

  if (regionType === "rect") {
    const dx = (xDom[1] - xDom[0]) / qx;
    const dy = (yDom[1] - yDom[0]) / qy;
    for (let i = 0; i < qx; i++) {
      const xc = xDom[0] + (i + 0.5) * dx;
      for (let j = 0; j < qy; j++) {
        const yc = yDom[0] + (j + 0.5) * dy;
        const dA = dx * dy;
        regionArea += dA;
        integralValue += f(xc, yc) * dA;
      }
    }
  } else if (regionType === "type1") {
    const dx = (xDom[1] - xDom[0]) / qx;
    for (let i = 0; i < qx; i++) {
      const xc = xDom[0] + (i + 0.5) * dx;
      const y1 = evalYLow(xc);
      const y2 = evalYUp(xc);
      if (!Number.isFinite(y1) || !Number.isFinite(y2) || y2 <= y1) continue;
      const dy = (y2 - y1) / qy;
      for (let j = 0; j < qy; j++) {
        const yc = y1 + (j + 0.5) * dy;
        const dA = dx * dy;
        regionArea += dA;
        integralValue += f(xc, yc) * dA;
      }
    }
  } else {
    const r0 = Math.max(0, rDom[0]);
    const r1 = Math.max(r0, rDom[1]);
    const dr = (r1 - r0) / qx;
    const dth = (thDom[1] - thDom[0]) / qy;
    for (let i = 0; i < qx; i++) {
      const rc = r0 + (i + 0.5) * dr;
      for (let j = 0; j < qy; j++) {
        const thc = thDom[0] + (j + 0.5) * dth;
        const dA = rc * dr * dth;
        regionArea += dA;
        integralValue += f(rc * Math.cos(thc), rc * Math.sin(thc)) * dA;
      }
    }
  }

  // Riemann prisms for visualization (nx x ny)
  const prisms: RiemannPrism3D[] = [];
  let riemannSum = 0;

  if (regionType === "rect") {
    const dx = (xDom[1] - xDom[0]) / nx;
    const dy = (yDom[1] - yDom[0]) / ny;
    for (let i = 0; i < nx; i++) {
      const x0 = xDom[0] + i * dx;
      const x1 = x0 + dx;
      const xc = 0.5 * (x0 + x1);
      for (let j = 0; j < ny; j++) {
        const y0 = yDom[0] + j * dy;
        const y1 = y0 + dy;
        const yc = 0.5 * (y0 + y1);
        const zTop = f(xc, yc);
        const area = dx * dy;
        const volume = zTop * area;
        riemannSum += volume;
        prisms.push({
          corners: [
            [x0, y0],
            [x1, y0],
            [x1, y1],
            [x0, y1],
          ],
          xc,
          yc,
          zTop,
          area,
          volume,
        });
      }
    }
  } else if (regionType === "type1") {
    const dx = (xDom[1] - xDom[0]) / nx;
    for (let i = 0; i < nx; i++) {
      const x0 = xDom[0] + i * dx;
      const x1 = x0 + dx;
      const xc = 0.5 * (x0 + x1);
      const y1 = evalYLow(xc);
      const y2 = evalYUp(xc);
      if (!Number.isFinite(y1) || !Number.isFinite(y2) || y2 <= y1) continue;
      const dy = (y2 - y1) / ny;
      for (let j = 0; j < ny; j++) {
        const yb0 = y1 + j * dy;
        const yb1 = yb0 + dy;
        const yc = 0.5 * (yb0 + yb1);
        const zTop = f(xc, yc);
        const area = dx * dy;
        const volume = zTop * area;
        riemannSum += volume;
        prisms.push({
          corners: [
            [x0, yb0],
            [x1, yb0],
            [x1, yb1],
            [x0, yb1],
          ],
          xc,
          yc,
          zTop,
          area,
          volume,
        });
      }
    }
  } else {
    const r0 = Math.max(0, rDom[0]);
    const r1 = Math.max(r0, rDom[1]);
    const dr = (r1 - r0) / nx;
    const dth = (thDom[1] - thDom[0]) / ny;
    for (let i = 0; i < nx; i++) {
      const ra = r0 + i * dr;
      const rb = ra + dr;
      const rc = 0.5 * (ra + rb);
      for (let j = 0; j < ny; j++) {
        const tha = thDom[0] + j * dth;
        const thb = tha + dth;
        const thc = 0.5 * (tha + thb);
        const xc = rc * Math.cos(thc);
        const yc = rc * Math.sin(thc);
        const zTop = f(xc, yc);
        const area = 0.5 * (rb * rb - ra * ra) * dth;
        const volume = zTop * area;
        riemannSum += volume;
        prisms.push({
          corners: [
            [ra * Math.cos(tha), ra * Math.sin(tha)],
            [rb * Math.cos(tha), rb * Math.sin(tha)],
            [rb * Math.cos(thb), rb * Math.sin(thb)],
            [ra * Math.cos(thb), ra * Math.sin(thb)],
          ],
          xc,
          yc,
          zTop,
          area,
          volume,
        });
      }
    }
  }

  // Smooth surface mesh directly over R
  const nu = 24;
  const nv = 24;
  const sx: number[][] = [];
  const sy: number[][] = [];
  const sz: number[][] = [];
  for (let j = 0; j <= nv; j++) {
    const vFrac = j / nv;
    const rx: number[] = [];
    const ry: number[] = [];
    const rz: number[] = [];
    for (let i = 0; i <= nu; i++) {
      const uFrac = i / nu;
      let px: number;
      let py: number;
      if (regionType === "rect") {
        px = xDom[0] + uFrac * (xDom[1] - xDom[0]);
        py = yDom[0] + vFrac * (yDom[1] - yDom[0]);
      } else if (regionType === "type1") {
        px = xDom[0] + uFrac * (xDom[1] - xDom[0]);
        const y1 = evalYLow(px);
        const y2 = evalYUp(px);
        py = y1 + vFrac * (y2 - y1);
      } else {
        const r0 = Math.max(0, rDom[0]);
        const r1 = Math.max(r0, rDom[1]);
        const rVal = r0 + uFrac * (r1 - r0);
        const thVal = thDom[0] + vFrac * (thDom[1] - thDom[0]);
        px = rVal * Math.cos(thVal);
        py = rVal * Math.sin(thVal);
      }
      rx.push(px);
      ry.push(py);
      rz.push(f(px, py));
    }
    sx.push(rx);
    sy.push(ry);
    sz.push(rz);
  }

  // Boundary outline of R on z = 0
  const baseBoundary: Array<[number, number]> = [];
  if (regionType === "rect") {
    baseBoundary.push(
      [xDom[0], yDom[0]],
      [xDom[1], yDom[0]],
      [xDom[1], yDom[1]],
      [xDom[0], yDom[1]],
      [xDom[0], yDom[0]],
    );
  } else if (regionType === "type1") {
    for (let i = 0; i <= 32; i++) {
      const px = xDom[0] + (i / 32) * (xDom[1] - xDom[0]);
      baseBoundary.push([px, evalYLow(px)]);
    }
    for (let i = 32; i >= 0; i--) {
      const px = xDom[0] + (i / 32) * (xDom[1] - xDom[0]);
      baseBoundary.push([px, evalYUp(px)]);
    }
    if (baseBoundary.length > 0) baseBoundary.push(baseBoundary[0]!);
  } else {
    const r0 = Math.max(0, rDom[0]);
    const r1 = Math.max(r0, rDom[1]);
    for (let j = 0; j <= 48; j++) {
      const th = thDom[0] + (j / 48) * (thDom[1] - thDom[0]);
      baseBoundary.push([r1 * Math.cos(th), r1 * Math.sin(th)]);
    }
    for (let j = 48; j >= 0; j--) {
      const th = thDom[0] + (j / 48) * (thDom[1] - thDom[0]);
      baseBoundary.push([r0 * Math.cos(th), r0 * Math.sin(th)]);
    }
    if (baseBoundary.length > 0) baseBoundary.push(baseBoundary[0]!);
  }

  const averageValue = regionArea > 1e-12 ? integralValue / regionArea : 0;
  const absoluteError = Math.abs(riemannSum - integralValue);

  const integrandTex =
    input.functionExpr.trim().length <= 24
      ? `\\left(${expressionToLatex(input.functionExpr)}\\right)`
      : "f(x,y)";
  const yLowTex = input.yLower ? expressionToLatex(input.yLower) : fmt(yDom[0]);
  const yUpTex = input.yUpper ? expressionToLatex(input.yUpper) : fmt(yDom[1]);

  const latexIntegral =
    regionType === "rect"
      ? `\\int_{${fmt(xDom[0])}}^{${fmt(xDom[1])}}\\int_{${fmt(yDom[0])}}^{${fmt(yDom[1])}} ${integrandTex}\\,dy\\,dx`
      : regionType === "type1"
        ? `\\int_{${fmt(xDom[0])}}^{${fmt(xDom[1])}}\\int_{${yLowTex}}^{${yUpTex}} ${integrandTex}\\,dy\\,dx`
        : `\\int_{${fmtAngleLatex(thDom[0])}}^{${fmtAngleLatex(thDom[1])}}\\int_{${fmt(rDom[0])}}^{${fmt(rDom[1])}} f(r\\cos\\theta, r\\sin\\theta)\\,r\\,dr\\,d\\theta`;

  const plainIntegral =
    regionType === "polar"
      ? `∬_R f(r cos θ, r sin θ) r dr dθ`
      : `∬_R (${input.functionExpr}) dA`;

  return {
    functionExpr: input.functionExpr,
    regionType,
    integralValue,
    riemannSum,
    absoluteError,
    regionArea,
    averageValue,
    nx,
    ny,
    surfaceMesh: { x: sx, y: sy, z: sz },
    baseBoundary,
    prisms,
    latexIntegral,
    plainIntegral,
    steps: [
      {
        title: "Plantear los límites iterados sobre la región R",
        expression:
          regionType === "polar"
            ? `r ∈ [${fmt(rDom[0])}, ${fmt(rDom[1])}],  θ ∈ [${fmt(thDom[0])}, ${fmt(thDom[1])}],  dA = r dr dθ`
            : regionType === "type1"
              ? `x ∈ [${fmt(xDom[0])}, ${fmt(xDom[1])}],  ${input.yLower ?? fmt(yDom[0])} ≤ y ≤ ${input.yUpper ?? fmt(yDom[1])}`
              : `R = [${fmt(xDom[0])}, ${fmt(xDom[1])}] × [${fmt(yDom[0])}, ${fmt(yDom[1])}]`,
        explanation:
          regionType === "polar"
            ? "En coordenadas polares el elemento de área incluye el factor Jacobiano r."
            : "Por el teorema de Fubini se integra primero en la variable interna y luego en la externa.",
      },
      {
        title: "Aproximación por suma doble de Riemann",
        expression: `S(${nx}×${ny}) = ∑ f(xᵢ*, yⱼ*) ΔAᵢⱼ ≈ ${fmt(riemannSum)}`,
        explanation: `Cada columna 3D representa el volumen con signo sobre una subcelda de la partición (${prisms.length} prismas).`,
      },
      {
        title: "Integral numérica de referencia y valor promedio",
        expression: `∬_R f dA ≈ ${fmt(integralValue)},  Área(R) ≈ ${fmt(regionArea)},  f̄ ≈ ${fmt(averageValue)}`,
        explanation: `Error de la partición actual respecto a la cuadratura fina: |Δ| ≈ ${fmt(absoluteError)}.`,
      },
    ],
  };
}

// ============================================================================
// 2. TRANSFORMACIÓN Y JACOBIANO 2D (u, v) -> (x, y)
// ============================================================================

export interface JacobianCurve2D {
  x: number[];
  y: number[];
}

export interface Jacobian2DStudyResult {
  xExpr: string;
  yExpr: string;
  uDomain: [number, number];
  vDomain: [number, number];
  point: [number, number];
  imagePoint: [number, number];
  matrix: [[number, number], [number, number]];
  detAtPoint: number;
  absDetAtPoint: number;
  orientationLabel: string;
  sourceArea: number;
  imageArea: number;
  avgScale: number;
  sourceCurves: JacobianCurve2D[];
  imageCurves: JacobianCurve2D[];
  sourceCell: Array<[number, number]>;
  imageCell: Array<[number, number]>;
  tu: [number, number];
  tv: [number, number];
  steps: ReportStepItem[];
}

export function computeJacobian2DStudy(input: {
  xExpr: string;
  yExpr: string;
  uDomain: [number, number];
  vDomain: [number, number];
  point?: [number, number];
  gridLines?: number;
  scope?: Record<string, number>;
}): Jacobian2DStudyResult {
  const scope = input.scope ?? {};
  const [uMin, uMax] = input.uDomain;
  const [vMin, vMax] = input.vDomain;
  const gridLines = Math.min(16, Math.max(3, Math.round(input.gridLines ?? 7)));
  const u0 = input.point?.[0] ?? 0.5 * (uMin + uMax);
  const v0 = input.point?.[1] ?? 0.5 * (vMin + vMax);

  const xComp = compileExpression(input.xExpr);
  const yComp = compileExpression(input.yExpr);
  const evalT = (u: number, v: number): [number, number] => [
    evaluateExpression(xComp, { ...scope, u, v }),
    evaluateExpression(yComp, { ...scope, u, v }),
  ];

  const h = 1e-5;
  const jacobianAt = (u: number, v: number) => {
    const [xuP, yuP] = evalT(u + h, v);
    const [xuM, yuM] = evalT(u - h, v);
    const [xvP, yvP] = evalT(u, v + h);
    const [xvM, yvM] = evalT(u, v - h);
    const xu = (xuP - xuM) / (2 * h);
    const yu = (yuP - yuM) / (2 * h);
    const xv = (xvP - xvM) / (2 * h);
    const yv = (yvP - yvM) / (2 * h);
    const det = xu * yv - xv * yu;
    return { xu, xv, yu, yv, det };
  };

  const imagePoint = evalT(u0, v0);
  const j0 = jacobianAt(u0, v0);
  const detAtPoint = j0.det;
  const absDetAtPoint = Math.abs(detAtPoint);
  const orientationLabel =
    detAtPoint > 1e-6
      ? "Preserva orientación (J > 0)"
      : detAtPoint < -1e-6
        ? "Invierte orientación (J < 0)"
        : "Transformación singular en P₀ (J ≈ 0)";

  // Integrate image area ∬ |J(u, v)| du dv
  const nq = 28;
  const duq = (uMax - uMin) / nq;
  const dvq = (vMax - vMin) / nq;
  let imageArea = 0;
  for (let i = 0; i < nq; i++) {
    const uc = uMin + (i + 0.5) * duq;
    for (let j = 0; j < nq; j++) {
      const vc = vMin + (j + 0.5) * dvq;
      const { det } = jacobianAt(uc, vc);
      if (Number.isFinite(det)) imageArea += Math.abs(det) * duq * dvq;
    }
  }
  const sourceArea = Math.abs((uMax - uMin) * (vMax - vMin));
  const avgScale = sourceArea > 1e-12 ? imageArea / sourceArea : 0;

  // Source & image grid curves
  const sourceCurves: JacobianCurve2D[] = [];
  const imageCurves: JacobianCurve2D[] = [];
  const samples = 40;

  for (let i = 0; i < gridLines; i++) {
    const uVal = uMin + (i / (gridLines - 1)) * (uMax - uMin);
    const sx: number[] = [];
    const sy: number[] = [];
    const ix: number[] = [];
    const iy: number[] = [];
    for (let s = 0; s <= samples; s++) {
      const vVal = vMin + (s / samples) * (vMax - vMin);
      sx.push(uVal);
      sy.push(vVal);
      const [px, py] = evalT(uVal, vVal);
      ix.push(px);
      iy.push(py);
    }
    sourceCurves.push({ x: sx, y: sy });
    imageCurves.push({ x: ix, y: iy });
  }
  for (let j = 0; j < gridLines; j++) {
    const vVal = vMin + (j / (gridLines - 1)) * (vMax - vMin);
    const sx: number[] = [];
    const sy: number[] = [];
    const ix: number[] = [];
    const iy: number[] = [];
    for (let s = 0; s <= samples; s++) {
      const uVal = uMin + (s / samples) * (uMax - uMin);
      sx.push(uVal);
      sy.push(vVal);
      const [px, py] = evalT(uVal, vVal);
      ix.push(px);
      iy.push(py);
    }
    sourceCurves.push({ x: sx, y: sy });
    imageCurves.push({ x: ix, y: iy });
  }

  // Highlighted differential cell at (u0, v0)
  const duCell = (uMax - uMin) / (gridLines - 1);
  const dvCell = (vMax - vMin) / (gridLines - 1);
  const uA = Math.min(u0, uMax - duCell);
  const vA = Math.min(v0, vMax - dvCell);
  const sourceCell: Array<[number, number]> = [
    [uA, vA],
    [uA + duCell, vA],
    [uA + duCell, vA + dvCell],
    [uA, vA + dvCell],
    [uA, vA],
  ];
  const imageCell: Array<[number, number]> = sourceCell.map(([uu, vv]) => evalT(uu, vv));

  return {
    xExpr: input.xExpr,
    yExpr: input.yExpr,
    uDomain: input.uDomain,
    vDomain: input.vDomain,
    point: [u0, v0],
    imagePoint,
    matrix: [
      [j0.xu, j0.xv],
      [j0.yu, j0.yv],
    ],
    detAtPoint,
    absDetAtPoint,
    orientationLabel,
    sourceArea,
    imageArea,
    avgScale,
    sourceCurves,
    imageCurves,
    sourceCell,
    imageCell,
    tu: [j0.xu * duCell, j0.yu * duCell],
    tv: [j0.xv * dvCell, j0.yv * dvCell],
    steps: [
      {
        title: "Calcular la matriz Jacobiana ∂(x, y)/∂(u, v) en P₀",
        expression: `J(${fmt(u0)}, ${fmt(v0)}) = [[${fmt(j0.xu)}, ${fmt(j0.xv)}], [${fmt(j0.yu)}, ${fmt(j0.yv)}]]`,
        explanation: "Las columnas son los vectores tangentes T_u = (∂x/∂u, ∂y/∂u) y T_v = (∂x/∂v, ∂y/∂v).",
      },
      {
        title: "Evaluar el determinante Jacobiano y el factor local de área",
        expression: `det(J) = (${fmt(j0.xu)})(${fmt(j0.yv)}) - (${fmt(j0.xv)})(${fmt(j0.yu)}) = ${fmt(detAtPoint)}  ⇒  |J| = ${fmt(absDetAtPoint)}`,
        explanation: `${orientationLabel}. Un rectángulo infinitesimal du·dv se escala por |J| en el plano (x, y).`,
      },
      {
        title: "Integrar la deformación global del área",
        expression: `Área(D_uv) = ${fmt(sourceArea)}  →  Área(R_xy) = ∬ |J| du dv ≈ ${fmt(imageArea)}`,
        explanation: `Razón de cambio de área media sobre el dominio: ${fmt(avgScale)}×.`,
      },
    ],
  };
}

// ============================================================================
// 3. INTEGRAL DE LÍNEA Y TEOREMA DE GREEN
// ============================================================================

export interface LineIntegralStudyResult {
  fieldP: string;
  fieldQ: string;
  scalarExpr: string;
  xExpr: string;
  yExpr: string;
  tDomain: [number, number];
  isClosed: boolean;
  workIntegral: number;
  scalarIntegral: number;
  arcLength: number;
  signedArea: number;
  greenDoubleIntegral: number | null;
  greenError: number | null;
  isConservativeApprox: boolean;
  maxAbsCurl: number;
  curveX: number[];
  curveY: number[];
  tangentialPower: number[];
  fieldArrows: Array<{ x: number; y: number; dx: number; dy: number }>;
  curlGrid: { x: number[]; y: number[]; z: number[][] } | null;
  steps: ReportStepItem[];
}

function pointInPolygon(px: number, py: number, polyX: number[], polyY: number[]): boolean {
  let inside = false;
  for (let i = 0, j = polyX.length - 1; i < polyX.length; j = i++) {
    const xi = polyX[i]!;
    const yi = polyY[i]!;
    const xj = polyX[j]!;
    const yj = polyY[j]!;
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-18) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function computeLineIntegralStudy(input: {
  fieldP: string;
  fieldQ: string;
  scalarExpr?: string;
  xExpr: string;
  yExpr: string;
  tDomain: [number, number];
  closed?: boolean;
  scope?: Record<string, number>;
}): LineIntegralStudyResult {
  const scope = input.scope ?? {};
  const scalarExpr = input.scalarExpr?.trim() || "1";
  const [t0, t1] = input.tDomain;

  const pComp = compileExpression(input.fieldP);
  const qComp = compileExpression(input.fieldQ);
  const fComp = compileExpression(scalarExpr);
  const xComp = compileExpression(input.xExpr);
  const yComp = compileExpression(input.yExpr);

  const P = (x: number, y: number) => evaluateExpression(pComp, { ...scope, x, y });
  const Q = (x: number, y: number) => evaluateExpression(qComp, { ...scope, x, y });
  const Fscalar = (x: number, y: number) => evaluateExpression(fComp, { ...scope, x, y });
  const rx = (t: number) => evaluateExpression(xComp, { ...scope, t });
  const ry = (t: number) => evaluateExpression(yComp, { ...scope, t });

  const h = 1e-4;
  const curlAt = (x: number, y: number): number => {
    const dQdx = (Q(x + h, y) - Q(x - h, y)) / (2 * h);
    const dPdy = (P(x, y + h) - P(x, y - h)) / (2 * h);
    return dQdx - dPdy;
  };

  // Composite Simpson's rule (N = 180 even subintervals)
  const N = 180;
  const dt = (t1 - t0) / N;
  let workIntegral = 0;
  let scalarIntegral = 0;
  let arcLength = 0;
  let signedArea = 0;

  const curveX: number[] = [];
  const curveY: number[] = [];
  const tangentialPower: number[] = [];
  let maxAbsCurl = 0;

  for (let i = 0; i <= N; i++) {
    const t = t0 + i * dt;
    const x = rx(t);
    const y = ry(t);
    const dxdt = (rx(t + h) - rx(t - h)) / (2 * h);
    const dydt = (ry(t + h) - ry(t - h)) / (2 * h);
    const speed = Math.hypot(dxdt, dydt);
    const px = P(x, y);
    const qy = Q(x, y);
    const power = px * dxdt + qy * dydt;
    const fVal = Fscalar(x, y);
    const w = i === 0 || i === N ? 1 : i % 2 === 0 ? 2 : 4;

    if (Number.isFinite(power)) workIntegral += (w * power * dt) / 3;
    if (Number.isFinite(speed)) {
      arcLength += (w * speed * dt) / 3;
      if (Number.isFinite(fVal)) scalarIntegral += (w * fVal * speed * dt) / 3;
    }
    if (Number.isFinite(x) && Number.isFinite(y)) {
      signedArea += (w * 0.5 * (x * dydt - y * dxdt) * dt) / 3;
      curveX.push(x);
      curveY.push(y);
      tangentialPower.push(speed > 1e-9 ? power / speed : 0);
      const c = Math.abs(curlAt(x, y));
      if (Number.isFinite(c) && c > maxAbsCurl) maxAbsCurl = c;
    }
  }

  const startX = curveX[0] ?? 0;
  const startY = curveY[0] ?? 0;
  const endX = curveX[curveX.length - 1] ?? 0;
  const endY = curveY[curveY.length - 1] ?? 0;
  const endpointsClose = Math.hypot(endX - startX, endY - startY) < 0.08;
  const isClosed = input.closed ?? endpointsClose;

  // Bounding box for field arrows and Green's double integral
  const minX = Math.min(...curveX, -1) - 0.6;
  const maxX = Math.max(...curveX, 1) + 0.6;
  const minY = Math.min(...curveY, -1) - 0.6;
  const maxY = Math.max(...curveY, 1) + 0.6;

  // Sample 9x9 vector field arrows
  const fieldArrows: Array<{ x: number; y: number; dx: number; dy: number }> = [];
  const fn = 8;
  const span = Math.max(maxX - minX, maxY - minY, 1);
  const arrowScale = (span / fn) * 0.55;
  for (let i = 0; i <= fn; i++) {
    const gx = minX + (i / fn) * (maxX - minX);
    for (let j = 0; j <= fn; j++) {
      const gy = minY + (j / fn) * (maxY - minY);
      const vx = P(gx, gy);
      const vy = Q(gx, gy);
      const mag = Math.hypot(vx, vy);
      if (Number.isFinite(mag) && mag > 1e-9) {
        fieldArrows.push({
          x: gx,
          y: gy,
          dx: (vx / mag) * arrowScale,
          dy: (vy / mag) * arrowScale,
        });
      }
    }
  }

  // Green's theorem interior check when closed
  let greenDoubleIntegral: number | null = null;
  let greenError: number | null = null;
  let curlGrid: { x: number[]; y: number[]; z: number[][] } | null = null;

  if (isClosed && endpointsClose && Math.abs(signedArea) > 1e-4) {
    const orientationSign = signedArea >= 0 ? 1 : -1;
    const gn = 34;
    const dxG = (maxX - minX) / gn;
    const dyG = (maxY - minY) / gn;
    let sumCurl = 0;
    const xs: number[] = [];
    const ys: number[] = [];
    const zs: number[][] = [];
    for (let i = 0; i < gn; i++) xs.push(minX + (i + 0.5) * dxG);
    for (let j = 0; j < gn; j++) {
      const gy = minY + (j + 0.5) * dyG;
      ys.push(gy);
      const row: number[] = [];
      for (let i = 0; i < gn; i++) {
        const gx = xs[i]!;
        if (pointInPolygon(gx, gy, curveX, curveY)) {
          const c = curlAt(gx, gy);
          if (Number.isFinite(c)) {
            sumCurl += c * dxG * dyG;
            if (Math.abs(c) > maxAbsCurl) maxAbsCurl = Math.abs(c);
            row.push(c);
          } else {
            row.push(Number.NaN);
          }
        } else {
          row.push(Number.NaN);
        }
      }
      zs.push(row);
    }
    greenDoubleIntegral = orientationSign * sumCurl;
    greenError = Math.abs(workIntegral - greenDoubleIntegral);
    curlGrid = { x: xs, y: ys, z: zs };
  }

  const isConservativeApprox = maxAbsCurl < 1e-3;

  return {
    fieldP: input.fieldP,
    fieldQ: input.fieldQ,
    scalarExpr,
    xExpr: input.xExpr,
    yExpr: input.yExpr,
    tDomain: input.tDomain,
    isClosed: isClosed && endpointsClose,
    workIntegral,
    scalarIntegral,
    arcLength,
    signedArea,
    greenDoubleIntegral,
    greenError,
    isConservativeApprox,
    maxAbsCurl,
    curveX,
    curveY,
    tangentialPower,
    fieldArrows,
    curlGrid,
    steps: [
      {
        title: "Parametrizar la curva y evaluar el trabajo vectorial",
        expression: `W = ∫_C F·dr = ∫[${fmt(t0)}, ${fmt(t1)}] (P·x'(t) + Q·y'(t)) dt ≈ ${fmt(workIntegral)}`,
        explanation: "Cuadratura compuesta de Simpson sobre la trayectoria orientada r(t).",
      },
      {
        title: "Longitud de arco e integral de línea escalar",
        expression: `L = ∫_C ds ≈ ${fmt(arcLength)},   ∫_C (${scalarExpr}) ds ≈ ${fmt(scalarIntegral)}`,
        explanation: "La integral escalar pondera el campo escalar f(x, y) por la rapidez ‖r'(t)‖.",
      },
      {
        title: isClosed && endpointsClose ? "Verificación por el Teorema de Green" : "Criterio de campo conservativo (rotacional escalar)",
        expression:
          greenDoubleIntegral !== null
            ? `∬_D (∂Q/∂x - ∂P/∂y) dA ≈ ${fmt(greenDoubleIntegral)}  (|Δ| ≈ ${fmt(greenError ?? 0)})`
            : `máx |∂Q/∂x - ∂P/∂y| ≈ ${fmt(maxAbsCurl)} ⇒ ${isConservativeApprox ? "Campo irrotacional/conservativo" : "Campo no conservativo"}`,
        explanation:
          greenDoubleIntegral !== null
            ? "La circulación en la frontera ∂D coincide con la integral doble del rotacional escalar sobre el interior D."
            : "Si ∂Q/∂x = ∂P/∂y en un dominio simplemente conexo, la integral depende solo de los extremos.",
      },
    ],
  };
}

// ============================================================================
// 4. SUPERFICIES PARAMETRIZADAS, ÁREA Y FLUJO 3D
// ============================================================================

export interface ParametricSurfaceStudyResult {
  xExpr: string;
  yExpr: string;
  zExpr: string;
  uDomain: [number, number];
  vDomain: [number, number];
  point: [number, number];
  point3D: Vector3;
  ru: Vector3;
  rv: Vector3;
  normal: Vector3;
  unitNormal: Vector3;
  areaFactorAtPoint: number;
  surfaceArea: number;
  fluxIntegral: number | null;
  mesh: { x: number[][]; y: number[][]; z: number[][] };
  uCurve: { x: number[]; y: number[]; z: number[] };
  vCurve: { x: number[]; y: number[]; z: number[] };
  fieldSamples: Array<{ pos: Vector3; vec: Vector3 }>;
  steps: ReportStepItem[];
}

export function computeParametricSurfaceStudy(input: {
  xExpr: string;
  yExpr: string;
  zExpr: string;
  uDomain: [number, number];
  vDomain: [number, number];
  point?: [number, number];
  field?: [string, string, string];
  orientation?: "positive" | "negative";
  scope?: Record<string, number>;
}): ParametricSurfaceStudyResult {
  const scope = input.scope ?? {};
  const [uMin, uMax] = input.uDomain;
  const [vMin, vMax] = input.vDomain;
  const u0 = input.point?.[0] ?? 0.5 * (uMin + uMax);
  const v0 = input.point?.[1] ?? 0.5 * (vMin + vMax);
  const orientSign = input.orientation === "negative" ? -1 : 1;

  const xComp = compileExpression(input.xExpr);
  const yComp = compileExpression(input.yExpr);
  const zComp = compileExpression(input.zExpr);

  const evalR = (u: number, v: number): Vector3 => [
    evaluateExpression(xComp, { ...scope, u, v }),
    evaluateExpression(yComp, { ...scope, u, v }),
    evaluateExpression(zComp, { ...scope, u, v }),
  ];

  const fieldComps = input.field
    ? [
        compileExpression(input.field[0]),
        compileExpression(input.field[1]),
        compileExpression(input.field[2]),
      ]
    : null;
  const evalF = (p: Vector3): Vector3 =>
    fieldComps
      ? [
          evaluateExpression(fieldComps[0]!, { ...scope, x: p[0], y: p[1], z: p[2] }),
          evaluateExpression(fieldComps[1]!, { ...scope, x: p[0], y: p[1], z: p[2] }),
          evaluateExpression(fieldComps[2]!, { ...scope, x: p[0], y: p[1], z: p[2] }),
        ]
      : [0, 0, 0];

  const h = 1e-4;
  const tangentsAt = (u: number, v: number) => {
    const ruP = evalR(u + h, v);
    const ruM = evalR(u - h, v);
    const rvP = evalR(u, v + h);
    const rvM = evalR(u, v - h);
    const ru: Vector3 = [
      (ruP[0] - ruM[0]) / (2 * h),
      (ruP[1] - ruM[1]) / (2 * h),
      (ruP[2] - ruM[2]) / (2 * h),
    ];
    const rv: Vector3 = [
      (rvP[0] - rvM[0]) / (2 * h),
      (rvP[1] - rvM[1]) / (2 * h),
      (rvP[2] - rvM[2]) / (2 * h),
    ];
    const rawN = cross3(ru, rv);
    const normal: Vector3 = [rawN[0] * orientSign, rawN[1] * orientSign, rawN[2] * orientSign];
    const mag = norm3(normal);
    const unitNormal: Vector3 = mag > 1e-10 ? [normal[0] / mag, normal[1] / mag, normal[2] / mag] : [0, 0, 1];
    return { ru, rv, normal, unitNormal, mag };
  };

  // Surface mesh + numerical integration (area & flux)
  const nu = 32;
  const nv = 28;
  const du = (uMax - uMin) / nu;
  const dv = (vMax - vMin) / nv;

  const mx: number[][] = [];
  const my: number[][] = [];
  const mz: number[][] = [];
  for (let j = 0; j <= nv; j++) {
    const v = vMin + j * dv;
    const rx: number[] = [];
    const ry: number[] = [];
    const rz: number[] = [];
    for (let i = 0; i <= nu; i++) {
      const u = uMin + i * du;
      const [px, py, pz] = evalR(u, v);
      rx.push(px);
      ry.push(py);
      rz.push(pz);
    }
    mx.push(rx);
    my.push(ry);
    mz.push(rz);
  }

  let surfaceArea = 0;
  let fluxSum = 0;
  const fieldSamples: Array<{ pos: Vector3; vec: Vector3 }> = [];

  for (let i = 0; i < nu; i++) {
    const uc = uMin + (i + 0.5) * du;
    for (let j = 0; j < nv; j++) {
      const vc = vMin + (j + 0.5) * dv;
      const { normal, mag } = tangentsAt(uc, vc);
      if (Number.isFinite(mag)) surfaceArea += mag * du * dv;
      if (fieldComps) {
        const pos = evalR(uc, vc);
        const fv = evalF(pos);
        const fl = dot3(fv, normal);
        if (Number.isFinite(fl)) fluxSum += fl * du * dv;
        if (i % 6 === 2 && j % 5 === 2) {
          fieldSamples.push({ pos, vec: fv });
        }
      }
    }
  }

  // Coordinate curves u = u0 and v = v0
  const uCurve = { x: [] as number[], y: [] as number[], z: [] as number[] };
  const vCurve = { x: [] as number[], y: [] as number[], z: [] as number[] };
  for (let k = 0; k <= 48; k++) {
    const f = k / 48;
    const pu = evalR(u0, vMin + f * (vMax - vMin));
    uCurve.x.push(pu[0]);
    uCurve.y.push(pu[1]);
    uCurve.z.push(pu[2]);
    const pv = evalR(uMin + f * (uMax - uMin), v0);
    vCurve.x.push(pv[0]);
    vCurve.y.push(pv[1]);
    vCurve.z.push(pv[2]);
  }

  const point3D = evalR(u0, v0);
  const t0 = tangentsAt(u0, v0);

  return {
    xExpr: input.xExpr,
    yExpr: input.yExpr,
    zExpr: input.zExpr,
    uDomain: input.uDomain,
    vDomain: input.vDomain,
    point: [u0, v0],
    point3D,
    ru: t0.ru,
    rv: t0.rv,
    normal: t0.normal,
    unitNormal: t0.unitNormal,
    areaFactorAtPoint: t0.mag,
    surfaceArea,
    fluxIntegral: fieldComps ? fluxSum : null,
    mesh: { x: mx, y: my, z: mz },
    uCurve,
    vCurve,
    fieldSamples,
    steps: [
      {
        title: "Vectores tangentes y normal en el punto paramétrico (u₀, v₀)",
        expression: `r_u = (${fmt(t0.ru[0])}, ${fmt(t0.ru[1])}, ${fmt(t0.ru[2])}),  r_v = (${fmt(t0.rv[0])}, ${fmt(t0.rv[1])}, ${fmt(t0.rv[2])})`,
        explanation: "Los vectores parciales r_u y r_v generan el plano tangente a la superficie parametrizada.",
      },
      {
        title: "Elemento diferencial de área dS = ‖r_u × r_v‖ du dv",
        expression: `N = (${fmt(t0.normal[0])}, ${fmt(t0.normal[1])}, ${fmt(t0.normal[2])}),  ‖N‖ = ${fmt(t0.mag)}  ⇒  Área(S) ≈ ${fmt(surfaceArea)}`,
        explanation: "El área superficial se obtiene integrando el módulo del producto vectorial fundamental.",
      },
      {
        title: fieldComps ? "Integral de flujo vectorial Φ = ∬_S F · n dS" : "Orientación normal unitaria",
        expression: fieldComps
          ? `Φ = ∬_S F(r(u,v)) · (r_u × r_v) du dv ≈ ${fmt(fluxSum)}`
          : `n(u₀, v₀) = (${fmt(t0.unitNormal[0])}, ${fmt(t0.unitNormal[1])}, ${fmt(t0.unitNormal[2])})`,
        explanation: fieldComps
          ? "Mide el flujo neto del campo vectorial F que atraviesa S en el sentido de la normal elegida."
          : "Invertir la orientación cambia el signo de la normal unitaria y de cualquier integral de flujo.",
      },
    ],
  };
}

// ============================================================================
// 5. TEOREMAS DE STOKES Y DIVERGENCIA (GAUSS-OSTROGRADSKI)
// ============================================================================

export type VectorTheoremMode = "stokes" | "gauss";
export type VectorTheoremShapeKind = "hemisphere" | "paraboloid" | "sphere" | "box" | "cylinder";

export interface TheoremMesh3D {
  x: number[][];
  y: number[][];
  z: number[][];
  name: string;
}

export interface VectorTheorem3DStudyResult {
  theorem: VectorTheoremMode;
  shape: VectorTheoremShapeKind;
  field: [string, string, string];
  lhsLabel: string;
  rhsLabel: string;
  lhsValue: number;
  rhsValue: number;
  discrepancy: number;
  relativeErrorPct: number;
  verified: boolean;
  meshes: TheoremMesh3D[];
  boundaryCurve: { x: number[]; y: number[]; z: number[] } | null;
  normalSamples: Array<{ pos: Vector3; dir: Vector3 }>;
  fieldSamples: Array<{ pos: Vector3; vec: Vector3 }>;
  equationLatex: string;
  equationPlain: string;
  steps: ReportStepItem[];
}

export function computeVectorTheorem3DStudy(input: {
  theorem: VectorTheoremMode;
  shape?: VectorTheoremShapeKind;
  radius?: number;
  height?: number;
  field: [string, string, string];
  scope?: Record<string, number>;
}): VectorTheorem3DStudyResult {
  const scope = input.scope ?? {};
  const theorem = input.theorem;
  const R = Math.max(0.25, input.radius ?? 2);
  const H = Math.max(0.25, input.height ?? 2);
  const defaultShape: VectorTheoremShapeKind = theorem === "stokes" ? "hemisphere" : "sphere";
  const shape: VectorTheoremShapeKind = input.shape ?? defaultShape;

  const pComp = compileExpression(input.field[0]);
  const qComp = compileExpression(input.field[1]);
  const rComp = compileExpression(input.field[2]);

  const evalF = (x: number, y: number, z: number): Vector3 => [
    evaluateExpression(pComp, { ...scope, x, y, z }),
    evaluateExpression(qComp, { ...scope, x, y, z }),
    evaluateExpression(rComp, { ...scope, x, y, z }),
  ];

  const h = 1e-4;
  const evalCurl = (x: number, y: number, z: number): Vector3 => {
    const fxP = evalF(x + h, y, z);
    const fxM = evalF(x - h, y, z);
    const fyP = evalF(x, y + h, z);
    const fyM = evalF(x, y - h, z);
    const fzP = evalF(x, y, z + h);
    const fzM = evalF(x, y, z - h);
    const dRdy = (fyP[2] - fyM[2]) / (2 * h);
    const dQdz = (fzP[1] - fzM[1]) / (2 * h);
    const dPdz = (fzP[0] - fzM[0]) / (2 * h);
    const dRdx = (fxP[2] - fxM[2]) / (2 * h);
    const dQdx = (fxP[1] - fxM[1]) / (2 * h);
    const dPdy = (fyP[0] - fyM[0]) / (2 * h);
    return [dRdy - dQdz, dPdz - dRdx, dQdx - dPdy];
  };

  const evalDiv = (x: number, y: number, z: number): number => {
    const dPdx = (evalF(x + h, y, z)[0] - evalF(x - h, y, z)[0]) / (2 * h);
    const dQdy = (evalF(x, y + h, z)[1] - evalF(x, y - h, z)[1]) / (2 * h);
    const dRdz = (evalF(x, y, z + h)[2] - evalF(x, y, z - h)[2]) / (2 * h);
    return dPdx + dQdy + dRdz;
  };

  const meshes: TheoremMesh3D[] = [];
  const normalSamples: Array<{ pos: Vector3; dir: Vector3 }> = [];
  const fieldSamples: Array<{ pos: Vector3; vec: Vector3 }> = [];
  let boundaryCurve: { x: number[]; y: number[]; z: number[] } | null = null;
  let lhsValue = 0;
  let rhsValue = 0;

  if (theorem === "stokes") {
    const stokesShape = shape === "paraboloid" ? "paraboloid" : "hemisphere";
    // Boundary circle C: x = R cos t, y = R sin t, z = 0 (CCW viewed from +Z)
    const Nt = 180;
    const dt = (2 * Math.PI) / Nt;
    const bx: number[] = [];
    const by: number[] = [];
    const bz: number[] = [];
    for (let i = 0; i <= Nt; i++) {
      const t = i * dt;
      const cx = R * Math.cos(t);
      const cy = R * Math.sin(t);
      const cz = 0;
      bx.push(cx);
      by.push(cy);
      bz.push(cz);
      const fv = evalF(cx, cy, cz);
      const dr: Vector3 = [-R * Math.sin(t), R * Math.cos(t), 0];
      const w = i === 0 || i === Nt ? 1 : i % 2 === 0 ? 2 : 4;
      lhsValue += (w * dot3(fv, dr) * dt) / 3;
      if (i < Nt && i % 22 === 0) {
        fieldSamples.push({ pos: [cx, cy, cz], vec: fv });
      }
    }
    boundaryCurve = { x: bx, y: by, z: bz };

    // Surface S with upward normal (+Z)
    const nu = 28;
    const nv = 36;
    const sx: number[][] = [];
    const sy: number[][] = [];
    const sz: number[][] = [];

    if (stokesShape === "hemisphere") {
      // r(phi, theta) = (R sin phi cos theta, R sin phi sin theta, R cos phi), phi in [0, pi/2]
      const dphi = (0.5 * Math.PI) / nu;
      const dth = (2 * Math.PI) / nv;
      for (let i = 0; i <= nu; i++) {
        const phi = i * dphi;
        const rx: number[] = [];
        const ry: number[] = [];
        const rz: number[] = [];
        for (let j = 0; j <= nv; j++) {
          const th = j * dth;
          rx.push(R * Math.sin(phi) * Math.cos(th));
          ry.push(R * Math.sin(phi) * Math.sin(th));
          rz.push(R * Math.cos(phi));
        }
        sx.push(rx);
        sy.push(ry);
        sz.push(rz);
      }
      meshes.push({ x: sx, y: sy, z: sz, name: `Hemisferio superior (R=${fmt(R)})` });

      for (let i = 0; i < nu; i++) {
        const phi = (i + 0.5) * dphi;
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);
        for (let j = 0; j < nv; j++) {
          const th = (j + 0.5) * dth;
          const pos: Vector3 = [R * sinP * Math.cos(th), R * sinP * Math.sin(th), R * cosP];
          const nUnit: Vector3 = [sinP * Math.cos(th), sinP * Math.sin(th), cosP];
          const dS = R * R * sinP * dphi * dth;
          const curl = evalCurl(pos[0], pos[1], pos[2]);
          rhsValue += dot3(curl, nUnit) * dS;
          if (i % 7 === 3 && j % 9 === 0) {
            normalSamples.push({ pos, dir: nUnit });
          }
        }
      }
    } else {
      // Paraboloid cap z = H * (1 - (r/R)^2), r in [0, R], theta in [0, 2pi]
      const dr = R / nu;
      const dth = (2 * Math.PI) / nv;
      for (let i = 0; i <= nu; i++) {
        const r = i * dr;
        const z = H * (1 - (r * r) / (R * R));
        const rx: number[] = [];
        const ry: number[] = [];
        const rz: number[] = [];
        for (let j = 0; j <= nv; j++) {
          const th = j * dth;
          rx.push(r * Math.cos(th));
          ry.push(r * Math.sin(th));
          rz.push(z);
        }
        sx.push(rx);
        sy.push(ry);
        sz.push(rz);
      }
      meshes.push({ x: sx, y: sy, z: sz, name: `Paraboloide z = ${fmt(H)}(1 - r²/${fmt(R * R)})` });

      // Upward normal vector dS_vec = (-z_x, -z_y, 1) dx dy = (2*H*x/R^2, 2*H*y/R^2, 1) * r dr dth
      for (let i = 0; i < nu; i++) {
        const r = (i + 0.5) * dr;
        const z = H * (1 - (r * r) / (R * R));
        for (let j = 0; j < nv; j++) {
          const th = (j + 0.5) * dth;
          const x = r * Math.cos(th);
          const y = r * Math.sin(th);
          const nVec: Vector3 = [(2 * H * x) / (R * R), (2 * H * y) / (R * R), 1];
          const curl = evalCurl(x, y, z);
          rhsValue += dot3(curl, nVec) * r * dr * dth;
          if (i % 7 === 3 && j % 9 === 0) {
            const m = norm3(nVec) || 1;
            normalSamples.push({ pos: [x, y, z], dir: [nVec[0] / m, nVec[1] / m, nVec[2] / m] });
          }
        }
      }
    }

    const discrepancy = Math.abs(lhsValue - rhsValue);
    const scale = Math.max(1, Math.abs(lhsValue), Math.abs(rhsValue));
    const relativeErrorPct = (discrepancy / scale) * 100;

    return {
      theorem: "stokes",
      shape: stokesShape,
      field: input.field,
      lhsLabel: "Circulación frontera ∮_∂S F · dr",
      rhsLabel: "Flujo del rotacional ∬_S (∇×F) · n dS",
      lhsValue,
      rhsValue,
      discrepancy,
      relativeErrorPct,
      verified: relativeErrorPct < 2.5,
      meshes,
      boundaryCurve,
      normalSamples,
      fieldSamples,
      equationLatex: `\\oint_{\\partial S} \\mathbf{F}\\cdot d\\mathbf{r} = \\iint_S (\\nabla \\times \\mathbf{F})\\cdot \\mathbf{n}\\,dS`,
      equationPlain: "∮_∂S F · dr = ∬_S (∇ × F) · n dS",
      steps: [
        {
          title: "Calcular la circulación en la curva frontera ∂S (orientación positiva)",
          expression: `∮_∂S F · dr ≈ ${fmt(lhsValue)}`,
          explanation: "Se integra F · r'(t) en sentido antihorario sobre la circunferencia frontera en z = 0 (regla de la mano derecha con normal hacia +Z).",
        },
        {
          title: "Evaluar el flujo del rotacional ∇ × F sobre la superficie S",
          expression: `∬_S (∇ × F) · n dS ≈ ${fmt(rhsValue)}`,
          explanation: "Se suma el componente normal del rotacional sobre la malla orientada de S.",
        },
        {
          title: "Comprobar la identidad del Teorema de Stokes",
          expression: `|LHS - RHS| ≈ ${fmt(discrepancy)}  (error relativo ≈ ${relativeErrorPct.toFixed(2)}%)`,
          explanation: "Ambas integrales coinciden independientemente de la forma de la superficie con la misma frontera.",
        },
      ],
    };
  }

  // GAUSS / DIVERGENCE THEOREM
  const gaussShape = shape === "box" || shape === "cylinder" ? shape : "sphere";

  if (gaussShape === "sphere") {
    const nu = 24;
    const nv = 32;
    const dphi = Math.PI / nu;
    const dth = (2 * Math.PI) / nv;
    const sx: number[][] = [];
    const sy: number[][] = [];
    const sz: number[][] = [];
    for (let i = 0; i <= nu; i++) {
      const phi = i * dphi;
      const rx: number[] = [];
      const ry: number[] = [];
      const rz: number[] = [];
      for (let j = 0; j <= nv; j++) {
        const th = j * dth;
        rx.push(R * Math.sin(phi) * Math.cos(th));
        ry.push(R * Math.sin(phi) * Math.sin(th));
        rz.push(R * Math.cos(phi));
      }
      sx.push(rx);
      sy.push(ry);
      sz.push(rz);
    }
    meshes.push({ x: sx, y: sy, z: sz, name: `Esfera cerrada (R=${fmt(R)})` });

    // LHS: Flux over sphere surface
    for (let i = 0; i < nu; i++) {
      const phi = (i + 0.5) * dphi;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      for (let j = 0; j < nv; j++) {
        const th = (j + 0.5) * dth;
        const nUnit: Vector3 = [sinP * Math.cos(th), sinP * Math.sin(th), cosP];
        const pos: Vector3 = [R * nUnit[0], R * nUnit[1], R * nUnit[2]];
        const fv = evalF(pos[0], pos[1], pos[2]);
        lhsValue += dot3(fv, nUnit) * R * R * sinP * dphi * dth;
        if (i % 6 === 3 && j % 8 === 0) {
          normalSamples.push({ pos, dir: nUnit });
          fieldSamples.push({ pos, vec: fv });
        }
      }
    }

    // RHS: Triple integral of div(F) in spherical coords
    const nr = 16;
    const np = 16;
    const nt = 24;
    const dr = R / nr;
    const dp = Math.PI / np;
    const dt = (2 * Math.PI) / nt;
    for (let ir = 0; ir < nr; ir++) {
      const rho = (ir + 0.5) * dr;
      for (let ip = 0; ip < np; ip++) {
        const phi = (ip + 0.5) * dp;
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);
        for (let it = 0; it < nt; it++) {
          const th = (it + 0.5) * dt;
          const x = rho * sinP * Math.cos(th);
          const y = rho * sinP * Math.sin(th);
          const z = rho * cosP;
          rhsValue += evalDiv(x, y, z) * rho * rho * sinP * dr * dp * dt;
        }
      }
    }
  } else if (gaussShape === "box") {
    const a = R;
    const b = R;
    const c = H / 2;
    const nf = 14;
    const addFace = (
      name: string,
      uMin: number,
      uMax: number,
      vMin: number,
      vMax: number,
      normal: Vector3,
      posFn: (u: number, v: number) => Vector3,
    ) => {
      const fx: number[][] = [];
      const fy: number[][] = [];
      const fz: number[][] = [];
      for (let i = 0; i <= 4; i++) {
        const u = uMin + (i / 4) * (uMax - uMin);
        const rx: number[] = [];
        const ry: number[] = [];
        const rz: number[] = [];
        for (let j = 0; j <= 4; j++) {
          const v = vMin + (j / 4) * (vMax - vMin);
          const p = posFn(u, v);
          rx.push(p[0]);
          ry.push(p[1]);
          rz.push(p[2]);
        }
        fx.push(rx);
        fy.push(ry);
        fz.push(rz);
      }
      meshes.push({ x: fx, y: fy, z: fz, name });

      const du = (uMax - uMin) / nf;
      const dv = (vMax - vMin) / nf;
      for (let i = 0; i < nf; i++) {
        const u = uMin + (i + 0.5) * du;
        for (let j = 0; j < nf; j++) {
          const v = vMin + (j + 0.5) * dv;
          const p = posFn(u, v);
          const fv = evalF(p[0], p[1], p[2]);
          lhsValue += dot3(fv, normal) * du * dv;
        }
      }
      const center = posFn(0.5 * (uMin + uMax), 0.5 * (vMin + vMax));
      normalSamples.push({ pos: center, dir: normal });
      fieldSamples.push({ pos: center, vec: evalF(center[0], center[1], center[2]) });
    };

    addFace("Cara +X", -b, b, -c, c, [1, 0, 0], (y, z) => [a, y, z]);
    addFace("Cara -X", -b, b, -c, c, [-1, 0, 0], (y, z) => [-a, y, z]);
    addFace("Cara +Y", -a, a, -c, c, [0, 1, 0], (x, z) => [x, b, z]);
    addFace("Cara -Y", -a, a, -c, c, [0, -1, 0], (x, z) => [x, -b, z]);
    addFace("Cara +Z", -a, a, -b, b, [0, 0, 1], (x, y) => [x, y, c]);
    addFace("Cara -Z", -a, a, -b, b, [0, 0, -1], (x, y) => [x, y, -c]);

    // RHS: Triple integral over box
    const nq = 14;
    const dx = (2 * a) / nq;
    const dy = (2 * b) / nq;
    const dz = (2 * c) / nq;
    for (let i = 0; i < nq; i++) {
      const x = -a + (i + 0.5) * dx;
      for (let j = 0; j < nq; j++) {
        const y = -b + (j + 0.5) * dy;
        for (let k = 0; k < nq; k++) {
          const z = -c + (k + 0.5) * dz;
          rhsValue += evalDiv(x, y, z) * dx * dy * dz;
        }
      }
    }
  } else {
    // Closed cylinder: radius R, z in [-H/2, H/2]
    const zMin = -H / 2;
    const zMax = H / 2;
    const nt = 32;
    const nz = 18;
    const dth = (2 * Math.PI) / nt;
    const dz = H / nz;

    // Lateral surface mesh
    const lx: number[][] = [];
    const ly: number[][] = [];
    const lz: number[][] = [];
    for (let k = 0; k <= nz; k++) {
      const z = zMin + k * dz;
      const rx: number[] = [];
      const ry: number[] = [];
      const rz: number[] = [];
      for (let j = 0; j <= nt; j++) {
        const th = j * dth;
        rx.push(R * Math.cos(th));
        ry.push(R * Math.sin(th));
        rz.push(z);
      }
      lx.push(rx);
      ly.push(ry);
      lz.push(rz);
    }
    meshes.push({ x: lx, y: ly, z: lz, name: `Cilindro cerrado (R=${fmt(R)}, H=${fmt(H)})` });

    // Top & bottom caps mesh
    for (const [zCap, nameCap] of [
      [zMax, "Tapa superior"],
      [zMin, "Tapa inferior"],
    ] as const) {
      const cx: number[][] = [];
      const cy: number[][] = [];
      const cz: number[][] = [];
      for (let ir = 0; ir <= 6; ir++) {
        const r = (ir / 6) * R;
        const rx: number[] = [];
        const ry: number[] = [];
        const rz: number[] = [];
        for (let j = 0; j <= nt; j++) {
          const th = j * dth;
          rx.push(r * Math.cos(th));
          ry.push(r * Math.sin(th));
          rz.push(zCap);
        }
        cx.push(rx);
        cy.push(ry);
        cz.push(rz);
      }
      meshes.push({ x: cx, y: cy, z: cz, name: nameCap });
    }

    // LHS: Lateral flux
    for (let k = 0; k < nz; k++) {
      const z = zMin + (k + 0.5) * dz;
      for (let j = 0; j < nt; j++) {
        const th = (j + 0.5) * dth;
        const nUnit: Vector3 = [Math.cos(th), Math.sin(th), 0];
        const pos: Vector3 = [R * nUnit[0], R * nUnit[1], z];
        const fv = evalF(pos[0], pos[1], pos[2]);
        lhsValue += dot3(fv, nUnit) * R * dth * dz;
        if (k === Math.floor(nz / 2) && j % 8 === 0) {
          normalSamples.push({ pos, dir: nUnit });
          fieldSamples.push({ pos, vec: fv });
        }
      }
    }
    // LHS: Top and bottom cap flux
    const nrCap = 16;
    const drCap = R / nrCap;
    for (let ir = 0; ir < nrCap; ir++) {
      const r = (ir + 0.5) * drCap;
      for (let j = 0; j < nt; j++) {
        const th = (j + 0.5) * dth;
        const x = r * Math.cos(th);
        const y = r * Math.sin(th);
        lhsValue += evalF(x, y, zMax)[2] * r * drCap * dth;
        lhsValue -= evalF(x, y, zMin)[2] * r * drCap * dth;
      }
    }
    normalSamples.push({ pos: [0, 0, zMax], dir: [0, 0, 1] });
    normalSamples.push({ pos: [0, 0, zMin], dir: [0, 0, -1] });

    // RHS: Triple integral in cylindrical coords
    const nr = 14;
    const ntc = 24;
    const nzc = 14;
    const drc = R / nr;
    const dtc = (2 * Math.PI) / ntc;
    const dzc = H / nzc;
    for (let ir = 0; ir < nr; ir++) {
      const r = (ir + 0.5) * drc;
      for (let it = 0; it < ntc; it++) {
        const th = (it + 0.5) * dtc;
        const x = r * Math.cos(th);
        const y = r * Math.sin(th);
        for (let iz = 0; iz < nzc; iz++) {
          const z = zMin + (iz + 0.5) * dzc;
          rhsValue += evalDiv(x, y, z) * r * drc * dtc * dzc;
        }
      }
    }
  }

  const discrepancy = Math.abs(lhsValue - rhsValue);
  const scale = Math.max(1, Math.abs(lhsValue), Math.abs(rhsValue));
  const relativeErrorPct = (discrepancy / scale) * 100;

  return {
    theorem: "gauss",
    shape: gaussShape,
    field: input.field,
    lhsLabel: "Flujo exterior total ∯_∂E F · n dS",
    rhsLabel: "Integral triple ∭_E (∇ · F) dV",
    lhsValue,
    rhsValue,
    discrepancy,
    relativeErrorPct,
    verified: relativeErrorPct < 2.5,
    meshes,
    boundaryCurve: null,
    normalSamples,
    fieldSamples,
    equationLatex: `\\oiint_{\\partial E} \\mathbf{F}\\cdot \\mathbf{n}\\,dS = \\iiint_E (\\nabla \\cdot \\mathbf{F})\\,dV`,
    equationPlain: "∯_∂E F · n dS = ∭_E (∇ · F) dV",
    steps: [
      {
        title: "Calcular el flujo saliente a través de la frontera cerrada ∂E",
        expression: `∯_∂E F · n dS ≈ ${fmt(lhsValue)}`,
        explanation: "Se integra F · n con normal unitaria exterior sobre toda la superficie cerrada que envuelve al sólido E.",
      },
      {
        title: "Integrar la divergencia ∇ · F en el volumen interior E",
        expression: `∭_E (∂P/∂x + ∂Q/∂y + ∂R/∂z) dV ≈ ${fmt(rhsValue)}`,
        explanation: "La divergencia mide la densidad local de fuentes (+) y sumideros (−) dentro del sólido.",
      },
      {
        title: "Comprobar la igualdad del Teorema de Gauss–Ostrogradski",
        expression: `|LHS - RHS| ≈ ${fmt(discrepancy)}  (error relativo ≈ ${relativeErrorPct.toFixed(2)}%)`,
        explanation: "El flujo neto que sale por la superficie cerrada equivale a la suma total de fuentes internas.",
      },
    ],
  };
}
