import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface CampoVectorial2DConfig {
  fieldX: string;
  fieldY: string;
  xMin: string;
  xMax: string;
  yMin: string;
  yMax: string;
  density: string;
  color: string;
  showInfo?: boolean;
}

export class CampoVectorial2DModule extends BaseGraphModule<CampoVectorial2DConfig> {
  readonly id = "vectorfield2d";
  readonly label = "Campo vectorial 2D";
  readonly iconKind = "vectorfield2d" as const;

  defaultConfig(): CampoVectorial2DConfig {
    return {
      fieldX: "-y",
      fieldY: "x",
      xMin: "-3",
      xMax: "3",
      yMin: "-3",
      yMax: "3",
      density: "12",
      color: "#0284c7",
      showInfo: true,
    };
  }

  override extractExpressions(config: CampoVectorial2DConfig): string[] {
    return [config.fieldX, config.fieldY];
  }

  override updateField(
    config: CampoVectorial2DConfig,
    key: string,
    value: string,
  ): CampoVectorial2DConfig {
    if (key === "showInfo") {
      return { ...config, showInfo: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: CampoVectorial2DConfig): string | null {
    if (!this.validateNonEmptyExpressions([config.fieldX, config.fieldY])) {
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

  protected serializeBody(config: CampoVectorial2DConfig): string {
    return [
      "```vectorfield2d",
      `field: ${JSON.stringify([config.fieldX, config.fieldY])}`,
      `xDomain: [${config.xMin}, ${config.xMax}]`,
      `yDomain: [${config.yMin}, ${config.yMax}]`,
      `density: ${config.density}`,
      `color: ${JSON.stringify(config.color)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      { kind: "text", key: "fieldX", label: "Componente P(x, y)", placeholder: "-y" },
      { kind: "text", key: "fieldY", label: "Componente Q(x, y)", placeholder: "x" },
      {
        kind: "range-pair",
        minKey: "xMin",
        maxKey: "xMax",
        label: "Dominio X [mín, máx]",
        fullWidth: true,
      },
      {
        kind: "range-pair",
        minKey: "yMin",
        maxKey: "yMax",
        label: "Dominio Y [mín, máx]",
        fullWidth: true,
      },
      { kind: "number", key: "density", label: "Densidad de flechas" },
      { kind: "color", key: "color", label: "Color de las flechas" },
      {
        kind: "checkbox",
        key: "showInfo",
        label: "Mostrar cuadro de datos matemáticos",
      },
    ];
  }
}

export const campoVectorial2DModule = new CampoVectorial2DModule();
