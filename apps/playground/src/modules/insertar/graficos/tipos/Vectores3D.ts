import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import {
  VECTOR_STUDY_MODE_OPTIONS,
  type Vector2DModeOption,
} from "./Vectores2D.js";

export type Vector3DModeOption = Vector2DModeOption;

export interface Vectores3DConfig {
  mode: Vector3DModeOption;
  origin: string;
  u: string;
  v: string;
  w: string;
  factor: string;
  secondFactor: string;
  label: string;
  color: string;
  showSteps: boolean;
  showInfo?: boolean;
}

function requiresSecondVector(mode: Vector3DModeOption): boolean {
  return (
    mode === "sum" ||
    mode === "difference" ||
    mode === "displacement" ||
    mode === "combination" ||
    mode === "compare" ||
    mode === "properties"
  );
}

function requiresPrimaryScalar(mode: Vector3DModeOption): boolean {
  return mode === "scale" || mode === "combination" || mode === "properties";
}

export function parseVector3Tuple(text: string): [number, number, number] | null {
  const cleaned = text.trim().replace(/^\[|\]$/g, "").trim();
  if (!cleaned) return null;
  const parts = cleaned.includes(",")
    ? cleaned.split(",")
    : cleaned.split(/\s+/);
  if (parts.length !== 3) return null;
  const nums = parts.map((part) => {
    const s = part.trim();
    return s ? Number(s) : Number.NaN;
  });
  if (nums.some((n) => !Number.isFinite(n) || Math.abs(n) > 1e6)) {
    return null;
  }
  return [nums[0], nums[1], nums[2]];
}

function isFiniteScalar(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  const val = Number(trimmed);
  return Number.isFinite(val) && Math.abs(val) <= 1e6;
}

export class Vectores3DModule extends BaseGraphModule<Vectores3DConfig> {
  readonly id = "vector3d";
  readonly label = "Vectores 3D";
  readonly iconKind = "vector3d" as const;

  defaultConfig(): Vectores3DConfig {
    return {
      mode: "sum",
      origin: "0, 0, 0",
      u: "3, 2, 4",
      v: "-1, 3, 2",
      w: "2, -1, 3",
      factor: "2",
      secondFactor: "-1",
      label: "u",
      color: "#0284c7",
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: Vectores3DConfig,
    key: string,
    value: string,
  ): Vectores3DConfig {
    if (key === "showSteps" || key === "showInfo") {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: Vectores3DConfig): string | null {
    if (!parseVector3Tuple(config.origin)) {
      return "Escribe 3 coordenadas separadas por comas para el origen (ej. 0, 0, 0).";
    }
    if (!parseVector3Tuple(config.u)) {
      return config.mode === "displacement"
        ? "Escribe 3 coordenadas separadas por comas para el punto inicial A (ej. 1, 2, 0)."
        : "Escribe 3 componentes separadas por comas para el vector u (ej. 3, 2, 4).";
    }
    if (requiresSecondVector(config.mode) && !parseVector3Tuple(config.v)) {
      return config.mode === "displacement"
        ? "Escribe 3 coordenadas separadas por comas para el punto final B (ej. 4, 5, 3)."
        : "Escribe 3 componentes separadas por comas para el segundo vector v (ej. -1, 3, 2).";
    }
    if (config.mode === "properties" && !parseVector3Tuple(config.w)) {
      return "Escribe 3 componentes separadas por comas para el tercer vector w (ej. 2, -1, 3).";
    }
    if (requiresPrimaryScalar(config.mode) && !isFiniteScalar(config.factor)) {
      return "Escribe un valor numérico válido para el escalar k.";
    }
    if (config.mode === "combination" && !isFiniteScalar(config.secondFactor)) {
      return "Escribe un valor numérico válido para el segundo escalar m.";
    }
    return null;
  }

  protected serializeBody(config: Vectores3DConfig): string {
    const isDisplacement = config.mode === "displacement";
    const u = parseVector3Tuple(config.u) ?? [3, 2, 4];
    const origin = isDisplacement
      ? u
      : (parseVector3Tuple(config.origin) ?? [0, 0, 0]);
    const lines: string[] = [
      "```vector3d",
      `origin: [${origin.join(", ")}]`,
      `vector: [${u.join(", ")}]`,
    ];

    if (config.mode !== "simple") {
      lines.push(`mode: ${JSON.stringify(config.mode)}`);
    }

    if (requiresSecondVector(config.mode)) {
      const v = parseVector3Tuple(config.v) ?? [-1, 3, 2];
      lines.push(`other: [${v.join(", ")}]`);
    }

    if (config.mode === "properties") {
      const w = parseVector3Tuple(config.w) ?? [2, -1, 3];
      lines.push(`third: [${w.join(", ")}]`);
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

  getFields(config: Vectores3DConfig): readonly GraphFieldSpec[] {
    const isDisplacement = config.mode === "displacement";
    const fields: GraphFieldSpec[] = [
      {
        kind: "select",
        key: "mode",
        label: "Modo de operación / estudio vectorial 3D",
        fullWidth: true,
        options: VECTOR_STUDY_MODE_OPTIONS,
      },
      {
        kind: "text",
        key: "u",
        label: isDisplacement
          ? "Punto inicial A (x, y, z)"
          : "Vector u (uₓ, uᵧ, u_z)",
        placeholder: "Ej. 3, 2, 4",
      },
    ];

    if (requiresSecondVector(config.mode)) {
      fields.push({
        kind: "text",
        key: "v",
        label: isDisplacement
          ? "Punto final B (x, y, z)"
          : "Vector v (vₓ, vᵧ, v_z)",
        placeholder: "Ej. -1, 3, 2",
      });
    }

    if (config.mode === "properties") {
      fields.push({
        kind: "text",
        key: "w",
        label: "Vector w (wₓ, wᵧ, w_z)",
        placeholder: "Ej. 2, -1, 3",
      });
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
      fields.push({
        kind: "text",
        key: "origin",
        label: "Origen (x₀, y₀, z₀)",
        placeholder: "Ej. 0, 0, 0",
      });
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

export const vectores3DModule = new Vectores3DModule();
