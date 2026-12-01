import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface LagrangeOptimizacionConfig {
  preset: string;
  objective: string;
  constraint: string;
  constraintValue: string;
  xMin: string;
  xMax: string;
  yMin: string;
  yMax: string;
  color: string;
  showSurface: boolean;
  showGradients: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<LagrangeOptimizacionConfig>>> = {
  circleLinear: {
    objective: "x + 2*y",
    constraint: "x^2 + y^2",
    constraintValue: "4",
  },
  circleProduct: {
    objective: "x * y",
    constraint: "x^2 + y^2",
    constraintValue: "4",
  },
  ellipseQuad: {
    objective: "x^2 + 2*y^2",
    constraint: "x^2 / 4 + y^2",
    constraintValue: "1",
  },
};

export class LagrangeOptimizacionModule extends BaseGraphModule<LagrangeOptimizacionConfig> {
  readonly id = "lagrange";
  readonly label = "Multiplicadores de Lagrange";
  readonly iconKind = "lagrange" as const;

  defaultConfig(): LagrangeOptimizacionConfig {
    return {
      preset: "circleLinear",
      objective: "x + 2*y",
      constraint: "x^2 + y^2",
      constraintValue: "4",
      xMin: "-3",
      xMax: "3",
      yMin: "-3",
      yMax: "3",
      color: "#e11d48",
      showSurface: true,
      showGradients: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: LagrangeOptimizacionConfig,
    key: string,
    value: string,
  ): LagrangeOptimizacionConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showSurface" ||
      key === "showGradients" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: LagrangeOptimizacionConfig): string | null {
    if (!config.objective.trim() || !config.constraint.trim()) {
      return "Ingresa tanto la función objetivo f(x, y) como la restricción g(x, y).";
    }
    const c = Number(config.constraintValue);
    const x0 = Number(config.xMin);
    const x1 = Number(config.xMax);
    const y0 = Number(config.yMin);
    const y1 = Number(config.yMax);
    if (!Number.isFinite(c)) {
      return "La constante c de la restricción g(x, y) = c debe ser un número finito.";
    }
    if (![x0, x1, y0, y1].every(Number.isFinite) || x0 >= x1 || y0 >= y1) {
      return "Los dominios X e Y deben tener mínimo estrictamente menor que máximo.";
    }
    return null;
  }

  protected serializeBody(config: LagrangeOptimizacionConfig): string {
    return [
      "```lagrange",
      `objective: ${JSON.stringify(config.objective.trim())}`,
      `constraint: ${JSON.stringify(config.constraint.trim())}`,
      `constraintValue: ${Number(config.constraintValue)}`,
      `xDomain: [${Number(config.xMin)}, ${Number(config.xMax)}]`,
      `yDomain: [${Number(config.yMin)}, ${Number(config.yMax)}]`,
      `showSurface: ${String(config.showSurface)}`,
      `showGradients: ${String(config.showGradients)}`,
      `showSteps: ${String(config.showSteps)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      `color: ${JSON.stringify(config.color)}`,
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      {
        kind: "select",
        key: "preset",
        label: "Problema de optimización restringida",
        fullWidth: true,
        options: [
          { value: "circleLinear", label: "Lineal sobre circunferencia: f = x + 2y s.a. x² + y² = 4" },
          { value: "circleProduct", label: "Producto sobre circunferencia: f = xy s.a. x² + y² = 4" },
          { value: "ellipseQuad", label: "Cuadrática sobre elipse: f = x² + 2y² s.a. x²/4 + y² = 1" },
        ],
      },
      { kind: "text", key: "objective", label: "Función objetivo f(x, y)", placeholder: "x + 2*y" },
      { kind: "text", key: "constraint", label: "Restricción g(x, y)", placeholder: "x^2 + y^2" },
      { kind: "number", key: "constraintValue", label: "Constante c (g = c)", step: "0.5" },
      { kind: "color", key: "color", label: "Color curva de restricción" },
      { kind: "number", key: "xMin", label: "X mínimo" },
      { kind: "number", key: "xMax", label: "X máximo" },
      { kind: "number", key: "yMin", label: "Y mínimo" },
      { kind: "number", key: "yMax", label: "Y máximo" },
      { kind: "checkbox", key: "showSurface", label: "Mostrar superficie z = f(x, y) y contornos" },
      { kind: "checkbox", key: "showGradients", label: "Mostrar gradientes colineales ∇f y ∇g en los extremos" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar procedimiento de Lagrange paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const lagrangeOptimizacionModule = new LagrangeOptimizacionModule();
