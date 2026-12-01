import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export interface DistanciaRectas3DConfig {
  preset: string;
  point1: string;
  direction1: string;
  point2: string;
  direction2: string;
  colorLine1: string;
  colorLine2: string;
  showClosestPoints: boolean;
  showCommonPerpendicular: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<DistanciaRectas3DConfig>>> = {
  skew: {
    point1: "0, 0, 0",
    direction1: "1, 0, 0",
    point2: "0, 2, 3",
    direction2: "0, 1, 0",
  },
  skewGeneral: {
    point1: "1, 0, -1",
    direction1: "2, 1, 1",
    point2: "0, 3, 2",
    direction2: "1, -1, 2",
  },
  parallel: {
    point1: "0, 0, 0",
    direction1: "1, 2, 2",
    point2: "3, 0, 0",
    direction2: "1, 2, 2",
  },
};

export class DistanciaRectas3DModule extends BaseGraphModule<DistanciaRectas3DConfig> {
  readonly id = "linesdistance";
  readonly label = "Distancia entre rectas 3D";
  readonly iconKind = "linesdistance" as const;

  defaultConfig(): DistanciaRectas3DConfig {
    return {
      preset: "skew",
      point1: "0, 0, 0",
      direction1: "1, 0, 0",
      point2: "0, 2, 3",
      direction2: "0, 1, 0",
      colorLine1: "#0284c7",
      colorLine2: "#ea580c",
      showClosestPoints: true,
      showCommonPerpendicular: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: DistanciaRectas3DConfig,
    key: string,
    value: string,
  ): DistanciaRectas3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showClosestPoints" ||
      key === "showCommonPerpendicular" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: DistanciaRectas3DConfig): string | null {
    const p1 = parseVector3Tuple(config.point1);
    const v1 = parseVector3Tuple(config.direction1);
    const p2 = parseVector3Tuple(config.point2);
    const v2 = parseVector3Tuple(config.direction2);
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
      return "Los vectores directores v₁ y v₂ no pueden ser el vector nulo (0, 0, 0).";
    }
    return null;
  }

  protected serializeBody(config: DistanciaRectas3DConfig): string {
    const p1 = parseVector3Tuple(config.point1) ?? [0, 0, 0];
    const v1 = parseVector3Tuple(config.direction1) ?? [1, 0, 0];
    const p2 = parseVector3Tuple(config.point2) ?? [0, 2, 3];
    const v2 = parseVector3Tuple(config.direction2) ?? [0, 1, 0];
    return [
      "```linesdistance",
      `line1: { point: [${p1.join(", ")}], direction: [${v1.join(", ")}] }`,
      `line2: { point: [${p2.join(", ")}], direction: [${v2.join(", ")}] }`,
      `colorLine1: ${JSON.stringify(config.colorLine1)}`,
      `colorLine2: ${JSON.stringify(config.colorLine2)}`,
      `showClosestPoints: ${String(config.showClosestPoints)}`,
      `showCommonPerpendicular: ${String(config.showCommonPerpendicular)}`,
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
          { value: "skew", label: "Rectas alabeadas ortogonales (d = 3)" },
          { value: "skewGeneral", label: "Rectas alabeadas oblicuas en ℝ³" },
          { value: "parallel", label: "Rectas paralelas en el espacio" },
        ],
      },
      { kind: "text", key: "point1", label: "Recta L₁ · Punto P₁ (x, y, z)", placeholder: "0, 0, 0" },
      { kind: "text", key: "direction1", label: "Recta L₁ · Director v₁", placeholder: "1, 0, 0" },
      { kind: "text", key: "point2", label: "Recta L₂ · Punto P₂ (x, y, z)", placeholder: "0, 2, 3" },
      { kind: "text", key: "direction2", label: "Recta L₂ · Director v₂", placeholder: "0, 1, 0" },
      { kind: "color", key: "colorLine1", label: "Color de la recta L₁" },
      { kind: "color", key: "colorLine2", label: "Color de la recta L₂" },
      { kind: "checkbox", key: "showClosestPoints", label: "Mostrar puntos más cercanos H₁ y H₂" },
      { kind: "checkbox", key: "showCommonPerpendicular", label: "Mostrar perpendicular común H₁H₂" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar procedimiento matemático paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const distanciaRectas3DModule = new DistanciaRectas3DModule();
