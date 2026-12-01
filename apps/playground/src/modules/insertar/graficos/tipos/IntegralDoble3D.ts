import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface IntegralDoble3DConfig {
  preset: string;
  functionExpr: string;
  regionType: "rect" | "type1" | "polar";
  xMin: string;
  xMax: string;
  yMin: string;
  yMax: string;
  yLower: string;
  yUpper: string;
  rMin: string;
  rMax: string;
  thetaMin: string;
  thetaMax: string;
  nx: string;
  ny: string;
  color: string;
  showSurface: boolean;
  showPrisms: boolean;
  showBase: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<IntegralDoble3DConfig>>> = {
  rectParaboloid: {
    functionExpr: "4 - 0.5*x^2 - 0.5*y^2",
    regionType: "rect",
    xMin: "0",
    xMax: "2",
    yMin: "0",
    yMax: "2",
  },
  type1Triangle: {
    functionExpr: "x + y + 1",
    regionType: "type1",
    xMin: "0",
    xMax: "2",
    yLower: "0",
    yUpper: "2 - x",
  },
  polarDome: {
    functionExpr: "4 - x^2 - y^2",
    regionType: "polar",
    rMin: "0",
    rMax: "2",
    thetaMin: "0",
    thetaMax: "6.2832",
  },
};

export class IntegralDoble3DModule extends BaseGraphModule<IntegralDoble3DConfig> {
  readonly id = "doubleintegral3d";
  readonly label = "Integral Doble 3D";
  readonly iconKind = "doubleintegral3d" as const;

  defaultConfig(): IntegralDoble3DConfig {
    return {
      preset: "rectParaboloid",
      functionExpr: "4 - 0.5*x^2 - 0.5*y^2",
      regionType: "rect",
      xMin: "0",
      xMax: "2",
      yMin: "0",
      yMax: "2",
      yLower: "0",
      yUpper: "2 - x",
      rMin: "0",
      rMax: "2",
      thetaMin: "0",
      thetaMax: "6.2832",
      nx: "6",
      ny: "6",
      color: "#38bdf8",
      showSurface: true,
      showPrisms: true,
      showBase: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: IntegralDoble3DConfig,
    key: string,
    value: string,
  ): IntegralDoble3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showSurface" ||
      key === "showPrisms" ||
      key === "showBase" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: IntegralDoble3DConfig): string | null {
    if (!config.functionExpr.trim()) {
      return "Ingresa el integrando f(x, y).";
    }
    const nx = Number(config.nx);
    const ny = Number(config.ny);
    if (!Number.isInteger(nx) || nx < 2 || nx > 24 || !Number.isInteger(ny) || ny < 2 || ny > 24) {
      return "Las subdivisiones nx y ny deben ser enteros entre 2 y 24.";
    }
    if (config.regionType === "polar") {
      const r0 = Number(config.rMin);
      const r1 = Number(config.rMax);
      const t0 = Number(config.thetaMin);
      const t1 = Number(config.thetaMax);
      if (![r0, r1, t0, t1].every(Number.isFinite) || r0 < 0 || r0 >= r1 || t0 >= t1) {
        return "En polares se requiere 0 ≤ r_min < r_max y θ_min < θ_max.";
      }
    } else {
      const x0 = Number(config.xMin);
      const x1 = Number(config.xMax);
      if (!Number.isFinite(x0) || !Number.isFinite(x1) || x0 >= x1) {
        return "El dominio X debe cumplir x_min < x_max.";
      }
      if (config.regionType === "rect") {
        const y0 = Number(config.yMin);
        const y1 = Number(config.yMax);
        if (!Number.isFinite(y0) || !Number.isFinite(y1) || y0 >= y1) {
          return "El dominio Y debe cumplir y_min < y_max.";
        }
      } else if (!config.yLower.trim() || !config.yUpper.trim()) {
        return "En Tipo I ingresa las curvas frontera y₁(x) e y₂(x).";
      }
    }
    return null;
  }

  protected serializeBody(config: IntegralDoble3DConfig): string {
    const lines = [
      "```doubleintegral3d",
      `function: ${JSON.stringify(config.functionExpr.trim())}`,
      `regionType: ${config.regionType}`,
    ];
    if (config.regionType === "polar") {
      lines.push(
        `rDomain: [${Number(config.rMin)}, ${Number(config.rMax)}]`,
        `thetaDomain: [${Number(config.thetaMin)}, ${Number(config.thetaMax)}]`,
      );
    } else if (config.regionType === "type1") {
      lines.push(
        `xDomain: [${Number(config.xMin)}, ${Number(config.xMax)}]`,
        `yLower: ${JSON.stringify(config.yLower.trim())}`,
        `yUpper: ${JSON.stringify(config.yUpper.trim())}`,
      );
    } else {
      lines.push(
        `xDomain: [${Number(config.xMin)}, ${Number(config.xMax)}]`,
        `yDomain: [${Number(config.yMin)}, ${Number(config.yMax)}]`,
      );
    }
    lines.push(
      `nx: ${Number(config.nx)}`,
      `ny: ${Number(config.ny)}`,
      `showSurface: ${String(config.showSurface)}`,
      `showPrisms: ${String(config.showPrisms)}`,
      `showBase: ${String(config.showBase)}`,
      `showSteps: ${String(config.showSteps)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      `color: ${JSON.stringify(config.color)}`,
      "```",
    );
    return lines.join("\n");
  }

  getFields(config: IntegralDoble3DConfig): readonly GraphFieldSpec[] {
    const regionFields: GraphFieldSpec[] =
      config.regionType === "polar"
        ? [
            { kind: "number", key: "rMin", label: "r mínimo (polar)", step: "0.25", min: 0 },
            { kind: "number", key: "rMax", label: "r máximo (polar)", step: "0.25", min: 0.25 },
            { kind: "number", key: "thetaMin", label: "θ mínimo (rad)", step: "0.1" },
            { kind: "number", key: "thetaMax", label: "θ máximo (rad)", step: "0.1" },
          ]
        : config.regionType === "type1"
          ? [
              { kind: "number", key: "xMin", label: "x mínimo", step: "0.5" },
              { kind: "number", key: "xMax", label: "x máximo", step: "0.5" },
              { kind: "text", key: "yLower", label: "y₁(x) inferior" },
              { kind: "text", key: "yUpper", label: "y₂(x) superior" },
            ]
          : [
              { kind: "number", key: "xMin", label: "x mínimo", step: "0.5" },
              { kind: "number", key: "xMax", label: "x máximo", step: "0.5" },
              { kind: "number", key: "yMin", label: "y mínimo", step: "0.5" },
              { kind: "number", key: "yMax", label: "y máximo", step: "0.5" },
            ];

    return [
      {
        kind: "select",
        key: "preset",
        label: "Ejemplo clásico",
        fullWidth: true,
        options: [
          { value: "rectParaboloid", label: "Rectángulo: 4 - 0.5x² - 0.5y² sobre [0,2]×[0,2]" },
          { value: "type1Triangle", label: "Región Tipo I: x + y + 1 sobre triángulo y ≤ 2 - x" },
          { value: "polarDome", label: "Polares: cúpula 4 - x² - y² sobre disco r ∈ [0,2]" },
        ],
      },
      { kind: "text", key: "functionExpr", label: "Integrando f(x, y)", fullWidth: true },
      {
        kind: "select",
        key: "regionType",
        label: "Tipo de región R",
        fullWidth: true,
        options: [
          { value: "rect", label: "Rectangular [a, b] × [c, d]" },
          { value: "type1", label: "Tipo I: a ≤ x ≤ b, y₁(x) ≤ y ≤ y₂(x)" },
          { value: "polar", label: "Polar: r₁ ≤ r ≤ r₂, θ₁ ≤ θ ≤ θ₂" },
        ],
      },
      ...regionFields,
      { kind: "number", key: "nx", label: "Subdivisiones nx", min: 2, max: 24, step: "1" },
      { kind: "number", key: "ny", label: "Subdivisiones ny", min: 2, max: 24, step: "1" },
      { kind: "color", key: "color", label: "Color de prismas" },
      { kind: "checkbox", key: "showPrisms", label: "Mostrar prismas de Riemann 3D" },
      { kind: "checkbox", key: "showSurface", label: "Mostrar superficie z = f(x, y)" },
      { kind: "checkbox", key: "showBase", label: "Mostrar frontera R en z = 0" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar pasos didácticos" },
    ];
  }
}

export const integralDoble3DModule = new IntegralDoble3DModule();
