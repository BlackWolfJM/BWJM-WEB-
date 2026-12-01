import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector2Tuple } from "./Gradiente2D3D.js";

export interface LimitesMultivariablesConfig {
  preset: string;
  equation: string;
  point: string;
  radius: string;
  showSurface: boolean;
  showPaths: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<LimitesMultivariablesConfig>>> = {
  linesDiffer: {
    equation: "(x * y) / (x^2 + y^2)",
    point: "0, 0",
  },
  parabolaFails: {
    equation: "(x^2 * y) / (x^4 + y^2)",
    point: "0, 0",
  },
  existsZero: {
    equation: "(x^2 * y) / (x^2 + y^2)",
    point: "0, 0",
  },
};

export class LimitesMultivariablesModule extends BaseGraphModule<LimitesMultivariablesConfig> {
  readonly id = "limit2d";
  readonly label = "Límites por trayectorias";
  readonly iconKind = "limit2d" as const;

  defaultConfig(): LimitesMultivariablesConfig {
    return {
      preset: "linesDiffer",
      equation: "(x * y) / (x^2 + y^2)",
      point: "0, 0",
      radius: "2",
      showSurface: true,
      showPaths: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: LimitesMultivariablesConfig,
    key: string,
    value: string,
  ): LimitesMultivariablesConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showSurface" ||
      key === "showPaths" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: LimitesMultivariablesConfig): string | null {
    if (!config.equation.trim()) {
      return "Ingresa la función escalar f(x, y) para evaluar el límite.";
    }
    if (!parseVector2Tuple(config.point)) {
      return "Escribe el punto de acumulación P₀ como dos coordenadas separadas por coma: 0, 0.";
    }
    const r = Number(config.radius);
    if (!Number.isFinite(r) || r <= 0 || r > 20) {
      return "El radio de vecindad debe ser un número positivo menor o igual a 20.";
    }
    return null;
  }

  protected serializeBody(config: LimitesMultivariablesConfig): string {
    const pt = parseVector2Tuple(config.point) ?? [0, 0];
    return [
      "```limit2d",
      `function: ${JSON.stringify(config.equation.trim())}`,
      `point: [${pt[0]}, ${pt[1]}]`,
      `radius: ${Number(config.radius)}`,
      `showSurface: ${String(config.showSurface)}`,
      `showPaths: ${String(config.showPaths)}`,
      `showSteps: ${String(config.showSteps)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      {
        kind: "select",
        key: "preset",
        label: "Ejemplo clásico de límite en ℝ²",
        fullWidth: true,
        options: [
          { value: "linesDiffer", label: "No existe por rectas: xy / (x² + y²) en (0, 0)" },
          { value: "parabolaFails", label: "Rectas dan 0 pero parábola y=x² da 1/2: x²y / (x⁴ + y²)" },
          { value: "existsZero", label: "Límite existente (L = 0): x²y / (x² + y²)" },
        ],
      },
      {
        kind: "text",
        key: "equation",
        label: "Función f(x, y)",
        fullWidth: true,
        placeholder: "(x * y) / (x^2 + y^2)",
      },
      { kind: "text", key: "point", label: "Punto de límite (x₀, y₀)", placeholder: "0, 0" },
      { kind: "number", key: "radius", label: "Radio de vecindad", min: 0.5, max: 20, step: "0.5" },
      { kind: "checkbox", key: "showSurface", label: "Mostrar superficie 3D z = f(x, y)" },
      { kind: "checkbox", key: "showPaths", label: "Mostrar haz de trayectorias rectas y parabólicas" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar criterio paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const limitesMultivariablesModule = new LimitesMultivariablesModule();
