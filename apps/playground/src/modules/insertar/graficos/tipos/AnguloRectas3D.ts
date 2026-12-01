import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export interface AnguloRectas3DConfig {
  preset: string;
  p1: string;
  v1: string;
  p2: string;
  v2: string;
  colorLine1: string;
  colorLine2: string;
  showArc: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<AnguloRectas3DConfig>>> = {
  secant: { p1: "0, 0, 0", v1: "2, 1, 1", p2: "0, 0, 0", v2: "1, 2, -1" },
  orthogonal: { p1: "1, 0, 1", v1: "1, 1, 0", p2: "1, 0, 1", v2: "-1, 1, 2" },
  skew: { p1: "0, 0, 0", v1: "1, 2, 1", p2: "0, 2, 3", v2: "2, -1, 1" },
  parallel: { p1: "0, 0, 0", v1: "1, 2, -1", p2: "1, -1, 2", v2: "2, 4, -2" },
};

export class AnguloRectas3DModule extends BaseGraphModule<AnguloRectas3DConfig> {
  readonly id = "anglebetweenlines";
  readonly label = "Ángulo entre rectas 3D";
  readonly iconKind = "anglebetweenlines" as const;

  defaultConfig(): AnguloRectas3DConfig {
    return {
      preset: "secant",
      p1: "0, 0, 0",
      v1: "2, 1, 1",
      p2: "0, 0, 0",
      v2: "1, 2, -1",
      colorLine1: "#0284c7",
      colorLine2: "#ea580c",
      showArc: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: AnguloRectas3DConfig,
    key: string,
    value: string,
  ): AnguloRectas3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (key === "showArc" || key === "showSteps" || key === "showInfo") {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: AnguloRectas3DConfig): string | null {
    const p1 = parseVector3Tuple(config.p1);
    const v1 = parseVector3Tuple(config.v1);
    const p2 = parseVector3Tuple(config.p2);
    const v2 = parseVector3Tuple(config.v2);
    if (!p1 || !p2) {
      return "Escribe 3 coordenadas separadas por comas para los puntos P₁ y P₂.";
    }
    if (!v1 || !v2) {
      return "Escribe 3 componentes separadas por comas para los vectores directores v₁ y v₂.";
    }
    if (
      (v1[0] === 0 && v1[1] === 0 && v1[2] === 0) ||
      (v2[0] === 0 && v2[1] === 0 && v2[2] === 0)
    ) {
      return "Los vectores directores v₁ y v₂ no pueden ser nulos (0, 0, 0).";
    }
    return null;
  }

  protected serializeBody(config: AnguloRectas3DConfig): string {
    const p1 = parseVector3Tuple(config.p1) ?? [0, 0, 0];
    const v1 = parseVector3Tuple(config.v1) ?? [2, 1, 1];
    const p2 = parseVector3Tuple(config.p2) ?? [0, 0, 0];
    const v2 = parseVector3Tuple(config.v2) ?? [1, 2, -1];
    return [
      "```anglebetweenlines",
      `line1: { point: [${p1.join(", ")}], direction: [${v1.join(", ")}] }`,
      `line2: { point: [${p2.join(", ")}], direction: [${v2.join(", ")}] }`,
      `colorLine1: ${JSON.stringify(config.colorLine1)}`,
      `colorLine2: ${JSON.stringify(config.colorLine2)}`,
      `showArc: ${String(config.showArc)}`,
      `showSteps: ${String(config.showSteps)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      {
        kind: "select",
        key: "preset",
        label: "Caso geométrico de ejemplo",
        fullWidth: true,
        options: [
          { value: "secant", label: "Rectas secantes en el origen" },
          { value: "orthogonal", label: "Rectas perpendiculares (90°)" },
          { value: "skew", label: "Rectas alabeadas (se cruzan sin cortarse)" },
          { value: "parallel", label: "Rectas paralelas (0°)" },
        ],
      },
      { kind: "text", key: "p1", label: "Recta L₁ · Punto P₁ (x, y, z)", placeholder: "0, 0, 0" },
      { kind: "text", key: "v1", label: "Recta L₁ · Director v₁", placeholder: "2, 1, 1" },
      { kind: "text", key: "p2", label: "Recta L₂ · Punto P₂ (x, y, z)", placeholder: "0, 0, 0" },
      { kind: "text", key: "v2", label: "Recta L₂ · Director v₂", placeholder: "1, 2, -1" },
      { kind: "color", key: "colorLine1", label: "Color de la recta L₁" },
      { kind: "color", key: "colorLine2", label: "Color de la recta L₂" },
      { kind: "checkbox", key: "showArc", label: "Mostrar arco del ángulo agudo" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar procedimiento matemático paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const anguloRectas3DModule = new AnguloRectas3DModule();
