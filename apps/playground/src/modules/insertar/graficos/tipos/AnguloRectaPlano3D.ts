import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export interface AnguloRectaPlano3DConfig {
  preset: string;
  linePoint: string;
  lineDirection: string;
  planePoint: string;
  planeNormal: string;
  colorLine: string;
  colorPlane: string;
  showProjection: boolean;
  showPerpendicular: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<AnguloRectaPlano3DConfig>>> = {
  secant: {
    linePoint: "0, 0, 0",
    lineDirection: "1, 1, 2",
    planePoint: "0, 0, 0",
    planeNormal: "0, 1, 2",
  },
  perpendicular: {
    linePoint: "1, 1, 0",
    lineDirection: "1, 2, 2",
    planePoint: "0, 0, 0",
    planeNormal: "1, 2, 2",
  },
  parallel: {
    linePoint: "0, 0, 3",
    lineDirection: "2, -1, 0",
    planePoint: "0, 0, 0",
    planeNormal: "1, 2, 2",
  },
};

export class AnguloRectaPlano3DModule extends BaseGraphModule<AnguloRectaPlano3DConfig> {
  readonly id = "lineplaneangle";
  readonly label = "Ángulo recta–plano 3D";
  readonly iconKind = "lineplaneangle" as const;

  defaultConfig(): AnguloRectaPlano3DConfig {
    return {
      preset: "secant",
      linePoint: "0, 0, 0",
      lineDirection: "1, 1, 2",
      planePoint: "0, 0, 0",
      planeNormal: "0, 1, 2",
      colorLine: "#0284c7",
      colorPlane: "#6366f1",
      showProjection: true,
      showPerpendicular: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: AnguloRectaPlano3DConfig,
    key: string,
    value: string,
  ): AnguloRectaPlano3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showProjection" ||
      key === "showPerpendicular" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: AnguloRectaPlano3DConfig): string | null {
    const lp = parseVector3Tuple(config.linePoint);
    const lv = parseVector3Tuple(config.lineDirection);
    const pp = parseVector3Tuple(config.planePoint);
    const pn = parseVector3Tuple(config.planeNormal);
    if (!lp || !pp) {
      return "Escribe 3 coordenadas separadas por comas para el punto de la recta y el del plano.";
    }
    if (!lv || !pn) {
      return "Escribe 3 componentes separadas por comas para el vector director v y la normal n.";
    }
    if (
      (lv[0] === 0 && lv[1] === 0 && lv[2] === 0) ||
      (pn[0] === 0 && pn[1] === 0 && pn[2] === 0)
    ) {
      return "El vector director de la recta y la normal del plano no pueden ser nulos (0, 0, 0).";
    }
    return null;
  }

  protected serializeBody(config: AnguloRectaPlano3DConfig): string {
    const lp = parseVector3Tuple(config.linePoint) ?? [0, 0, 0];
    const lv = parseVector3Tuple(config.lineDirection) ?? [1, 1, 2];
    const pp = parseVector3Tuple(config.planePoint) ?? [0, 0, 0];
    const pn = parseVector3Tuple(config.planeNormal) ?? [0, 1, 2];
    return [
      "```lineplaneangle",
      `line: { point: [${lp.join(", ")}], direction: [${lv.join(", ")}] }`,
      `plane: { point: [${pp.join(", ")}], normal: [${pn.join(", ")}] }`,
      `colorLine: ${JSON.stringify(config.colorLine)}`,
      `colorPlane: ${JSON.stringify(config.colorPlane)}`,
      `showProjection: ${String(config.showProjection)}`,
      `showPerpendicular: ${String(config.showPerpendicular)}`,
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
          { value: "secant", label: "Recta secante oblicua al plano" },
          { value: "perpendicular", label: "Recta ortogonal al plano (θ = 90°)" },
          { value: "parallel", label: "Recta paralela al plano (θ = 0°)" },
        ],
      },
      { kind: "text", key: "linePoint", label: "Recta L · Punto P (x, y, z)", placeholder: "0, 0, 0" },
      { kind: "text", key: "lineDirection", label: "Recta L · Director v", placeholder: "1, 1, 2" },
      { kind: "text", key: "planePoint", label: "Plano Π · Punto P₀ (x, y, z)", placeholder: "0, 0, 0" },
      { kind: "text", key: "planeNormal", label: "Plano Π · Normal n", placeholder: "0, 1, 2" },
      { kind: "color", key: "colorLine", label: "Color de la recta L" },
      { kind: "color", key: "colorPlane", label: "Color del plano Π" },
      { kind: "checkbox", key: "showProjection", label: "Mostrar proyección ortogonal sobre el plano" },
      { kind: "checkbox", key: "showPerpendicular", label: "Mostrar vector normal del plano en el corte" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar procedimiento matemático paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const anguloRectaPlano3DModule = new AnguloRectaPlano3DModule();
