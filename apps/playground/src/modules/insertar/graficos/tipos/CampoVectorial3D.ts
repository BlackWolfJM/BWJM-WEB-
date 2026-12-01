import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface CampoVectorial3DConfig {
  preset: string;
  fx: string;
  fy: string;
  fz: string;
  xMin: string;
  xMax: string;
  yMin: string;
  yMax: string;
  zMin: string;
  zMax: string;
  density: string;
  color: string;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<CampoVectorial3DConfig>>> = {
  helical: {
    fx: "-y",
    fy: "x",
    fz: "1",
  },
  radial: {
    fx: "x",
    fy: "y",
    fz: "z",
  },
  dipole: {
    fx: "-x",
    fy: "-y",
    fz: "2*z",
  },
};

export class CampoVectorial3DModule extends BaseGraphModule<CampoVectorial3DConfig> {
  readonly id = "field";
  readonly label = "Campo vectorial 3D";
  readonly iconKind = "field" as const;

  defaultConfig(): CampoVectorial3DConfig {
    return {
      preset: "helical",
      fx: "-y",
      fy: "x",
      fz: "1",
      xMin: "-3",
      xMax: "3",
      yMin: "-3",
      yMax: "3",
      zMin: "-3",
      zMax: "3",
      density: "5",
      color: "#0284c7",
      showInfo: true,
    };
  }

  override updateField(
    config: CampoVectorial3DConfig,
    key: string,
    value: string,
  ): CampoVectorial3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (key === "showInfo") {
      return { ...config, showInfo: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: CampoVectorial3DConfig): string | null {
    if (!config.fx.trim() || !config.fy.trim() || !config.fz.trim()) {
      return "Ingresa las tres componentes escalares P(x,y,z), Q(x,y,z) y R(x,y,z).";
    }
    const x0 = Number(config.xMin);
    const x1 = Number(config.xMax);
    const y0 = Number(config.yMin);
    const y1 = Number(config.yMax);
    const z0 = Number(config.zMin);
    const z1 = Number(config.zMax);
    const d = Number(config.density);
    if (![x0, x1, y0, y1, z0, z1, d].every(Number.isFinite) || x0 >= x1 || y0 >= y1 || z0 >= z1) {
      return "Los dominios X, Y y Z deben tener mínimo estrictamente menor que máximo.";
    }
    if (!Number.isInteger(d) || d < 2 || d > 15) {
      return "La densidad 3D por eje debe ser un entero entre 2 y 15.";
    }
    return null;
  }

  protected serializeBody(config: CampoVectorial3DConfig): string {
    return [
      "```field",
      "dimensions: 3",
      `components: [${JSON.stringify(config.fx.trim())}, ${JSON.stringify(config.fy.trim())}, ${JSON.stringify(config.fz.trim())}]`,
      `xDomain: [${Number(config.xMin)}, ${Number(config.xMax)}]`,
      `yDomain: [${Number(config.yMin)}, ${Number(config.yMax)}]`,
      `zDomain: [${Number(config.zMin)}, ${Number(config.zMax)}]`,
      `density: ${Math.round(Number(config.density))}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      `color: ${JSON.stringify(config.color)}`,
      "```",
    ].join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      {
        kind: "select",
        key: "preset",
        label: "Campo 3D de ejemplo",
        fullWidth: true,
        options: [
          { value: "helical", label: "Vórtice helicoidal F = (-y, x, 1)" },
          { value: "radial", label: "Fuente radial divergente F = (x, y, z)" },
          { value: "dipole", label: "Campo cuadrupolar solenoidal F = (-x, -y, 2z)" },
        ],
      },
      { kind: "text", key: "fx", label: "Componente P(x, y, z)", placeholder: "-y" },
      { kind: "text", key: "fy", label: "Componente Q(x, y, z)", placeholder: "x" },
      { kind: "text", key: "fz", label: "Componente R(x, y, z)", placeholder: "1" },
      { kind: "number", key: "density", label: "Densidad por eje (2–15)", min: 2, max: 15, step: "1" },
      { kind: "number", key: "xMin", label: "X mínimo" },
      { kind: "number", key: "xMax", label: "X máximo" },
      { kind: "number", key: "yMin", label: "Y mínimo" },
      { kind: "number", key: "yMax", label: "Y máximo" },
      { kind: "number", key: "zMin", label: "Z mínimo" },
      { kind: "number", key: "zMax", label: "Z máximo" },
      { kind: "color", key: "color", label: "Color de los vectores" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const campoVectorial3DModule = new CampoVectorial3DModule();
