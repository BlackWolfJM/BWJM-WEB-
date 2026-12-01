import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export const SURFACE_PRESETS = [
  ["waves", "Ondas", "cos(sqrt(x^2 + y^2))"],
  ["bowl", "Paraboloide", "x^2 + y^2"],
  ["saddle", "Silla de montar", "x^2 - y^2"],
  ["plane", "Plano", "x + y"],
] as const;

export interface Superficie3DConfig {
  equation: string;
  xMin: string;
  xMax: string;
  yMin: string;
  yMax: string;
  samples: string;
  colorMode: "height" | "solid";
  surfaceColor: string;
  showInfo?: boolean;
}

export class Superficie3DModule extends BaseGraphModule<Superficie3DConfig> {
  readonly id = "surface3d";
  readonly label = "Superficie 3D";
  readonly iconKind = "surface3d" as const;

  defaultConfig(): Superficie3DConfig {
    return {
      equation: SURFACE_PRESETS[0][2],
      xMin: "-4",
      xMax: "4",
      yMin: "-4",
      yMax: "4",
      samples: "40",
      colorMode: "height",
      surfaceColor: "#0284c7",
      showInfo: true,
    };
  }

  override extractExpressions(config: Superficie3DConfig): string[] {
    return [config.equation];
  }

  override updateField(
    config: Superficie3DConfig,
    key: string,
    value: string,
  ): Superficie3DConfig {
    if (key === "showInfo") {
      return { ...config, showInfo: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: Superficie3DConfig): string | null {
    if (!this.validateNonEmptyExpressions([config.equation])) {
      return "Revisa las expresiones de la gráfica.";
    }
    if (
      !this.validateDomainPair(config.xMin, config.xMax) ||
      !this.validateDomainPair(config.yMin, config.yMax)
    ) {
      return "Escribe un límite inicial menor que el final en X e Y.";
    }
    return null;
  }

  protected serializeBody(config: Superficie3DConfig): string {
    const fence = String.fromCharCode(96).repeat(3);
    return [
      fence + "surface3d",
      "equation: " + config.equation,
      "x: [" + config.xMin + ", " + config.xMax + "]",
      "y: [" + config.yMin + ", " + config.yMax + "]",
      "samples: " + config.samples,
      ...(config.colorMode === "solid"
        ? ["color: " + JSON.stringify(config.surfaceColor)]
        : []),
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      fence,
    ].join("\n");
  }

  getFields(config: Superficie3DConfig): readonly GraphFieldSpec[] {
    const fields: GraphFieldSpec[] = [
      {
        kind: "presets",
        key: "equation",
        legend: "Forma inicial",
        presets: SURFACE_PRESETS,
      },
      {
        kind: "text",
        key: "equation",
        label: "Ecuación z = f(x, y)",
        placeholder: "Ej. sin(sqrt(x^2 + y^2))",
        fullWidth: true,
      },
      {
        kind: "range-pair",
        minKey: "xMin",
        maxKey: "xMax",
        label: "X [mín, máx]",
      },
      {
        kind: "range-pair",
        minKey: "yMin",
        maxKey: "yMax",
        label: "Y [mín, máx]",
      },
      {
        kind: "number",
        key: "samples",
        label: "Muestras por eje",
      },
      {
        kind: "select",
        key: "colorMode",
        label: "Color de la superficie",
        options: [
          { value: "height", label: "Escala por altura" },
          { value: "solid", label: "Color uniforme" },
        ],
      },
    ];
    if (config.colorMode === "solid") {
      fields.push({
        kind: "color",
        key: "surfaceColor",
        label: "Color uniforme",
      });
    }
    fields.push({
      kind: "checkbox",
      key: "showInfo",
      label: "Mostrar cuadro de datos matemáticos",
    });
    return fields;
  }
}

export const superficie3DModule = new Superficie3DModule();
