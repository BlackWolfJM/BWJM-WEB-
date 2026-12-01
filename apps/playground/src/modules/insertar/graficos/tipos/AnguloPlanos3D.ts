import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export interface AnguloPlanos3DConfig {
  preset: string;
  p1: string;
  n1: string;
  p2: string;
  n2: string;
  colorPlane1: string;
  colorPlane2: string;
  showDiedro: boolean;
  showNormals: boolean;
  showIntersection: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<AnguloPlanos3DConfig>>> = {
  oblique: { p1: "0, 0, 0", n1: "1, 1, 2", p2: "0, 0, 0", n2: "1, -2, 2" },
  orthogonal: { p1: "0, 0, 0", n1: "1, 0, 1", p2: "0, 0, 0", n2: "1, 2, -1" },
  parallel: { p1: "0, 0, 0", n1: "1, 1, 2", p2: "0, 0, 2", n2: "2, 2, 4" },
};

export class AnguloPlanos3DModule extends BaseGraphModule<AnguloPlanos3DConfig> {
  readonly id = "anglebetweenplanes";
  readonly label = "Ángulo entre planos 3D";
  readonly iconKind = "anglebetweenplanes" as const;

  defaultConfig(): AnguloPlanos3DConfig {
    return {
      preset: "oblique",
      p1: "0, 0, 0",
      n1: "1, 1, 2",
      p2: "0, 0, 0",
      n2: "1, -2, 2",
      colorPlane1: "#6366f1",
      colorPlane2: "#0ea5e9",
      showDiedro: true,
      showNormals: true,
      showIntersection: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: AnguloPlanos3DConfig,
    key: string,
    value: string,
  ): AnguloPlanos3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showDiedro" ||
      key === "showNormals" ||
      key === "showIntersection" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: AnguloPlanos3DConfig): string | null {
    const p1 = parseVector3Tuple(config.p1);
    const n1 = parseVector3Tuple(config.n1);
    const p2 = parseVector3Tuple(config.p2);
    const n2 = parseVector3Tuple(config.n2);
    if (!p1 || !p2) {
      return "Escribe 3 coordenadas separadas por comas para los puntos P₁ y P₂ de los planos.";
    }
    if (!n1 || !n2) {
      return "Escribe 3 componentes separadas por comas para las normales n₁ y n₂.";
    }
    if (
      (n1[0] === 0 && n1[1] === 0 && n1[2] === 0) ||
      (n2[0] === 0 && n2[1] === 0 && n2[2] === 0)
    ) {
      return "Los vectores normales n₁ y n₂ no pueden ser nulos (0, 0, 0).";
    }
    return null;
  }

  protected serializeBody(config: AnguloPlanos3DConfig): string {
    const p1 = parseVector3Tuple(config.p1) ?? [0, 0, 0];
    const n1 = parseVector3Tuple(config.n1) ?? [1, 1, 2];
    const p2 = parseVector3Tuple(config.p2) ?? [0, 0, 0];
    const n2 = parseVector3Tuple(config.n2) ?? [1, -2, 2];
    return [
      "```anglebetweenplanes",
      `plane1: { point: [${p1.join(", ")}], normal: [${n1.join(", ")}] }`,
      `plane2: { point: [${p2.join(", ")}], normal: [${n2.join(", ")}] }`,
      `colorPlane1: ${JSON.stringify(config.colorPlane1)}`,
      `colorPlane2: ${JSON.stringify(config.colorPlane2)}`,
      `showDiedro: ${String(config.showDiedro)}`,
      `showNormals: ${String(config.showNormals)}`,
      `showIntersection: ${String(config.showIntersection)}`,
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
        label: "Configuración de ejemplo",
        fullWidth: true,
        options: [
          { value: "oblique", label: "Planos secantes oblicuos (con recta de intersección)" },
          { value: "orthogonal", label: "Planos perpendiculares (ángulo diedro 90°)" },
          { value: "parallel", label: "Planos paralelos (ángulo 0°)" },
        ],
      },
      { kind: "text", key: "p1", label: "Plano Π₁ · Punto P₁ (x, y, z)", placeholder: "0, 0, 0" },
      { kind: "text", key: "n1", label: "Plano Π₁ · Normal n₁", placeholder: "1, 1, 2" },
      { kind: "text", key: "p2", label: "Plano Π₂ · Punto P₂ (x, y, z)", placeholder: "0, 0, 0" },
      { kind: "text", key: "n2", label: "Plano Π₂ · Normal n₂", placeholder: "1, -2, 2" },
      { kind: "color", key: "colorPlane1", label: "Color del plano Π₁" },
      { kind: "color", key: "colorPlane2", label: "Color del plano Π₂" },
      { kind: "checkbox", key: "showDiedro", label: "Mostrar arco del ángulo diedro" },
      { kind: "checkbox", key: "showNormals", label: "Mostrar vectores normales n₁ y n₂" },
      { kind: "checkbox", key: "showIntersection", label: "Mostrar recta de intersección Π₁ ∩ Π₂" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar procedimiento matemático paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const anguloPlanos3DModule = new AnguloPlanos3DModule();
