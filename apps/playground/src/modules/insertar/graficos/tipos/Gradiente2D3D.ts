import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export function parseVector2Tuple(raw: string): [number, number] | null {
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p.length > 0);
  if (parts.length !== 2) return null;
  const nums = parts.map(Number);
  if (!nums.every(Number.isFinite)) return null;
  return [nums[0]!, nums[1]!];
}

export interface Gradiente2D3DConfig {
  preset: string;
  equation: string;
  point: string;
  direction: string;
  xMin: string;
  xMax: string;
  yMin: string;
  yMax: string;
  color: string;
  showSurface: boolean;
  showLevelCurves: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<Gradiente2D3DConfig>>> = {
  paraboloid: {
    equation: "4 - x^2 - y^2",
    point: "1, 1",
    direction: "1, 2",
  },
  saddle: {
    equation: "x^2 - y^2",
    point: "1, -1",
    direction: "1, 1",
  },
  gaussian: {
    equation: "3 * exp(-(x^2 + y^2) / 4)",
    point: "1, 0.5",
    direction: "-1, -1",
  },
};

export class Gradiente2D3DModule extends BaseGraphModule<Gradiente2D3DConfig> {
  readonly id = "gradient";
  readonly label = "Gradiente y derivada direccional";
  readonly iconKind = "gradient" as const;

  defaultConfig(): Gradiente2D3DConfig {
    return {
      preset: "paraboloid",
      equation: "4 - x^2 - y^2",
      point: "1, 1",
      direction: "1, 2",
      xMin: "-3",
      xMax: "3",
      yMin: "-3",
      yMax: "3",
      color: "#e11d48",
      showSurface: true,
      showLevelCurves: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: Gradiente2D3DConfig,
    key: string,
    value: string,
  ): Gradiente2D3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showSurface" ||
      key === "showLevelCurves" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: Gradiente2D3DConfig): string | null {
    if (!config.equation.trim()) {
      return "Ingresa una función escalar f(x, y).";
    }
    const pt = parseVector2Tuple(config.point);
    if (!pt) {
      return "Escribe el punto de evaluación P₀ como dos coordenadas separadas por coma, por ejemplo: 1, 1.";
    }
    if (config.direction.trim()) {
      const dir = parseVector2Tuple(config.direction);
      if (!dir || (dir[0] === 0 && dir[1] === 0)) {
        return "El vector dirección u debe tener dos componentes no simultáneamente nulas (ux, uy).";
      }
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

  protected serializeBody(config: Gradiente2D3DConfig): string {
    const pt = parseVector2Tuple(config.point) ?? [1, 1];
    const dir = config.direction.trim() ? parseVector2Tuple(config.direction) : null;
    const x0 = Number(config.xMin);
    const x1 = Number(config.xMax);
    const y0 = Number(config.yMin);
    const y1 = Number(config.yMax);
    return [
      "```gradient",
      `function: ${JSON.stringify(config.equation.trim())}`,
      `point: [${pt[0]}, ${pt[1]}]`,
      ...(dir ? [`direction: [${dir[0]}, ${dir[1]}]`] : []),
      `xDomain: [${x0}, ${x1}]`,
      `yDomain: [${y0}, ${y1}]`,
      `showSurface: ${String(config.showSurface)}`,
      `showLevelCurves: ${String(config.showLevelCurves)}`,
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
        label: "Ejemplo de campo escalar",
        fullWidth: true,
        options: [
          { value: "paraboloid", label: "Paraboloide invertido f(x, y) = 4 - x² - y²" },
          { value: "saddle", label: "Silla de montar f(x, y) = x² - y²" },
          { value: "gaussian", label: "Campana gaussiana 3·exp(-(x² + y²)/4)" },
        ],
      },
      {
        kind: "text",
        key: "equation",
        label: "Función escalar f(x, y)",
        fullWidth: true,
        placeholder: "4 - x^2 - y^2",
      },
      { kind: "text", key: "point", label: "Punto P₀ (x₀, y₀)", placeholder: "1, 1" },
      { kind: "text", key: "direction", label: "Dirección u (ux, uy) opcional", placeholder: "1, 2" },
      { kind: "number", key: "xMin", label: "X mínimo" },
      { kind: "number", key: "xMax", label: "X máximo" },
      { kind: "number", key: "yMin", label: "Y mínimo" },
      { kind: "number", key: "yMax", label: "Y máximo" },
      { kind: "color", key: "color", label: "Color del vector ∇f" },
      { kind: "checkbox", key: "showSurface", label: "Mostrar superficie 3D z = f(x, y)" },
      { kind: "checkbox", key: "showLevelCurves", label: "Proyectar curvas de nivel sobre la superficie" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar procedimiento matemático paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const gradiente2D3DModule = new Gradiente2D3DModule();
