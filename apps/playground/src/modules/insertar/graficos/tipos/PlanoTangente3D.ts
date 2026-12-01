import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector2Tuple } from "./Gradiente2D3D.js";

export interface PlanoTangente3DConfig {
  preset: string;
  equation: string;
  point: string;
  xMin: string;
  xMax: string;
  yMin: string;
  yMax: string;
  color: string;
  showNormal: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<PlanoTangente3DConfig>>> = {
  paraboloid: {
    equation: "4 - 0.5*x^2 - 0.5*y^2",
    point: "1, 1",
  },
  saddle: {
    equation: "0.5*(x^2 - y^2)",
    point: "1, -1",
  },
  wave: {
    equation: "sin(x) + cos(y)",
    point: "0.8, 0.8",
  },
};

export class PlanoTangente3DModule extends BaseGraphModule<PlanoTangente3DConfig> {
  readonly id = "tangentplane";
  readonly label = "Plano tangente 3D";
  readonly iconKind = "tangentplane" as const;

  defaultConfig(): PlanoTangente3DConfig {
    return {
      preset: "paraboloid",
      equation: "4 - 0.5*x^2 - 0.5*y^2",
      point: "1, 1",
      xMin: "-3",
      xMax: "3",
      yMin: "-3",
      yMax: "3",
      color: "#f59e0b",
      showNormal: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: PlanoTangente3DConfig,
    key: string,
    value: string,
  ): PlanoTangente3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (key === "showNormal" || key === "showSteps" || key === "showInfo") {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: PlanoTangente3DConfig): string | null {
    if (!config.equation.trim()) {
      return "Ingresa la ecuación explícita de la superficie z = f(x, y).";
    }
    const pt = parseVector2Tuple(config.point);
    if (!pt) {
      return "Escribe el punto de tangencia (x₀, y₀) como dos números separados por coma.";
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

  protected serializeBody(config: PlanoTangente3DConfig): string {
    const pt = parseVector2Tuple(config.point) ?? [1, 1];
    const x0 = Number(config.xMin);
    const x1 = Number(config.xMax);
    const y0 = Number(config.yMin);
    const y1 = Number(config.yMax);
    return [
      "```tangentplane",
      `function: ${JSON.stringify(config.equation.trim())}`,
      `point: [${pt[0]}, ${pt[1]}]`,
      `xDomain: [${x0}, ${x1}]`,
      `yDomain: [${y0}, ${y1}]`,
      `showNormal: ${String(config.showNormal)}`,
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
        label: "Superficie de ejemplo",
        fullWidth: true,
        options: [
          { value: "paraboloid", label: "Paraboloide z = 4 - 0.5x² - 0.5y² en (1, 1)" },
          { value: "saddle", label: "Paraboloide hiperbólico z = 0.5(x² - y²) en (1, -1)" },
          { value: "wave", label: "Superficie ondulada z = sin(x) + cos(y)" },
        ],
      },
      {
        kind: "text",
        key: "equation",
        label: "Superficie z = f(x, y)",
        fullWidth: true,
        placeholder: "4 - 0.5*x^2 - 0.5*y^2",
      },
      { kind: "text", key: "point", label: "Punto de tangencia (x₀, y₀)", placeholder: "1, 1" },
      { kind: "number", key: "xMin", label: "X mínimo" },
      { kind: "number", key: "xMax", label: "X máximo" },
      { kind: "number", key: "yMin", label: "Y mínimo" },
      { kind: "number", key: "yMax", label: "Y máximo" },
      { kind: "color", key: "color", label: "Color del plano tangente" },
      { kind: "checkbox", key: "showNormal", label: "Mostrar vector normal n = (-f_x, -f_y, 1)" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar procedimiento matemático paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const planoTangente3DModule = new PlanoTangente3DModule();
