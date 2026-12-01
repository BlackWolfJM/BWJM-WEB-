import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface Grafico2DConfig {
  equation: string;
  xMin: string;
  xMax: string;
  color: string;
  grid?: boolean;
  showInfo?: boolean;
}

export class Grafico2DModule extends BaseGraphModule<Grafico2DConfig> {
  readonly id = "plot2d";
  readonly label = "Función 2D";
  readonly iconKind = "plot2d" as const;

  defaultConfig(): Grafico2DConfig {
    return {
      equation: "sin(x)",
      xMin: "-5",
      xMax: "5",
      color: "#0284c7",
      grid: true,
      showInfo: true,
    };
  }

  override extractExpressions(config: Grafico2DConfig): string[] {
    return [config.equation];
  }

  override validateError(config: Grafico2DConfig): string | null {
    if (!this.validateNonEmptyExpressions([config.equation])) {
      return "Revisa las expresiones de la gráfica.";
    }
    if (!this.validateDomainPair(config.xMin, config.xMax)) {
      return "Escribe un límite inicial menor que el final.";
    }
    return null;
  }

  /**
   * Sobrescribimos updateField para asegurar que los valores de la UI (strings)
   * se conviertan correctamente a los tipos de la configuración.
   */
  override updateField(config: Grafico2DConfig, key: string, value: string): Grafico2DConfig {
    // Usamos type assertion para evitar el error TS7053
    const next = { ...config } as Record<string, any>;
    
    if (key === "grid" || key === "showInfo") {
      // Convertimos el string "true"/"false" de la UI a boolean real
      next[key] = value === "true";
    } else if (key === "xMin" || key === "xMax") {
      // Para dominios, mantenemos el string para que el parser lo maneje
      next[key] = value;
    } else {
      next[key] = value;
    }
    
    return next as Grafico2DConfig;
  }

  protected override serializeBody(config: Grafico2DConfig): string {
    return [
      "```plot2d",
      `equation: ${config.equation}`,
      `x: [${config.xMin}, ${config.xMax}]`,
      `color: "${config.color}"`,
      `grid: ${config.grid}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      {
        kind: "text",
        key: "equation",
        label: "Ecuación y = f(x)",
        placeholder: "Ej. sin(x), x^2, a * x",
        fullWidth: true,
      },
      {
        kind: "text",
        key: "xMin",
        label: "Dominio X mínimo",
      },
      {
        kind: "text",
        key: "xMax",
        label: "Dominio X máximo",
      },
      {
        kind: "color",
        key: "color",
        label: "Color del trazo",
      },
      {
        kind: "checkbox",
        key: "grid",
        label: "Mostrar cuadrícula",
      },
      {
        kind: "checkbox",
        key: "showInfo",
        label: "Mostrar cuadro de datos matemáticos",
      },
    ];
  }
}

export const grafico2DModule = new Grafico2DModule();
