import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface Jacobiano2DConfig {
  preset: string;
  xExpr: string;
  yExpr: string;
  uMin: string;
  uMax: string;
  vMin: string;
  vMax: string;
  u0: string;
  v0: string;
  gridLines: string;
  color: string;
  showSourceGrid: boolean;
  showJacobianCell: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<Jacobiano2DConfig>>> = {
  polar: {
    xExpr: "u * cos(v)",
    yExpr: "u * sin(v)",
    uMin: "0.5",
    uMax: "2",
    vMin: "0",
    vMax: "1.5708",
    u0: "1.2",
    v0: "0.7854",
  },
  linearShear: {
    xExpr: "2*u + v",
    yExpr: "u + 2*v",
    uMin: "0",
    uMax: "2",
    vMin: "0",
    vMax: "2",
    u0: "1",
    v0: "1",
  },
  parabolic: {
    xExpr: "u^2 - v^2",
    yExpr: "2*u*v",
    uMin: "0.5",
    uMax: "1.8",
    vMin: "0.2",
    vMax: "1.4",
    u0: "1.1",
    v0: "0.8",
  },
};

export class Jacobiano2DModule extends BaseGraphModule<Jacobiano2DConfig> {
  readonly id = "jacobian2d";
  readonly label = "Cambio de Variables y Jacobiano";
  readonly iconKind = "jacobian2d" as const;

  defaultConfig(): Jacobiano2DConfig {
    return {
      preset: "polar",
      xExpr: "u * cos(v)",
      yExpr: "u * sin(v)",
      uMin: "0.5",
      uMax: "2",
      vMin: "0",
      vMax: "1.5708",
      u0: "1.2",
      v0: "0.7854",
      gridLines: "7",
      color: "#4f46e5",
      showSourceGrid: true,
      showJacobianCell: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: Jacobiano2DConfig,
    key: string,
    value: string,
  ): Jacobiano2DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showSourceGrid" ||
      key === "showJacobianCell" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: Jacobiano2DConfig): string | null {
    if (!config.xExpr.trim() || !config.yExpr.trim()) {
      return "Ingresa las ecuaciones de transformación x(u, v) e y(u, v).";
    }
    const nums = [config.uMin, config.uMax, config.vMin, config.vMax, config.u0, config.v0].map(Number);
    if (!nums.every(Number.isFinite) || nums[0]! >= nums[1]! || nums[2]! >= nums[3]!) {
      return "Los dominios de u y v deben ser válidos (mínimo < máximo).";
    }
    const gl = Number(config.gridLines);
    if (!Number.isInteger(gl) || gl < 3 || gl > 16) {
      return "El número de líneas de malla debe ser un entero entre 3 y 16.";
    }
    return null;
  }

  protected serializeBody(config: Jacobiano2DConfig): string {
    return [
      "```jacobian2d",
      `xExpr: ${JSON.stringify(config.xExpr.trim())}`,
      `yExpr: ${JSON.stringify(config.yExpr.trim())}`,
      `uDomain: [${Number(config.uMin)}, ${Number(config.uMax)}]`,
      `vDomain: [${Number(config.vMin)}, ${Number(config.vMax)}]`,
      `point: [${Number(config.u0)}, ${Number(config.v0)}]`,
      `gridLines: ${Number(config.gridLines)}`,
      `showSourceGrid: ${String(config.showSourceGrid)}`,
      `showJacobianCell: ${String(config.showJacobianCell)}`,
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
        label: "Transformación (u, v) ↦ (x, y)",
        fullWidth: true,
        options: [
          { value: "polar", label: "Polares: x = u cos(v), y = u sen(v)  (|J| = u)" },
          { value: "linearShear", label: "Lineal afín: x = 2u + v, y = u + 2v  (|J| = 3)" },
          { value: "parabolic", label: "Parabólica conforme: x = u² - v², y = 2uv" },
        ],
      },
      { kind: "text", key: "xExpr", label: "x(u, v)" },
      { kind: "text", key: "yExpr", label: "y(u, v)" },
      { kind: "number", key: "uMin", label: "u mínimo", step: "0.25" },
      { kind: "number", key: "uMax", label: "u máximo", step: "0.25" },
      { kind: "number", key: "vMin", label: "v mínimo", step: "0.25" },
      { kind: "number", key: "vMax", label: "v máximo", step: "0.25" },
      { kind: "number", key: "u0", label: "Punto u₀", step: "0.1" },
      { kind: "number", key: "v0", label: "Punto v₀", step: "0.1" },
      { kind: "number", key: "gridLines", label: "Líneas de malla", min: 3, max: 16, step: "1" },
      { kind: "color", key: "color", label: "Color de malla deformada" },
      { kind: "checkbox", key: "showSourceGrid", label: "Mostrar malla origen (u, v)" },
      { kind: "checkbox", key: "showJacobianCell", label: "Resaltar celda |J| y vectores T_u, T_v" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar pasos didácticos" },
    ];
  }
}

export const jacobiano2DModule = new Jacobiano2DModule();
