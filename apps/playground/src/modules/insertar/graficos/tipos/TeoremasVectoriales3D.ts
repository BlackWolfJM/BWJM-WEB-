import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface TeoremasVectoriales3DConfig {
  preset: string;
  theorem: "stokes" | "gauss";
  shape: "hemisphere" | "paraboloid" | "sphere" | "box" | "cylinder";
  radius: string;
  height: string;
  fieldP: string;
  fieldQ: string;
  fieldR: string;
  color: string;
  showField: boolean;
  showNormals: boolean;
  showBoundary: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<TeoremasVectoriales3DConfig>>> = {
  stokesHemisphere: {
    theorem: "stokes",
    shape: "hemisphere",
    radius: "2",
    height: "2",
    fieldP: "-y",
    fieldQ: "x",
    fieldR: "z",
  },
  stokesParaboloid: {
    theorem: "stokes",
    shape: "paraboloid",
    radius: "2",
    height: "2.5",
    fieldP: "-y + z",
    fieldQ: "x",
    fieldR: "x^2",
  },
  gaussSphere: {
    theorem: "gauss",
    shape: "sphere",
    radius: "2",
    height: "2",
    fieldP: "x",
    fieldQ: "y",
    fieldR: "z",
  },
  gaussBox: {
    theorem: "gauss",
    shape: "box",
    radius: "1.5",
    height: "3",
    fieldP: "x^2",
    fieldQ: "y",
    fieldR: "2*z",
  },
  gaussCylinder: {
    theorem: "gauss",
    shape: "cylinder",
    radius: "1.8",
    height: "3",
    fieldP: "x",
    fieldQ: "y",
    fieldR: "z^2",
  },
};

export class TeoremasVectoriales3DModule extends BaseGraphModule<TeoremasVectoriales3DConfig> {
  readonly id = "vectortheorem3d";
  readonly label = "Teoremas de Stokes y Gauss";
  readonly iconKind = "vectortheorem3d" as const;

  defaultConfig(): TeoremasVectoriales3DConfig {
    return {
      preset: "stokesHemisphere",
      theorem: "stokes",
      shape: "hemisphere",
      radius: "2",
      height: "2",
      fieldP: "-y",
      fieldQ: "x",
      fieldR: "z",
      color: "#0284c7",
      showField: true,
      showNormals: true,
      showBoundary: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: TeoremasVectoriales3DConfig,
    key: string,
    value: string,
  ): TeoremasVectoriales3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (key === "theorem") {
      const nextTheorem = value === "gauss" ? "gauss" : "stokes";
      const validShapes =
        nextTheorem === "gauss" ? ["sphere", "box", "cylinder"] : ["hemisphere", "paraboloid"];
      const nextShape = validShapes.includes(config.shape)
        ? config.shape
        : nextTheorem === "gauss"
          ? "sphere"
          : "hemisphere";
      return { ...config, theorem: nextTheorem, shape: nextShape };
    }
    if (
      key === "showField" ||
      key === "showNormals" ||
      key === "showBoundary" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: TeoremasVectoriales3DConfig): string | null {
    if (!config.fieldP.trim() || !config.fieldQ.trim() || !config.fieldR.trim()) {
      return "Ingresa las tres componentes del campo vectorial F = (P, Q, R).";
    }
    const r = Number(config.radius);
    const h = Number(config.height);
    if (!Number.isFinite(r) || r <= 0 || !Number.isFinite(h) || h <= 0) {
      return "El radio R y la altura H deben ser números positivos.";
    }
    return null;
  }

  protected serializeBody(config: TeoremasVectoriales3DConfig): string {
    return [
      "```vectortheorem3d",
      `theorem: ${config.theorem}`,
      `shape: ${config.shape}`,
      `radius: ${Number(config.radius)}`,
      `height: ${Number(config.height)}`,
      `field: [${JSON.stringify(config.fieldP.trim())}, ${JSON.stringify(config.fieldQ.trim())}, ${JSON.stringify(config.fieldR.trim())}]`,
      `showField: ${String(config.showField)}`,
      `showNormals: ${String(config.showNormals)}`,
      `showBoundary: ${String(config.showBoundary)}`,
      `showSteps: ${String(config.showSteps)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      `color: ${JSON.stringify(config.color)}`,
      "```",
    ].join("\n");
  }

  getFields(config: TeoremasVectoriales3DConfig): readonly GraphFieldSpec[] {
    const isGauss = config.theorem === "gauss";
    const shapeOptions = isGauss
      ? [
          { value: "sphere", label: "Esfera cerrada" },
          { value: "box", label: "Caja cerrada" },
          { value: "cylinder", label: "Cilindro cerrado con tapas" },
        ]
      : [
          { value: "hemisphere", label: "Hemisferio superior" },
          { value: "paraboloid", label: "Paraboloide abierto" },
        ];
    const needsHeight = config.shape === "paraboloid" || config.shape === "box" || config.shape === "cylinder";

    return [
      {
        kind: "select",
        key: "preset",
        label: "Teorema y sólido / superficie",
        fullWidth: true,
        options: [
          { value: "stokesHemisphere", label: "Stokes: Hemisferio R=2 con F = (-y, x, z)" },
          { value: "stokesParaboloid", label: "Stokes: Paraboloide con F = (-y+z, x, x²)" },
          { value: "gaussSphere", label: "Gauss (Divergencia): Esfera R=2 con F = (x, y, z)" },
          { value: "gaussBox", label: "Gauss (Divergencia): Caja cerrada con F = (x², y, 2z)" },
          { value: "gaussCylinder", label: "Gauss (Divergencia): Cilindro cerrado con tapas" },
        ],
      },
      {
        kind: "select",
        key: "theorem",
        label: "Teorema",
        options: [
          { value: "stokes", label: "Teorema de Stokes (∮ F·dr = ∬ rot F · n dS)" },
          { value: "gauss", label: "Teorema de Gauss (∯ F·n dS = ∭ div F dV)" },
        ],
      },
      {
        kind: "select",
        key: "shape",
        label: "Geometría",
        options: shapeOptions,
      },
      { kind: "number", key: "radius", label: "Radio / semiancho R", min: 0.25, max: 20, step: "0.25" },
      ...(needsHeight
        ? [{ kind: "number" as const, key: "height", label: "Altura H", min: 0.25, max: 20, step: "0.25" }]
        : []),
      { kind: "text", key: "fieldP", label: "P(x, y, z)" },
      { kind: "text", key: "fieldQ", label: "Q(x, y, z)" },
      { kind: "text", key: "fieldR", label: "R(x, y, z)" },
      { kind: "color", key: "color", label: "Color de la superficie" },
      { kind: "checkbox", key: "showNormals", label: "Mostrar normales exteriores n" },
      { kind: "checkbox", key: "showField", label: "Mostrar flechas del campo F" },
      ...(!isGauss
        ? [{ kind: "checkbox" as const, key: "showBoundary", label: "Mostrar curva frontera ∂S" }]
        : []),
      { kind: "checkbox", key: "showSteps", label: "Mostrar pasos didácticos" },
    ];
  }
}

export const teoremasVectoriales3DModule = new TeoremasVectoriales3DModule();
