import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface LineasCorrienteConfig {
  color: string;
  showInfo?: boolean;
}

export class LineasCorrienteModule extends BaseGraphModule<LineasCorrienteConfig> {
  readonly id = "flow2d";
  readonly label = "Líneas de corriente";
  readonly iconKind = "flow2d" as const;

  defaultConfig(): LineasCorrienteConfig {
    return { color: "#6366f1", showInfo: true };
  }

  override updateField(
    config: LineasCorrienteConfig,
    key: string,
    value: string,
  ): LineasCorrienteConfig {
    if (key === "showInfo") {
      return { ...config, showInfo: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(_config: LineasCorrienteConfig): string | null {
    return null;
  }

  protected serializeBody(config: LineasCorrienteConfig): string {
    return [
      "```flow2d",
      'field: ["-y", "x"]',
      "seeds: [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0]]",
      "x: [-3, 3]",
      "y: [-3, 3]",
      "tMax: 6.28",
      "stepSize: 0.04",
      "showParticles: false",
      "showVectors: true",
      "color: " + JSON.stringify(config.color),
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      { kind: "color", key: "color", label: "Color de las trayectorias" },
      {
        kind: "checkbox",
        key: "showInfo",
        label: "Mostrar cuadro de datos matemáticos",
      },
      {
        kind: "note",
        text: "Inserta un campo rotacional 2D con partículas que siguen sus líneas de corriente mediante RK4. Edita después el campo y las semillas directamente en el archivo.",
      },
    ];
  }
}

export const lineasCorrienteModule = new LineasCorrienteModule();
