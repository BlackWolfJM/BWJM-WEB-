import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export interface DistanciaPuntoRecta3DConfig {
  preset: string;
  point: string;
  linePoint: string;
  lineDirection: string;
  colorPoint: string;
  colorLine: string;
  showPerpendicular: boolean;
  showFoot: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<DistanciaPuntoRecta3DConfig>>> = {
  general: {
    point: "2, 3, 4",
    linePoint: "0, 0, 0",
    lineDirection: "1, 1, 1",
  },
  axisZ: {
    point: "3, 4, 2",
    linePoint: "0, 0, 0",
    lineDirection: "0, 0, 1",
  },
  collinear: {
    point: "2, 4, 6",
    linePoint: "0, 0, 0",
    lineDirection: "1, 2, 3",
  },
};

export class DistanciaPuntoRecta3DModule extends BaseGraphModule<DistanciaPuntoRecta3DConfig> {
  readonly id = "pointlinedistance";
  readonly label = "Distancia Punto–Recta 3D";
  readonly iconKind = "pointlinedistance" as const;

  defaultConfig(): DistanciaPuntoRecta3DConfig {
    return {
      preset: "general",
      point: "2, 3, 4",
      linePoint: "0, 0, 0",
      lineDirection: "1, 1, 1",
      colorPoint: "#0284c7",
      colorLine: "#10b981",
      showPerpendicular: true,
      showFoot: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: DistanciaPuntoRecta3DConfig,
    key: string,
    value: string,
  ): DistanciaPuntoRecta3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showPerpendicular" ||
      key === "showFoot" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: DistanciaPuntoRecta3DConfig): string | null {
    const p = parseVector3Tuple(config.point);
    const lp = parseVector3Tuple(config.linePoint);
    const lv = parseVector3Tuple(config.lineDirection);
    if (!p || !lp) {
      return "Escribe 3 coordenadas separadas por comas para el punto P y el punto P₀ de la recta.";
    }
    if (!lv || (lv[0] === 0 && lv[1] === 0 && lv[2] === 0)) {
      return "El vector director de la recta debe tener 3 componentes y no puede ser nulo (0, 0, 0).";
    }
    return null;
  }

  protected serializeBody(config: DistanciaPuntoRecta3DConfig): string {
    const p = parseVector3Tuple(config.point) ?? [2, 3, 4];
    const lp = parseVector3Tuple(config.linePoint) ?? [0, 0, 0];
    const lv = parseVector3Tuple(config.lineDirection) ?? [1, 1, 1];
    return [
      "```pointlinedistance",
      `point: [${p.join(", ")}]`,
      `line: { point: [${lp.join(", ")}], direction: [${lv.join(", ")}] }`,
      `colorPoint: ${JSON.stringify(config.colorPoint)}`,
      `colorLine: ${JSON.stringify(config.colorLine)}`,
      `showPerpendicular: ${String(config.showPerpendicular)}`,
      `showFoot: ${String(config.showFoot)}`,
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
          { value: "general", label: "Punto exterior a la diagonal espacial (1, 1, 1)" },
          { value: "axisZ", label: "Distancia radial al eje Z (d = 5)" },
          { value: "collinear", label: "Punto sobre la recta (d = 0)" },
        ],
      },
      { kind: "text", key: "point", label: "Punto P (x, y, z)", placeholder: "2, 3, 4" },
      { kind: "text", key: "linePoint", label: "Recta L · Punto P₀ (x, y, z)", placeholder: "0, 0, 0" },
      { kind: "text", key: "lineDirection", label: "Recta L · Director v (vx, vy, vz)", placeholder: "1, 1, 1" },
      { kind: "color", key: "colorPoint", label: "Color del punto P" },
      { kind: "color", key: "colorLine", label: "Color de la recta L" },
      { kind: "checkbox", key: "showPerpendicular", label: "Mostrar segmento perpendicular PH" },
      { kind: "checkbox", key: "showFoot", label: "Mostrar pie de la perpendicular H" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar procedimiento matemático paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const distanciaPuntoRecta3DModule = new DistanciaPuntoRecta3DModule();
