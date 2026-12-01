import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export type Vector2DModeOption =
  | "components"
  | "sum"
  | "difference"
  | "scale"
  | "displacement"
  | "combination"
  | "compare"
  | "translate"
  | "coordinates"
  | "classify"
  | "properties"
  | "simple";

export interface Vectores2DConfig {
  mode: Vector2DModeOption;
  originX: string;
  originY: string;
  uX: string;
  uY: string;
  vX: string;
  vY: string;
  wX: string;
  wY: string;
  factor: string;
  secondFactor: string;
  label: string;
  color: string;
  showSteps: boolean;
  showInfo?: boolean;
}

export const VECTOR_STUDY_MODE_OPTIONS: ReadonlyArray<{
  value: Vector2DModeOption;
  label: string;
}> = [
  { value: "components", label: "Componentes canónicas y magnitud" },
  { value: "sum", label: "Suma de vectores (u + v, paralelogramo)" },
  { value: "difference", label: "Resta de vectores (u − v)" },
  { value: "scale", label: "Multiplicación por escalar (k·u)" },
  { value: "displacement", label: "Vector entre dos puntos (AB = B − A)" },
  { value: "combination", label: "Combinación lineal y colinealidad (k·u + m·v)" },
  { value: "compare", label: "Igualdad y comparación (u vs. v)" },
  { value: "translate", label: "Traslación al origen (vector libre vs. ligado)" },
  { value: "coordinates", label: "Coordenadas, norma y ubicación" },
  { value: "classify", label: "Clasificación (nulo, unitario, general)" },
  { value: "properties", label: "Propiedades algebraicas (u, v, w)" },
  { value: "simple", label: "Vector simple (solo flecha)" },
];

function requiresSecondVector(mode: Vector2DModeOption): boolean {
  return (
    mode === "sum" ||
    mode === "difference" ||
    mode === "displacement" ||
    mode === "combination" ||
    mode === "compare" ||
    mode === "properties"
  );
}

function requiresPrimaryScalar(mode: Vector2DModeOption): boolean {
  return mode === "scale" || mode === "combination" || mode === "properties";
}

function isFiniteCoord(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const val = Number(trimmed);
  return Number.isFinite(val) && Math.abs(val) <= 1e6;
}

export class Vectores2DModule extends BaseGraphModule<Vectores2DConfig> {
  readonly id = "vector2d";
  readonly label = "Vectores 2D";
  readonly iconKind = "vector2d" as const;

  defaultConfig(): Vectores2DConfig {
    return {
      mode: "sum",
      originX: "0",
      originY: "0",
      uX: "3",
      uY: "2",
      vX: "-1",
      vY: "3",
      wX: "2",
      wY: "-1",
      factor: "2",
      secondFactor: "-1",
      label: "u",
      color: "#0284c7",
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: Vectores2DConfig,
    key: string,
    value: string,
  ): Vectores2DConfig {
    if (key === "showSteps" || key === "showInfo") {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: Vectores2DConfig): string | null {
    if (!isFiniteCoord(config.originX) || !isFiniteCoord(config.originY)) {
      return "Escribe coordenadas numéricas válidas para el punto de origen (x₀, y₀).";
    }
    if (!isFiniteCoord(config.uX) || !isFiniteCoord(config.uY)) {
      return config.mode === "displacement"
        ? "Escribe coordenadas numéricas válidas para el punto inicial A (Aₓ, Aᵧ)."
        : "Escribe componentes numéricas válidas para el vector u (uₓ, uᵧ).";
    }
    if (requiresSecondVector(config.mode)) {
      if (!isFiniteCoord(config.vX) || !isFiniteCoord(config.vY)) {
        return config.mode === "displacement"
          ? "Escribe coordenadas numéricas válidas para el punto final B (Bₓ, Bᵧ)."
          : "Escribe componentes numéricas válidas para el segundo vector v (vₓ, vᵧ).";
      }
    }
    if (config.mode === "properties") {
      if (!isFiniteCoord(config.wX) || !isFiniteCoord(config.wY)) {
        return "Escribe componentes numéricas válidas para el tercer vector w (wₓ, wᵧ).";
      }
    }
    if (requiresPrimaryScalar(config.mode) && !isFiniteCoord(config.factor)) {
      return "Escribe un valor numérico válido para el escalar k.";
    }
    if (config.mode === "combination" && !isFiniteCoord(config.secondFactor)) {
      return "Escribe un valor numérico válido para el segundo escalar m.";
    }
    return null;
  }

  protected serializeBody(config: Vectores2DConfig): string {
    const isDisplacement = config.mode === "displacement";
    const ux = Number(config.uX);
    const uy = Number(config.uY);
    const ox = isDisplacement ? ux : Number(config.originX);
    const oy = isDisplacement ? uy : Number(config.originY);
    const lines: string[] = [
      "```vector2d",
      `origin: [${ox}, ${oy}]`,
      `vector: [${ux}, ${uy}]`,
    ];

    if (config.mode !== "simple") {
      lines.push(`mode: ${JSON.stringify(config.mode)}`);
    }

    if (requiresSecondVector(config.mode)) {
      const vx = Number(config.vX);
      const vy = Number(config.vY);
      lines.push(`other: [${vx}, ${vy}]`);
    }

    if (config.mode === "properties") {
      const wx = Number(config.wX);
      const wy = Number(config.wY);
      lines.push(`third: [${wx}, ${wy}]`);
    }

    if (requiresPrimaryScalar(config.mode)) {
      lines.push(`factor: ${Number(config.factor)}`);
    }

    if (config.mode === "combination") {
      lines.push(`secondFactor: ${Number(config.secondFactor)}`);
    }

    if (config.label.trim()) {
      lines.push(`label: ${JSON.stringify(config.label.trim())}`);
    }

    lines.push(`color: ${JSON.stringify(config.color)}`);

    if (config.mode !== "simple") {
      lines.push(`showSteps: ${String(config.showSteps)}`);
    }
    if (config.showInfo === false) {
      lines.push("showInfo: false");
    }

    lines.push("```");
    return lines.join("\n");
  }

  getFields(config: Vectores2DConfig): readonly GraphFieldSpec[] {
    const isDisplacement = config.mode === "displacement";
    const fields: GraphFieldSpec[] = [
      {
        kind: "select",
        key: "mode",
        label: "Modo de operación / estudio vectorial 2D",
        fullWidth: true,
        options: VECTOR_STUDY_MODE_OPTIONS,
      },
      {
        kind: "number",
        key: "uX",
        label: isDisplacement ? "Punto A (x)" : "Vector u (uₓ)",
        step: "0.5",
      },
      {
        kind: "number",
        key: "uY",
        label: isDisplacement ? "Punto A (y)" : "Vector u (uᵧ)",
        step: "0.5",
      },
    ];

    if (requiresSecondVector(config.mode)) {
      fields.push(
        {
          kind: "number",
          key: "vX",
          label: isDisplacement ? "Punto B (x)" : "Vector v (vₓ)",
          step: "0.5",
        },
        {
          kind: "number",
          key: "vY",
          label: isDisplacement ? "Punto B (y)" : "Vector v (vᵧ)",
          step: "0.5",
        },
      );
    }

    if (config.mode === "properties") {
      fields.push(
        {
          kind: "number",
          key: "wX",
          label: "Vector w (wₓ)",
          step: "0.5",
        },
        {
          kind: "number",
          key: "wY",
          label: "Vector w (wᵧ)",
          step: "0.5",
        },
      );
    }

    if (requiresPrimaryScalar(config.mode)) {
      fields.push({
        kind: "number",
        key: "factor",
        label: "Escalar k",
        step: "0.5",
      });
    }

    if (config.mode === "combination") {
      fields.push({
        kind: "number",
        key: "secondFactor",
        label: "Escalar m",
        step: "0.5",
      });
    }

    if (!isDisplacement) {
      fields.push(
        {
          kind: "number",
          key: "originX",
          label: "Origen x₀",
          step: "0.5",
        },
        {
          kind: "number",
          key: "originY",
          label: "Origen y₀",
          step: "0.5",
        },
      );
    }

    fields.push(
      {
        kind: "text",
        key: "label",
        label: "Etiqueta del vector",
        placeholder: "Ej. u, F, v₁",
      },
      {
        kind: "color",
        key: "color",
        label: "Color principal",
      },
    );

    if (config.mode !== "simple") {
      fields.push({
        kind: "checkbox",
        key: "showSteps",
        label: "Mostrar procedimiento matemático paso a paso",
      });
    }
    fields.push({
      kind: "checkbox",
      key: "showInfo",
      label: "Mostrar cuadro de datos matemáticos",
    });

    return fields;
  }
}

export const vectores2DModule = new Vectores2DModule();
