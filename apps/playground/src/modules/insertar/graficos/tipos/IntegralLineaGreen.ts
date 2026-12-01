import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface IntegralLineaGreenConfig {
  preset: string;
  fieldP: string;
  fieldQ: string;
  scalarExpr: string;
  xExpr: string;
  yExpr: string;
  tMin: string;
  tMax: string;
  closed: boolean;
  color: string;
  showField: boolean;
  showCurlMap: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<IntegralLineaGreenConfig>>> = {
  greenVortex: {
    fieldP: "-y",
    fieldQ: "x",
    scalarExpr: "1",
    xExpr: "2 * cos(t)",
    yExpr: "2 * sin(t)",
    tMin: "0",
    tMax: "6.2832",
    closed: true,
  },
  conservativeClosed: {
    fieldP: "2 * x",
    fieldQ: "2 * y",
    scalarExpr: "x^2 + y^2",
    xExpr: "2 * cos(t)",
    yExpr: "1.5 * sin(t)",
    tMin: "0",
    tMax: "6.2832",
    closed: true,
  },
  openParabola: {
    fieldP: "x * y",
    fieldQ: "y^2",
    scalarExpr: "1 + x",
    xExpr: "t",
    yExpr: "t^2",
    tMin: "0",
    tMax: "1.5",
    closed: false,
  },
};

export class IntegralLineaGreenModule extends BaseGraphModule<IntegralLineaGreenConfig> {
  readonly id = "lineintegral";
  readonly label = "Integral de Línea y Green";
  readonly iconKind = "lineintegral" as const;

  defaultConfig(): IntegralLineaGreenConfig {
    return {
      preset: "greenVortex",
      fieldP: "-y",
      fieldQ: "x",
      scalarExpr: "1",
      xExpr: "2 * cos(t)",
      yExpr: "2 * sin(t)",
      tMin: "0",
      tMax: "6.2832",
      closed: true,
      color: "#e11d48",
      showField: true,
      showCurlMap: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: IntegralLineaGreenConfig,
    key: string,
    value: string,
  ): IntegralLineaGreenConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "closed" ||
      key === "showField" ||
      key === "showCurlMap" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: IntegralLineaGreenConfig): string | null {
    if (!config.fieldP.trim() || !config.fieldQ.trim() || !config.xExpr.trim() || !config.yExpr.trim()) {
      return "Ingresa el campo F = (P, Q) y la curva paramétrica (x(t), y(t)).";
    }
    const t0 = Number(config.tMin);
    const t1 = Number(config.tMax);
    if (!Number.isFinite(t0) || !Number.isFinite(t1) || t0 >= t1) {
      return "El intervalo del parámetro t debe cumplir t_min < t_max.";
    }
    return null;
  }

  protected serializeBody(config: IntegralLineaGreenConfig): string {
    return [
      "```lineintegral",
      `fieldP: ${JSON.stringify(config.fieldP.trim())}`,
      `fieldQ: ${JSON.stringify(config.fieldQ.trim())}`,
      `scalarExpr: ${JSON.stringify(config.scalarExpr.trim() || "1")}`,
      `xExpr: ${JSON.stringify(config.xExpr.trim())}`,
      `yExpr: ${JSON.stringify(config.yExpr.trim())}`,
      `tDomain: [${Number(config.tMin)}, ${Number(config.tMax)}]`,
      `closed: ${String(config.closed)}`,
      `showField: ${String(config.showField)}`,
      `showCurlMap: ${String(config.showCurlMap)}`,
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
        label: "Escenario de trabajo / circulación",
        fullWidth: true,
        options: [
          { value: "greenVortex", label: "Teorema de Green: F = (-y, x) sobre círculo R = 2" },
          { value: "conservativeClosed", label: "Campo conservativo: F = (2x, 2y) en elipse (∮ = 0)" },
          { value: "openParabola", label: "Curva abierta: F = (xy, y²) sobre y = x²" },
        ],
      },
      { kind: "text", key: "fieldP", label: "P(x, y)" },
      { kind: "text", key: "fieldQ", label: "Q(x, y)" },
      { kind: "text", key: "xExpr", label: "Curva x(t)" },
      { kind: "text", key: "yExpr", label: "Curva y(t)" },
      { kind: "number", key: "tMin", label: "t mínimo", step: "0.1" },
      { kind: "number", key: "tMax", label: "t máximo", step: "0.1" },
      { kind: "text", key: "scalarExpr", label: "Integrando escalar f(x, y) para ∫ f ds", fullWidth: true },
      { kind: "color", key: "color", label: "Color de la curva C" },
      { kind: "checkbox", key: "closed", label: "Evaluar Teorema de Green (curva cerrada)" },
      { kind: "checkbox", key: "showField", label: "Mostrar flechas del campo F" },
      { kind: "checkbox", key: "showCurlMap", label: "Mapa de calor de rotacional (Q_x − P_y)" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar pasos didácticos" },
    ];
  }
}

export const integralLineaGreenModule = new IntegralLineaGreenModule();
