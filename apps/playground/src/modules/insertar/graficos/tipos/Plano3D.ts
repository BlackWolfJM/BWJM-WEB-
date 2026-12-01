import type { Plane3DMode } from "@mathmd/ast";
import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export interface Plano3DConfig {
  mode: Plane3DMode;
  point: string;
  normal: string;
  pointA: string;
  pointB: string;
  pointC: string;
  vectorU: string;
  vectorV: string;
  A: string;
  B: string;
  C: string;
  D: string;
  xMin: string;
  xMax: string;
  yMin: string;
  yMax: string;
  color: string;
  showPoint: boolean;
  showNormal: boolean;
  showIntercepts: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

export class Plano3DModule extends BaseGraphModule<Plano3DConfig> {
  readonly id = "plane3d";
  readonly label = "Plano 3D";
  readonly iconKind = "plane3d" as const;

  defaultConfig(): Plano3DConfig {
    return {
      mode: "point-normal",
      point: "1, 1, 2",
      normal: "1, 2, 2",
      pointA: "2, 0, 0",
      pointB: "0, 3, 0",
      pointC: "0, 0, 4",
      vectorU: "1, 0, -1",
      vectorV: "0, 1, 2",
      A: "2",
      B: "3",
      C: "6",
      D: "-12",
      xMin: "-5",
      xMax: "5",
      yMin: "-5",
      yMax: "5",
      color: "#6366f1",
      showPoint: true,
      showNormal: true,
      showIntercepts: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: Plano3DConfig,
    key: string,
    value: string,
  ): Plano3DConfig {
    if (
      key === "showPoint" ||
      key === "showNormal" ||
      key === "showIntercepts" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: Plano3DConfig): string | null {
    if (
      !this.validateDomainPair(config.xMin, config.xMax) ||
      !this.validateDomainPair(config.yMin, config.yMax)
    ) {
      return "Escribe límites válidos para los dominios X e Y del plano.";
    }
    if (config.mode === "point-normal") {
      if (!parseVector3Tuple(config.point)) {
        return "Escribe 3 coordenadas separadas por comas para el punto P₀ (ej. 1, 1, 2).";
      }
      const n = parseVector3Tuple(config.normal);
      if (!n) {
        return "Escribe 3 componentes separadas por comas para el vector normal n (ej. 1, 2, 2).";
      }
      if (n[0] === 0 && n[1] === 0 && n[2] === 0) {
        return "El vector normal al plano no puede ser nulo (0, 0, 0).";
      }
    } else if (config.mode === "three-points") {
      const a = parseVector3Tuple(config.pointA);
      const b = parseVector3Tuple(config.pointB);
      const c = parseVector3Tuple(config.pointC);
      if (!a || !b || !c) {
        return "Escribe 3 coordenadas separadas por comas para cada punto A, B y C.";
      }
      const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const cross = [
        ab[1] * ac[2] - ab[2] * ac[1],
        ab[2] * ac[0] - ab[0] * ac[2],
        ab[0] * ac[1] - ab[1] * ac[0],
      ];
      if (Math.hypot(...cross) < 1e-10) {
        return "Los tres puntos son colineales; deben ser no colineales para definir un plano único.";
      }
    } else if (config.mode === "point-vectors" || config.mode === "parametric") {
      const p = parseVector3Tuple(config.point);
      const u = parseVector3Tuple(config.vectorU);
      const v = parseVector3Tuple(config.vectorV);
      if (!p || !u || !v) {
        return "Completa el punto P₀ y los dos vectores generadores u y v.";
      }
      const cross = [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
      ];
      if (Math.hypot(...cross) < 1e-10) {
        return "Los vectores u y v son paralelos; deben ser linealmente independientes.";
      }
    } else if (config.mode === "general") {
      const coeffs = [config.A, config.B, config.C, config.D].map((s) =>
        s.trim() ? Number(s) : Number.NaN,
      );
      if (coeffs.some((n) => !Number.isFinite(n))) {
        return "Escribe valores numéricos finitos para los coeficientes A, B, C y D.";
      }
      if (Math.hypot(coeffs[0], coeffs[1], coeffs[2]) < 1e-12) {
        return "Los coeficientes A, B y C no pueden ser simultáneamente cero.";
      }
    }
    return null;
  }

  protected serializeBody(config: Plano3DConfig): string {
    const lines: string[] = ["```plane3d", `mode: ${config.mode}`];
    if (config.mode === "point-normal") {
      const p = parseVector3Tuple(config.point) ?? [1, 1, 2];
      const n = parseVector3Tuple(config.normal) ?? [1, 2, 2];
      lines.push(`point: [${p.join(", ")}]`, `normal: [${n.join(", ")}]`);
    } else if (config.mode === "three-points") {
      const a = parseVector3Tuple(config.pointA) ?? [2, 0, 0];
      const b = parseVector3Tuple(config.pointB) ?? [0, 3, 0];
      const c = parseVector3Tuple(config.pointC) ?? [0, 0, 4];
      lines.push(
        `pointA: [${a.join(", ")}]`,
        `pointB: [${b.join(", ")}]`,
        `pointC: [${c.join(", ")}]`,
      );
    } else if (config.mode === "point-vectors" || config.mode === "parametric") {
      const p = parseVector3Tuple(config.point) ?? [1, 1, 2];
      const u = parseVector3Tuple(config.vectorU) ?? [1, 0, -1];
      const v = parseVector3Tuple(config.vectorV) ?? [0, 1, 2];
      lines.push(
        `point: [${p.join(", ")}]`,
        `vectorU: [${u.join(", ")}]`,
        `vectorV: [${v.join(", ")}]`,
      );
    } else if (config.mode === "general") {
      lines.push(
        `A: ${Number(config.A)}`,
        `B: ${Number(config.B)}`,
        `C: ${Number(config.C)}`,
        `D: ${Number(config.D)}`,
      );
    }
    lines.push(
      `xDomain: [${Number(config.xMin)}, ${Number(config.xMax)}]`,
      `yDomain: [${Number(config.yMin)}, ${Number(config.yMax)}]`,
      `color: ${JSON.stringify(config.color)}`,
      `showPoint: ${String(config.showPoint)}`,
      `showNormal: ${String(config.showNormal)}`,
      `showIntercepts: ${String(config.showIntercepts)}`,
      `showSteps: ${String(config.showSteps)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      "```",
    );
    return lines.join("\n");
  }

  getFields(config: Plano3DConfig): readonly GraphFieldSpec[] {
    const fields: GraphFieldSpec[] = [
      {
        kind: "select",
        key: "mode",
        label: "Definir el plano 3D mediante",
        fullWidth: true,
        options: [
          { value: "point-normal", label: "Punto P₀ y vector normal n — n · (X − P₀) = 0" },
          { value: "three-points", label: "Tres puntos no colineales A, B, C — n = AB × AC" },
          { value: "point-vectors", label: "Punto P₀ y dos vectores directores u, v — n = u × v" },
          { value: "general", label: "Ecuación cartesiana general — Ax + By + Cz + D = 0" },
        ],
      },
    ];

    if (config.mode === "point-normal") {
      fields.push(
        { kind: "text", key: "point", label: "Punto P₀ (x, y, z)", placeholder: "Ej. 1, 1, 2" },
        { kind: "text", key: "normal", label: "Vector normal n (A, B, C)", placeholder: "Ej. 1, 2, 2" },
      );
    } else if (config.mode === "three-points") {
      fields.push(
        { kind: "text", key: "pointA", label: "Punto A (x, y, z)", placeholder: "Ej. 2, 0, 0" },
        { kind: "text", key: "pointB", label: "Punto B (x, y, z)", placeholder: "Ej. 0, 3, 0" },
        { kind: "text", key: "pointC", label: "Punto C (x, y, z)", placeholder: "Ej. 0, 0, 4" },
      );
    } else if (config.mode === "point-vectors" || config.mode === "parametric") {
      fields.push(
        { kind: "text", key: "point", label: "Punto P₀ (x, y, z)", placeholder: "Ej. 1, 1, 2" },
        { kind: "text", key: "vectorU", label: "Vector director u", placeholder: "Ej. 1, 0, -1" },
        { kind: "text", key: "vectorV", label: "Vector director v", placeholder: "Ej. 0, 1, 2" },
      );
    } else if (config.mode === "general") {
      fields.push(
        { kind: "number", key: "A", label: "Coeficiente A (x)", step: "0.5" },
        { kind: "number", key: "B", label: "Coeficiente B (y)", step: "0.5" },
        { kind: "number", key: "C", label: "Coeficiente C (z)", step: "0.5" },
        { kind: "number", key: "D", label: "Término independiente D", step: "0.5" },
      );
    }

    fields.push(
      { kind: "range-pair", minKey: "xMin", maxKey: "xMax", label: "Dominio X [mín, máx]" },
      { kind: "range-pair", minKey: "yMin", maxKey: "yMax", label: "Dominio Y [mín, máx]" },
      { kind: "color", key: "color", label: "Color del plano" },
      { kind: "checkbox", key: "showPoint", label: "Mostrar punto de referencia P₀" },
      { kind: "checkbox", key: "showNormal", label: "Mostrar vector normal n" },
      { kind: "checkbox", key: "showIntercepts", label: "Mostrar intersecciones con los ejes" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar procedimiento matemático paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    );

    return fields;
  }
}

export const plano3DModule = new Plano3DModule();
