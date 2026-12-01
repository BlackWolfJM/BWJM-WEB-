import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export interface SuperficieParametrizada3DConfig {
  preset: string;
  xExpr: string;
  yExpr: string;
  zExpr: string;
  uMin: string;
  uMax: string;
  vMin: string;
  vMax: string;
  u0: string;
  v0: string;
  fieldP: string;
  fieldQ: string;
  fieldR: string;
  orientation: "positive" | "negative";
  color: string;
  showGridCurves: boolean;
  showNormal: boolean;
  showField: boolean;
  showSteps: boolean;
  showInfo?: boolean;
}

const PRESETS: Readonly<Record<string, Partial<SuperficieParametrizada3DConfig>>> = {
  torus: {
    xExpr: "(2 + 0.7 * cos(v)) * cos(u)",
    yExpr: "(2 + 0.7 * cos(v)) * sin(u)",
    zExpr: "0.7 * sin(v)",
    uMin: "0",
    uMax: "6.2832",
    vMin: "0",
    vMax: "6.2832",
    u0: "0.8",
    v0: "0.8",
    fieldP: "",
    fieldQ: "",
    fieldR: "",
  },
  sphereFlux: {
    xExpr: "2 * sin(u) * cos(v)",
    yExpr: "2 * sin(u) * sin(v)",
    zExpr: "2 * cos(u)",
    uMin: "0.05",
    uMax: "3.09",
    vMin: "0",
    vMax: "6.2832",
    u0: "1.1",
    v0: "0.9",
    fieldP: "x",
    fieldQ: "y",
    fieldR: "z",
  },
  helicoid: {
    xExpr: "u * cos(v)",
    yExpr: "u * sin(v)",
    zExpr: "0.5 * v",
    uMin: "-1.8",
    uMax: "1.8",
    vMin: "0",
    vMax: "6.2832",
    u0: "1",
    v0: "2",
    fieldP: "",
    fieldQ: "",
    fieldR: "",
  },
};

export class SuperficieParametrizada3DModule extends BaseGraphModule<SuperficieParametrizada3DConfig> {
  readonly id = "parametricsurface";
  readonly label = "Superficie Parametrizada y Flujo";
  readonly iconKind = "parametricsurface" as const;

  defaultConfig(): SuperficieParametrizada3DConfig {
    return {
      preset: "torus",
      xExpr: "(2 + 0.7 * cos(v)) * cos(u)",
      yExpr: "(2 + 0.7 * cos(v)) * sin(u)",
      zExpr: "0.7 * sin(v)",
      uMin: "0",
      uMax: "6.2832",
      vMin: "0",
      vMax: "6.2832",
      u0: "0.8",
      v0: "0.8",
      fieldP: "",
      fieldQ: "",
      fieldR: "",
      orientation: "positive",
      color: "#6366f1",
      showGridCurves: true,
      showNormal: true,
      showField: true,
      showSteps: true,
      showInfo: true,
    };
  }

  override updateField(
    config: SuperficieParametrizada3DConfig,
    key: string,
    value: string,
  ): SuperficieParametrizada3DConfig {
    if (key === "preset" && PRESETS[value]) {
      return { ...config, ...PRESETS[value], preset: value };
    }
    if (
      key === "showGridCurves" ||
      key === "showNormal" ||
      key === "showField" ||
      key === "showSteps" ||
      key === "showInfo"
    ) {
      return { ...config, [key]: value === "true" };
    }
    return { ...config, [key]: value };
  }

  validateError(config: SuperficieParametrizada3DConfig): string | null {
    if (!config.xExpr.trim() || !config.yExpr.trim() || !config.zExpr.trim()) {
      return "Ingresa las tres componentes x(u, v), y(u, v) y z(u, v).";
    }
    const nums = [config.uMin, config.uMax, config.vMin, config.vMax, config.u0, config.v0].map(Number);
    if (!nums.every(Number.isFinite) || nums[0]! >= nums[1]! || nums[2]! >= nums[3]!) {
      return "Los dominios paramétricos de u y v deben cumplir mínimo < máximo.";
    }
    return null;
  }

  protected serializeBody(config: SuperficieParametrizada3DConfig): string {
    const hasField = config.fieldP.trim() && config.fieldQ.trim() && config.fieldR.trim();
    const lines = [
      "```parametricsurface",
      `xExpr: ${JSON.stringify(config.xExpr.trim())}`,
      `yExpr: ${JSON.stringify(config.yExpr.trim())}`,
      `zExpr: ${JSON.stringify(config.zExpr.trim())}`,
      `uDomain: [${Number(config.uMin)}, ${Number(config.uMax)}]`,
      `vDomain: [${Number(config.vMin)}, ${Number(config.vMax)}]`,
      `point: [${Number(config.u0)}, ${Number(config.v0)}]`,
      ...(hasField
        ? [
            `field: [${JSON.stringify(config.fieldP.trim())}, ${JSON.stringify(config.fieldQ.trim())}, ${JSON.stringify(config.fieldR.trim())}]`,
          ]
        : []),
      `orientation: ${config.orientation}`,
      `showGridCurves: ${String(config.showGridCurves)}`,
      `showNormal: ${String(config.showNormal)}`,
      `showField: ${String(config.showField)}`,
      `showSteps: ${String(config.showSteps)}`,
      ...(config.showInfo === false ? ["showInfo: false"] : []),
      `color: ${JSON.stringify(config.color)}`,
      "```",
    ];
    return lines.join("\n");
  }

  getFields(): readonly GraphFieldSpec[] {
    return [
      {
        kind: "select",
        key: "preset",
        label: "Superficie paramétrica",
        fullWidth: true,
        options: [
          { value: "torus", label: "Toro 3D: r(u, v) con radios R=2, r=0.7" },
          { value: "sphereFlux", label: "Esfera R=2 con campo radial F = (x, y, z) (flujo)" },
          { value: "helicoid", label: "Helicoide: (u cos v, u sen v, 0.5v)" },
        ],
      },
      { kind: "text", key: "xExpr", label: "x(u, v)", fullWidth: true },
      { kind: "text", key: "yExpr", label: "y(u, v)", fullWidth: true },
      { kind: "text", key: "zExpr", label: "z(u, v)", fullWidth: true },
      { kind: "number", key: "uMin", label: "u mínimo", step: "0.25" },
      { kind: "number", key: "uMax", label: "u máximo", step: "0.25" },
      { kind: "number", key: "vMin", label: "v mínimo", step: "0.25" },
      { kind: "number", key: "vMax", label: "v máximo", step: "0.25" },
      { kind: "number", key: "u0", label: "Punto u₀", step: "0.1" },
      { kind: "number", key: "v0", label: "Punto v₀", step: "0.1" },
      { kind: "text", key: "fieldP", label: "Campo flujo P(x,y,z) (opcional)" },
      { kind: "text", key: "fieldQ", label: "Campo flujo Q(x,y,z) (opcional)" },
      { kind: "text", key: "fieldR", label: "Campo flujo R(x,y,z) (opcional)" },
      {
        kind: "select",
        key: "orientation",
        label: "Orientación normal",
        options: [
          { value: "positive", label: "Positiva (+r_u × r_v)" },
          { value: "negative", label: "Negativa (−r_u × r_v)" },
        ],
      },
      { kind: "color", key: "color", label: "Color" },
      { kind: "checkbox", key: "showGridCurves", label: "Curvas coordenadas u = u₀, v = v₀" },
      { kind: "checkbox", key: "showNormal", label: "Mostrar vector normal n" },
      { kind: "checkbox", key: "showField", label: "Mostrar flechas de flujo F" },
      { kind: "checkbox", key: "showSteps", label: "Mostrar pasos didácticos" },
    ];
  }
}

export const superficieParametrizada3DModule = new SuperficieParametrizada3DModule();
