import type { QuadricPreset } from "@mathmd/ast";
import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";
import { parseVector3Tuple } from "./Vectores3D.js";

export interface Cuadricas3DConfig {
  preset: QuadricPreset;
  a: string;
  b: string;
  c: string;
  center: string;
  traceAxis: "x" | "y" | "z";
  traceValue: string;
  color: string;
  showTracePlane: boolean;
  showTraceCurve: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

export class Cuadricas3DModule extends BaseGraphModule<Cuadricas3DConfig> {
  readonly id = "quadric3d";
  readonly label = "Superficies cuádricas 3D";
  readonly iconKind = "quadric3d" as const;

  defaultConfig(): Cuadricas3DConfig {
    return {
      preset: "ellipsoid",
      a: "2",
      b: "1.5",
      c: "1.2",
      center: "0, 0, 0",
      traceAxis: "z",
      traceValue: "0.5",
      color: "#6366f1",
      showTracePlane: true,
      showTraceCurve: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: Cuadricas3DConfig,
    key: string,
    value: string,
  ): Cuadricas3DConfig {
    if (
      key === "showTracePlane" ||
      key === "showTraceCurve" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: Cuadricas3DConfig): string | null {
    const a = Number(config.a);
    const b = Number(config.b);
    const c = Number(config.c);
    const k = Number(config.traceValue);
    if (![a, b, c].every((v) => Number.isFinite(v) && v > 0)) {
      return "Los semiejes a, b y c deben ser números positivos mayores que cero.";
    }
    if (!Number.isFinite(k)) {
      return "El valor del plano de traza k debe ser un número finito.";
    }
    if (!parseVector3Tuple(config.center)) {
      return "El centro debe tener 3 coordenadas separadas por comas, por ejemplo: 0, 0, 0.";
    }
    return null;
  }

  protected serializeBody(config: Cuadricas3DConfig): string {
    const ctr = parseVector3Tuple(config.center) ?? [0, 0, 0];
    return [
      "```quadric3d",
      `preset: ${JSON.stringify(config.preset)}`,
      `a: ${Number(config.a)}`,
      `b: ${Number(config.b)}`,
      `c: ${Number(config.c)}`,
      `center: [${ctr.join(", ")}]`,
      `traceAxis: ${JSON.stringify(config.traceAxis)}`,
      `traceValue: ${Number(config.traceValue)}`,
      `showTracePlane: ${String(config.showTracePlane)}`,
      `showTraceCurve: ${String(config.showTraceCurve)}`,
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
        key: "preset",
        label: "Superficie cuádrica",
        fullWidth: true,
        options: [
          { value: "ellipsoid", label: "Elipsoide / Esfera (x²/a² + y²/b² + z²/c² = 1)" },
          { value: "hyperboloid-one", label: "Hiperboloide de una hoja (x²/a² + y²/b² - z²/c² = 1)" },
          { value: "hyperboloid-two", label: "Hiperboloide de dos hojas (z²/c² - x²/a² - y²/b² = 1)" },
          { value: "elliptic-cone", label: "Cono elíptico (x²/a² + y²/b² = z²/c²)" },
          { value: "elliptic-paraboloid", label: "Paraboloide elíptico (z/c = x²/a² + y²/b²)" },
          { value: "hyperbolic-paraboloid", label: "Paraboloide hiperbólico — Silla (z/c = x²/a² - y²/b²)" },
          { value: "cylinder", label: "Cilindro elíptico (x²/a² + y²/b² = 1)" },
        ],
      },
      { kind: "number", key: "a", label: "Semieje a", min: 0.2, step: "0.2" },
      { kind: "number", key: "b", label: "Semieje b", min: 0.2, step: "0.2" },
      { kind: "number", key: "c", label: "Semieje c", min: 0.2, step: "0.2" },
      { kind: "text", key: "center", label: "Centro / Vértice (x₀, y₀, z₀)", placeholder: "0, 0, 0" },
      {
        kind: "select",
        key: "traceAxis",
        label: "Plano de corte de traza",
        options: [
          { value: "z", label: "Plano horizontal z = k (XY)" },
          { value: "x", label: "Plano vertical x = k (YZ)" },
          { value: "y", label: "Plano vertical y = k (XZ)" },
        ],
      },
      { kind: "number", key: "traceValue", label: "Constante de corte k", step: "0.25" },
      { kind: "color", key: "color", label: "Color de la superficie" },
      { kind: "checkbox", key: "showTracePlane", label: "Mostrar plano de corte translúcido" },
      { kind: "checkbox", key: "showTraceCurve", label: "Resaltar curva de traza en rojo" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar análisis paso a paso" },
      { kind: "checkbox", key: "showInfo", label: "Mostrar cuadro de datos matemáticos" },
    ];
  }
}

export const cuadricas3DModule = new Cuadricas3DModule();
