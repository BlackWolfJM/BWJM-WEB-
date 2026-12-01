import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector2Tuple } from "./Gradiente2D3D.js";

export interface HessianaExtremos3DConfig {
  preset: string;
  equation: string;
  point: string;
  xMin: string;
  xMax: string;
  yMin: string;
  yMax: string;
  color: string;
  showTaylor: boolean;
  showContours: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<HessianaExtremos3DConfig>>> = {
  saddle: {
    equation: "x^2 - y^2",
    point: "0, 0",
  },
  localMin: {
    equation: "x^2 + 2*y^2 - 2*x + 4*y + 3",
    point: "1, -1",
  },
  localMax: {
    equation: "4 - x^2 - y^2",
    point: "0, 0",
  },
};

export class HessianaExtremos3DModule extends BaseGraphModule<HessianaExtremos3DConfig> {
  readonly id = "hessian3d";
  readonly label = "Extremos y Hessiana 3D";
  readonly iconKind = "hessian3d" as const;

  defaultConfig(): HessianaExtremos3DConfig {
    return {
      preset: "saddle",
      equation: "x^2 - y^2",
      point: "0, 0",
      xMin: "-3",
      xMax: "3",
      yMin: "-3",
      yMax: "3",
      color: "#f59e0b",
      showTaylor: true,
      showContours: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: HessianaExtremos3DConfig,
    key: string,
    value: string,
  ): HessianaExtremos3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showTaylor" ||
      key === "showContours" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: HessianaExtremos3DConfig): string | null {
    if (!config.equation.trim()) {
      return "Ingresa la función escalar f(x, y).";
    }
    if (!parseVector2Tuple(config.point)) {
      return "Escribe el punto crítico P₀ como dos coordenadas separadas por coma.";
    }
    const x0 = Number(config.xMin);
    const x1 = Number(config.xMax);
    const y0 = Number(config.yMin);
    const y1 = Number(config.yMax);
    if (![x0, x1, y0, y1].every(Number.isFinite) || x0 >= x1 || y0 >= y1) {
      return "Los dominios X e Y deben tener mínimo estrictamente menor que máximo.";
    }
    return null;
  }

  protected serializeBody(config: HessianaExtremos3DConfig): string {
    const pt = parseVector2Tuple(config.point) ?? [0, 0];
    return [
      "```hessian3d",
      `function: ${JSON.stringify(config.equation.trim())}`,
      `point: [${pt[0]}, ${pt[1]}]`,
      `xDomain: [${Number(config.xMin)}, ${Number(config.xMax)}]`,
      `yDomain: [${Number(config.yMin)}, ${Number(config.yMax)}]`,
      `showTaylor: ${String(config.showTaylor)}`,
      `showContours: ${String(config.showContours)}`,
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
        label: "Ejemplo de punto crítico",
        fullWidth: true,
        options: [
          { value: "saddle", label: "Punto silla (D < 0): f(x, y) = x² - y² en (0, 0)" },
          { value: "localMin", label: "Mínimo local (D > 0, f_xx > 0): x² + 2y² - 2x + 4y + 3 en (1, -1)" },
          { value: "localMax", label: "Máximo local (D > 0, f_xx < 0): 4 - x² - y² en (0, 0)" },
        ],
      },
      {
        kind: "text",
        key: "equation",
        label: "Función f(x, y)",
        fullWidth: true,
        placeholder: "x^2 - y^2",
      },
      { kind: "text", key: "point", label: "Punto P₀ (x₀, y₀)", placeholder: "0, 0" },
      { kind: "color", key: "color", label: "Color aproximación Taylor T₂" },
      { kind: "number", key: "xMin", label: "X mínimo" },
      { kind: "number", key: "xMax", label: "X máximo" },
      { kind: "number", key: "yMin", label: "Y mínimo" },
      { kind: "number", key: "yMax", label: "Y máximo" },
      { kind: "checkbox", key: "showTaylor", label: "Mostrar superficie cuadrática de Taylor T₂(x, y)" },
      { kind: "checkbox", key: "showContours", label: "Proyectar curvas de nivel" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar criterio de la Hessiana paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const hessianaExtremos3DModule = new HessianaExtremos3DModule();
