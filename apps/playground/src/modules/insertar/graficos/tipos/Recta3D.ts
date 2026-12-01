import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export type Line3DDefinitionMode = "point-direction" | "two-points";

export interface Recta3DConfig {
  definitionMode: Line3DDefinitionMode;
  point: string;
  direction: string;
  pointB: string;
  tMin: string;
  tMax: string;
  paramName: string;
  color: string;
  showPoint: boolean;
  showDirection: boolean;
  showSegment: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

export class Recta3DModule extends BaseGraphModule<Recta3DConfig> {
  readonly id = "line3d";
  readonly label = "Recta 3D";
  readonly iconKind = "line3d" as const;

  defaultConfig(): Recta3DConfig {
    return {
      definitionMode: "point-direction",
      point: "1, 2, 0",
      direction: "2, -1, 3",
      pointB: "3, 1, 3",
      tMin: "-5",
      tMax: "5",
      paramName: "t",
      color: "#0284c7",
      showPoint: true,
      showDirection: true,
      showSegment: false,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: Recta3DConfig,
    key: string,
    value: string,
  ): Recta3DConfig {
    if (
      key === "showPoint" ||
      key === "showDirection" ||
      key === "showSegment" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  private resolveDirection(config: Recta3DConfig): [number, number, number] | null {
    const p = parseVector3Tuple(config.point);
    if (!p) return null;
    if (config.definitionMode === "two-points") {
      const b = parseVector3Tuple(config.pointB);
      if (!b) return null;
      return [b[0] - p[0], b[1] - p[1], b[2] - p[2]];
    }
    return parseVector3Tuple(config.direction);
  }

  validateError(config: Recta3DConfig): string | null {
    if (!parseVector3Tuple(config.point)) {
      return "Escribe 3 coordenadas separadas por comas para el punto P (ej. 1, 2, 0).";
    }
    if (config.definitionMode === "two-points" && !parseVector3Tuple(config.pointB)) {
      return "Escribe 3 coordenadas separadas por comas para el segundo punto B (ej. 3, 1, 3).";
    }
    const dir = this.resolveDirection(config);
    if (!dir) {
      return "Escribe 3 componentes separadas por comas para el vector director v (ej. 2, -1, 3).";
    }
    if (dir[0] === 0 && dir[1] === 0 && dir[2] === 0) {
      return config.definitionMode === "two-points"
        ? "Los puntos A y B deben ser distintos para definir una recta."
        : "El vector director no puede ser nulo (0, 0, 0).";
    }
    if (!this.validateDomainPair(config.tMin, config.tMax)) {
      return "Escribe un intervalo válido para el parámetro t (mínimo menor que máximo).";
    }
    return null;
  }

  protected serializeBody(config: Recta3DConfig): string {
    const p = parseVector3Tuple(config.point) ?? [1, 2, 0];
    const v = this.resolveDirection(config) ?? [2, -1, 3];
    const tMin = Number(config.tMin) || -5;
    const tMax = Number(config.tMax) || 5;
    const pName = (config.paramName || "t").trim().slice(0, 1) || "t";
    return [
      "```line3d",
      `point: [${p.join(", ")}]`,
      `direction: [${v.join(", ")}]`,
      `tDomain: [${tMin}, ${tMax}]`,
      ...(pName !== "t" ? [`paramName: ${JSON.stringify(pName)}`] : []),
      `color: ${JSON.stringify(config.color)}`,
      `showPoint: ${String(config.showPoint)}`,
      `showDirection: ${String(config.showDirection)}`,
      ...(config.showSegment ? ["showSegment: true"] : []),
      `showSteps: ${String(config.showSteps)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      "```",
    ].join("\n");
  }

  getFields(config: Recta3DConfig): readonly GraphFieldSpec[] {
    const isTwoPoints = config.definitionMode === "two-points";
    const fields: GraphFieldSpec[] = [
      {
        kind: "select",
        key: "definitionMode",
        label: "Definir la recta 3D mediante",
        fullWidth: true,
        options: [
          {
            value: "point-direction",
            label: "Punto de paso P₀ y vector director v — r(t) = P₀ + t·v",
          },
          {
            value: "two-points",
            label: "Dos puntos en el espacio A y B — v = B − A",
          },
        ],
      },
      {
        kind: "text",
        key: "point",
        label: isTwoPoints ? "Punto inicial A (x, y, z)" : "Punto de paso P₀ (x, y, z)",
        placeholder: "Ej. 1, 2, 0",
      },
      isTwoPoints
        ? {
            kind: "text",
            key: "pointB",
            label: "Segundo punto B (x, y, z)",
            placeholder: "Ej. 3, 1, 3",
          }
        : {
            kind: "text",
            key: "direction",
            label: "Vector director v (vₓ, vᵧ, v_z)",
            placeholder: "Ej. 2, -1, 3",
          },
      {
        kind: "range-pair",
        minKey: "tMin",
        maxKey: "tMax",
        label: "Intervalo del parámetro t [mín, máx]",
      },
      {
        kind: "color",
        key: "color",
        label: "Color de la recta",
      },
      {
        kind: "checkbox",
        key: "showPoint",
        label: "Mostrar punto de paso P₀",
      },
      {
        kind: "checkbox",
        key: "showDirection",
        label: "Mostrar vector director v",
      },
      {
        kind: "checkbox",
        key: "showSegment",
        label: "Resaltar segmento unidad [0, 1]",
      },
      {
        kind: "checkbox",
        key: "showSteps",
        label: "Mostrar procedimiento matemático paso a paso",
      },
      {
        kind: "checkbox",
        key: "showInfo",
        label: "Mostrar cuadro de datos matemáticos",
      },
    ];
    return fields;
  }
}

export const recta3DModule = new Recta3DModule();
