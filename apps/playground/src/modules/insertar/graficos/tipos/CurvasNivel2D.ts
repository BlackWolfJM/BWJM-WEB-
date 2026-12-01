import type { ChartIconKind } from "../../../../ChartKindIcon.js";
import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export type ContourLevelMode = "count" | "custom";

export interface CurvasNivel2DConfig {
  function: string;
  xMin: string;
  xMax: string;
  yMin: string;
  yMax: string;
  levelMode: ContourLevelMode;
  levelCount: string;
  customLevels: string;
  color: string;
  grid: boolean;
  showLabels: boolean;
  showInfo?: boolean;
}

export const CONTOUR_PRESETS: ReadonlyArray<
  readonly [ChartIconKind, string, string]
> = [
  ["bowl", "Paraboloide", "x^2 + y^2"],
  ["saddle", "Punto silla", "x^2 - y^2"],
  ["waves", "Ondas concéntricas", "cos(sqrt(x^2 + y^2))"],
  ["plane", "Dipolo gaussiano", "x * exp(-(x^2 + y^2))"],
];

export function parseContourLevelsList(text: string): number[] | null {
  const cleaned = text.trim().replace(/^\[|\]$/g, "").trim();
  if (!cleaned) return null;
  const parts = cleaned.split(",");
  if (parts.length === 0 || parts.length > 40) return null;
  const nums = parts.map((part) => {
    const s = part.trim();
    return s ? Number(s) : Number.NaN;
  });
  if (nums.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e6)) {
    return null;
  }
  return nums;
}

export class CurvasNivel2DModule extends BaseGraphModule<CurvasNivel2DConfig> {
  readonly id = "contour";
  readonly label = "Curvas de nivel 2D";
  readonly iconKind = "contour" as const;

  defaultConfig(): CurvasNivel2DConfig {
    return {
      function: CONTOUR_PRESETS[0][2],
      xMin: "-4",
      xMax: "4",
      yMin: "-4",
      yMax: "4",
      levelMode: "count",
      levelCount: "10",
      customLevels: "1, 2, 4, 8, 12",
      color: "#0284c7",
      grid: true,
      showLabels: true,
      showInfo: true,
    };
  }

  override extractExpressions(config: CurvasNivel2DConfig): string[] {
    return [config.function];
  }

  override updateField(
    config: CurvasNivel2DConfig,
    key: string,
    value: string,
  ): CurvasNivel2DConfig {
    if (key === "grid" || key === "showLabels" || key === "showInfo") {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: CurvasNivel2DConfig): string | null {
    if (!this.validateNonEmptyExpressions([config.function])) {
      return "Revisa la expresión escalar f(x, y) del mapa de curvas de nivel.";
    }
    if (
      !this.validateDomainPair(config.xMin, config.xMax) ||
      !this.validateDomainPair(config.yMin, config.yMax)
    ) {
      return "Escribe un límite inicial menor que el final en los dominios X e Y.";
    }
    if (config.levelMode === "count") {
      const count = Number(config.levelCount.trim());
      if (!Number.isInteger(count) || count < 1 || count > 40) {
        return "El número de curvas de nivel debe ser un entero entre 1 y 40.";
      }
    } else if (!parseContourLevelsList(config.customLevels)) {
      return "Escribe una lista de cotas numéricas separadas por comas (ej. -2, -1, 0, 1, 2).";
    }
    return null;
  }

  protected serializeBody(config: CurvasNivel2DConfig): string {
    const levelsSerialized =
      config.levelMode === "custom"
        ? `[${(parseContourLevelsList(config.customLevels) ?? [1, 2, 4]).join(", ")}]`
        : String(Math.max(1, Math.min(40, Math.round(Number(config.levelCount) || 10))));

    return [
      "```contour",
      "function: " + config.function,
      `xDomain: [${config.xMin}, ${config.xMax}]`,
      `yDomain: [${config.yMin}, ${config.yMax}]`,
      "levels: " + levelsSerialized,
      "color: " + JSON.stringify(config.color),
      "grid: " + String(config.grid),
      "showLabels: " + String(config.showLabels),
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      "```",
    ].join("\n");
  }

  getFields(config: CurvasNivel2DConfig): readonly GraphFieldSpec[] {
    const fields: GraphFieldSpec[] = [
      {
        kind: "presets",
        key: "function",
        legend: "Campos escalares clásicos f(x, y)",
        presets: CONTOUR_PRESETS,
      },
      {
        kind: "text",
        key: "function",
        label: "Función escalar f(x, y)",
        placeholder: "Ej. x^2 + y^2, x^2 - y^2, sin(x) * cos(y)",
        fullWidth: true,
      },
      {
        kind: "range-pair",
        minKey: "xMin",
        maxKey: "xMax",
        label: "Dominio X [mín, máx]",
      },
      {
        kind: "range-pair",
        minKey: "yMin",
        maxKey: "yMax",
        label: "Dominio Y [mín, máx]",
      },
      {
        kind: "select",
        key: "levelMode",
        label: "Definición de curvas (f(x, y) = c)",
        options: [
          { value: "count", label: "Número automático de niveles" },
          { value: "custom", label: "Lista personalizada de cotas c" },
        ],
      },
    ];

    if (config.levelMode === "count") {
      fields.push({
        kind: "number",
        key: "levelCount",
        label: "Cantidad de curvas de nivel",
        min: 1,
        max: 40,
        step: "1",
      });
    } else {
      fields.push({
        kind: "text",
        key: "customLevels",
        label: "Cotas c separadas por comas",
        placeholder: "Ej. -4, -2, -1, 0, 1, 2, 4",
      });
    }

    fields.push(
      {
        kind: "color",
        key: "color",
        label: "Color de las curvas",
      },
      {
        kind: "checkbox",
        key: "grid",
        label: "Mostrar cuadrícula cartesiana",
      },
      {
        kind: "checkbox",
        key: "showLabels",
        label: "Mostrar etiquetas de cota (c = k)",
      },
      {
        kind: "checkbox",
        key: "showInfo",
        label: "Mostrar cuadro de datos matemáticos",
      },
    );

    return fields;
  }
}

export const curvasNivel2DModule = new CurvasNivel2DModule();
