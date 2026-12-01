import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export interface DistanciaPuntoPlano3DConfig {
  preset: string;
  point: string;
  planePoint: string;
  planeNormal: string;
  colorPoint: string;
  colorPlane: string;
  showPerpendicular: boolean;
  showFoot: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<DistanciaPuntoPlano3DConfig>>> = {
  exterior: {
    point: "3, 4, 5",
    planePoint: "0, 0, 0",
    planeNormal: "1, 2, 2",
  },
  verticalPlane: {
    point: "4, 1, 2",
    planePoint: "1, 0, 0",
    planeNormal: "1, 0, 0",
  },
  onPlane: {
    point: "1, 1, -1.5",
    planePoint: "0, 0, 0",
    planeNormal: "1, 2, 2",
  },
};

export class DistanciaPuntoPlano3DModule extends BaseGraphModule<DistanciaPuntoPlano3DConfig> {
  readonly id = "pointplanedistance";
  readonly label = "Distancia Punto–Plano 3D";
  readonly iconKind = "pointplanedistance" as const;

  defaultConfig(): DistanciaPuntoPlano3DConfig {
    return {
      preset: "exterior",
      point: "3, 4, 5",
      planePoint: "0, 0, 0",
      planeNormal: "1, 2, 2",
      colorPoint: "#0284c7",
      colorPlane: "#6366f1",
      showPerpendicular: true,
      showFoot: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: DistanciaPuntoPlano3DConfig,
    key: string,
    value: string,
  ): DistanciaPuntoPlano3DConfig {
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

  validateError(config: DistanciaPuntoPlano3DConfig): string | null {
    const p = parseVector3Tuple(config.point);
    const pp = parseVector3Tuple(config.planePoint);
    const pn = parseVector3Tuple(config.planeNormal);
    if (!p || !pp) {
      return "Escribe 3 coordenadas separadas por comas para el punto P y el punto P₀ del plano.";
    }
    if (!pn || (pn[0] === 0 && pn[1] === 0 && pn[2] === 0)) {
      return "El vector normal del plano debe tener 3 componentes y no puede ser nulo (0, 0, 0).";
    }
    return null;
  }

  protected serializeBody(config: DistanciaPuntoPlano3DConfig): string {
    const p = parseVector3Tuple(config.point) ?? [3, 4, 5];
    const pp = parseVector3Tuple(config.planePoint) ?? [0, 0, 0];
    const pn = parseVector3Tuple(config.planeNormal) ?? [1, 2, 2];
    return [
      "```pointplanedistance",
      `point: [${p.join(", ")}]`,
      `plane: { point: [${pp.join(", ")}], normal: [${pn.join(", ")}] }`,
      `colorPoint: ${JSON.stringify(config.colorPoint)}`,
      `colorPlane: ${JSON.stringify(config.colorPlane)}`,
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
          { value: "exterior", label: "Punto exterior general a un plano oblicuo" },
          { value: "verticalPlane", label: "Distancia a un plano vertical x = 1" },
          { value: "onPlane", label: "Punto contenido en el plano (d = 0)" },
        ],
      },
      { kind: "text", key: "point", label: "Punto P (x, y, z)", placeholder: "3, 4, 5" },
      { kind: "text", key: "planePoint", label: "Plano Π · Punto P₀ (x, y, z)", placeholder: "0, 0, 0" },
      { kind: "text", key: "planeNormal", label: "Plano Π · Normal n (nx, ny, nz)", placeholder: "1, 2, 2" },
      { kind: "color", key: "colorPoint", label: "Color del punto P" },
      { kind: "color", key: "colorPlane", label: "Color del plano Π" },
      { kind: "checkbox", key: "showPerpendicular", label: "Mostrar segmento perpendicular PH" },
      { kind: "checkbox", key: "showFoot", label: "Mostrar pie de la perpendicular H" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar procedimiento matemático paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const distanciaPuntoPlano3DModule = new DistanciaPuntoPlano3DModule();
