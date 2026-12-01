import type {
  AngleBetweenLinesNode,
  AngleBetweenPlanesNode,
  ConicNode,
  Coord3DNode,
  DoubleIntegral3DNode,
  FieldNode,
  GradientNode,
  Hessian3DNode,
  Jacobian2DNode,
  LagrangeNode,
  Limit2DNode,
  Line3DNode,
  LineIntegralNode,
  LinePlaneAngleNode,
  LinesDistanceNode,
  MathMDNode,
  ParametricSurfaceNode,
  Plane3DNode,
  Plane3DSubSpec,
  Point2DNode,
  Point3DCoordsSpec,
  Point3DNode,
  PointLineDistanceNode,
  PointPlaneDistanceNode,
  Quadric3DNode,
  TangentPlaneNode,
  VectorTheorem3DNode,
} from "@mathmd/ast";
import type { CalculusVizResult } from "./calculusViz.js";
import { resolveCircle } from "./conics/circleGeometry.js";
import { resolveEllipse } from "./conics/ellipseGeometry.js";
import { resolveHyperbola } from "./conics/hyperbolaGeometry.js";
import { resolveParabola } from "./conics/parabolaGeometry.js";
import { expressionToLatex } from "./latex.js";
import { compileExpression, evaluateExpression } from "./mathEngine.js";
import {
  computeCoord3DStudy,
  computeHessian3DStudy,
  computeLagrangeStudy,
  computeLimit2DStudy,
  computeQuadric3DStudy,
} from "./multivariableStudy.js";
import {
  computeDoubleIntegral3DStudy,
  computeJacobian2DStudy,
  computeLineIntegralStudy,
  computeParametricSurfaceStudy,
  computeVectorTheorem3DStudy,
} from "./vectorCalculusStudy.js";
import {
  computeKinematics,
  sampleVectorField2D,
} from "./vectorCalculus.js";
import {
  angleBetweenLines,
  angleBetweenPlanes,
  computeLine3DInfo,
  computePlane3DInfo,
  computePlaneFromPoints,
  computePlaneFromVectors,
  lineLineRelation,
  linePlaneAngle,
  linePlaneIntersection,
  linesDistance,
  planePlaneIntersection,
  pointLineDistance,
  pointPlaneDistance,
  type CrossProductScene,
  type CrossProductStudy,
  type ParallelepipedVolumeInfo,
  type Vector3,
} from "./vectorOps.js";
import type { VectorStudyResult } from "./vectorStudy.js";

export interface MathMDNodeHeaderInfo {
  tagLabel: string;
  latex?: string;
  rawTitle?: string;
}

export interface ReportMetricItem {
  label: string;
  value: string;
  isLatex?: boolean;
}

export interface ReportDetailSection {
  title: string;
  items: ReportMetricItem[];
}

export interface ReportStepItem {
  title: string;
  expression: string;
  explanation: string;
}

export interface StructuredNodeReport {
  variant:
    | "calculus"
    | "vector"
    | "contour"
    | "crossproduct"
    | "conic"
    | "plot2d"
    | "surface3d"
    | "curve3d"
    | "parametric2d"
    | "polar2d"
    | "vectorfield2d"
    | "flow2d"
    | "line3d"
    | "plane3d"
    | "anglebetweenlines"
    | "anglebetweenplanes"
    | "lineplaneangle"
    | "pointplanedistance"
    | "pointlinedistance"
    | "linesdistance"
    | "gradient"
    | "tangentplane"
    | "field"
    | "point2d"
    | "point3d"
    | "quadric3d"
    | "coord3d"
    | "limit2d"
    | "hessian3d"
    | "lagrange"
    | "doubleintegral3d"
    | "jacobian2d"
    | "lineintegral"
    | "parametricsurface"
    | "vectortheorem3d";
  ariaLabel: string;
  title: string;
  badge: string;
  eyebrow: string;
  mainEquationLatex: string;
  mainEquationPlain: string;
  highlights: ReportMetricItem[];
  sections: ReportDetailSection[];
  steps?: ReportStepItem[];
  showSteps?: boolean;
  warnings?: string[];
  error?: string;
}

export interface TrajectoryReadoutData {
  title: string;
  timeLabel: string;
  metrics: Array<[string, string]>;
}

const NODE_TYPE_LABELS: Readonly<Record<string, string>> = {
  plot2d: "Gráfica 2D",
  surface3d: "Superficie 3D",
  conic: "Secciones cónicas",
  curve3d: "Curva paramétrica 3D",
  parametric2d: "Curva paramétrica 2D",
  polar2d: "Coordenadas polares",
  contour: "Curvas de nivel 2D",
  vector2d: "Vectores 2D",
  vector3d: "Vectores 3D",
  vectorfield2d: "Campo vectorial 2D",
  flow2d: "Líneas de corriente 2D",
  crossproduct: "Producto vectorial",
  calculusviz: "Áreas e integrales",
  datachart: "Gráfica de datos",
  datatable: "Tabla de datos",
  functiontable: "Tabla de función",
  statistics: "Estadísticas descriptivas",
  slider: "Parámetro interactivo",
  checkbox: "Control lógico",
  point2d: "Punto en ℝ²",
  point3d: "Punto en ℝ³",
  line3d: "Recta en ℝ³",
  plane3d: "Plano en ℝ³",
  anglebetweenlines: "Ángulo entre dos rectas 3D",
  anglebetweenplanes: "Ángulo diedro entre dos planos 3D",
  lineplaneangle: "Ángulo e intersección Recta–Plano 3D",
  pointplanedistance: "Distancia Punto–Plano 3D",
  pointlinedistance: "Distancia Punto–Recta 3D",
  linesdistance: "Distancia entre dos rectas 3D",
  gradient: "Gradiente y derivada direccional",
  tangentplane: "Plano tangente y recta normal",
  field: "Campo vectorial 3D",
  quadric3d: "Superficies cuádricas y trazas 3D",
  coord3d: "Coordenadas cilíndricas y esféricas 3D",
  limit2d: "Límites multivariables por trayectorias",
  hessian3d: "Puntos críticos y Hessiana 3D",
  lagrange: "Multiplicadores de Lagrange",
  doubleintegral3d: "Integral doble 3D y sumas de Riemann",
  jacobian2d: "Transformación y Jacobiano 2D",
  lineintegral: "Integral de línea y Teorema de Green",
  parametricsurface: "Superficie parametrizada y flujo 3D",
  vectortheorem3d: "Teoremas de Stokes y Divergencia (Gauss)",
};

function resolvePoint3DCoords(spec: Point3DCoordsSpec): Vector3 {
  return Array.isArray(spec) ? [spec[0], spec[1], spec[2]] : [spec.x, spec.y, spec.z];
}

function evalScalarExpr(expr: string, scope: Record<string, number>): number {
  try {
    return evaluateExpression(compileExpression(expr), scope);
  } catch {
    return 0;
  }
}

function computeNumericalGradient2D(
  expr: string,
  x0: number,
  y0: number,
  h = 1e-5,
  scope: Record<string, number> = {},
): [number, number] {
  try {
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
  } catch {
    return [0, 0];
  }
}

export function formatCalculusLatex(
  node: Extract<MathMDNode, { type: "calculusviz" }>,
): {
  latex: string;
  rawTitle: string;
  title: string;
  eyebrow: string;
} {
  const fmtBound = (v: number): string =>
    Number.isFinite(v) ? String(Number(v.toPrecision(5))) : "?";
  const a = fmtBound(node.domain[0]);
  const b = fmtBound(node.domain[1]);
  const fTex = node.f ? expressionToLatex(node.f) : "f(x)";
  const gTex = node.g ? expressionToLatex(node.g) : "g(x)";
  const hTex = node.integrand ? expressionToLatex(node.integrand) : "1";

  switch (node.mode) {
    case "riemann":
      return {
        title: "Aproximación por sumas de Riemann",
        eyebrow: "Suma de Riemann",
        latex: `\\sum_{i=1}^{${node.partitions ?? "n"}} |(${fTex}) - (${gTex})|\\,\\Delta x`,
        rawTitle: `Riemann [${a}, ${b}]: ${node.f ?? "f"} y ${node.g ?? "g"}`,
      };
    case "area-dx":
      return {
        title: "Área entre curvas (integración respecto a x)",
        eyebrow: "Integral definida",
        latex: `A = \\int_{${a}}^{${b}} |(${fTex}) - (${gTex})|\\,dx`,
        rawTitle: `∫[${a},${b}] |(${node.f}) - (${node.g})| dx`,
      };
    case "area-dy":
      return {
        title: "Área entre curvas (integración respecto a y)",
        eyebrow: "Integral definida",
        latex: `A = \\int_{${a}}^{${b}} |(${fTex}) - (${gTex})|\\,dy`,
        rawTitle: `∫[${a},${b}] |(${node.f}) - (${node.g})| dy`,
      };
    case "area-pieces":
      return {
        title: "Área entre curvas por subintervalos",
        eyebrow: "Integral por tramos",
        latex: `A = \\sum_{k}\\int |(${fTex}) - (${gTex})|\\,dx`,
        rawTitle: `Área por tramos en [${a}, ${b}]`,
      };
    case "area-parametric": {
      const xTex = node.paramX ? expressionToLatex(node.paramX) : "x(t)";
      const yTex = node.paramY ? expressionToLatex(node.paramY) : "y(t)";
      return {
        title: "Área firmada bajo curva paramétrica",
        eyebrow: "Integral paramétrica",
        latex: `A = \\int_{${a}}^{${b}} (${yTex})\\,d(${xTex})`,
        rawTitle: `x(t)=${node.paramX}, y(t)=${node.paramY}`,
      };
    }
    case "area-polar":
      return {
        title: "Área en coordenadas polares",
        eyebrow: "Integral polar",
        latex: `A = \\frac{1}{2}\\int_{${a}}^{${b}} \\left((${fTex})^2 - (${gTex})^2\\right)d\\theta`,
        rawTitle: `½ ∫[${a},${b}] ((${node.f})² - (${node.g})²) dθ`,
      };
    case "double-region":
      return {
        title:
          node.order === "dxdy"
            ? "Integral doble — Región Tipo II (dx dy)"
            : "Integral doble — Región Tipo I (dy dx)",
        eyebrow: "Integral doble",
        latex: `I = \\int_{${a}}^{${b}}\\!\\int_{${fTex}}^{${gTex}} (${hTex})\\,${node.order === "dxdy" ? "dx\\,dy" : "dy\\,dx"}`,
        rawTitle: `∬ (${node.integrand ?? "1"}) dA`,
      };
    case "change-order":
      return {
        title: "Cambio de orden de integración",
        eyebrow: "Equivalencia de límites",
        latex: `\\int_{${a}}^{${b}}\\!\\int_{${fTex}}^{${gTex}} (${hTex})\\,dy\\,dx`,
        rawTitle: `Cambio de orden: [${a},${b}]`,
      };
    case "double-polar":
      return {
        title: "Integral doble en coordenadas polares",
        eyebrow: "Jacobiano polar r dr dθ",
        latex: `I = \\int_{${a}}^{${b}}\\!\\int_{${gTex}}^{${fTex}} (${hTex})\\,r\\,dr\\,d\\theta`,
        rawTitle: `∬ (${node.integrand ?? "1"}) r dr dθ`,
      };
    case "revolution":
      return {
        title:
          node.axis === "y"
            ? "Sólido de revolución — Cascarones (eje Y)"
            : `Sólido de revolución — ${node.method === "disks" ? "Discos" : "Arandelas"} (eje X)`,
        eyebrow: "Volumen de revolución",
        latex:
          node.axis === "y"
            ? `V = 2\\pi\\int_{${a}}^{${b}} |x - ${fmtBound(node.axisOffset ?? 0)}|\\,|${fTex} - ${gTex}|\\,dx`
            : `V = \\pi\\int_{${a}}^{${b}} \\left(R(x)^2 - r(x)^2\\right)dx`,
        rawTitle: `Revolución [${a},${b}] (${node.method ?? "disks"})`,
      };
    case "green": {
      const pTex = node.fieldP ? expressionToLatex(node.fieldP) : "P";
      const qTex = node.fieldQ ? expressionToLatex(node.fieldQ) : "Q";
      return {
        title: "Teorema de Green — Circulación y rotacional",
        eyebrow: "Teorema de Green",
        latex: `\\oint_{C} (${pTex})\\,dx + (${qTex})\\,dy = \\iint_{D} \\left(Q_x - P_y\\right)dA`,
        rawTitle: `∮ (${node.fieldP}) dx + (${node.fieldQ}) dy`,
      };
    }
  }
}

export function describeMathMDNodeHeader(node: MathMDNode): MathMDNodeHeaderInfo {
  const tagLabel =
    node.type === "calculusviz"
      ? node.mode === "riemann"
        ? "Sumas de Riemann"
        : "Áreas e integrales"
      : NODE_TYPE_LABELS[node.type] ?? `${node.type.toUpperCase()} • ${node.id}`;

  switch (node.type) {
    case "plot2d":
      return {
        tagLabel,
        latex: "y=" + expressionToLatex(node.equation),
        rawTitle: node.equation,
      };
    case "surface3d":
      return {
        tagLabel,
        latex: "z=" + expressionToLatex(node.equation),
        rawTitle: node.equation,
      };
    case "curve3d":
      return {
        tagLabel,
        latex:
          "\\mathbf{r}(t)=\\left(" +
          [node.x, node.y, node.z].map(expressionToLatex).join(",\\;") +
          "\\right)",
        rawTitle: [node.x, node.y, node.z].join(" , "),
      };
    case "parametric2d":
      return {
        tagLabel,
        latex:
          "\\mathbf{r}(t)=\\left(" +
          [node.x, node.y].map(expressionToLatex).join(",\\;") +
          "\\right)",
        rawTitle: [node.x, node.y].join(" , "),
      };
    case "polar2d":
      return {
        tagLabel,
        latex: "r(\\theta)=" + expressionToLatex(node.r),
        rawTitle: node.r,
      };
    case "contour":
      return {
        tagLabel,
        latex: "f(x,y)=" + expressionToLatex(node.function) + "=c",
        rawTitle: node.function,
      };
    case "vectorfield2d":
    case "flow2d":
      return {
        tagLabel,
        latex:
          "\\mathbf{F}(x,y)=\\left(" +
          [node.field[0], node.field[1]].map(expressionToLatex).join(",\\;") +
          "\\right)",
        rawTitle: `F(x,y) = (${node.field[0]}, ${node.field[1]})`,
      };
    case "vector2d":
    case "vector3d": {
      const fmtV = (arr: readonly number[]) =>
        "\\left(" +
        arr.map((v) => String(Number(v.toPrecision(5)))).join(",\\;") +
        "\\right)";
      const uTex = `\\mathbf{u}=${fmtV(node.vector)}`;
      const vTex =
        node.other && node.other.length > 0 ? `,\\;\\mathbf{v}=${fmtV(node.other)}` : "";
      return {
        tagLabel,
        latex: uTex + vTex,
        rawTitle: `u = (${node.vector.join(", ")})`,
      };
    }
    case "crossproduct": {
      const opTex = node.reverseOrder
        ? "\\mathbf{v}\\times\\mathbf{u}"
        : "\\mathbf{u}\\times\\mathbf{v}";
      return {
        tagLabel,
        latex: `${opTex},\\quad \\mathbf{u}=\\left(${node.u.join(",\\;")}\\right),\\;\\mathbf{v}=\\left(${node.v.join(",\\;")}\\right)`,
        rawTitle: `u = (${node.u.join(", ")}), v = (${node.v.join(", ")})`,
      };
    }
    case "conic": {
      try {
        const conicType = node.conicType ?? "circle";
        const canonical =
          conicType === "circle"
            ? resolveCircle(node).canonicalTex
            : conicType === "ellipse"
              ? resolveEllipse(node).canonicalTex
              : conicType === "parabola"
                ? resolveParabola(node).canonicalTex
                : resolveHyperbola(node).canonicalTex;
        return {
          tagLabel,
          latex: canonical,
          rawTitle: canonical,
        };
      } catch {
        return { tagLabel };
      }
    }
    case "calculusviz": {
      const info = formatCalculusLatex(node);
      return {
        tagLabel,
        latex: info.latex,
        rawTitle: info.rawTitle,
      };
    }
    case "line3d": {
      const pName = node.paramName ?? "t";
      return {
        tagLabel,
        latex: `\\mathbf{r}(${pName})=\\left(${node.point.join(",\\;")}\\right)+${pName}\\,\\left(${node.direction.join(",\\;")}\\right)`,
        rawTitle: `r(${pName}) = (${node.point.join(", ")}) + ${pName}·(${node.direction.join(", ")})`,
      };
    }
    case "plane3d": {
      const resolved = resolvePlaneSpec(node);
      return {
        tagLabel,
        latex: resolved.generalLatex,
        rawTitle: resolved.generalPlain,
      };
    }
    case "anglebetweenlines": {
      return {
        tagLabel,
        latex: `L_1:\\;\\mathbf{v}_1=\\left(${node.line1.direction.join(",\\;")}\\right),\\quad L_2:\\;\\mathbf{v}_2=\\left(${node.line2.direction.join(",\\;")}\\right)`,
        rawTitle: `v₁ = (${node.line1.direction.join(", ")}), v₂ = (${node.line2.direction.join(", ")})`,
      };
    }
    case "anglebetweenplanes": {
      const p1 = resolvePlaneSpec(node.plane1);
      const p2 = resolvePlaneSpec(node.plane2);
      return {
        tagLabel,
        latex: `\\Pi_1:\\;\\mathbf{n}_1=\\left(${p1.normal.join(",\\;")}\\right),\\quad \\Pi_2:\\;\\mathbf{n}_2=\\left(${p2.normal.join(",\\;")}\\right)`,
        rawTitle: `n₁ = (${p1.normal.join(", ")}), n₂ = (${p2.normal.join(", ")})`,
      };
    }
    case "lineplaneangle": {
      const p = resolvePlaneSpec(node.plane);
      return {
        tagLabel,
        latex: `L:\\;\\mathbf{v}=\\left(${node.line.direction.join(",\\;")}\\right),\\quad \\Pi:\\;\\mathbf{n}=\\left(${p.normal.join(",\\;")}\\right)`,
        rawTitle: `v = (${node.line.direction.join(", ")}), n = (${p.normal.join(", ")})`,
      };
    }
    case "pointplanedistance": {
      const pt = resolvePoint3DCoords(node.point);
      const p = resolvePlaneSpec(node.plane);
      return {
        tagLabel,
        latex: `P\\left(${pt.join(",\\;")}\\right),\\quad \\Pi:\\;${p.generalLatex}`,
        rawTitle: `P = (${pt.join(", ")}), Π: ${p.generalPlain}`,
      };
    }
    case "pointlinedistance": {
      const pt = resolvePoint3DCoords(node.point);
      return {
        tagLabel,
        latex: `P\\left(${pt.join(",\\;")}\\right),\\quad L:\\;\\mathbf{r}(t)=\\left(${node.line.point.join(",\\;")}\\right)+t\\,\\left(${node.line.direction.join(",\\;")}\\right)`,
        rawTitle: `P = (${pt.join(", ")}), v = (${node.line.direction.join(", ")})`,
      };
    }
    case "linesdistance": {
      return {
        tagLabel,
        latex: `L_1:\\;\\mathbf{v}_1=\\left(${node.line1.direction.join(",\\;")}\\right),\\quad L_2:\\;\\mathbf{v}_2=\\left(${node.line2.direction.join(",\\;")}\\right)`,
        rawTitle: `v₁ = (${node.line1.direction.join(", ")}), v₂ = (${node.line2.direction.join(", ")})`,
      };
    }
    case "gradient": {
      const fTex = expressionToLatex(node.function);
      return {
        tagLabel,
        latex: `\\nabla f(${node.point[0]},\\;${node.point[1]}),\\quad f(x,y)=${fTex}`,
        rawTitle: `∇f(${node.point[0]}, ${node.point[1]}), f(x,y) = ${node.function}`,
      };
    }
    case "tangentplane": {
      const fTex = expressionToLatex(node.function);
      return {
        tagLabel,
        latex: `z=${fTex}\\text{ en }P_0\\left(${node.point[0]},\\;${node.point[1]}\\right)`,
        rawTitle: `Plano tangente a z = ${node.function} en (${node.point[0]}, ${node.point[1]})`,
      };
    }
    case "field": {
      const compsTex = node.components.map(expressionToLatex).join(",\\;");
      const vars = node.dimensions === 3 ? "x,y,z" : "x,y";
      return {
        tagLabel: node.dimensions === 3 ? "Campo vectorial 3D" : "Campo vectorial 2D",
        latex: `\\mathbf{F}(${vars})=\\left(${compsTex}\\right)`,
        rawTitle: `F(${vars}) = (${node.components.join(", ")})`,
      };
    }
    case "point2d": {
      const lbl = node.label ?? "P";
      return {
        tagLabel,
        latex: `${lbl}\\left(${node.x},\\;${node.y}\\right)`,
        rawTitle: `${lbl}(${node.x}, ${node.y})`,
      };
    }
    case "point3d": {
      const lbl = node.label ?? "P";
      return {
        tagLabel,
        latex: `${lbl}\\left(${node.x},\\;${node.y},\\;${node.z}\\right)`,
        rawTitle: `${lbl}(${node.x}, ${node.y}, ${node.z})`,
      };
    }
    case "quadric3d": {
      const study = computeQuadric3DStudy(node);
      return {
        tagLabel,
        latex: study.canonicalLatex,
        rawTitle: `${study.title}: ${study.canonicalPlain}`,
      };
    }
    case "coord3d": {
      const study = computeCoord3DStudy(node);
      const [x, y, z] = study.cartesian;
      const sysTex = study.system === "cylindrical" ? "(r,\\theta,z)" : "(\\rho,\\theta,\\varphi)";
      return {
        tagLabel,
        latex: `P\\left(${x},\\;${y},\\;${z}\\right) \\leftrightarrow ${sysTex}`,
        rawTitle: study.mainEquationPlain,
      };
    }
    case "limit2d": {
      const fTex = expressionToLatex(node.function);
      return {
        tagLabel,
        latex: `\\lim_{(x,y)\\to(${node.point[0]},\\;${node.point[1]})} ${fTex}`,
        rawTitle: `lim_{(x,y)->(${node.point[0]}, ${node.point[1]})} ${node.function}`,
      };
    }
    case "hessian3d": {
      const fTex = expressionToLatex(node.function);
      return {
        tagLabel,
        latex: `H_f(${node.point[0]},\\;${node.point[1]}),\\quad f(x,y)=${fTex}`,
        rawTitle: `Hessiana de f(x,y) = ${node.function} en (${node.point[0]}, ${node.point[1]})`,
      };
    }
    case "lagrange": {
      const fTex = expressionToLatex(node.objective);
      const gTex = expressionToLatex(node.constraint);
      return {
        tagLabel,
        latex: `f=${fTex}\\;\\text{s.a.}\\; ${gTex}=${node.constraintValue}`,
        rawTitle: `Optimizar f(x,y) = ${node.objective} sujeto a ${node.constraint} = ${node.constraintValue}`,
      };
    }
    case "doubleintegral3d": {
      const fTex = expressionToLatex(node.function);
      return {
        tagLabel,
        latex: `\\iint_R \\left(${fTex}\\right)\\,dA`,
        rawTitle: `Integral doble 3D de f(x,y) = ${node.function}`,
      };
    }
    case "jacobian2d": {
      const xTex = expressionToLatex(node.xExpr);
      const yTex = expressionToLatex(node.yExpr);
      return {
        tagLabel,
        latex: `T(u,v)=\\left(${xTex},\\;${yTex}\\right)`,
        rawTitle: `Transformación (x,y) = (${node.xExpr}, ${node.yExpr})`,
      };
    }
    case "lineintegral": {
      const pTex = expressionToLatex(node.fieldP);
      const qTex = expressionToLatex(node.fieldQ);
      return {
        tagLabel,
        latex: `${node.closed !== false ? "\\oint_C" : "\\int_C"} \\left(${pTex}\\,dx + ${qTex}\\,dy\\right)`,
        rawTitle: `Integral de línea de F = (${node.fieldP}, ${node.fieldQ})`,
      };
    }
    case "parametricsurface": {
      const combinedLen = node.xExpr.length + node.yExpr.length + node.zExpr.length;
      const xTex = expressionToLatex(node.xExpr);
      const yTex = expressionToLatex(node.yExpr);
      const zTex = expressionToLatex(node.zExpr);
      const latex =
        combinedLen <= 38
          ? `\\mathbf{r}(u,v)=\\left(${xTex},\\;${yTex},\\;${zTex}\\right)`
          : `\\mathbf{r}(u,v)\\in\\mathbb{R}^3,\\; u\\in[${node.uDomain[0]},\\;${Number(node.uDomain[1].toPrecision(4))}],\\; v\\in[${node.vDomain[0]},\\;${Number(node.vDomain[1].toPrecision(4))}]`;
      return {
        tagLabel,
        latex,
        rawTitle: `Superficie r(u,v) = (${node.xExpr}, ${node.yExpr}, ${node.zExpr})`,
      };
    }
    case "vectortheorem3d": {
      const isGauss = node.theorem === "gauss";
      const comps = node.field.map(expressionToLatex).join(",\\;");
      return {
        tagLabel: isGauss ? "Teorema de la Divergencia (Gauss)" : "Teorema de Stokes",
        latex: `\\mathbf{F}=\\left(${comps}\\right)`,
        rawTitle: `${isGauss ? "Gauss" : "Stokes"}: F = (${node.field.join(", ")})`,
      };
    }
    default:
      return { tagLabel };
  }
}

export function buildCalculusNodeReport(
  data: CalculusVizResult & { error?: string },
  node?: Extract<MathMDNode, { type: "calculusviz" }>,
): StructuredNodeReport {
  if (data.error) {
    return {
      variant: "calculus",
      ariaLabel: "Resultados del cálculo integral",
      title: "Cálculo integral",
      badge: "Error",
      eyebrow: "Cálculo integral",
      mainEquationLatex: "",
      mainEquationPlain: "",
      highlights: [],
      sections: [],
      error: "Error: " + data.error,
    };
  }

  const format = (value: number, precision = 7) =>
    Number.isFinite(value)
      ? String(Number(value.toPrecision(precision)))
      : "No determinado";

  const info = node
    ? formatCalculusLatex(node)
    : {
        title: data.valueLabel,
        eyebrow: "Cálculo integral",
        latex: format(data.value),
        rawTitle: data.valueLabel,
      };
  const unitSuffix = data.unit === "valor" ? "" : `\\text{ ${data.unit}}`;
  const unitPlain = data.unit === "valor" ? "" : " " + data.unit;
  const approxOp = data.comparison ? "\\approx" : "=";

  const highlights: ReportMetricItem[] = [
    { label: data.valueLabel, value: format(data.value) + unitPlain },
  ];

  if (data.comparison) {
    const relErr =
      Math.abs(data.comparison.value) > 1e-12
        ? (data.comparison.difference / Math.abs(data.comparison.value)) * 100
        : 0;
    highlights.push(
      { label: data.comparison.label, value: format(data.comparison.value) + unitPlain },
      {
        label: "Error / Diferencia",
        value: `${format(data.comparison.difference, 5)}${unitPlain} (${relErr.toFixed(2)}%)`,
      },
    );
  } else if (node) {
    highlights.push(
      {
        label: "Dominio de integración",
        value: `[${format(node.domain[0], 5)},\\; ${format(node.domain[1], 5)}]`,
        isLatex: true,
      },
      { label: "Subdivisiones / Muestras", value: `${node.samples ?? 120} puntos` },
    );
  }

  const col1Items: ReportMetricItem[] = [];
  if (node) {
    if (node.f) {
      const fLabel =
        node.mode === "area-polar" || node.mode === "double-polar"
          ? "Radio exterior"
          : node.mode === "area-dy"
            ? "Curva x = f(y)"
            : "Curva f";
      col1Items.push({ label: fLabel, value: expressionToLatex(node.f), isLatex: true });
    }
    if (node.g) {
      const gLabel =
        node.mode === "area-polar" || node.mode === "double-polar"
          ? "Radio interior"
          : node.mode === "area-dy"
            ? "Curva x = g(y)"
            : "Curva g";
      col1Items.push({ label: gLabel, value: expressionToLatex(node.g), isLatex: true });
    }
    if (node.integrand) {
      col1Items.push({
        label: "Integrando h(x, y)",
        value: expressionToLatex(node.integrand),
        isLatex: true,
      });
    }
    if (node.paramX || node.paramY) {
      col1Items.push({
        label: "Parametrización",
        value: `(${expressionToLatex(node.paramX ?? "x(t)")},\\; ${expressionToLatex(node.paramY ?? "y(t)")})`,
        isLatex: true,
      });
    }
    if (node.fieldP || node.fieldQ) {
      col1Items.push({
        label: "Campo vectorial (P, Q)",
        value: `(${expressionToLatex(node.fieldP ?? "P")},\\; ${expressionToLatex(node.fieldQ ?? "Q")})`,
        isLatex: true,
      });
    }
    col1Items.push({
      label: "Intervalo [a, b]",
      value: `[${format(node.domain[0], 5)},\\; ${format(node.domain[1], 5)}]`,
      isLatex: true,
    });
  } else {
    col1Items.push({ label: "Magnitud", value: format(data.value) + unitPlain });
  }

  const col2Items: ReportMetricItem[] = [
    { label: "Algoritmo numérico", value: data.method },
  ];
  if (node?.mode === "riemann") {
    const methodLabel =
      node.riemannMethod === "left"
        ? "Extremo izquierdo"
        : node.riemannMethod === "right"
          ? "Extremo derecho"
          : "Punto medio";
    col2Items.push(
      { label: "Regla de muestreo", value: methodLabel },
      { label: "Rectángulos (n)", value: String(node.partitions ?? 10) },
    );
  } else if (node?.mode === "revolution") {
    col2Items.push(
      { label: "Eje de revolución", value: (node.axis ?? "x").toUpperCase() },
      { label: "Desplazamiento eje", value: format(node.axisOffset ?? 0, 5) },
    );
  } else if (data.polygons.length > 0) {
    col2Items.push({
      label: "Subregiones trazadas",
      value: String(data.polygons.length),
    });
  }

  return {
    variant: "calculus",
    ariaLabel: "Resultados del cálculo integral",
    title: info.title,
    badge: data.method,
    eyebrow: info.eyebrow,
    mainEquationLatex: `${info.latex} ${approxOp} ${format(data.value)}${unitSuffix}`,
    mainEquationPlain: `${info.rawTitle} ${data.comparison ? "≈" : "="} ${format(data.value)}${unitPlain}`,
    highlights,
    sections: [
      { title: "Expresiones y región", items: col1Items },
      { title: "Parámetros del método", items: col2Items },
    ],
    warnings: data.warnings.length > 0 ? [...data.warnings] : undefined,
  };
}

export function buildVectorNodeReport(data: {
  type?: "vector2d" | "vector3d";
  origin?: readonly number[];
  vector?: readonly number[];
  other?: readonly number[];
  third?: readonly number[];
  factor?: number | string;
  secondFactor?: number | string;
  label?: string;
  study?: VectorStudyResult;
  error?: string;
  showSteps?: boolean;
}): StructuredNodeReport {
  if (data.error) {
    return {
      variant: "vector",
      ariaLabel: "Procedimiento vectorial",
      title: "Propiedades del vector",
      badge: "Error",
      eyebrow: "Ecuación vectorial",
      mainEquationLatex: "",
      mainEquationPlain: "",
      highlights: [],
      sections: [],
      error: "No se pudo construir el laboratorio: " + data.error,
    };
  }

  const fmt = (n: number): string =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(6)));
  const texTuple = (arr: readonly number[]): string =>
    "\\langle " + arr.map(fmt).join(",\\; ") + " \\rangle";
  const plainTuple = (arr: readonly number[]): string =>
    "⟨" + arr.map(fmt).join(", ") + "⟩";
  const canonicalTex = (arr: readonly number[]): string => {
    const basis = [
      "\\mathbf{\\hat{\\imath}}",
      "\\mathbf{\\hat{\\jmath}}",
      "\\mathbf{\\hat{k}}",
    ];
    const terms: string[] = [];
    arr.forEach((val, idx) => {
      const sign = val < 0 ? "-" : terms.length > 0 ? "+" : "";
      const absVal = fmt(Math.abs(val));
      terms.push(`${sign}${absVal}\\,${basis[idx] ?? ""}`);
    });
    return terms.join(" ") || "0";
  };

  const origin = data.origin ?? (data.type === "vector3d" ? [0, 0, 0] : [0, 0]);
  const uVec = data.vector ?? (data.type === "vector3d" ? [1, 0, 0] : [1, 0]);
  const study = data.study;
  const resultVec = study?.result ?? [...uVec];
  const dim = resultVec.length === 3 || data.type === "vector3d" ? 3 : 2;
  const vVec = data.other ?? (dim === 3 ? [0, 1, 0] : [0, 1]);
  const wVec = data.third ?? uVec;
  const kVal = typeof data.factor === "number" ? data.factor : Number(data.factor ?? 1);
  const mVal =
    typeof data.secondFactor === "number"
      ? data.secondFactor
      : Number(data.secondFactor ?? 1);

  const cleanTopic = study
    ? study.topic.replace(/^\d+\.\d+\s*·\s*/, "")
    : "Propiedades del vector";

  const modeTitles: Record<string, string> = {
    components: "Descomposición en componentes canónicas",
    sum: "Suma de vectores (u + v)",
    difference: "Resta de vectores (u − v)",
    scale: "Multiplicación por escalar (k·u)",
    displacement: "Vector desplazamiento entre dos puntos (AB = B − A)",
    combination: "Combinación lineal y colinealidad (k·u + m·v)",
    compare: "Igualdad y comparación de vectores",
    translate: "Traslación de vector (libre vs. ligado)",
    coordinates: "Coordenadas, norma y ubicación",
    classify: "Clasificación y magnitud vectorial",
    properties: "Propiedades algebraicas (conmutativa, asociativa, distributiva)",
  };

  const title = study && modeTitles[study.mode] ? modeTitles[study.mode] : cleanTopic;
  const badge = `${study ? study.topic + " · " : ""}Espacio ℝ${dim === 3 ? "³" : "²"}`;

  let mainEqTex = `\\mathbf{${data.label ?? "u"}} = ${texTuple(resultVec)} = ${canonicalTex(resultVec)}`;
  let mainEqPlain = `${data.label ?? "u"} = ${plainTuple(resultVec)}`;
  if (study) {
    switch (study.mode) {
      case "sum":
        mainEqTex = `\\mathbf{u} + \\mathbf{v} = ${texTuple(uVec)} + ${texTuple(vVec)} = ${texTuple(resultVec)}`;
        mainEqPlain = `u + v = ${plainTuple(uVec)} + ${plainTuple(vVec)} = ${plainTuple(resultVec)}`;
        break;
      case "difference":
        mainEqTex = `\\mathbf{u} - \\mathbf{v} = ${texTuple(uVec)} - ${texTuple(vVec)} = ${texTuple(resultVec)}`;
        mainEqPlain = `u − v = ${plainTuple(uVec)} − ${plainTuple(vVec)} = ${plainTuple(resultVec)}`;
        break;
      case "scale":
        mainEqTex = `k\\,\\mathbf{u} = ${fmt(kVal)}\\,${texTuple(uVec)} = ${texTuple(resultVec)}`;
        mainEqPlain = `k·u = ${fmt(kVal)} ${plainTuple(uVec)} = ${plainTuple(resultVec)}`;
        break;
      case "displacement":
        mainEqTex = `\\overrightarrow{AB} = B - A = ${texTuple(vVec)} - ${texTuple(origin)} = ${texTuple(resultVec)}`;
        mainEqPlain = `AB = B − A = ${plainTuple(vVec)} − ${plainTuple(origin)} = ${plainTuple(resultVec)}`;
        break;
      case "combination":
        mainEqTex = `${fmt(kVal)}\\,\\mathbf{u} ${mVal < 0 ? "-" : "+"} ${fmt(Math.abs(mVal))}\\,\\mathbf{v} = ${texTuple(resultVec)}`;
        mainEqPlain = `${fmt(kVal)}·u ${mVal < 0 ? "−" : "+"} ${fmt(Math.abs(mVal))}·v = ${plainTuple(resultVec)}`;
        break;
      case "compare": {
        const eq = uVec.every((val, i) => val === vVec[i]);
        mainEqTex = `\\mathbf{u} = ${texTuple(uVec)} ${eq ? "=" : "\\neq"} \\mathbf{v} = ${texTuple(vVec)}`;
        mainEqPlain = `u = ${plainTuple(uVec)} ${eq ? "=" : "≠"} v = ${plainTuple(vVec)}`;
        break;
      }
      case "translate": {
        const endPt = origin.map((val, i) => val + uVec[i]);
        mainEqTex = `\\overrightarrow{PQ} = ${texTuple(endPt)} - ${texTuple(origin)} = ${texTuple(resultVec)}`;
        mainEqPlain = `PQ = ${plainTuple(endPt)} − ${plainTuple(origin)} = ${plainTuple(resultVec)}`;
        break;
      }
      case "properties": {
        const total = resultVec.map((x, i) => x + (wVec[i] ?? 0));
        mainEqTex = `(\\mathbf{u} + \\mathbf{v}) + \\mathbf{w} = ${texTuple(resultVec)} + ${texTuple(wVec)} = ${texTuple(total)}`;
        mainEqPlain = `(u + v) + w = ${plainTuple(resultVec)} + ${plainTuple(wVec)} = ${plainTuple(total)}`;
        break;
      }
      default:
        break;
    }
  }

  const highlights: ReportMetricItem[] = [];
  if (study?.mode === "displacement") {
    highlights.push(
      { label: "Punto inicial A", value: `A = ${texTuple(origin)}`, isLatex: true },
      { label: "Punto final B", value: `B = ${texTuple(vVec)}`, isLatex: true },
      {
        label: "Desplazamiento (B − A)",
        value: `\\overrightarrow{AB} = ${texTuple(resultVec)}`,
        isLatex: true,
      },
    );
  } else if (
    study &&
    (study.mode === "sum" ||
      study.mode === "difference" ||
      study.mode === "combination" ||
      study.mode === "compare" ||
      study.mode === "properties")
  ) {
    highlights.push(
      { label: "Vector u", value: `\\mathbf{u} = ${texTuple(uVec)}`, isLatex: true },
      { label: "Vector v", value: `\\mathbf{v} = ${texTuple(vVec)}`, isLatex: true },
      { label: "Resultado", value: `\\mathbf{r} = ${texTuple(resultVec)}`, isLatex: true },
    );
  } else if (study?.mode === "scale") {
    highlights.push(
      { label: "Vector original u", value: `\\mathbf{u} = ${texTuple(uVec)}`, isLatex: true },
      { label: "Factor escalar k", value: `k = ${fmt(kVal)}`, isLatex: true },
      {
        label: "Vector escalado (k·u)",
        value: `k\\mathbf{u} = ${texTuple(resultVec)}`,
        isLatex: true,
      },
    );
  } else {
    const endPt = origin.map((val, i) => val + resultVec[i]);
    highlights.push(
      { label: "Origen O", value: `O = ${texTuple(origin)}`, isLatex: true },
      { label: "Extremo P", value: `P = ${texTuple(endPt)}`, isLatex: true },
      {
        label: `Vector ${data.label ?? "u"}`,
        value: `\\mathbf{${data.label ?? "u"}} = ${texTuple(resultVec)}`,
        isLatex: true,
      },
    );
  }

  const mag = Math.hypot(...resultVec);
  const magSq = resultVec.reduce((acc, val) => acc + val * val, 0);
  const unitTex =
    mag > 1e-12
      ? texTuple(resultVec.map((val) => val / mag))
      : "\\text{Indefinido (vector nulo)}";

  const col1Items: ReportMetricItem[] = [
    {
      label: "Norma (módulo)",
      value: `\\|\\mathbf{r}\\| = \\sqrt{${fmt(magSq)}} \\approx ${fmt(mag)}`,
      isLatex: true,
    },
    { label: "Base canónica", value: canonicalTex(resultVec), isLatex: true },
    { label: "Vector unitario", value: `\\hat{\\mathbf{u}} = ${unitTex}`, isLatex: true },
  ];
  if (dim === 2 && mag > 1e-12) {
    const angleDeg = (Math.atan2(resultVec[1], resultVec[0]) * 180) / Math.PI;
    col1Items.push({ label: "Dirección angular (θ)", value: `${fmt(angleDeg)}°` });
  }

  const col2Items: ReportMetricItem[] = [
    {
      label: "Interpretación",
      value:
        study?.explanation ??
        "Representación geométrica de magnitud, dirección y sentido.",
    },
    {
      label: "Verificación",
      value: study?.verification ?? `‖${data.label ?? "u"}‖ = ${fmt(mag)}`,
    },
    {
      label: "Resultado numérico",
      value: "⟨" + resultVec.map((x) => Number(x.toPrecision(10))).join(", ") + "⟩",
    },
  ];

  return {
    variant: "vector",
    ariaLabel: "Procedimiento vectorial",
    title,
    badge,
    eyebrow: "Ecuación vectorial",
    mainEquationLatex: mainEqTex,
    mainEquationPlain: mainEqPlain,
    highlights,
    sections: [
      { title: "Magnitud y representación", items: col1Items },
      { title: "Análisis y verificación", items: col2Items },
    ],
    steps: study?.steps.map((s) => ({
      title: s.title,
      expression: s.expression,
      explanation: s.explanation,
    })),
    showSteps: Boolean(study) && data.showSteps !== false,
  };
}

export function buildContourNodeReport(data: {
  function?: string;
  xDomain?: [number, number];
  yDomain?: [number, number];
  levels?: number | number[];
  surface?: { z: number[][] };
  error?: string;
}): StructuredNodeReport {
  if (data.error) {
    return {
      variant: "contour",
      ariaLabel: "Propiedades de curvas de nivel",
      title: "Propiedades del mapa de curvas de nivel",
      badge: "Error",
      eyebrow: "Curvas de nivel",
      mainEquationLatex: "",
      mainEquationPlain: "",
      highlights: [],
      sections: [],
      error: "Error en curvas de nivel: " + data.error,
    };
  }

  const fmt = (n: number): string =>
    !Number.isFinite(n)
      ? "0"
      : Object.is(n, -0)
        ? "0"
        : String(Number(n.toPrecision(5)));

  const zValues = data.surface?.z?.flat().filter(Number.isFinite) ?? [];
  const minZ = zValues.length > 0 ? Math.min(...zValues) : 0;
  const maxZ = zValues.length > 0 ? Math.max(...zValues) : 0;
  const count = typeof data.levels === "number" ? data.levels : 10;
  const levelsList = Array.isArray(data.levels)
    ? data.levels
    : Array.from(
        { length: count },
        (_, i) => minZ + ((i + 1) / (count + 1)) * (maxZ - minZ),
      );

  const exprLatex = data.function ? expressionToLatex(data.function) : "f(x,y)";
  const xDom = data.xDomain ?? [-4, 4];
  const yDom = data.yDomain ?? [-4, 4];
  const previewLevels = levelsList.slice(0, 8).map(fmt).join(", ");

  return {
    variant: "contour",
    ariaLabel: "Propiedades de curvas de nivel",
    title: "Propiedades del mapa de curvas de nivel",
    badge: "Campo escalar ℝ² → ℝ",
    eyebrow: "Curvas de nivel",
    mainEquationLatex: `C_k = \\{(x,y)\\in\\mathbb{R}^2 \\mid ${exprLatex} = c_k\\}`,
    mainEquationPlain: `C_k = {(x, y) ∈ ℝ² | ${data.function ?? "f(x,y)"} = c_k}`,
    highlights: [
      { label: "Cota mínima (z_mín)", value: `z_{\\min} \\approx ${fmt(minZ)}`, isLatex: true },
      { label: "Cota máxima (z_máx)", value: `z_{\\max} \\approx ${fmt(maxZ)}`, isLatex: true },
      { label: "Curvas trazadas", value: `${levelsList.length} niveles` },
    ],
    sections: [
      {
        title: "Dominio y recorrido",
        items: [
          {
            label: "Dominio en X",
            value: `[${fmt(xDom[0])},\\; ${fmt(xDom[1])}]`,
            isLatex: true,
          },
          {
            label: "Dominio en Y",
            value: `[${fmt(yDom[0])},\\; ${fmt(yDom[1])}]`,
            isLatex: true,
          },
          {
            label: "Amplitud escalar (Δz)",
            value: `\\Delta z \\approx ${fmt(maxZ - minZ)}`,
            isLatex: true,
          },
        ],
      },
      {
        title: "Cotas de nivel (f(x, y) = c)",
        items: [
          {
            label: "Niveles c_k",
            value: levelsList.length > 8 ? `${previewLevels} …` : previewLevels,
          },
          {
            label: "Separación media",
            value:
              levelsList.length > 1
                ? `\\Delta c \\approx ${fmt((levelsList[levelsList.length - 1] - levelsList[0]) / (levelsList.length - 1))}`
                : "Nivel único",
            isLatex: levelsList.length > 1,
          },
        ],
      },
    ],
  };
}

export function buildCrossProductNodeReport(data: {
  u?: readonly number[];
  v?: readonly number[];
  reverseOrder?: boolean;
  showSteps?: boolean;
  crossScene?: CrossProductScene;
  crossStudy?: CrossProductStudy;
  volumeInfo?: ParallelepipedVolumeInfo;
}): StructuredNodeReport {
  const study = data.crossStudy;
  const scene = study?.scene ?? data.crossScene;
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(6)));
  const tupleTex = (arr: readonly number[]) =>
    "\\langle " + arr.map(fmt).join(",\\; ") + " \\rangle";
  const tuplePlain = (arr: readonly number[]) => "⟨" + arr.map(fmt).join(", ") + "⟩";

  const uVec = data.u ?? [1, 0, 0];
  const vVec = data.v ?? [0, 1, 0];
  const normal = scene?.normal ?? [0, 0, 0];
  const opTex = data.reverseOrder
    ? "\\mathbf{v} \\times \\mathbf{u}"
    : "\\mathbf{u} \\times \\mathbf{v}";
  const opPlain = data.reverseOrder ? "v × u" : "u × v";

  if (scene?.error) {
    return {
      variant: "crossproduct",
      ariaLabel: "Propiedades del producto vectorial",
      title: "Producto vectorial en ℝ³",
      badge: "Error",
      eyebrow: "Producto cruz",
      mainEquationLatex: "",
      mainEquationPlain: "",
      highlights: [],
      sections: [],
      error: scene.error,
    };
  }

  const area = study?.area.area ?? scene?.area ?? Math.hypot(...normal);
  const triArea = study?.area.triangleArea ?? scene?.triangleArea ?? area / 2;
  const angleDeg = study?.area.thetaDeg ?? 0;
  const isCollinear = study?.perpendicularity.isCollinear ?? scene?.opposite === null;

  const col2Items: ReportMetricItem[] = [
    {
      label: "Orientación espacial",
      value: isCollinear ? "Colineal (normal nula)" : "Triedro dextrógiro (mano derecha)",
    },
    {
      label: "Ortogonalidad",
      value: study?.perpendicularity
        ? `u·n = ${fmt(study.perpendicularity.dotU)}, v·n = ${fmt(study.perpendicularity.dotV)}`
        : "u·n = 0, v·n = 0",
    },
  ];
  if (data.volumeInfo) {
    col2Items.push({
      label: "Volumen paralelepípedo |u·(v×w)|",
      value: fmt(data.volumeInfo.volumeAbsolute),
    });
  }

  return {
    variant: "crossproduct",
    ariaLabel: "Propiedades del producto vectorial",
    title: `Producto vectorial (${opPlain})`,
    badge: "Espacio ℝ³",
    eyebrow: "Ecuación del producto cruz",
    mainEquationLatex: `${opTex} = ${tupleTex(normal)}`,
    mainEquationPlain: `${opPlain} = ${tuplePlain(normal)}`,
    highlights: [
      { label: "Vector u", value: `\\mathbf{u} = ${tupleTex(uVec)}`, isLatex: true },
      { label: "Vector v", value: `\\mathbf{v} = ${tupleTex(vVec)}`, isLatex: true },
      {
        label: `Normal (${opPlain})`,
        value: `\\mathbf{n} = ${tupleTex(normal)}`,
        isLatex: true,
      },
    ],
    sections: [
      {
        title: "Métricas geométricas",
        items: [
          { label: "Área paralelogramo ‖u×v‖", value: fmt(area) },
          { label: "Área triángulo ½‖u×v‖", value: fmt(triArea) },
          { label: "Ángulo entre vectores (θ)", value: `${fmt(angleDeg)}°` },
        ],
      },
      {
        title: "Propiedades y verificación",
        items: col2Items,
      },
    ],
    steps: study?.steps.map((s) => ({
      title: s.title,
      expression: s.expression,
      explanation: s.explanation,
    })),
    showSteps: Boolean(study) && data.showSteps !== false,
  };
}

export function buildConicNodeReport(node: ConicNode): StructuredNodeReport {
  const conicType = node.conicType ?? "circle";
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(6)));
  const pt = (p: [number, number]) => `(${fmt(p[0])}, ${fmt(p[1])})`;

  try {
    if (conicType === "circle") {
      const g = resolveCircle(node);
      return {
        variant: "conic",
        ariaLabel: "Propiedades de la circunferencia",
        title: "Circunferencia en el plano",
        badge: "e = 0 · Lugar geométrico",
        eyebrow: "Ecuación canónica",
        mainEquationLatex: g.canonicalTex,
        mainEquationPlain: g.canonicalTex,
        highlights: [
          { label: "Centro C(h, k)", value: pt(g.center) },
          { label: "Radio (r)", value: fmt(g.radius) },
          { label: "Diámetro (2r)", value: fmt(2 * g.radius) },
        ],
        sections: [
          {
            title: "Ecuaciones y medidas",
            items: [
              { label: "Forma general", value: g.generalTex, isLatex: true },
              { label: "Perímetro (2πr)", value: fmt(2 * Math.PI * g.radius) },
              { label: "Área (πr²)", value: fmt(Math.PI * g.radius * g.radius) },
            ],
          },
          {
            title: "Intersecciones con los ejes",
            items: [
              {
                label: "Cortes eje X",
                value: g.xIntersections.length ? g.xIntersections.map(pt).join(", ") : "Sin corte real",
              },
              {
                label: "Cortes eje Y",
                value: g.yIntersections.length ? g.yIntersections.map(pt).join(", ") : "Sin corte real",
              },
            ],
          },
        ],
      };
    }

    if (conicType === "ellipse") {
      const g = resolveEllipse(node);
      return {
        variant: "conic",
        ariaLabel: "Propiedades de la elipse",
        title: "Elipse en el plano",
        badge: `e ≈ ${fmt(g.eccentricity)}`,
        eyebrow: "Ecuación canónica",
        mainEquationLatex: g.canonicalTex,
        mainEquationPlain: g.canonicalTex,
        highlights: [
          { label: "Centro C(h, k)", value: pt(g.center) },
          { label: "Semiejes (a, b)", value: `a = ${fmt(g.a)}, b = ${fmt(g.b)}` },
          { label: "Distancia focal (c)", value: fmt(g.c) },
        ],
        sections: [
          {
            title: "Elementos focales y vértices",
            items: [
              { label: "Focos", value: `${pt(g.focus1)} y ${pt(g.focus2)}` },
              { label: "Vértices mayores", value: `${pt(g.vertices[0])} y ${pt(g.vertices[1])}` },
              { label: "Lado recto (2b²/a)", value: fmt(g.latusRectum) },
            ],
          },
          {
            title: "Representación algebraica",
            items: [
              { label: "Forma general", value: g.generalTex, isLatex: true },
              { label: "Área (πab)", value: fmt(Math.PI * g.a * g.b) },
            ],
          },
        ],
      };
    }

    if (conicType === "parabola") {
      const g = resolveParabola(node);
      return {
        variant: "conic",
        ariaLabel: "Propiedades de la parábola",
        title: "Parábola en el plano",
        badge: "e = 1 · Cónica parabólica",
        eyebrow: "Ecuación canónica",
        mainEquationLatex: g.canonicalTex,
        mainEquationPlain: g.canonicalTex,
        highlights: [
          { label: "Vértice V(h, k)", value: pt(g.vertex) },
          { label: "Foco F", value: pt(g.focus) },
          { label: "Parámetro focal (p)", value: fmt(g.p) },
        ],
        sections: [
          {
            title: "Geometría focal",
            items: [
              { label: "Lado recto |4p|", value: fmt(g.latusRectum) },
              {
                label: "Directriz",
                value: `${fmt(g.directrix.a)}x + ${fmt(g.directrix.b)}y + ${fmt(g.directrix.c)} = 0`,
              },
            ],
          },
          {
            title: "Representación algebraica",
            items: [{ label: "Forma general", value: g.generalTex, isLatex: true }],
          },
        ],
      };
    }

    const g = resolveHyperbola(node);
    return {
      variant: "conic",
      ariaLabel: "Propiedades de la hipérbola",
      title: "Hipérbola en el plano",
      badge: `e ≈ ${fmt(g.eccentricity)}`,
      eyebrow: "Ecuación canónica",
      mainEquationLatex: g.canonicalTex,
      mainEquationPlain: g.canonicalTex,
      highlights: [
        { label: "Centro C(h, k)", value: pt(g.center) },
        { label: "Semiejes (a, b)", value: `a = ${fmt(g.a)}, b = ${fmt(g.b)}` },
        { label: "Semidistancia focal (c)", value: fmt(g.c) },
      ],
      sections: [
        {
          title: "Focos y vértices reales",
          items: [
            { label: "Focos", value: `${pt(g.focus1)} y ${pt(g.focus2)}` },
            { label: "Vértices", value: `${pt(g.vertices[0])} y ${pt(g.vertices[1])}` },
            { label: "Lado recto (2b²/a)", value: fmt(g.latusRectum) },
          ],
        },
        {
          title: "Representación algebraica",
          items: [{ label: "Forma general", value: g.generalTex, isLatex: true }],
        },
      ],
    };
  } catch (err) {
    return {
      variant: "conic",
      ariaLabel: "Propiedades de la cónica",
      title: "Sección cónica",
      badge: "Error",
      eyebrow: "Cónica",
      mainEquationLatex: "",
      mainEquationPlain: "",
      highlights: [],
      sections: [],
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function buildTrajectoryReadoutData(
  trajectoryNode: Extract<MathMDNode, { type: "trajectory" | "curve3d" }>,
  vars: Readonly<Record<string, number>>,
  frameNode?: Extract<MathMDNode, { type: "frame" }>,
): TrajectoryReadoutData {
  const tVal =
    vars["t"] ??
    (trajectoryNode.type === "curve3d" ? trajectoryNode.tDomain[0] : undefined) ??
    0;
  const x = trajectoryNode.x ?? "cos(t)";
  const y = trajectoryNode.y ?? "sin(t)";
  const z = trajectoryNode.z ?? "0";
  const kin = computeKinematics({ x, y, z }, tVal, vars);

  const isStationary = kin.isStationary || kin.speed < 1e-7;
  const crossMag = Math.sqrt(
    (kin.tangent.y * kin.binormal.z - kin.tangent.z * kin.binormal.y) ** 2 +
      (kin.tangent.z * kin.binormal.x - kin.tangent.x * kin.binormal.z) ** 2 +
      (kin.tangent.x * kin.binormal.y - kin.tangent.y * kin.binormal.x) ** 2,
  );
  const isDegenerate = crossMag < 1e-7;
  const format = (value: number) =>
    Number.isFinite(value) ? Number(value.toFixed(4)).toString() : "Indeterminado";
  const classification = (type: string | undefined) =>
    type === "symbolic" ? " · simbólica" : type === "numerical" ? " · numérica" : "";

  return {
    title: "Datos de la trayectoria",
    timeLabel: `t = ${format(tVal)}`,
    metrics: [
      [
        "Posición r(t)",
        "(" +
          [kin.position.x, kin.position.y, kin.position.z].map(format).join(", ") +
          ")",
      ],
      ["Rapidez |v(t)|", format(kin.speed)],
      ["Aceleración tangencial", format(kin.tangentialAcceleration)],
      ["Aceleración normal", format(kin.normalAcceleration)],
      [
        "Curvatura κ",
        isStationary
          ? "Indeterminada"
          : format(kin.curvature) + classification(frameNode?.curvatureType),
      ],
      [
        "Torsión τ",
        isDegenerate
          ? "Indeterminada"
          : format(kin.torsion) + classification(frameNode?.torsionType),
      ],
      [
        "Radio osculador",
        isStationary || isDegenerate ? "Indeterminado" : format(kin.osculatingRadius),
      ],
    ],
  };
}

export function buildPlot2DNodeReport(data: {
  equation: string;
  xDomain: [number, number];
  yDomain?: [number, number];
  points?: Array<[number, number]>;
  grid?: boolean;
  axes?: boolean;
}): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "Indefinido" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(6)));
  const points = (data.points ?? []).filter(
    (pt) => Number.isFinite(pt[0]) && Number.isFinite(pt[1]),
  );
  const ys = points.map((pt) => pt[1]);
  const yMin = ys.length > 0 ? Math.min(...ys) : Number.NaN;
  const yMax = ys.length > 0 ? Math.max(...ys) : Number.NaN;
  const roots: number[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    if (Math.abs(y0) < 1e-9) {
      roots.push(x0);
    } else if ((y0 < 0 && y1 > 0) || (y0 > 0 && y1 < 0)) {
      const rootX = x0 - (y0 * (x1 - x0)) / (y1 - y0);
      if (Number.isFinite(rootX)) roots.push(rootX);
    }
  }
  const uniqueRoots = roots
    .filter((r, idx) => idx === 0 || Math.abs(r - roots[idx - 1]) > 1e-3)
    .slice(0, 4);
  const eqLatex = `y = ${expressionToLatex(data.equation)}`;

  return {
    variant: "plot2d",
    ariaLabel: "Propiedades de la función 2D",
    title: "Análisis de función real 2D",
    badge: "Función escalar ℝ → ℝ",
    eyebrow: "Ecuación explícita",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `y = ${data.equation}`,
    highlights: [
      {
        label: "Dominio [x_min, x_max]",
        value: `[${fmt(data.xDomain[0])}, ${fmt(data.xDomain[1])}]`,
      },
      {
        label: "Rango muestreado [y_min, y_max]",
        value: ys.length > 0 ? `[${fmt(yMin)}, ${fmt(yMax)}]` : "Sin puntos reales",
      },
      {
        label: "Amplitud vertical (Δy)",
        value: ys.length > 0 ? fmt(yMax - yMin) : "0",
      },
    ],
    sections: [
      {
        title: "Ceros y comportamiento",
        items: [
          {
            label: "Raíces detectadas f(x) ≈ 0",
            value:
              uniqueRoots.length > 0
                ? uniqueRoots.map((r) => `x ≈ ${fmt(r)}`).join(", ")
                : "Sin cruces por cero en el intervalo",
          },
          {
            label: "Muestras válidas",
            value: `${points.length} puntos evaluados`,
          },
        ],
      },
      {
        title: "Ventana cartesiana",
        items: [
          {
            label: "Ventana vertical Y",
            value: data.yDomain
              ? `[${fmt(data.yDomain[0])}, ${fmt(data.yDomain[1])}]`
              : "Ajuste automático al rango",
          },
          {
            label: "Referencia visual",
            value: `${data.grid !== false ? "Cuadrícula activa" : "Sin cuadrícula"} · ${data.axes !== false ? "Ejes visibles" : "Ejes ocultos"}`,
          },
        ],
      },
    ],
  };
}

export function buildSurface3DNodeReport(data: {
  equation: string;
  xDomain: [number, number];
  yDomain: [number, number];
  samples?: number;
  contours?: boolean;
  points?: { x: number[]; y: number[]; z: number[][] };
}): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "Indefinido" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(6)));
  const zs = (data.points?.z ?? []).flat().filter(Number.isFinite);
  const zMin = zs.length > 0 ? Math.min(...zs) : Number.NaN;
  const zMax = zs.length > 0 ? Math.max(...zs) : Number.NaN;
  const samples = data.samples ?? 50;
  const eqLatex = `z = ${expressionToLatex(data.equation)}`;

  return {
    variant: "surface3d",
    ariaLabel: "Propiedades de la superficie 3D",
    title: "Análisis de superficie escalar 3D",
    badge: "Campo escalar ℝ² → ℝ",
    eyebrow: "Ecuación explícita",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `z = ${data.equation}`,
    highlights: [
      { label: "Cota mínima (z_min)", value: zs.length > 0 ? fmt(zMin) : "N/A" },
      { label: "Cota máxima (z_max)", value: zs.length > 0 ? fmt(zMax) : "N/A" },
      {
        label: "Amplitud escalar (Δz)",
        value: zs.length > 0 ? fmt(zMax - zMin) : "0",
      },
    ],
    sections: [
      {
        title: "Dominio planar",
        items: [
          {
            label: "Dominio en X",
            value: `[${fmt(data.xDomain[0])}, ${fmt(data.xDomain[1])}]`,
          },
          {
            label: "Dominio en Y",
            value: `[${fmt(data.yDomain[0])}, ${fmt(data.yDomain[1])}]`,
          },
        ],
      },
      {
        title: "Discretización 3D",
        items: [
          { label: "Resolución de malla", value: `${samples} × ${samples} nodos` },
          {
            label: "Proyección de contornos",
            value: data.contours ? "Curvas de nivel activas" : "Superficie continua",
          },
        ],
      },
    ],
  };
}

export function buildParametric2DNodeReport(data: {
  x: string;
  y: string;
  tDomain: [number, number];
  samples?: number;
  currentT?: number;
  kinematics?: {
    position: [number, number];
    velocity: [number, number];
    acceleration: [number, number];
    tangent: [number, number];
    normal: [number, number];
    speed: number;
    curvature: number;
  };
}): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const pt = (p: readonly [number, number]) => `(${fmt(p[0])}, ${fmt(p[1])})`;
  const tVal = data.currentT ?? data.tDomain[0];
  const kin = data.kinematics;
  const eqLatex = `\\mathbf{r}(t) = \\left(${expressionToLatex(data.x)},\\; ${expressionToLatex(data.y)}\\right)`;

  return {
    variant: "parametric2d",
    ariaLabel: "Propiedades de la curva paramétrica 2D",
    title: "Cinemática de curva paramétrica 2D",
    badge: `t = ${fmt(tVal)} · ℝ → ℝ²`,
    eyebrow: "Vector de posición paramétrico",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `r(t) = (${data.x}, ${data.y})`,
    highlights: [
      {
        label: "Posición r(t)",
        value: kin ? pt(kin.position) : "Evaluando...",
      },
      {
        label: "Rapidez ‖v(t)‖",
        value: kin ? fmt(kin.speed) : "0",
      },
      {
        label: "Curvatura κ(t)",
        value: kin ? fmt(kin.curvature) : "0",
      },
    ],
    sections: [
      {
        title: "Vectores cinemáticos",
        items: [
          {
            label: "Velocidad v(t)",
            value: kin ? pt(kin.velocity) : "(0, 0)",
          },
          {
            label: "Aceleración a(t)",
            value: kin ? pt(kin.acceleration) : "(0, 0)",
          },
          {
            label: "Tangente unitario T(t)",
            value: kin ? pt(kin.tangent) : "(1, 0)",
          },
        ],
      },
      {
        title: "Dominio paramétrico",
        items: [
          {
            label: "Intervalo t",
            value: `[${fmt(data.tDomain[0])}, ${fmt(data.tDomain[1])}]`,
          },
          {
            label: "Muestras de trayectoria",
            value: `${data.samples ?? 200} puntos`,
          },
        ],
      },
    ],
  };
}

export function buildPolar2DNodeReport(data: {
  r: string;
  thetaDomain: [number, number];
  samples?: number;
  currentTheta?: number;
  rMin?: number;
  rMax?: number;
  kinematics?: {
    theta: number;
    r: number;
    dr: number;
    point: [number, number];
    speed: number;
  };
}): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const thetaVal = data.currentTheta ?? data.kinematics?.theta ?? data.thetaDomain[0];
  const kin = data.kinematics;
  const eqLatex = `r(\\theta) = ${expressionToLatex(data.r)}`;

  return {
    variant: "polar2d",
    ariaLabel: "Propiedades de la curva polar",
    title: "Análisis en coordenadas polares",
    badge: `θ = ${fmt(thetaVal)} rad`,
    eyebrow: "Ecuación polar explícita",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `r(θ) = ${data.r}`,
    highlights: [
      {
        label: "Radio actual r(θ)",
        value: kin ? fmt(kin.r) : "0",
      },
      {
        label: "Punto cartesiano (x, y)",
        value: kin ? `(${fmt(kin.point[0])}, ${fmt(kin.point[1])})` : "(0, 0)",
      },
      {
        label: "Rapidez polar ds/dθ",
        value: kin ? fmt(kin.speed) : "0",
      },
    ],
    sections: [
      {
        title: "Derivada y cotas radiales",
        items: [
          {
            label: "Tasa radial dr/dθ",
            value: kin ? fmt(kin.dr) : "0",
          },
          {
            label: "Cotas radiales [r_min, r_max]",
            value:
              data.rMin !== undefined && data.rMax !== undefined
                ? `[${fmt(data.rMin)}, ${fmt(data.rMax)}]`
                : "Muestreo estándar",
          },
        ],
      },
      {
        title: "Dominio angular",
        items: [
          {
            label: "Intervalo angular θ",
            value: `[${fmt(data.thetaDomain[0])}, ${fmt(data.thetaDomain[1])}] rad`,
          },
          {
            label: "Resolución angular",
            value: `${data.samples ?? 240} muestras`,
          },
        ],
      },
    ],
  };
}

export function buildVectorField2DNodeReport(data: {
  type: "vectorfield2d" | "flow2d";
  field: [string, string];
  xDomain: [number, number];
  yDomain: [number, number];
  density?: number;
  seeds?: Array<[number, number]>;
  tMax?: number;
  scope?: Record<string, number>;
}): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const xc = (data.xDomain[0] + data.xDomain[1]) / 2;
  const yc = (data.yDomain[0] + data.yDomain[1]) / 2;
  let divCenter = 0;
  let curlCenter = 0;
  try {
    const sampled = sampleVectorField2D(
      { P: data.field[0], Q: data.field[1] },
      data.xDomain,
      data.yDomain,
      5,
      data.scope ?? {},
    );
    divCenter = sampled.divergenceAt(xc, yc);
    curlCenter = sampled.curlAt(xc, yc);
  } catch {
    divCenter = 0;
    curlCenter = 0;
  }
  const isConservative = Math.abs(curlCenter) < 1e-3;
  const isIncompressible = Math.abs(divCenter) < 1e-5;
  const eqLatex = `\\mathbf{F}(x,y) = \\left(${expressionToLatex(data.field[0])},\\; ${expressionToLatex(data.field[1])}\\right)`;
  const isFlow = data.type === "flow2d";

  return {
    variant: isFlow ? "flow2d" : "vectorfield2d",
    ariaLabel: isFlow
      ? "Propiedades de las líneas de corriente 2D"
      : "Propiedades del campo vectorial 2D",
    title: isFlow
      ? "Análisis de líneas de corriente y flujo 2D"
      : "Análisis diferencial de campo vectorial 2D",
    badge: "Campo ℝ² → ℝ²",
    eyebrow: "Campo vectorial planar",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `F(x,y) = (${data.field[0]}, ${data.field[1]})`,
    highlights: [
      {
        label: "Divergencia ∇·F (centro)",
        value: `${fmt(divCenter)} (${isIncompressible ? "Incompresible" : divCenter > 0 ? "Fuente" : "Sumidero"})`,
      },
      {
        label: "Rotacional (∇×F)_z (centro)",
        value: `${fmt(curlCenter)} k`,
      },
      {
        label: "Comportamiento local",
        value: isConservative ? "Irrotacional / Conservativo" : "Vorticidad activa",
      },
    ],
    sections: [
      {
        title: "Componentes escalares",
        items: [
          {
            label: "Componente P(x, y)",
            value: expressionToLatex(data.field[0]),
            isLatex: true,
          },
          {
            label: "Componente Q(x, y)",
            value: expressionToLatex(data.field[1]),
            isLatex: true,
          },
        ],
      },
      {
        title: "Dominio y muestreo",
        items: [
          {
            label: "Región X × Y",
            value: `[${fmt(data.xDomain[0])}, ${fmt(data.xDomain[1])}] × [${fmt(data.yDomain[0])}, ${fmt(data.yDomain[1])}]`,
          },
          {
            label: isFlow ? "Semillas de flujo" : "Densidad de malla",
            value: isFlow
              ? `${data.seeds?.length ?? 4} trayectorias · t_max = ${fmt(data.tMax ?? 6.28)}`
              : `${data.density ?? 15} × ${data.density ?? 15} vectores`,
          },
        ],
      },
    ],
  };
}

export function buildCurve3DNodeReport(
  node: Extract<MathMDNode, { type: "curve3d" }>,
  vars: Readonly<Record<string, number>> = {},
): StructuredNodeReport {
  const readout = buildTrajectoryReadoutData(node, vars);
  const eqLatex =
    "\\mathbf{r}(t) = \\left(" +
    [node.x, node.y, node.z].map(expressionToLatex).join(",\\; ") +
    "\\right)";
  const metricMap = Object.fromEntries(readout.metrics);

  return {
    variant: "curve3d",
    ariaLabel: "Propiedades de la curva paramétrica 3D",
    title: "Geometría diferencial de curva 3D (Triedro de Frenet-Serret)",
    badge: `${readout.timeLabel} · ℝ → ℝ³`,
    eyebrow: "Ecuación paramétrica espacial",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `r(t) = (${node.x}, ${node.y}, ${node.z})`,
    highlights: [
      { label: "Posición r(t)", value: metricMap["Posición r(t)"] ?? "(0, 0, 0)" },
      { label: "Rapidez |v(t)|", value: metricMap["Rapidez |v(t)|"] ?? "0" },
      { label: "Curvatura κ", value: metricMap["Curvatura κ"] ?? "0" },
    ],
    sections: [
      {
        title: "Torsión y componentes de aceleración",
        items: [
          { label: "Torsión τ", value: metricMap["Torsión τ"] ?? "0" },
          {
            label: "Aceleración tangencial a_T",
            value: metricMap["Aceleración tangencial"] ?? "0",
          },
          {
            label: "Aceleración normal a_N",
            value: metricMap["Aceleración normal"] ?? "0",
          },
        ],
      },
      {
        title: "Geometría osculadora y dominio",
        items: [
          {
            label: "Radio osculador ρ = 1/κ",
            value: metricMap["Radio osculador"] ?? "Indeterminado",
          },
          {
            label: "Dominio paramétrico t",
            value: `[${Number(node.tDomain[0].toPrecision(5))}, ${Number(node.tDomain[1].toPrecision(5))}]`,
          },
        ],
      },
    ],
  };
}

function resolvePlaneSpec(spec: Plane3DSubSpec): {
  point: Vector3;
  normal: Vector3;
  D: number;
  generalLatex: string;
  generalPlain: string;
  normalLatex: string;
  steps?: Array<{ title: string; expression: string; explanation: string }>;
} {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const mode = spec.mode ?? "point-normal";
  let point: Vector3 = spec.point ?? [0, 0, 0];
  let normal: Vector3 = spec.normal ?? [1, 1, 1];
  let steps: Array<{ title: string; expression: string; explanation: string }> | undefined;

  if (mode === "three-points") {
    const res = computePlaneFromPoints(
      spec.pointA ?? [1, 0, 0],
      spec.pointB ?? [0, 1, 0],
      spec.pointC ?? [0, 0, 1],
    );
    point = res.point;
    normal = res.normal;
    steps = res.steps;
  } else if (mode === "point-vectors" || mode === "parametric") {
    const res = computePlaneFromVectors(
      spec.point ?? [0, 0, 0],
      spec.vectorU ?? [1, 0, 0],
      spec.vectorV ?? [0, 1, 0],
    );
    point = res.point;
    normal = res.normal;
    steps = res.steps;
  } else if (mode === "general") {
    const A = spec.A ?? 1;
    const B = spec.B ?? 1;
    const C = spec.C ?? 1;
    const D = spec.D ?? 0;
    normal = [A, B, C];
    const lenSq = A * A + B * B + C * C || 1;
    point = [(-D * A) / lenSq, (-D * B) / lenSq, (-D * C) / lenSq];
  }

  const [nx, ny, nz] = normal;
  const D =
    mode === "general" && spec.D !== undefined
      ? spec.D
      : -(nx * point[0] + ny * point[1] + nz * point[2]);

  const term = (coeff: number, sym: string, first = false): string => {
    if (Math.abs(coeff) < 1e-11) return "";
    const sign = coeff < 0 ? "-" : first ? "" : "+";
    const abs = Math.abs(coeff);
    const num = sym && Math.abs(abs - 1) < 1e-11 ? "" : fmt(abs);
    return `${sign}${num}${sym}`;
  };
  const lhs =
    [term(nx, "x", true), term(ny, "y"), term(nz, "z"), term(D, "")]
      .filter(Boolean)
      .join(" ")
      .replace(/^\+\s*/, "") || "0";
  const generalLatex = `${lhs} = 0`;
  const generalPlain = `${fmt(nx)}x + (${fmt(ny)})y + (${fmt(nz)})z + (${fmt(D)}) = 0`;
  const normalLatex = `\\left(${fmt(nx)},\\;${fmt(ny)},\\;${fmt(nz)}\\right)\\cdot\\left(x - ${fmt(point[0])},\\;y - ${fmt(point[1])},\\;z - ${fmt(point[2])}\\right) = 0`;

  return { point, normal, D, generalLatex, generalPlain, normalLatex, steps };
}

export function buildLine3DNodeReport(node: Line3DNode): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const pt = (p: readonly number[]) => `(${p.map(fmt).join(", ")})`;
  const pName = node.paramName ?? "t";
  const info = computeLine3DInfo(node.point, node.direction, node.tDomain ?? [-5, 5]);
  const [px, py, pz] = node.point;
  const [vx, vy, vz] = node.direction;
  const magV = Math.hypot(vx, vy, vz);
  const unitV =
    magV > 1e-12
      ? `(${fmt(vx / magV)}, ${fmt(vy / magV)}, ${fmt(vz / magV)})`
      : "(0, 0, 0)";
  const eqLatex = `\\mathbf{r}(${pName}) = \\left(${fmt(px)},\\;${fmt(py)},\\;${fmt(pz)}\\right) + ${pName}\\,\\left(${fmt(vx)},\\;${fmt(vy)},\\;${fmt(vz)}\\right)`;
  const paramLatex = `x = ${fmt(px)} + (${fmt(vx)})${pName},\\quad y = ${fmt(py)} + (${fmt(vy)})${pName},\\quad z = ${fmt(pz)} + (${fmt(vz)})${pName}`;

  return {
    variant: "line3d",
    ariaLabel: "Propiedades de la recta en ℝ³",
    title: "Recta en el espacio tridimensional ℝ³",
    badge: `Parámetro ${pName} ∈ ℝ`,
    eyebrow: "Ecuación vectorial de la recta",
    mainEquationLatex: eqLatex,
    mainEquationPlain: info.vectorForm,
    highlights: [
      { label: "Punto de paso P₀", value: pt(node.point) },
      { label: "Vector director v", value: pt(node.direction) },
      { label: "Norma director ‖v‖", value: fmt(magV) },
    ],
    sections: [
      {
        title: "Formas analíticas de la recta",
        items: [
          { label: "Ecuaciones paramétricas", value: paramLatex, isLatex: true },
          {
            label: "Ecuación simétrica / continua",
            value: info.symmetric || "Componente directora nula (forma reducida)",
          },
        ],
      },
      {
        title: "Dirección unitaria y dominio",
        items: [
          { label: "Vector director unitario v̂", value: unitV },
          {
            label: `Intervalo graficado (${pName})`,
            value: `[${fmt(info.tDomain[0])}, ${fmt(info.tDomain[1])}]`,
          },
        ],
      },
    ],
    steps: [
      {
        title: "Punto de paso y vector director",
        expression: `P₀ = ${pt(node.point)}, v = ${pt(node.direction)}`,
        explanation: "Toda recta en ℝ³ queda determinada por un punto y una dirección no nula.",
      },
      {
        title: "Forma vectorial y paramétrica",
        expression: info.vectorForm,
        explanation: `Cada valor real del parámetro ${pName} genera un punto X = P₀ + ${pName}·v sobre la recta.`,
      },
      {
        title: "Forma simétrica (eliminación del parámetro)",
        expression: info.symmetric || "Una o más componentes de v son cero",
        explanation: `Despejando ${pName} en cada coordenada no nula se obtiene la igualdad continua.`,
      },
    ],
    showSteps: node.showSteps !== false,
  };
}

export function buildPlane3DNodeReport(node: Plane3DNode): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const pt = (p: readonly number[]) => `(${p.map(fmt).join(", ")})`;
  const resolved = resolvePlaneSpec(node);
  const info = computePlane3DInfo(resolved.point, resolved.normal);
  const [nx, ny, nz] = resolved.normal;
  const magN = Math.hypot(nx, ny, nz);
  const distOrigin = magN > 1e-12 ? Math.abs(resolved.D) / magN : 0;
  const modeLabels: Record<string, string> = {
    "point-normal": "Punto y vector normal",
    "three-points": "Tres puntos no colineales",
    "point-vectors": "Punto y dos vectores generadores",
    parametric: "Forma paramétrica",
    general: "Ecuación general Ax+By+Cz+D=0",
  };

  return {
    variant: "plane3d",
    ariaLabel: "Propiedades del plano en ℝ³",
    title: "Plano en el espacio tridimensional ℝ³",
    badge: modeLabels[node.mode ?? "point-normal"] ?? "Plano ℝ³",
    eyebrow: "Ecuación general implícita",
    mainEquationLatex: resolved.generalLatex,
    mainEquationPlain: resolved.generalPlain,
    highlights: [
      { label: "Punto de referencia P₀", value: pt(resolved.point) },
      { label: "Vector normal n = (A, B, C)", value: pt(resolved.normal) },
      { label: "Distancia al origen", value: fmt(distOrigin) },
    ],
    sections: [
      {
        title: "Representaciones del plano",
        items: [
          { label: "Ecuación punto-normal", value: resolved.normalLatex, isLatex: true },
          { label: "Norma del vector normal ‖n‖", value: fmt(magN) },
        ],
      },
      {
        title: "Intersecciones con los ejes",
        items: [
          {
            label: "Corte eje X",
            value:
              Math.abs(nx) > 1e-12 ? `(${fmt(-resolved.D / nx)}, 0, 0)` : "Paralelo al eje X",
          },
          {
            label: "Corte eje Y",
            value:
              Math.abs(ny) > 1e-12 ? `(0, ${fmt(-resolved.D / ny)}, 0)` : "Paralelo al eje Y",
          },
          {
            label: "Corte eje Z",
            value:
              Math.abs(nz) > 1e-12 ? `(0, 0, ${fmt(-resolved.D / nz)})` : "Paralelo al eje Z",
          },
        ],
      },
    ],
    steps: resolved.steps ?? [
      {
        title: "Punto y vector normal al plano",
        expression: `P₀ = ${pt(resolved.point)}, n = ${pt(resolved.normal)}`,
        explanation: "El vector normal n es ortogonal a todo vector contenido en el plano.",
      },
      {
        title: "Condición de ortogonalidad n · (X − P₀) = 0",
        expression: info.normalEquation,
        explanation: "Producto escalar nulo entre la normal y el vector desplazamiento en el plano.",
      },
      {
        title: "Ecuación cartesiana general Ax + By + Cz + D = 0",
        expression: resolved.generalPlain,
        explanation: `Desarrollando con D = −n · P₀ = ${fmt(resolved.D)}.`,
      },
    ],
    showSteps: node.showSteps !== false,
  };
}

export function buildAngleBetweenLinesNodeReport(
  node: AngleBetweenLinesNode,
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const pt = (p: readonly number[]) => `(${p.map(fmt).join(", ")})`;
  const info = angleBetweenLines(node.line1.direction, node.line2.direction);
  const rel = lineLineRelation(
    node.line1.point,
    node.line1.direction,
    node.line2.point,
    node.line2.direction,
  );
  const distInfo = linesDistance(
    node.line1.point,
    node.line1.direction,
    node.line2.point,
    node.line2.direction,
  );
  const relLabels: Record<string, string> = {
    coincident: "Coincidentes (misma recta)",
    parallel: "Paralelas distintas",
    secant: "Secantes (se cortan en un punto)",
    skew: "Alabeadas / Cruzadas (no coplanares)",
  };
  const eqLatex = `\\theta = \\arccos\\left(\\frac{|\\mathbf{v}_1\\cdot\\mathbf{v}_2|}{\\|\\mathbf{v}_1\\|\\,\\|\\mathbf{v}_2\\|}\\right) = ${fmt(info.acuteAngleDeg)}^\\circ`;

  return {
    variant: "anglebetweenlines",
    ariaLabel: "Propiedades del ángulo y posición entre dos rectas 3D",
    title: "Ángulo y posición relativa entre dos rectas en ℝ³",
    badge: relLabels[rel.type] ?? "Dos rectas 3D",
    eyebrow: "Fórmula métrica del ángulo agudo",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `θ = ${fmt(info.acuteAngleDeg)}° (${fmt(info.acuteAngleRad)} rad)`,
    highlights: [
      {
        label: "Ángulo agudo θ (L₁, L₂)",
        value: `${fmt(info.acuteAngleDeg)}° (${fmt(info.acuteAngleRad)} rad)`,
      },
      { label: "Posición relativa", value: relLabels[rel.type] ?? rel.type },
      {
        label: rel.type === "secant" ? "Punto de corte L₁ ∩ L₂" : "Distancia mínima d(L₁, L₂)",
        value:
          rel.type === "secant" && rel.intersectionPoint
            ? pt(rel.intersectionPoint)
            : fmt(distInfo.distance),
      },
    ],
    sections: [
      {
        title: "Definición de las rectas",
        items: [
          {
            label: "Recta L₁ (P₁, v₁)",
            value: `P₁=${pt(node.line1.point)}, v₁=${pt(node.line1.direction)}`,
          },
          {
            label: "Recta L₂ (P₂, v₂)",
            value: `P₂=${pt(node.line2.point)}, v₂=${pt(node.line2.direction)}`,
          },
        ],
      },
      {
        title: "Relaciones angulares y métricas",
        items: [
          {
            label: "Ángulo orientado ∠(v₁, v₂)",
            value: `${fmt(info.angleDeg)}° (${fmt(info.angleRad)} rad)`,
          },
          {
            label: "Ortogonalidad / Paralelismo",
            value: info.isPerpendicular
              ? "Perpendiculares (v₁ · v₂ = 0)"
              : info.isParallel
                ? "Vectores directores colineales (v₁ × v₂ = 0)"
                : "Dirección oblicua general",
          },
        ],
      },
    ],
    steps: info.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildAngleBetweenPlanesNodeReport(
  node: AngleBetweenPlanesNode,
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const pt = (p: readonly number[]) => `(${p.map(fmt).join(", ")})`;
  const p1 = resolvePlaneSpec(node.plane1);
  const p2 = resolvePlaneSpec(node.plane2);
  const info = angleBetweenPlanes(p1.normal, p2.normal);
  const inter = planePlaneIntersection(p1.point, p1.normal, p2.point, p2.normal);
  const isPerp = Math.abs(info.acuteAngleDeg - 90) < 1e-4;
  const statusLabel =
    inter.type === "coincident"
      ? "Planos coincidentes"
      : inter.type === "parallel"
        ? "Planos paralelos"
        : isPerp
          ? "Planos perpendiculares (90°)"
          : "Planos secantes en una recta";
  const eqLatex = `\\theta = \\arccos\\left(\\frac{|\\mathbf{n}_1\\cdot\\mathbf{n}_2|}{\\|\\mathbf{n}_1\\|\\,\\|\\mathbf{n}_2\\|}\\right) = ${fmt(info.acuteAngleDeg)}^\\circ`;

  return {
    variant: "anglebetweenplanes",
    ariaLabel: "Propiedades del ángulo diedro entre dos planos",
    title: "Ángulo diedro e intersección entre dos planos en ℝ³",
    badge: statusLabel,
    eyebrow: "Ángulo diedro agudo mediante vectores normales",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `θ = ${fmt(info.acuteAngleDeg)}° (${fmt(info.acuteAngleRad)} rad)`,
    highlights: [
      {
        label: "Ángulo diedro agudo θ",
        value: `${fmt(info.acuteAngleDeg)}° (${fmt(info.acuteAngleRad)} rad)`,
      },
      {
        label: "Ángulo entre normales ∠(n₁, n₂)",
        value: `${fmt(info.angleDeg)}°`,
      },
      { label: "Posición relativa", value: statusLabel },
    ],
    sections: [
      {
        title: "Ecuaciones y normales de los planos",
        items: [
          {
            label: "Plano Π₁",
            value: `${p1.generalLatex},\\; \\mathbf{n}_1=${pt(p1.normal)}`,
            isLatex: true,
          },
          {
            label: "Plano Π₂",
            value: `${p2.generalLatex},\\; \\mathbf{n}_2=${pt(p2.normal)}`,
            isLatex: true,
          },
        ],
      },
      {
        title: "Recta de intersección Π₁ ∩ Π₂",
        items: [
          {
            label: "Vector director n₁ × n₂",
            value:
              inter.type === "line" && inter.lineDirection
                ? pt(inter.lineDirection)
                : "Sin recta única (planos paralelos)",
          },
          {
            label: "Punto sobre la arista diedra",
            value:
              inter.type === "line" && inter.linePoint
                ? pt(inter.linePoint)
                : inter.explanation,
          },
        ],
      },
    ],
    steps: info.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildLinePlaneAngleNodeReport(
  node: LinePlaneAngleNode,
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const pt = (p: readonly number[]) => `(${p.map(fmt).join(", ")})`;
  const p = resolvePlaneSpec(node.plane);
  const info = linePlaneAngle(node.line.direction, p.normal);
  const inter = linePlaneIntersection(
    node.line.point,
    node.line.direction,
    p.point,
    p.normal,
  );
  const eqLatex = `\\theta = \\arcsin\\left(\\frac{|\\mathbf{v}\\cdot\\mathbf{n}|}{\\|\\mathbf{v}\\|\\,\\|\\mathbf{n}\\|}\\right) = ${fmt(info.angleDeg)}^\\circ`;
  const interBadge =
    inter.type === "point"
      ? "Recta secante al plano"
      : inter.type === "line"
        ? "Recta contenida en el plano"
        : "Recta paralela exterior al plano";

  return {
    variant: "lineplaneangle",
    ariaLabel: "Propiedades del ángulo e intersección entre recta y plano",
    title: "Ángulo e intersección entre Recta y Plano en ℝ³",
    badge: interBadge,
    eyebrow: "Relación complementaria con la normal del plano",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `θ = ${fmt(info.angleDeg)}° (${fmt(info.angleRad)} rad)`,
    highlights: [
      {
        label: "Ángulo recta–plano (θ)",
        value: `${fmt(info.angleDeg)}° (${fmt(info.angleRad)} rad)`,
      },
      {
        label: "Ángulo complementario con n",
        value: `${fmt(90 - info.angleDeg)}°`,
      },
      {
        label: "Intersección L ∩ Π",
        value:
          inter.type === "point" && inter.intersectionPoint
            ? pt(inter.intersectionPoint)
            : inter.type === "line"
              ? "Toda la recta L ⊂ Π"
              : "∅ (paralela sin corte)",
      },
    ],
    sections: [
      {
        title: "Elementos en el espacio",
        items: [
          {
            label: "Recta L (P, v)",
            value: `P=${pt(node.line.point)}, v=${pt(node.line.direction)}`,
          },
          {
            label: "Plano Π",
            value: `${p.generalLatex},\\; \\mathbf{n}=${pt(p.normal)}`,
            isLatex: true,
          },
        ],
      },
      {
        title: "Análisis de intersección",
        items: [
          {
            label: "Parámetro de corte t",
            value:
              inter.type === "point" && inter.parameter !== undefined
                ? `t = ${fmt(inter.parameter)}`
                : "No aplica",
          },
          { label: "Diagnóstico geométrico", value: inter.explanation },
        ],
      },
    ],
    steps: info.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildPointPlaneDistanceNodeReport(
  node: PointPlaneDistanceNode,
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const pt = (p: readonly number[]) => `(${p.map(fmt).join(", ")})`;
  const pCoords = resolvePoint3DCoords(node.point);
  const plane = resolvePlaneSpec(node.plane);
  const info = pointPlaneDistance(pCoords, plane.point, plane.normal);
  const eqLatex = `d(P,\\Pi) = \\frac{|\\mathbf{n}\\cdot(P - P_0)|}{\\|\\mathbf{n}\\|} = ${fmt(info.distance)}`;

  return {
    variant: "pointplanedistance",
    ariaLabel: "Propiedades de la distancia de un punto a un plano",
    title: "Distancia de un Punto a un Plano en ℝ³",
    badge: info.distance < 1e-9 ? "Punto contenido en el plano (P ∈ Π)" : "Proyección ortogonal 3D",
    eyebrow: "Fórmula métrica normalizada",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `d(P, Π) = ${fmt(info.distance)}`,
    highlights: [
      { label: "Distancia mínima d(P, Π)", value: fmt(info.distance) },
      { label: "Distancia con signo", value: fmt(info.signedDistance) },
      {
        label: "Pie de la perpendicular H",
        value: info.footOfPerpendicular ? pt(info.footOfPerpendicular) : "Indefinido",
      },
    ],
    sections: [
      {
        title: "Datos geométricos",
        items: [
          { label: "Punto exterior P", value: pt(pCoords) },
          {
            label: "Plano Π y vector normal n",
            value: `${plane.generalLatex},\\; \\mathbf{n}=${pt(plane.normal)}`,
            isLatex: true,
          },
        ],
      },
      {
        title: "Interpretación espacial",
        items: [
          {
            label: "Vector perpendicular HP",
            value: info.footOfPerpendicular
              ? pt([
                  pCoords[0] - info.footOfPerpendicular[0],
                  pCoords[1] - info.footOfPerpendicular[1],
                  pCoords[2] - info.footOfPerpendicular[2],
                ])
              : "N/A",
          },
          { label: "Diagnóstico", value: info.explanation },
        ],
      },
    ],
    steps: info.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildPointLineDistanceNodeReport(
  node: PointLineDistanceNode,
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const pt = (p: readonly number[]) => `(${p.map(fmt).join(", ")})`;
  const pCoords = resolvePoint3DCoords(node.point);
  const info = pointLineDistance(pCoords, node.line.point, node.line.direction);
  const eqLatex = `d(P,L) = \\frac{\\|(P - P_0)\\times\\mathbf{v}\\|}{\\|\\mathbf{v}\\|} = ${fmt(info.distance)}`;

  return {
    variant: "pointlinedistance",
    ariaLabel: "Propiedades de la distancia de un punto a una recta 3D",
    title: "Distancia de un Punto a una Recta en ℝ³",
    badge: info.distance < 1e-9 ? "Punto colineal sobre la recta (P ∈ L)" : "Proyección ortogonal sobre L",
    eyebrow: "Cociente de área de paralelogramo entre base",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `d(P, L) = ${fmt(info.distance)}`,
    highlights: [
      { label: "Distancia mínima d(P, L)", value: fmt(info.distance) },
      {
        label: "Pie de la perpendicular H",
        value: info.footOfPerpendicular ? pt(info.footOfPerpendicular) : "Indefinido",
      },
      {
        label: "Parámetro en la recta (t_H)",
        value: Number.isFinite(info.parameter) ? fmt(info.parameter) : "N/A",
      },
    ],
    sections: [
      {
        title: "Elementos en ℝ³",
        items: [
          { label: "Punto P", value: pt(pCoords) },
          {
            label: "Recta L (P₀, v)",
            value: `P₀=${pt(node.line.point)}, v=${pt(node.line.direction)}`,
          },
        ],
      },
      {
        title: "Verificación ortogonal",
        items: [
          {
            label: "Vector perpendicular HP",
            value: info.footOfPerpendicular
              ? pt([
                  pCoords[0] - info.footOfPerpendicular[0],
                  pCoords[1] - info.footOfPerpendicular[1],
                  pCoords[2] - info.footOfPerpendicular[2],
                ])
              : "N/A",
          },
          { label: "Diagnóstico", value: info.explanation },
        ],
      },
    ],
    steps: info.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildLinesDistanceNodeReport(
  node: LinesDistanceNode,
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const pt = (p: readonly number[]) => `(${p.map(fmt).join(", ")})`;
  const info = linesDistance(
    node.line1.point,
    node.line1.direction,
    node.line2.point,
    node.line2.direction,
  );
  const rel = lineLineRelation(
    node.line1.point,
    node.line1.direction,
    node.line2.point,
    node.line2.direction,
  );
  const relBadge =
    rel.type === "skew"
      ? "Rectas alabeadas (se cruzan)"
      : rel.type === "secant"
        ? "Rectas secantes (d = 0)"
        : rel.type === "parallel"
          ? "Rectas paralelas"
          : "Rectas coincidentes (d = 0)";
  const eqLatex = `d(L_1,L_2) = \\frac{|(P_2-P_1)\\cdot(\\mathbf{v}_1\\times\\mathbf{v}_2)|}{\\|\\mathbf{v}_1\\times\\mathbf{v}_2\\|} = ${fmt(info.distance)}`;

  return {
    variant: "linesdistance",
    ariaLabel: "Propiedades de la distancia entre dos rectas en 3D",
    title: "Distancia mínima entre dos Rectas en ℝ³",
    badge: relBadge,
    eyebrow: "Perpendicular común y producto mixto",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `d(L₁, L₂) = ${fmt(info.distance)}`,
    highlights: [
      { label: "Distancia mínima d(L₁, L₂)", value: fmt(info.distance) },
      { label: "Posición relativa", value: relBadge },
      {
        label: "Puntos más cercanos (H₁, H₂)",
        value: info.closestPoints
          ? `H₁=${pt(info.closestPoints.onLine1)}, H₂=${pt(info.closestPoints.onLine2)}`
          : "Múltiples pares (rectas paralelas)",
      },
    ],
    sections: [
      {
        title: "Rectas de entrada",
        items: [
          {
            label: "Recta L₁ (P₁, v₁)",
            value: `P₁=${pt(node.line1.point)}, v₁=${pt(node.line1.direction)}`,
          },
          {
            label: "Recta L₂ (P₂, v₂)",
            value: `P₂=${pt(node.line2.point)}, v₂=${pt(node.line2.direction)}`,
          },
        ],
      },
      {
        title: "Perpendicular común",
        items: [
          {
            label: "Segmento ortogonal H₁H₂",
            value: info.closestPoints
              ? pt([
                  info.closestPoints.onLine2[0] - info.closestPoints.onLine1[0],
                  info.closestPoints.onLine2[1] - info.closestPoints.onLine1[1],
                  info.closestPoints.onLine2[2] - info.closestPoints.onLine1[2],
                ])
              : "Constante en todo par ortogonal",
          },
          { label: "Diagnóstico", value: info.explanation },
        ],
      },
    ],
    steps: info.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildGradientNodeReport(
  node: GradientNode,
  nodeData?: {
    functionValue?: number;
    gradient?: [number, number];
    magnitude?: number;
    scope?: Record<string, number>;
  },
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const [x0, y0] = node.point;
  const scope = nodeData?.scope ?? {};
  const z0 =
    nodeData && Number.isFinite(nodeData.functionValue)
      ? (nodeData.functionValue as number)
      : evalScalarExpr(node.function, { ...scope, x: x0, y: y0 });
  const [fx, fy] =
    nodeData?.gradient ?? computeNumericalGradient2D(node.function, x0, y0, 1e-5, scope);
  const mag = nodeData?.magnitude ?? Math.hypot(fx, fy);
  const dir = node.direction;
  const hasDir = Array.isArray(dir) && Math.hypot(dir[0], dir[1]) > 1e-9;
  const uNorm = hasDir ? Math.hypot(dir![0], dir![1]) : 1;
  const ux = hasDir ? dir![0] / uNorm : mag > 1e-9 ? fx / mag : 1;
  const uy = hasDir ? dir![1] / uNorm : mag > 1e-9 ? fy / mag : 0;
  const du = fx * ux + fy * uy;
  const eqLatex = `\\nabla f(${fmt(x0)},\\;${fmt(y0)}) = \\left(${fmt(fx)},\\;${fmt(fy)}\\right),\\quad \\|\\nabla f\\| = ${fmt(mag)}`;

  return {
    variant: "gradient",
    ariaLabel: "Propiedades del gradiente y derivada direccional",
    title: "Gradiente y Derivada Direccional",
    badge: mag < 1e-7 ? "Punto estacionario (∇f ≈ 0)" : "Dirección de máximo crecimiento",
    eyebrow: `Campo escalar f(x, y) = ${node.function}`,
    mainEquationLatex: eqLatex,
    mainEquationPlain: `∇f(${fmt(x0)}, ${fmt(y0)}) = (${fmt(fx)}, ${fmt(fy)})`,
    highlights: [
      { label: "Valor f(x₀, y₀)", value: fmt(z0) },
      { label: "Gradiente ∇f(x₀, y₀)", value: `(${fmt(fx)}, ${fmt(fy)})` },
      {
        label: hasDir ? "Derivada direccional D_u f" : "Tasa máxima ‖∇f‖",
        value: hasDir ? `${fmt(du)} (‖∇f‖ = ${fmt(mag)})` : fmt(mag),
      },
    ],
    sections: [
      {
        title: "Derivadas parciales en P₀",
        items: [
          { label: "Parcial respecto a x (∂f/∂x)", value: fmt(fx) },
          { label: "Parcial respecto a y (∂f/∂y)", value: fmt(fy) },
        ],
      },
      {
        title: "Análisis direccional",
        items: [
          {
            label: "Vector unitario de ascenso máximo",
            value: mag > 1e-9 ? `(${fmt(fx / mag)}, ${fmt(fy / mag)})` : "(0, 0) — punto crítico",
          },
          {
            label: hasDir ? "Vector dirección u normalizado" : "Dirección ortogonal (curva de nivel)",
            value: hasDir
              ? `u = (${fmt(ux)}, ${fmt(uy)}), D_u f = ∇f · u = ${fmt(du)}`
              : mag > 1e-9
                ? `(${fmt(-fy / mag)}, ${fmt(fx / mag)}) (D_u f = 0)`
                : "Indeterminada en punto crítico",
          },
        ],
      },
    ],
    steps: [
      {
        title: "Evaluar el campo escalar en P₀",
        expression: `f(${fmt(x0)}, ${fmt(y0)}) = ${fmt(z0)}`,
        explanation: "Se calcula la cota z₀ sobre la superficie en el punto de estudio.",
      },
      {
        title: "Calcular las derivadas parciales",
        expression: `f_x(${fmt(x0)}, ${fmt(y0)}) = ${fmt(fx)};  f_y(${fmt(x0)}, ${fmt(y0)}) = ${fmt(fy)}`,
        explanation: "Las derivadas parciales miden la razón de cambio en las direcciones de los ejes X e Y.",
      },
      {
        title: hasDir ? "Proyectar sobre el vector unitario u" : "Magnitud de máximo ascenso",
        expression: hasDir
          ? `Dᵤf = ∇f · u = (${fmt(fx)})(${fmt(ux)}) + (${fmt(fy)})(${fmt(uy)}) = ${fmt(du)}`
          : `‖∇f‖ = √((${fmt(fx)})² + (${fmt(fy)})²) = ${fmt(mag)}`,
        explanation: hasDir
          ? "La derivada direccional es el producto escalar entre el gradiente y el vector dirección unitario."
          : "La norma del gradiente indica la máxima razón de cambio del campo escalar desde P₀.",
      },
    ],
    showSteps: node.showSteps !== false,
  };
}

export function buildTangentPlaneNodeReport(
  node: TangentPlaneNode,
  nodeData?: {
    functionValue?: number;
    gradient?: [number, number];
    scope?: Record<string, number>;
  },
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const [x0, y0] = node.point;
  const scope = nodeData?.scope ?? {};
  const z0 =
    nodeData && Number.isFinite(nodeData.functionValue)
      ? (nodeData.functionValue as number)
      : evalScalarExpr(node.function, { ...scope, x: x0, y: y0 });
  const [fx, fy] =
    nodeData?.gradient ?? computeNumericalGradient2D(node.function, x0, y0, 1e-5, scope);
  const normal: Vector3 = [-fx, -fy, 1];
  const nMag = Math.hypot(fx, fy, 1);

  const signTerm = (coeff: number, center: number, varName: string) => {
    const cStr = fmt(Math.abs(coeff));
    const shift =
      Math.abs(center) < 1e-12
        ? varName
        : center > 0
          ? `(${varName} - ${fmt(center)})`
          : `(${varName} + ${fmt(Math.abs(center))})`;
    return `${coeff >= 0 ? "+" : "-"} ${cStr}${shift}`;
  };
  const eqLatex = `z = ${fmt(z0)} ${signTerm(fx, x0, "x")} ${signTerm(fy, y0, "y")}`;

  return {
    variant: "tangentplane",
    ariaLabel: "Propiedades del plano tangente y recta normal",
    title: "Plano Tangente y Recta Normal en ℝ³",
    badge: Math.hypot(fx, fy) < 1e-7 ? "Plano tangente horizontal" : "Linealización local L(x, y)",
    eyebrow: `Superficie z = ${node.function}`,
    mainEquationLatex: eqLatex,
    mainEquationPlain: `z = ${fmt(z0)} + (${fmt(fx)})(x - ${fmt(x0)}) + (${fmt(fy)})(y - ${fmt(y0)})`,
    highlights: [
      { label: "Punto de tangencia P₀", value: `(${fmt(x0)}, ${fmt(y0)}, ${fmt(z0)})` },
      { label: "Pendientes (f_x, f_y)", value: `(${fmt(fx)}, ${fmt(fy)})` },
      { label: "Vector normal n", value: `(${fmt(normal[0])}, ${fmt(normal[1])}, 1)` },
    ],
    sections: [
      {
        title: "Ecuaciones locales en P₀",
        items: [
          {
            label: "Aproximación lineal L(x, y)",
            value: eqLatex,
            isLatex: true,
          },
          {
            label: "Recta normal N(t)",
            value: `\\mathbf{r}(t) = (${fmt(x0)}, ${fmt(y0)}, ${fmt(z0)}) + t\\,(${fmt(-fx)}, ${fmt(-fy)}, 1)`,
            isLatex: true,
          },
        ],
      },
      {
        title: "Propiedades diferenciales",
        items: [
          {
            label: "Normal unitaria n̂",
            value: `(${fmt(-fx / nMag)}, ${fmt(-fy / nMag)}, ${fmt(1 / nMag)})`,
          },
          {
            label: "Diferencial total dz",
            value: `dz = (${fmt(fx)})\\,dx + (${fmt(fy)})\\,dy`,
            isLatex: true,
          },
        ],
      },
    ],
    steps: [
      {
        title: "Obtener el punto de contacto sobre la superficie",
        expression: `z₀ = f(${fmt(x0)}, ${fmt(y0)}) = ${fmt(z0)}  ⇒  P₀(${fmt(x0)}, ${fmt(y0)}, ${fmt(z0)})`,
        explanation: "Se evalúa la función en (x₀, y₀) para hallar la coordenada vertical del punto de tangencia.",
      },
      {
        title: "Evaluar el gradiente en (x₀, y₀)",
        expression: `f_x(${fmt(x0)}, ${fmt(y0)}) = ${fmt(fx)};  f_y(${fmt(x0)}, ${fmt(y0)}) = ${fmt(fy)}`,
        explanation: "Las derivadas parciales determinan las pendientes del plano tangente según X e Y.",
      },
      {
        title: "Construir el plano tangente y el vector normal",
        expression: `${eqLatex};  n = (-f_x, -f_y, 1) = (${fmt(-fx)}, ${fmt(-fy)}, 1)`,
        explanation: "De F(x,y,z) = f(x,y) - z = 0 se obtiene el vector normal al plano tangente.",
      },
    ],
    showSteps: node.showSteps !== false,
  };
}

export function buildFieldNodeReport(node: FieldNode): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const is3D = node.dimensions === 3;
  const [P, Q, R = "0"] = node.components;
  const xc = 0.5 * (node.xDomain[0] + node.xDomain[1]);
  const yc = 0.5 * (node.yDomain[0] + node.yDomain[1]);
  const zDom = node.zDomain ?? [-5, 5];
  const zc = 0.5 * (zDom[0] + zDom[1]);

  const h = 1e-4;
  const evalAt = (expr: string, x: number, y: number, z: number) =>
    evalScalarExpr(expr, { x, y, z });
  const fc = [evalAt(P, xc, yc, zc), evalAt(Q, xc, yc, zc), is3D ? evalAt(R, xc, yc, zc) : 0];
  const dPdx = (evalAt(P, xc + h, yc, zc) - evalAt(P, xc - h, yc, zc)) / (2 * h);
  const dQdy = (evalAt(Q, xc, yc + h, zc) - evalAt(Q, xc, yc - h, zc)) / (2 * h);
  const dRdz = is3D ? (evalAt(R, xc, yc, zc + h) - evalAt(R, xc, yc, zc - h)) / (2 * h) : 0;
  const divC = dPdx + dQdy + dRdz;

  const dRdy = is3D ? (evalAt(R, xc, yc + h, zc) - evalAt(R, xc, yc - h, zc)) / (2 * h) : 0;
  const dQdz = is3D ? (evalAt(Q, xc, yc, zc + h) - evalAt(Q, xc, yc, zc - h)) / (2 * h) : 0;
  const dPdz = is3D ? (evalAt(P, xc, yc, zc + h) - evalAt(P, xc, yc, zc - h)) / (2 * h) : 0;
  const dRdx = is3D ? (evalAt(R, xc + h, yc, zc) - evalAt(R, xc - h, yc, zc)) / (2 * h) : 0;
  const dQdx = (evalAt(Q, xc + h, yc, zc) - evalAt(Q, xc - h, yc, zc)) / (2 * h);
  const dPdy = (evalAt(P, xc, yc + h, zc) - evalAt(P, xc, yc - h, zc)) / (2 * h);
  const curlC: Vector3 = [dRdy - dQdz, dPdz - dRdx, dQdx - dPdy];
  const curlMag = Math.hypot(...curlC);

  const vars = is3D ? "x,y,z" : "x,y";
  const eqLatex = `\\mathbf{F}(${vars}) = \\left(${node.components.map(expressionToLatex).join(",\\;")}\\right)`;
  const density = node.density ?? 6;

  return {
    variant: "field",
    ariaLabel: `Propiedades del campo vectorial ${node.dimensions}D`,
    title: `Análisis de Campo Vectorial en ℝ${is3D ? "³" : "²"}`,
    badge:
      Math.abs(divC) < 1e-6 && curlMag < 1e-6
        ? "Campo solenoidal e irrotacional en el centro"
        : Math.abs(divC) < 1e-6
          ? "Divergencia nula (incompresible)"
          : curlMag < 1e-6
            ? "Rotacional nulo (conservativo local)"
            : `Campo vectorial ${node.dimensions}D`,
    eyebrow: "Operadores diferenciales ∇·F y ∇×F",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `F(${vars}) = (${node.components.join(", ")})`,
    highlights: [
      {
        label: `F en centro (${fmt(xc)}, ${fmt(yc)}${is3D ? `, ${fmt(zc)}` : ""})`,
        value: is3D
          ? `(${fmt(fc[0])}, ${fmt(fc[1])}, ${fmt(fc[2])})`
          : `(${fmt(fc[0])}, ${fmt(fc[1])})`,
      },
      { label: "Divergencia (∇ · F)", value: fmt(divC) },
      {
        label: "Rotacional (∇ × F)",
        value: `(${fmt(curlC[0])}, ${fmt(curlC[1])}, ${fmt(curlC[2])})`,
      },
    ],
    sections: [
      {
        title: "Componentes del campo",
        items: [
          {
            label: "Componentes escalares",
            value: is3D ? `P = ${P}, Q = ${Q}, R = ${R}` : `P = ${P}, Q = ${Q}`,
          },
          {
            label: "Magnitud en el centro ‖F‖",
            value: fmt(Math.hypot(...fc)),
          },
        ],
      },
      {
        title: "Dominio y mallado",
        items: [
          {
            label: "Caja espacial",
            value: is3D
              ? `[${fmt(node.xDomain[0])}, ${fmt(node.xDomain[1])}] × [${fmt(node.yDomain[0])}, ${fmt(node.yDomain[1])}] × [${fmt(zDom[0])}, ${fmt(zDom[1])}]`
              : `[${fmt(node.xDomain[0])}, ${fmt(node.xDomain[1])}] × [${fmt(node.yDomain[0])}, ${fmt(node.yDomain[1])}]`,
          },
          {
            label: "Densidad por eje",
            value: `${density} muestras por dimensión`,
          },
        ],
      },
    ],
  };
}

export function buildPointNodeReport(
  node: Point2DNode | Point3DNode,
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const lbl = node.label ?? "P";

  if (node.type === "point2d") {
    const r = Math.hypot(node.x, node.y);
    const thetaRad = Math.atan2(node.y, node.x);
    const thetaDeg = (thetaRad * 180) / Math.PI;
    const quadrant =
      node.x === 0 && node.y === 0
        ? "Origen (0, 0)"
        : node.x === 0
          ? "Sobre el eje Y"
          : node.y === 0
            ? "Sobre el eje X"
            : node.x > 0 && node.y > 0
              ? "Cuadrante I (+, +)"
              : node.x < 0 && node.y > 0
                ? "Cuadrante II (-, +)"
                : node.x < 0 && node.y < 0
                  ? "Cuadrante III (-, -)"
                  : "Cuadrante IV (+, -)";
    return {
      variant: "point2d",
      ariaLabel: "Propiedades del punto 2D",
      title: `Punto en el Plano Cartesiano ℝ²`,
      badge: quadrant,
      eyebrow: "Coordenadas cartesianas y polares",
      mainEquationLatex: `${lbl}(x, y) = \\left(${fmt(node.x)},\\;${fmt(node.y)}\\right)`,
      mainEquationPlain: `${lbl} = (${fmt(node.x)}, ${fmt(node.y)})`,
      highlights: [
        { label: "Coordenadas (x, y)", value: `(${fmt(node.x)}, ${fmt(node.y)})` },
        { label: "Distancia al origen r", value: fmt(r) },
        { label: "Ángulo polar θ", value: `${fmt(thetaDeg)}° (${fmt(thetaRad)} rad)` },
      ],
      sections: [
        {
          title: "Proyecciones ortogonales",
          items: [
            { label: "Proyección sobre eje X", value: `(${fmt(node.x)}, 0)` },
            { label: "Proyección sobre eje Y", value: `(0, ${fmt(node.y)})` },
          ],
        },
        {
          title: "Representación polar",
          items: [
            { label: "Par polar (r, θ)", value: `(${fmt(r)}, ${fmt(thetaDeg)}°)` },
            { label: "Ubicación en el plano", value: quadrant },
          ],
        },
      ],
    };
  }

  const r = Math.hypot(node.x, node.y, node.z);
  const rhoXY = Math.hypot(node.x, node.y);
  const thetaDeg = (Math.atan2(node.y, node.x) * 180) / Math.PI;
  const phiDeg = r > 1e-12 ? (Math.acos(Math.max(-1, Math.min(1, node.z / r))) * 180) / Math.PI : 0;
  const signs = `${node.x >= 0 ? "+" : "-"}, ${node.y >= 0 ? "+" : "-"}, ${node.z >= 0 ? "+" : "-"}`;
  const octant =
    r < 1e-12
      ? "Origen (0, 0, 0)"
      : `Octante (${signs})`;

  return {
    variant: "point3d",
    ariaLabel: "Propiedades del punto 3D",
    title: "Punto en el Espacio Tridimensional ℝ³",
    badge: octant,
    eyebrow: "Coordenadas cartesianas, cilíndricas y esféricas",
    mainEquationLatex: `${lbl}(x, y, z) = \\left(${fmt(node.x)},\\;${fmt(node.y)},\\;${fmt(node.z)}\\right)`,
    mainEquationPlain: `${lbl} = (${fmt(node.x)}, ${fmt(node.y)}, ${fmt(node.z)})`,
    highlights: [
      { label: "Coordenadas (x, y, z)", value: `(${fmt(node.x)}, ${fmt(node.y)}, ${fmt(node.z)})` },
      { label: "Distancia al origen ρ", value: fmt(r) },
      { label: "Ubicación espacial", value: octant },
    ],
    sections: [
      {
        title: "Proyecciones en planos coordenados",
        items: [
          {
            label: "Planos XY, XZ, YZ",
            value: `XY:(${fmt(node.x)}, ${fmt(node.y)}, 0) · XZ:(${fmt(node.x)}, 0, ${fmt(node.z)}) · YZ:(0, ${fmt(node.y)}, ${fmt(node.z)})`,
          },
          {
            label: "Distancias a los ejes (d_X, d_Y, d_Z)",
            value: `d_X=${fmt(Math.hypot(node.y, node.z))}, d_Y=${fmt(Math.hypot(node.x, node.z))}, d_Z=${fmt(rhoXY)}`,
          },
        ],
      },
      {
        title: "Sistemas curvilíneos 3D",
        items: [
          {
            label: "Cilíndricas (r, θ, z)",
            value: `(${fmt(rhoXY)}, ${fmt(thetaDeg)}°, ${fmt(node.z)})`,
          },
          {
            label: "Esféricas (ρ, θ, φ)",
            value: `(${fmt(r)}, ${fmt(thetaDeg)}°, ${fmt(phiDeg)}°)`,
          },
        ],
      },
    ],
  };
}

export function buildQuadric3DNodeReport(node: Quadric3DNode): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const study = computeQuadric3DStudy(node);
  const center = node.center ?? [0, 0, 0];

  return {
    variant: "quadric3d",
    ariaLabel: "Propiedades de la superficie cuádrica y trazas 3D",
    title: `Superficie Cuádrica: ${study.title}`,
    badge: `Corte ${study.traceAxis} = ${fmt(study.traceValue)}: ${study.traceClassification}`,
    eyebrow: "Ecuación canónica en ℝ³",
    mainEquationLatex: study.canonicalLatex,
    mainEquationPlain: study.canonicalPlain,
    highlights: [
      { label: "Clasificación cuádrica", value: study.title },
      { label: "Semiejes (a, b, c)", value: `(${fmt(node.a ?? 2)}, ${fmt(node.b ?? 1.5)}, ${fmt(node.c ?? 1.2)})` },
      { label: `Traza ${study.traceAxis} = ${fmt(study.traceValue)}`, value: study.traceClassification },
    ],
    sections: [
      {
        title: "Sección de corte activa",
        items: [
          {
            label: `Ecuación de la traza (${study.traceAxis} = ${fmt(study.traceValue)})`,
            value: study.traceEquationLatex,
            isLatex: true,
          },
          { label: "Centro / Vértice de referencia", value: `(${center.map(fmt).join(", ")})` },
        ],
      },
      {
        title: "Familias de trazas por plano coordenado",
        items: [
          { label: "Planos paralelos a XY (z = k)", value: study.traceSummaryXY },
          { label: "Planos XZ (y = k) y YZ (x = k)", value: `XZ: ${study.traceSummaryXZ} · YZ: ${study.traceSummaryYZ}` },
        ],
      },
    ],
    steps: study.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildCoord3DNodeReport(node: Coord3DNode): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const study = computeCoord3DStudy(node);
  const { r, thetaDeg, thetaRad, z } = study.cylindrical;
  const { rho, phiDeg, phiRad } = study.spherical;
  const isCyl = study.system === "cylindrical";

  return {
    variant: "coord3d",
    ariaLabel: "Conversión de coordenadas cilíndricas y esféricas 3D",
    title: isCyl
      ? "Sistema de Coordenadas Cilíndricas (r, θ, z)"
      : "Sistema de Coordenadas Esféricas (ρ, θ, φ)",
    badge: isCyl ? "Superficies r = cte, θ = cte, z = cte" : "Superficies ρ = cte, φ = cte, θ = cte",
    eyebrow: "Equivalencia cartesiana ↔ curvilínea",
    mainEquationLatex: study.mainEquationLatex,
    mainEquationPlain: study.mainEquationPlain,
    highlights: isCyl
      ? [
          { label: "Radio polar r", value: fmt(r) },
          { label: "Ángulo acimutal θ", value: `${fmt(thetaDeg)}° (${fmt(thetaRad)} rad)` },
          { label: "Altura z", value: fmt(z) },
        ]
      : [
          { label: "Distancia radial ρ", value: fmt(rho) },
          { label: "Ángulo acimutal θ", value: `${fmt(thetaDeg)}° (${fmt(thetaRad)} rad)` },
          { label: "Colatitud φ (desde +Z)", value: `${fmt(phiDeg)}° (${fmt(phiRad)} rad)` },
        ],
    sections: [
      {
        title: "Conversión completa del punto",
        items: [
          { label: "Cartesianas (x, y, z)", value: `(${study.cartesian.map(fmt).join(", ")})` },
          {
            label: isCyl ? "Esféricas equivalentes (ρ, θ, φ)" : "Cilíndricas equivalentes (r, θ, z)",
            value: isCyl
              ? `(${fmt(rho)}, ${fmt(thetaDeg)}°, ${fmt(phiDeg)}°)`
              : `(${fmt(r)}, ${fmt(thetaDeg)}°, ${fmt(z)})`,
          },
        ],
      },
      {
        title: "Diferencial de volumen (Jacobiano)",
        items: [
          { label: "Elemento de volumen dV", value: study.jacobianLatex, isLatex: true },
          {
            label: "Fórmulas inversas",
            value: isCyl
              ? "x = r cos θ, y = r sen θ, z = z"
              : "x = ρ sen φ cos θ, y = ρ sen φ sen θ, z = ρ cos φ",
          },
        ],
      },
    ],
    steps: study.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildLimit2DNodeReport(
  node: Limit2DNode,
  nodeData?: { scope?: Record<string, number> },
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "Indef." : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const study = computeLimit2DStudy({
    functionExpr: node.function,
    point: node.point,
    slopes: node.slopes,
    parabolas: node.parabolas,
    radius: node.radius,
    scope: nodeData?.scope,
  });
  const fTex = expressionToLatex(node.function);
  const eqLatex = study.existsNumerically
    ? `\\lim_{(x,y)\\to(${fmt(node.point[0])},\\;${fmt(node.point[1])})} ${fTex} \\approx ${fmt(study.estimatedLimit!)}`
    : `\\lim_{(x,y)\\to(${fmt(node.point[0])},\\;${fmt(node.point[1])})} ${fTex} \\;\\nexists`;

  return {
    variant: "limit2d",
    ariaLabel: "Análisis de límite multivariable por trayectorias",
    title: "Límites Multivariables por Trayectorias",
    badge: study.statusBadge,
    eyebrow: "Criterio de trayectorias rectas y parabólicas",
    mainEquationLatex: eqLatex,
    mainEquationPlain: study.statusBadge,
    highlights: [
      {
        label: "Conclusión numérica",
        value: study.existsNumerically ? `Candidato L ≈ ${fmt(study.estimatedLimit!)}` : "No existe (∄)",
      },
      { label: "Rango entre caminos", value: `[${fmt(study.minPathLimit)}, ${fmt(study.maxPathLimit)}]` },
      { label: "Dispersión ΔL", value: fmt(study.spread) },
    ],
    sections: [
      {
        title: "Resultados por haz de trayectorias",
        items: [
          {
            label: "Rectas y - y₀ = m(x - x₀)",
            value: study.paths
              .filter((p) => p.kind === "line")
              .map((p) => `m=${fmt(p.paramValue)} → ${fmt(p.limitValue)}`)
              .join(" · "),
          },
          {
            label: "Parábolas y - y₀ = k(x - x₀)²",
            value: study.paths
              .filter((p) => p.kind === "parabola")
              .map((p) => `k=${fmt(p.paramValue)} → ${fmt(p.limitValue)}`)
              .join(" · "),
          },
        ],
      },
      {
        title: "Diagnóstico matemático",
        items: [
          { label: "Punto de acumulación P₀", value: `(${fmt(node.point[0])}, ${fmt(node.point[1])})` },
          { label: "Interpretación", value: study.diagnosis },
        ],
      },
    ],
    steps: study.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildHessian3DNodeReport(
  node: Hessian3DNode,
  nodeData?: { scope?: Record<string, number> },
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const study = computeHessian3DStudy({
    functionExpr: node.function,
    point: node.point,
    scope: nodeData?.scope,
  });
  const hessianLatex = `H_f(${fmt(node.point[0])},\\;${fmt(node.point[1])}) = \\begin{pmatrix} ${fmt(study.fxx)} & ${fmt(study.fxy)} \\\\ ${fmt(study.fxy)} & ${fmt(study.fyy)} \\end{pmatrix},\\quad D = ${fmt(study.discriminant)}`;

  return {
    variant: "hessian3d",
    ariaLabel: "Análisis de puntos críticos, matriz Hessiana y Taylor de segundo orden",
    title: "Puntos Críticos, Matriz Hessiana y Taylor 2.º Orden",
    badge: study.classificationLabel,
    eyebrow: `Criterio de la segunda derivada en P₀(${fmt(node.point[0])}, ${fmt(node.point[1])})`,
    mainEquationLatex: hessianLatex,
    mainEquationPlain: `D = ${fmt(study.discriminant)} (${study.classificationLabel})`,
    highlights: [
      { label: "Clasificación en P₀", value: study.classificationLabel },
      { label: "Discriminante D = f_xx f_yy - f_xy²", value: fmt(study.discriminant) },
      { label: "Autovalores (λ₁, λ₂)", value: `(${fmt(study.eigenvalues[0])}, ${fmt(study.eigenvalues[1])})` },
    ],
    sections: [
      {
        title: "Derivadas en P₀",
        items: [
          { label: "Gradiente ∇f(x₀, y₀)", value: `(${fmt(study.fx)}, ${fmt(study.fy)}) · z₀ = ${fmt(study.z0)}` },
          { label: "Segundas parciales (f_xx, f_yy, f_xy)", value: `(${fmt(study.fxx)}, ${fmt(study.fyy)}, ${fmt(study.fxy)})` },
        ],
      },
      {
        title: "Polinomio de Taylor de 2.º orden",
        items: [
          { label: "Aproximación cuadrática T₂(x, y)", value: study.taylor2Latex, isLatex: true },
        ],
      },
    ],
    steps: study.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildLagrangeNodeReport(
  node: LagrangeNode,
  nodeData?: { scope?: Record<string, number> },
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const study = computeLagrangeStudy({
    objectiveExpr: node.objective,
    constraintExpr: node.constraint,
    constraintValue: node.constraintValue,
    xDomain: node.xDomain,
    yDomain: node.yDomain,
    scope: nodeData?.scope,
  });
  const fTex = expressionToLatex(node.objective);
  const gTex = expressionToLatex(node.constraint);
  const eqLatex = `\\nabla f(x,y) = \\lambda\\nabla g(x,y),\\quad f=${fTex},\\; ${gTex}=${fmt(node.constraintValue)}`;

  return {
    variant: "lagrange",
    ariaLabel: "Optimización restringida con multiplicadores de Lagrange",
    title: "Optimización Restringida: Multiplicadores de Lagrange",
    badge: study.maxPoint ? "Tangencia de curvas de nivel encontrada" : "Sin puntos en el dominio",
    eyebrow: "Condición necesaria de tangencia ∇f = λ∇g",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `Optimizar f(x,y) = ${node.objective} sujeto a ${node.constraint} = ${fmt(node.constraintValue)}`,
    highlights: [
      {
        label: "Máximo restringido f_max",
        value: study.maxPoint
          ? `${fmt(study.maxPoint.fVal)} en (${fmt(study.maxPoint.x)}, ${fmt(study.maxPoint.y)})`
          : "N/A",
      },
      {
        label: "Mínimo restringido f_min",
        value: study.minPoint
          ? `${fmt(study.minPoint.fVal)} en (${fmt(study.minPoint.x)}, ${fmt(study.minPoint.y)})`
          : "N/A",
      },
      {
        label: "Multiplicadores (λ_max, λ_min)",
        value:
          study.maxPoint && study.minPoint
            ? `(${fmt(study.maxPoint.lambda)}, ${fmt(study.minPoint.lambda)})`
            : "N/A",
      },
    ],
    sections: [
      {
        title: "Colinealidad en el máximo",
        items: [
          {
            label: "∇f(P_max)",
            value: study.maxPoint
              ? `(${fmt(study.maxPoint.gradF[0])}, ${fmt(study.maxPoint.gradF[1])})`
              : "N/A",
          },
          {
            label: "∇g(P_max) y λ_max",
            value: study.maxPoint
              ? `(${fmt(study.maxPoint.gradG[0])}, ${fmt(study.maxPoint.gradG[1])}) · λ ≈ ${fmt(study.maxPoint.lambda)}`
              : "N/A",
          },
        ],
      },
      {
        title: "Colinealidad en el mínimo",
        items: [
          {
            label: "∇f(P_min)",
            value: study.minPoint
              ? `(${fmt(study.minPoint.gradF[0])}, ${fmt(study.minPoint.gradF[1])})`
              : "N/A",
          },
          {
            label: "∇g(P_min) y λ_min",
            value: study.minPoint
              ? `(${fmt(study.minPoint.gradG[0])}, ${fmt(study.minPoint.gradG[1])}) · λ ≈ ${fmt(study.minPoint.lambda)}`
              : "N/A",
          },
        ],
      },
    ],
    steps: study.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildDoubleIntegral3DNodeReport(
  node: DoubleIntegral3DNode,
  nodeData?: { scope?: Record<string, number> },
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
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
    scope: nodeData?.scope,
  });
  const regionBadge =
    study.regionType === "polar"
      ? "Coordenadas polares (r dr dθ)"
      : study.regionType === "type1"
        ? "Región Tipo I (y₁(x) ≤ y ≤ y₂(x))"
        : "Región rectangular [a,b] × [c,d]";

  return {
    variant: "doubleintegral3d",
    ariaLabel: "Resultados de la integral doble 3D",
    title: "Integral Doble 3D y Sumas de Riemann",
    badge: regionBadge,
    eyebrow: "Volumen con signo bajo z = f(x, y)",
    mainEquationLatex: `${study.latexIntegral} \\approx ${fmt(study.integralValue)}`,
    mainEquationPlain: `${study.plainIntegral} ≈ ${fmt(study.integralValue)}`,
    highlights: [
      { label: "Integral doble ∬_R f dA", value: fmt(study.integralValue) },
      { label: `Suma Riemann (${study.nx}×${study.ny})`, value: fmt(study.riemannSum) },
      { label: "Valor promedio f̄", value: fmt(study.averageValue) },
    ],
    sections: [
      {
        title: "Geometría de la región R",
        items: [
          { label: "Área de la base R", value: `${fmt(study.regionArea)} u²` },
          { label: "Prismas dibujados", value: `${study.prisms.length} columnas` },
        ],
      },
      {
        title: "Precisión numérica",
        items: [
          { label: "Error |S_Riemann - ∬ f dA|", value: fmt(study.absoluteError) },
          { label: "Integrando f(x, y)", value: expressionToLatex(node.function), isLatex: true },
        ],
      },
    ],
    steps: study.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildJacobian2DNodeReport(
  node: Jacobian2DNode,
  nodeData?: { scope?: Record<string, number> },
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const study = computeJacobian2DStudy({
    xExpr: node.xExpr,
    yExpr: node.yExpr,
    uDomain: node.uDomain,
    vDomain: node.vDomain,
    point: node.point,
    gridLines: node.gridLines,
    scope: nodeData?.scope,
  });
  const [[xu, xv], [yu, yv]] = study.matrix;
  const matLatex = `J(${fmt(study.point[0])},\\;${fmt(study.point[1])}) = \\begin{pmatrix} ${fmt(xu)} & ${fmt(xv)} \\\\ ${fmt(yu)} & ${fmt(yv)} \\end{pmatrix},\\quad |J| = ${fmt(study.absDetAtPoint)}`;

  return {
    variant: "jacobian2d",
    ariaLabel: "Análisis de transformación y matriz Jacobiana 2D",
    title: "Cambio de Variables y Determinante Jacobiano",
    badge: study.orientationLabel,
    eyebrow: "Escala local de área dA = |∂(x,y)/∂(u,v)| du dv",
    mainEquationLatex: matLatex,
    mainEquationPlain: `det(J) = ${fmt(study.detAtPoint)} (|J| = ${fmt(study.absDetAtPoint)})`,
    highlights: [
      { label: "Determinante J(u₀, v₀)", value: fmt(study.detAtPoint) },
      { label: "Factor de área |J|", value: `${fmt(study.absDetAtPoint)}×` },
      { label: "Área deformada ∬|J| du dv", value: `${fmt(study.imageArea)} u²` },
    ],
    sections: [
      {
        title: "Punto evaluado y vectores tangentes",
        items: [
          {
            label: "Imagen T(u₀, v₀)",
            value: `(${fmt(study.imagePoint[0])}, ${fmt(study.imagePoint[1])})`,
          },
          {
            label: "Escala media global",
            value: `${fmt(study.avgScale)}× (origen ${fmt(study.sourceArea)} u²)`,
          },
        ],
      },
      {
        title: "Ecuaciones de transformación",
        items: [
          { label: "x(u, v)", value: expressionToLatex(node.xExpr), isLatex: true },
          { label: "y(u, v)", value: expressionToLatex(node.yExpr), isLatex: true },
        ],
      },
    ],
    steps: study.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildLineIntegralNodeReport(
  node: LineIntegralNode,
  nodeData?: { scope?: Record<string, number> },
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const study = computeLineIntegralStudy({
    fieldP: node.fieldP,
    fieldQ: node.fieldQ,
    scalarExpr: node.scalarExpr,
    xExpr: node.xExpr,
    yExpr: node.yExpr,
    tDomain: node.tDomain,
    closed: node.closed,
    scope: nodeData?.scope,
  });
  const pTex = expressionToLatex(node.fieldP);
  const qTex = expressionToLatex(node.fieldQ);
  const eqLatex = study.isClosed
    ? `\\oint_C \\mathbf{F}\\cdot d\\mathbf{r} = \\iint_D \\left(Q_x - P_y\\right)dA \\approx ${fmt(study.workIntegral)}`
    : `\\int_C \\left(${pTex}\\,dx + ${qTex}\\,dy\\right) \\approx ${fmt(study.workIntegral)}`;

  return {
    variant: "lineintegral",
    ariaLabel: "Resultados de integral de línea y Teorema de Green",
    title: study.isClosed ? "Integral de Línea y Teorema de Green" : "Integral de Línea Escalar y Vectorial",
    badge: study.isConservativeApprox ? "Campo conservativo (rot ≈ 0)" : "Campo con circulación",
    eyebrow: study.isClosed ? "Circulación frontera vs. rotacional interior" : "Trabajo vectorial y longitud de arco",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `W = ∫_C F·dr ≈ ${fmt(study.workIntegral)}`,
    highlights: [
      { label: study.isClosed ? "Circulación ∮ F·dr" : "Trabajo ∫ F·dr", value: fmt(study.workIntegral) },
      {
        label: study.greenDoubleIntegral !== null ? "Integral Green ∬ (Q_x-P_y)" : "Integral escalar ∫ f ds",
        value: fmt(study.greenDoubleIntegral ?? study.scalarIntegral),
      },
      { label: "Longitud de arco L", value: fmt(study.arcLength) },
    ],
    sections: [
      {
        title: "Diagnóstico del campo vectorial",
        items: [
          {
            label: "Rotacional máx |Q_x - P_y|",
            value: fmt(study.maxAbsCurl),
          },
          {
            label: study.greenError !== null ? "Discrepancia Green |Δ|" : "Integral escalar ∫ f ds",
            value: study.greenError !== null ? fmt(study.greenError) : fmt(study.scalarIntegral),
          },
        ],
      },
      {
        title: "Trayectoria orientada r(t)",
        items: [
          {
            label: "Parametrización",
            value: `\\left(${expressionToLatex(node.xExpr)},\\;${expressionToLatex(node.yExpr)}\\right)`,
            isLatex: true,
          },
          {
            label: "Intervalo t",
            value: `[${fmt(node.tDomain[0])}, ${fmt(node.tDomain[1])}]`,
          },
        ],
      },
    ],
    steps: study.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildParametricSurfaceNodeReport(
  node: ParametricSurfaceNode,
  nodeData?: { scope?: Record<string, number> },
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const study = computeParametricSurfaceStudy({
    xExpr: node.xExpr,
    yExpr: node.yExpr,
    zExpr: node.zExpr,
    uDomain: node.uDomain,
    vDomain: node.vDomain,
    point: node.point,
    field: node.field,
    orientation: node.orientation,
    scope: nodeData?.scope,
  });

  const eqLatex =
    study.fluxIntegral !== null
      ? `A(S) \\approx ${fmt(study.surfaceArea)},\\quad \\Phi = \\iint_S \\mathbf{F}\\cdot\\mathbf{n}\\,dS \\approx ${fmt(study.fluxIntegral)}`
      : `A(S) = \\iint_D \\|\\mathbf{r}_u \\times \\mathbf{r}_v\\|\\,du\\,dv \\approx ${fmt(study.surfaceArea)}`;

  return {
    variant: "parametricsurface",
    ariaLabel: "Propiedades de superficie parametrizada, área y flujo 3D",
    title: "Superficie Parametrizada, Normal y Flujo 3D",
    badge: node.orientation === "negative" ? "Orientación negativa (−r_u × r_v)" : "Orientación positiva (+r_u × r_v)",
    eyebrow: "Área superficial y vector normal fundamental",
    mainEquationLatex: eqLatex,
    mainEquationPlain: `Área(S) ≈ ${fmt(study.surfaceArea)}${study.fluxIntegral !== null ? `, Flujo Φ ≈ ${fmt(study.fluxIntegral)}` : ""}`,
    highlights: [
      { label: "Área superficial A(S)", value: `${fmt(study.surfaceArea)} u²` },
      {
        label: study.fluxIntegral !== null ? "Flujo vectorial Φ" : "Factor dS = ‖r_u × r_v‖",
        value: fmt(study.fluxIntegral ?? study.areaFactorAtPoint),
      },
      {
        label: "Normal unitaria n(u₀,v₀)",
        value: `(${fmt(study.unitNormal[0])}, ${fmt(study.unitNormal[1])}, ${fmt(study.unitNormal[2])})`,
      },
    ],
    sections: [
      {
        title: "Geometría tangente en (u₀, v₀)",
        items: [
          {
            label: "Punto r(u₀, v₀)",
            value: `(${fmt(study.point3D[0])}, ${fmt(study.point3D[1])}, ${fmt(study.point3D[2])})`,
          },
          {
            label: "Producto r_u × r_v",
            value: `(${fmt(study.normal[0])}, ${fmt(study.normal[1])}, ${fmt(study.normal[2])})`,
          },
        ],
      },
      {
        title: "Parametrización y dominio",
        items: [
          {
            label: "Superficie r(u, v)",
            value: `\\left(${expressionToLatex(node.xExpr)},\\;${expressionToLatex(node.yExpr)},\\;${expressionToLatex(node.zExpr)}\\right)`,
            isLatex: true,
          },
          { label: "u ∈ [u_min, u_max]", value: `[${fmt(node.uDomain[0])}, ${fmt(node.uDomain[1])}]` },
          { label: "v ∈ [v_min, v_max]", value: `[${fmt(node.vDomain[0])}, ${fmt(node.vDomain[1])}]` },
        ],
      },
    ],
    steps: study.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildVectorTheorem3DNodeReport(
  node: VectorTheorem3DNode,
  nodeData?: { scope?: Record<string, number> },
): StructuredNodeReport {
  const fmt = (n: number) =>
    !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));
  const study = computeVectorTheorem3DStudy({
    theorem: node.theorem,
    shape: node.shape,
    radius: node.radius,
    height: node.height,
    field: node.field,
    scope: nodeData?.scope,
  });

  const isGauss = study.theorem === "gauss";
  return {
    variant: "vectortheorem3d",
    ariaLabel: isGauss ? "Verificación del Teorema de la Divergencia (Gauss)" : "Verificación del Teorema de Stokes",
    title: isGauss ? "Teorema de la Divergencia (Gauss–Ostrogradski)" : "Teorema de Stokes (Circulación y Rotacional)",
    badge: study.verified ? "Identidad verificada numéricamente" : "Comparación numérica",
    eyebrow: isGauss ? "Flujo exterior cerrado = Integral triple de la divergencia" : "Circulación en frontera ∂S = Flujo del rotacional en S",
    mainEquationLatex: study.equationLatex,
    mainEquationPlain: study.equationPlain,
    highlights: [
      { label: study.lhsLabel, value: fmt(study.lhsValue) },
      { label: study.rhsLabel, value: fmt(study.rhsValue) },
      { label: "Error relativo", value: `${study.relativeErrorPct.toFixed(2)}%` },
    ],
    sections: [
      {
        title: "Campo vectorial y geometría",
        items: [
          {
            label: "Campo F(x, y, z)",
            value: `\\left(${node.field.map(expressionToLatex).join(",\\;")}\\right)`,
            isLatex: true,
          },
          { label: "Superficie / Sólido", value: `${study.shape} (R=${fmt(node.radius ?? 2)})` },
        ],
      },
      {
        title: "Comprobación de la igualdad",
        items: [
          { label: "Diferencia absoluta |LHS - RHS|", value: fmt(study.discrepancy) },
          { label: "Estado del teorema", value: study.verified ? "Igualdad confirmada" : "Revisar resolución/singularidad" },
        ],
      },
    ],
    steps: study.steps,
    showSteps: node.showSteps !== false,
  };
}

export function buildStructuredNodeReport(
  node: MathMDNode,
  nodeData: unknown,
): StructuredNodeReport | null {
  switch (node.type) {
    case "calculusviz":
      return buildCalculusNodeReport(
        nodeData as CalculusVizResult & { error?: string },
        node,
      );
    case "vector2d":
    case "vector3d":
      return buildVectorNodeReport(nodeData as Parameters<typeof buildVectorNodeReport>[0]);
    case "contour":
      return buildContourNodeReport(nodeData as Parameters<typeof buildContourNodeReport>[0]);
    case "crossproduct":
      return buildCrossProductNodeReport(
        nodeData as Parameters<typeof buildCrossProductNodeReport>[0],
      );
    case "conic":
      return buildConicNodeReport(node);
    case "plot2d":
      return buildPlot2DNodeReport(
        (nodeData as Parameters<typeof buildPlot2DNodeReport>[0]) ?? node,
      );
    case "surface3d":
      return buildSurface3DNodeReport(
        (nodeData as Parameters<typeof buildSurface3DNodeReport>[0]) ?? node,
      );
    case "parametric2d":
      return buildParametric2DNodeReport(
        (nodeData as Parameters<typeof buildParametric2DNodeReport>[0]) ?? node,
      );
    case "polar2d":
      return buildPolar2DNodeReport(
        (nodeData as Parameters<typeof buildPolar2DNodeReport>[0]) ?? node,
      );
    case "vectorfield2d":
    case "flow2d":
      return buildVectorField2DNodeReport(
        (nodeData as Parameters<typeof buildVectorField2DNodeReport>[0]) ?? node,
      );
    case "curve3d":
      return buildCurve3DNodeReport(
        node,
        (nodeData as { scope?: Record<string, number> })?.scope ?? {},
      );
    case "line3d":
      return buildLine3DNodeReport(node);
    case "plane3d":
      return buildPlane3DNodeReport(node);
    case "anglebetweenlines":
      return buildAngleBetweenLinesNodeReport(node);
    case "anglebetweenplanes":
      return buildAngleBetweenPlanesNodeReport(node);
    case "lineplaneangle":
      return buildLinePlaneAngleNodeReport(node);
    case "pointplanedistance":
      return buildPointPlaneDistanceNodeReport(node);
    case "pointlinedistance":
      return buildPointLineDistanceNodeReport(node);
    case "linesdistance":
      return buildLinesDistanceNodeReport(node);
    case "gradient":
      return buildGradientNodeReport(
        node,
        nodeData as Parameters<typeof buildGradientNodeReport>[1],
      );
    case "tangentplane":
      return buildTangentPlaneNodeReport(
        node,
        nodeData as Parameters<typeof buildTangentPlaneNodeReport>[1],
      );
    case "field":
      return buildFieldNodeReport(node);
    case "point2d":
    case "point3d":
      return buildPointNodeReport(node);
    case "quadric3d":
      return buildQuadric3DNodeReport(node);
    case "coord3d":
      return buildCoord3DNodeReport(node);
    case "limit2d":
      return buildLimit2DNodeReport(
        node,
        nodeData as Parameters<typeof buildLimit2DNodeReport>[1],
      );
    case "hessian3d":
      return buildHessian3DNodeReport(
        node,
        nodeData as Parameters<typeof buildHessian3DNodeReport>[1],
      );
    case "lagrange":
      return buildLagrangeNodeReport(
        node,
        nodeData as Parameters<typeof buildLagrangeNodeReport>[1],
      );
    case "doubleintegral3d":
      return buildDoubleIntegral3DNodeReport(
        node,
        nodeData as Parameters<typeof buildDoubleIntegral3DNodeReport>[1],
      );
    case "jacobian2d":
      return buildJacobian2DNodeReport(
        node,
        nodeData as Parameters<typeof buildJacobian2DNodeReport>[1],
      );
    case "lineintegral":
      return buildLineIntegralNodeReport(
        node,
        nodeData as Parameters<typeof buildLineIntegralNodeReport>[1],
      );
    case "parametricsurface":
      return buildParametricSurfaceNodeReport(
        node,
        nodeData as Parameters<typeof buildParametricSurfaceNodeReport>[1],
      );
    case "vectortheorem3d":
      return buildVectorTheorem3DNodeReport(
        node,
        nodeData as Parameters<typeof buildVectorTheorem3DNodeReport>[1],
      );
    default:
      return null;
  }
}
