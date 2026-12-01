import {
  DEFAULT_SLIDER_CONFIG,
  serializarParametroSlider,
  type SliderConfig,
} from "../../parametros/Parametros.js";
import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export class ParametrosInteractivosModule extends BaseGraphModule<SliderConfig> {
  readonly id = "slider";
  readonly label = "Parámetro global";
  readonly iconKind = "slider" as const;

  defaultConfig(): SliderConfig {
    return { ...DEFAULT_SLIDER_CONFIG, defaultValue: "1.0" };
  }

  validateError(config: SliderConfig): string | null {
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(config.name.trim())) {
      return "El nombre del parámetro debe ser un identificador válido.";
    }
    const min = Number(config.min);
    const max = Number(config.max);
    const step = Number(config.step);
    const def = Number(config.defaultValue);
    if (
      ![min, max, step, def].every(Number.isFinite) ||
      min >= max ||
      step <= 0 ||
      def < min ||
      def > max
    ) {
      return "Revisa que mínimo < máximo, paso > 0 y valor inicial dentro del rango.";
    }
    return null;
  }

  protected serializeBody(config: SliderConfig): string {
    return serializarParametroSlider(config);
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      {
        kind: "note",
        text: "El mismo parámetro puede usarse en varias gráficas.",
      },
      {
        kind: "text",
        key: "name",
        label: "Nombre del Parámetro",
        placeholder: "Ej. a, omega, n",
      },
      {
        kind: "number",
        key: "defaultValue",
        label: "Valor Inicial (Default)",
        step: "any",
      },
      {
        kind: "number",
        key: "min",
        label: "Mínimo",
        step: "any",
      },
      {
        kind: "number",
        key: "max",
        label: "Máximo",
        step: "any",
      },
      {
        kind: "number",
        key: "step",
        label: "Paso",
        step: "any",
      },
    ];
  }
}

export const parametrosInteractivosModule = new ParametrosInteractivosModule();
