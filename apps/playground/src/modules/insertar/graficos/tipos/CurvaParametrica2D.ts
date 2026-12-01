import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface CurvaParametrica2DConfig {
  x: string;
  y: string;
  tMin: string;
  tMax: string;
  color: string;
  animated: boolean;
  showInfo?: boolean;
}

export class CurvaParametrica2DModule extends BaseGraphModule<CurvaParametrica2DConfig> {
  readonly id = "parametric2d";
  readonly label = "Curva paramétrica 2D";
  readonly iconKind = "parametric2d" as const;
  override readonly showsDomainPiHelp = true;

  defaultConfig(): CurvaParametrica2DConfig {
    return {
      x: "cos(t)",
      y: "sin(t)",
      tMin: "0",
      tMax: "2π",
      color: "#0284c7",
      animated: true,
      showInfo: true,
    };
  }

  override extractExpressions(config: CurvaParametrica2DConfig): string[] {
    return [config.x, config.y];
  }

  override updateField(
    config: CurvaParametrica2DConfig,
    key: string,
    value: string,
  ): CurvaParametrica2DConfig {
    if (key === "animated" || key === "showInfo") {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: CurvaParametrica2DConfig): string | null {
    if (!this.validateDomainPair(config.tMin, config.tMax)) {
      return "Escribe un límite inicial menor que el final. Puedes usar π, 2pi o π/2.";
    }
    if (!this.validateNonEmptyExpressions([config.x, config.y])) {
      return "Revisa las expresiones de la gráfica.";
    }
    return null;
  }

  protected serializeBody(config: CurvaParametrica2DConfig): string {
    return [
      "```parametric2d",
      "x: " + config.x,
      "y: " + config.y,
      "tDomain: [" + config.tMin + ", " + config.tMax + "]",
      "color: " + JSON.stringify(config.color),
      "samples: 200",
      "animated: " + String(config.animated),
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      { kind: "text", key: "x", label: "x(t)" },
      { kind: "text", key: "y", label: "y(t)" },
      {
        kind: "text",
        key: "tMin",
        label: "t mínimo",
        ariaLabel: "t mínimo",
        ariaDescribedBy: "bwjm-curve-domain-help",
      },
      {
        kind: "text",
        key: "tMax",
        label: "t máximo",
        ariaLabel: "t máximo",
        ariaDescribedBy: "bwjm-curve-domain-help",
      },
      { kind: "color", key: "color", label: "Color de la curva" },
      { kind: "checkbox", key: "animated", label: "Animar partícula" },
      {
        kind: "checkbox",
        key: "showInfo",
        label: "Mostrar cuadro de datos matemáticos",
      },
    ];
  }
}

export const curvaParametrica2DModule = new CurvaParametrica2DModule();
