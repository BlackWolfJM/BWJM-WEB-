import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export interface ProductoVectorialConfig {
  u: string;
  v: string;
  color: string;
  showSteps: boolean;
  showDeterminant: boolean;
  showInfo?: boolean;
}

export class ProductoVectorialModule extends BaseGraphModule<ProductoVectorialConfig> {
  readonly id = "crossproduct";
  readonly label = "Producto vectorial";
  readonly iconKind = "crossproduct" as const;

  defaultConfig(): ProductoVectorialConfig {
    return {
      u: "1, 0, 0",
      v: "0, 1, 0",
      color: "#0284c7",
      showSteps: true,
      showDeterminant: false,
      showInfo: true,
    };
  }

  override updateField(
    config: ProductoVectorialConfig,
    key: string,
    value: string,
  ): ProductoVectorialConfig {
    if (key === "showSteps" || key === "showDeterminant" || key === "showInfo") {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: ProductoVectorialConfig): string | null {
    if (!parseVector3Tuple(config.u)) {
      return "Escribe 3 componentes separadas por comas para el vector u (ej. 1, 0, 0).";
    }
    if (!parseVector3Tuple(config.v)) {
      return "Escribe 3 componentes separadas por comas para el vector v (ej. 0, 1, 0).";
    }
    return null;
  }

  protected serializeBody(config: ProductoVectorialConfig): string {
    const u = parseVector3Tuple(config.u) ?? [1, 0, 0];
    const v = parseVector3Tuple(config.v) ?? [0, 1, 0];
    const lines = [
      "```crossproduct",
      `u: [${u.join(", ")}]`,
      `v: [${v.join(", ")}]`,
      "colorU: " + JSON.stringify(config.color),
      "showSteps: " + String(config.showSteps),
    ];
    if (config.showDeterminant) {
      lines.push("showDeterminant: true");
    }
    if (config.showInfo === false) {
      lines.push("showInfo: false");
    }
    lines.push("```");
    return lines.join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      {
        kind: "text",
        key: "u",
        label: "Vector u (uₓ, uᵧ, u_z)",
        placeholder: "Ej. 1, 0, 0",
      },
      {
        kind: "text",
        key: "v",
        label: "Vector v (vₓ, vᵧ, v_z)",
        placeholder: "Ej. 0, 1, 0",
      },
      { kind: "color", key: "color", label: "Color del vector u" },
      {
        kind: "checkbox",
        key: "showSteps",
        label: "Mostrar procedimiento matemático paso a paso",
      },
      {
        kind: "checkbox",
        key: "showDeterminant",
        label: "Mostrar matriz de determinante simbólico (i, j, k)",
      },
      {
        kind: "checkbox",
        key: "showInfo",
        label: "Mostrar cuadro de datos matemáticos",
      },
      {
        kind: "note",
        text: "Después de insertar, abre Personalizar gráfica para mover los vectores y cambiar las capas.",
      },
    ];
  }
}

export const productoVectorialModule = new ProductoVectorialModule();
