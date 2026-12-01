import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface PuntosCoordenadosConfig {
  dimension: "3d" | "2d";
  x: string;
  y: string;
  z: string;
  pointLabel: string;
  color: string;
  showProjections: boolean;
  showInfo?: boolean;
}

export class PuntosCoordenadosModule extends BaseGraphModule<PuntosCoordenadosConfig> {
  readonly id = "point3d";
  readonly label = "Puntos 2D / 3D";
  readonly iconKind = "point3d" as const;

  defaultConfig(): PuntosCoordenadosConfig {
    return {
      dimension: "3d",
      x: "3",
      y: "4",
      z: "5",
      pointLabel: "P",
      color: "#0284c7",
      showProjections: true,
      showInfo: true,
    };
  }

  override updateField(
    config: PuntosCoordenadosConfig,
    key: string,
    value: string,
  ): PuntosCoordenadosConfig {
    if (key === "dimension" && (value === "2d" || value === "3d")) {
      return { ...config, dimension: value };
    }
    if (key === "showProjections" || key === "showInfo") {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: PuntosCoordenadosConfig): string | null {
    const x = Number(config.x);
    const y = Number(config.y);
    const z = Number(config.z);
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      return "Las coordenadas X e Y deben ser números reales finitos.";
    }
    if (config.dimension === "3d" && !Number.isFinite(z)) {
      return "La coordenada Z debe ser un número real finito.";
    }
    return null;
  }

  protected serializeBody(config: PuntosCoordenadosConfig): string {
    const x = Number(config.x);
    const y = Number(config.y);
    const z = Number(config.z);
    const lbl = config.pointLabel.trim() || "P";
    if (config.dimension === "2d") {
      return [
        "```point2d",
        `x: ${x}`,
        `y: ${y}`,
        `label: ${JSON.stringify(lbl)}`,
        `showProjections: ${String(config.showProjections)}`,
        ...(config.showInfo === false ? ["showInfo: false"] : []),
        `color: ${JSON.stringify(config.color)}`,
        "```",
      ].join("\n");
    }
    return [
      "```point3d",
      `x: ${x}`,
      `y: ${y}`,
      `z: ${z}`,
      `label: ${JSON.stringify(lbl)}`,
      `showProjections: ${String(config.showProjections)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      `color: ${JSON.stringify(config.color)}`,
      "```",
    ].join("\n");
  }

  getFields(config?: PuntosCoordenadosConfig): readonly GraphFieldSpec[] {
    const is3D = (config?.dimension ?? "3d") === "3d";
    return [
      {
        kind: "select",
        key: "dimension",
        label: "Espacio coordenado",
        fullWidth: true,
        options: [
          { value: "3d", label: "Punto en el espacio 3D — P(x, y, z)" },
          { value: "2d", label: "Punto en el plano 2D — P(x, y)" },
        ],
      },
      { kind: "number", key: "x", label: "Coordenada X", step: "0.5" },
      { kind: "number", key: "y", label: "Coordenada Y", step: "0.5" },
      ...(is3D ? [{ kind: "number" as const, key: "z", label: "Coordenada Z", step: "0.5" }] : []),
      { kind: "text", key: "pointLabel", label: "Etiqueta del punto", placeholder: "P" },
      { kind: "color", key: "color", label: "Color del punto" },
      { kind: "checkbox", key: "showProjections", label: "Mostrar proyecciones ortogonales a los ejes" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const puntosCoordenadosModule = new PuntosCoordenadosModule();
