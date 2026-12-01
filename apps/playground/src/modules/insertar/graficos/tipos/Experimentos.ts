import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface ExperimentosConfig {
  sampleFormula: string;
  sampleMin: string;
  sampleMax: string;
  sampleCount: string;
  color: string;
}

export class ExperimentosModule extends BaseGraphModule<ExperimentosConfig> {
  readonly id = "experiment";
  readonly label = "Experimento con datos";
  readonly iconKind = "experiment" as const;

  defaultConfig(): ExperimentosConfig {
    return {
      sampleFormula: "sin(t)",
      sampleMin: "0",
      sampleMax: "6.28",
      sampleCount: "101",
      color: "#0284c7",
    };
  }

  validateError(config: ExperimentosConfig): string | null {
    if (!config.sampleFormula.trim()) {
      return "Escribe una expresión para muestrear.";
    }
    if (!this.validateDomainPair(config.sampleMin, config.sampleMax)) {
      return "El límite mínimo debe ser menor que el máximo.";
    }
    const count = Number(config.sampleCount);
    if (!Number.isInteger(count) || count < 2 || count > 500) {
      return "El número de muestras debe estar entre 2 y 500.";
    }
    return null;
  }

  protected serializeBody(config: ExperimentosConfig): string {
    return [
      "```functiontable",
      "id: experimento",
      "caption: Muestreo de una función",
      "variable: t",
      "domain: [" + config.sampleMin + ", " + config.sampleMax + "]",
      "samples: " + config.sampleCount,
      "columns: [tiempo, valor]",
      'expressions: ["' + config.sampleFormula + '"]',
      "precision: 5",
      "```",
      "",
      "```datachart",
      "tableRef: experimento",
      "kind: line",
      "x: tiempo",
      "y: valor",
      "title: Datos muestreados",
      "color: " + JSON.stringify(config.color),
      "```",
      "",
      "```statistics",
      "tableRef: experimento",
      "column: valor",
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      { kind: "text", key: "sampleFormula", label: "Expresión a muestrear", fullWidth: true },
      { kind: "text", key: "sampleMin", label: "Mínimo" },
      { kind: "text", key: "sampleMax", label: "Máximo" },
      { kind: "text", key: "sampleCount", label: "Número de muestras (2 a 500)" },
      { kind: "color", key: "color", label: "Color del gráfico" },
    ];
  }
}

export const experimentosModule = new ExperimentosModule();
