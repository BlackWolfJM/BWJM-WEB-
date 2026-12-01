import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface Curva3DConfig {
  x: string;
  y: string;
  z: string;
  tMin: string;
  tMax: string;
  color: string;
  showInfo?: boolean;
}

export class Curva3DModule extends BaseGraphModule<Curva3DConfig> {
  readonly id = "curve3d";
  readonly label = "Curva 3D";
  readonly iconKind = "curve3d" as const;
  override readonly showsDomainPiHelp = true;

  defaultConfig(): Curva3DConfig {
    return {
      x: "cos(t)",
      y: "sin(t)",
      z: "t / 3",
      tMin: "0",
      tMax: "2π",
      color: "#0284c7",
      showInfo: true,
    };
  }

  override extractExpressions(config: Curva3DConfig): string[] {
    return [config.x, config.y, config.z];
  }

  override updateField(
    config: Curva3DConfig,
    key: string,
    value: string,
  ): Curva3DConfig {
    if (key === "showInfo") {
      return { ...config, showInfo: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: Curva3DConfig): string | null {
    if (!this.validateDomainPair(config.tMin, config.tMax)) {
      return "Escribe un límite inicial menor que el final. Puedes usar π, 2pi o π/2.";
    }
    if (!this.validateNonEmptyExpressions([config.x, config.y, config.z])) {
      return "Revisa las expresiones de la gráfica.";
    }
    return null;
  }

  protected serializeBody(config: Curva3DConfig): string {
    const fence = String.fromCharCode(96).repeat(3);
    return [
      fence + "curve3d",
      "x: " + config.x,
      "y: " + config.y,
      "z: " + config.z,
      "tDomain: [" + config.tMin + ", " + config.tMax + "]",
      "color: " + JSON.stringify(config.color),
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      fence,
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      { kind: "text", key: "x", label: "x(t)", placeholder: "cos(t)" },
      { kind: "text", key: "y", label: "y(t)", placeholder: "sin(t)" },
      { kind: "text", key: "z", label: "z(t)", placeholder: "t / 3" },
      { kind: "color", key: "color", label: "Color de la curva" },
      {
        kind: "range-pair",
        minKey: "tMin",
        maxKey: "tMax",
        label: "Dominio del parámetro t [mín, máx]",
        fullWidth: true,
        minAriaLabel: "t mínimo",
        maxAriaLabel: "t máximo",
        ariaDescribedBy: "bwjm-curve-domain-help",
      },
      {
        kind: "checkbox",
        key: "showInfo",
        label: "Mostrar cuadro de datos matemáticos",
      },
    ];
  }
}

export const curva3DModule = new Curva3DModule();
