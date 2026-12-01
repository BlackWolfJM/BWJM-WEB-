import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export interface Coordenadas3DConfig {
  system: "cylindrical" | "spherical";
  point: string;
  color: string;
  showSurfaces: boolean;
  showBasis: boolean;
  showProjections: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

export class Coordenadas3DModule extends BaseGraphModule<Coordenadas3DConfig> {
  readonly id = "coord3d";
  readonly label = "Cilíndricas y esféricas 3D";
  readonly iconKind = "coord3d" as const;

  defaultConfig(): Coordenadas3DConfig {
    return {
      system: "cylindrical",
      point: "2, 2, 3",
      color: "#0284c7",
      showSurfaces: true,
      showBasis: true,
      showProjections: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: Coordenadas3DConfig,
    key: string,
    value: string,
  ): Coordenadas3DConfig {
    if (
      key === "showSurfaces" ||
      key === "showBasis" ||
      key === "showProjections" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: Coordenadas3DConfig): string | null {
    if (!parseVector3Tuple(config.point)) {
      return "Escribe el punto P en coordenadas cartesianas separadas por comas: x, y, z.";
    }
    return null;
  }

  protected serializeBody(config: Coordenadas3DConfig): string {
    const pt = parseVector3Tuple(config.point) ?? [2, 2, 3];
    return [
      "```coord3d",
      `system: ${JSON.stringify(config.system)}`,
      `point: [${pt.join(", ")}]`,
      `showSurfaces: ${String(config.showSurfaces)}`,
      `showBasis: ${String(config.showBasis)}`,
      `showProjections: ${String(config.showProjections)}`,
      `showSteps: ${String(config.showSteps)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      `color: ${JSON.stringify(config.color)}`,
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      {
        kind: "select",
        key: "system",
        label: "Sistema coordenado 3D",
        fullWidth: true,
        options: [
          { value: "cylindrical", label: "Coordenadas cilíndricas (r, θ, z) — Cilindro + semiplano" },
          { value: "spherical", label: "Coordenadas esféricas (ρ, θ, φ) — Esfera + cono" },
        ],
      },
      { kind: "text", key: "point", label: "Punto P(x, y, z)", placeholder: "2, 2, 3", fullWidth: true },
      { kind: "color", key: "color", label: "Color del punto P" },
      { kind: "checkbox", key: "showSurfaces", label: "Mostrar superficies de coordenada constante" },
      { kind: "checkbox", key: "showBasis", label: "Mostrar tríada de vectores unitarios locales" },
      { kind: "checkbox", key: "showProjections", label: "Mostrar radio polar r y proyecciones" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar conversión paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const coordenadas3DModule = new Coordenadas3DModule();
