import type { ChartIconKind } from "../../../../ChartKindIcon.js";
import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface CoordenadasPolaresConfig {
  r: string;
  thetaMin: string;
  thetaMax: string;
  color: string;
  polarGrid: boolean;
  animated: boolean;
  showInfo?: boolean;
}

export const POLAR_PRESETS: ReadonlyArray<readonly [ChartIconKind, string, string]> = [
  ["cardioid", "Cardioide", "1 + cos(theta)"],
  ["rose4", "Rosa 4 pétalos", "cos(2 * theta)"],
  ["rose3", "Rosa 3 pétalos", "sin(3 * theta)"],
  ["spiral", "Espiral", "0.35 * theta"],
];

export class CoordenadasPolaresModule extends BaseGraphModule<CoordenadasPolaresConfig> {
  readonly id = "polar2d";
  readonly label = "Coordenadas polares";
  readonly iconKind = "polar2d" as const;
  override readonly showsDomainPiHelp = true;

  defaultConfig(): CoordenadasPolaresConfig {
    return {
      r: "1 + cos(theta)",
      thetaMin: "0",
      thetaMax: "2π",
      color: "#0284c7",
      polarGrid: true,
      animated: true,
      showInfo: true,
    };
  }

  override extractExpressions(config: CoordenadasPolaresConfig): string[] {
    return [config.r.replace(/θ/g, "theta")];
  }

  override updateField(
    config: CoordenadasPolaresConfig,
    key: string,
    value: string,
  ): CoordenadasPolaresConfig {
    if (key === "polarGrid" || key === "animated" || key === "showInfo") {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: CoordenadasPolaresConfig): string | null {
    if (!this.validateDomainPair(config.thetaMin, config.thetaMax)) {
      return "Escribe un ángulo inicial menor que el final. Puedes usar π, 2pi o π/2.";
    }
    if (!this.validateNonEmptyExpressions([config.r.replace(/θ/g, "theta")])) {
      return "Revisa la ecuación polar r(θ). Usa theta (o θ) como variable angular.";
    }
    return null;
  }

  protected serializeBody(config: CoordenadasPolaresConfig): string {
    return [
      "```polar2d",
      "r: " + config.r.replace(/θ/g, "theta"),
      `thetaDomain: [${config.thetaMin}, ${config.thetaMax}]`,
      "color: " + JSON.stringify(config.color),
      "samples: 240",
      "polarGrid: " + String(config.polarGrid),
      "animated: " + String(config.animated),
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      {
        kind: "presets",
        key: "r",
        legend: "Curvas polares clásicas",
        presets: POLAR_PRESETS,
      },
      {
        kind: "text",
        key: "r",
        label: "Ecuación polar r(θ)",
        placeholder: "Ej. 1 + cos(theta), cos(3 * theta), 2 / (1 - 0.5 * cos(theta))",
        fullWidth: true,
      },
      {
        kind: "text",
        key: "thetaMin",
        label: "θ mínimo",
        ariaLabel: "θ mínimo",
        ariaDescribedBy: "bwjm-curve-domain-help",
      },
      {
        kind: "text",
        key: "thetaMax",
        label: "θ máximo",
        ariaLabel: "θ máximo",
        ariaDescribedBy: "bwjm-curve-domain-help",
      },
      {
        kind: "color",
        key: "color",
        label: "Color de la curva",
      },
      {
        kind: "checkbox",
        key: "polarGrid",
        label: "Mostrar malla polar (círculos y rayos)",
      },
      {
        kind: "checkbox",
        key: "animated",
        label: "Animar radio vector r(θ)",
      },
      {
        kind: "checkbox",
        key: "showInfo",
        label: "Mostrar cuadro de datos matemáticos",
      },
    ];
  }
}

export const coordenadasPolaresModule = new CoordenadasPolaresModule();
