import type { CalculusVizMode } from "@mathmd/ast";
import {
  compileExpression,
  evaluateExpression,
  extractFreeParameters,
} from "@mathmd/math";
import { parseDomainLimit } from "@mathmd/parser";
import type { ChartIconKind } from "../../../../ChartKindIcon.js";
import type { GraphFieldSpec } from "../GraphRegistry.js";

export type RiemannMethodOption = "midpoint" | "left" | "right";

export interface CalculusGraphConfig {
  mode: CalculusVizMode;
  f: string;
  g: string;
  a: string;
  b: string;
  color: string;
  partitions: string;
  riemannMethod: RiemannMethodOption;
  integrand: string;
  paramX: string;
  paramY: string;
  fieldP: string;
  fieldQ: string;
  reverseLower: string;
  reverseUpper: string;
  reverseA: string;
  reverseB: string;
  order: string;
  axis: string;
  axisOffset: string;
  method: string;
  showInfo?: boolean;
}
interface CalculusField {
  key: keyof CalculusGraphConfig;
  label: string;
  options?: string[];
}
export interface CalculusTemplate {
  mode: CalculusVizMode;
  label: string;
  help: string;
  formula: string;
  latex: string;
  values: Partial<CalculusGraphConfig>;
  fields: CalculusField[];
}
export interface CalculusPresetItem {
  id: string;
  icon: ChartIconKind;
  label: string;
  values: Partial<CalculusGraphConfig>;
}
const limits: CalculusField[] = [
  { key: "a", label: "Límite inicial" },
  { key: "b", label: "Límite final" },
];
export const CALCULUS_TEMPLATES: readonly CalculusTemplate[] = [
  {
    mode: "area-dx",
    label: "01 · Área entre curvas — dx",
    help: "Cortes verticales; integra la diferencia absoluta entre curvas.",
    formula: "A = ∫ₐᵇ |f(x)−g(x)| dx",
    latex: "A = \\int_{a}^{b} |f(x) - g(x)|\\,dx",
    values: { f: "2*x", g: "x^2", a: "0", b: "2" },
    fields: [
      { key: "f", label: "y = f(x)" },
      { key: "g", label: "y = g(x)" },
      ...limits,
    ],
  },
  {
    mode: "riemann",
    label: "Suma de Riemann",
    help: "Aproxima el área entre las dos curvas mediante rectángulos de punto medio o extremos.",
    formula: "A ≈ Σ |f(xᵢ*) − g(xᵢ*)| Δx",
    latex: "A \\approx \\sum_{i=1}^{n} |f(x_i^*) - g(x_i^*)|\\,\\Delta x",
    values: { f: "x", g: "x^2", a: "0", b: "1", partitions: "10", riemannMethod: "midpoint" },
    fields: [
      { key: "f", label: "y = f(x)" },
      { key: "g", label: "y = g(x)" },
      ...limits,
      { key: "partitions", label: "Número de rectángulos" },
      { key: "riemannMethod", label: "Método de muestreo", options: ["midpoint", "left", "right"] },
    ],
  },
  {
    mode: "area-dy",
    label: "02 · Área entre curvas — dy",
    help: "Cortes horizontales: escribe las funciones como x=f(y) y x=g(y).",
    formula: "A = ∫cᵈ |f(y)−g(y)| dy",
    latex: "A = \\int_{c}^{d} |f(y) - g(y)|\\,dy",
    values: { f: "y^2", g: "2*y", a: "0", b: "2" },
    fields: [
      { key: "f", label: "x = f(y)" },
      { key: "g", label: "x = g(y)" },
      ...limits,
    ],
  },
  {
    mode: "area-pieces",
    label: "03 · Área entre curvas por tramos",
    help: "Colorea por subintervalos separados en cruces de las funciones.",
    formula: "A = Σᵢ ∫ |f(x)−g(x)| dx",
    latex: "A = \\sum_{k} \\int_{x_k}^{x_{k+1}} |f(x) - g(x)|\\,dx",
    values: { f: "x", g: "x^3", a: "-1", b: "1" },
    fields: [
      { key: "f", label: "y = f(x)" },
      { key: "g", label: "y = g(x)" },
      ...limits,
    ],
  },
  {
    mode: "area-parametric",
    label: "04 · Área firmada paramétrica",
    help: "Proyección firmada respecto a X; los retrocesos pueden cancelar áreas.",
    formula: "A_firmada = ∫ y(t) x′(t) dt",
    latex: "A_{\\text{firmada}} = \\int_{t_0}^{t_1} y(t)\\,x'(t)\\,dt",
    values: { paramX: "t-sin(t)", paramY: "1-cos(t)", a: "0", b: "2*pi" },
    fields: [
      { key: "paramX", label: "x(t)" },
      { key: "paramY", label: "y(t)" },
      { key: "a", label: "t inicial" },
      { key: "b", label: "t final" },
    ],
  },
  {
    mode: "area-polar",
    label: "05 · Área polar y lóbulos",
    help: "Radio exterior ≥ radio interior ≥ 0; selecciona el sector angular.",
    formula: "A = ½ ∫ (r_ext²−r_int²) dθ",
    latex: "A = \\frac{1}{2}\\int_{\\alpha}^{\\beta} \\left(r_{\\text{ext}}(\\theta)^2 - r_{\\text{int}}(\\theta)^2\\right) d\\theta",
    values: { f: "1+cos(theta)", g: "0", a: "0", b: "2*pi" },
    fields: [
      { key: "f", label: "r exterior(θ)" },
      { key: "g", label: "r interior(θ)" },
      { key: "a", label: "θ inicial (rad)" },
      { key: "b", label: "θ final (rad)" },
    ],
  },
  {
    mode: "double-region",
    label: "06 · Integral doble Tipo I / II",
    help: "Tipo I usa dy dx; Tipo II utiliza dx dy. La integral sombreada se aproxima numéricamente.",
    formula: "∬ᴰ h(x,y) dA",
    latex: "\\iint_{D} h(x,y)\\,dA",
    values: {
      f: "x^2",
      g: "x",
      integrand: "x+y",
      a: "0",
      b: "1",
      order: "dydx",
    },
    fields: [
      { key: "order", label: "Tipo", options: ["dydx", "dxdy"] },
      { key: "f", label: "Frontera inferior/izquierda" },
      { key: "g", label: "Frontera superior/derecha" },
      { key: "integrand", label: "Integrando h(x,y)" },
      ...limits,
    ],
  },
  {
    mode: "change-order",
    label: "07 · Cambio de orden de integración",
    help: "Introduce los límites originales e invertidos; el sistema compara ambas integrales.",
    formula: "∫ dx ∫ dy h = ∫ dy ∫ dx h",
    latex: "\\int_{a}^{b}\\!\\int_{f(x)}^{g(x)} h\\,dy\\,dx = \\int_{c}^{d}\\!\\int_{m(y)}^{M(y)} h\\,dx\\,dy",
    values: {
      f: "x^2",
      g: "x",
      integrand: "1",
      a: "0",
      b: "1",
      reverseLower: "y",
      reverseUpper: "sqrt(y)",
      reverseA: "0",
      reverseB: "1",
    },
    fields: [
      { key: "f", label: "y inferior = f(x)" },
      { key: "g", label: "y superior = g(x)" },
      { key: "integrand", label: "Integrando h(x,y)" },
      ...limits,
      { key: "reverseLower", label: "x izquierda = m(y)" },
      { key: "reverseUpper", label: "x derecha = M(y)" },
      { key: "reverseA", label: "Nuevo mínimo de y" },
      { key: "reverseB", label: "Nuevo máximo de y" },
    ],
  },
  {
    mode: "double-polar",
    label: "08 · Integral doble en coordenadas polares",
    help: "Sustituye x=r cos θ, y=r sin θ y aplica el jacobiano r.",
    formula: "∫∫ h(r cos θ,r sin θ) r dr dθ",
    latex: "\\int_{\\alpha}^{\\beta}\\!\\int_{r_1(\\theta)}^{r_2(\\theta)} h(r\\cos\\theta, r\\operatorname{sen}\\theta)\\,r\\,dr\\,d\\theta",
    values: { f: "1", g: "0", integrand: "x^2+y^2", a: "0", b: "2*pi" },
    fields: [
      { key: "f", label: "r exterior(θ)" },
      { key: "g", label: "r interior(θ)" },
      { key: "integrand", label: "Integrando h(x,y)" },
      { key: "a", label: "θ inicial (rad)" },
      { key: "b", label: "θ final (rad)" },
    ],
  },
  {
    mode: "revolution",
    label: "09 · Sólidos: discos, arandelas o cascarones",
    help: "Eje X: discos/arandelas; eje Y: cascarones. Se calculan volúmenes aproximados.",
    formula: "V = π∫(R²−r²)dx  o  2π∫radio·altura dx",
    latex: "V = \\pi\\int_{a}^{b}\\left(R(x)^2 - r(x)^2\\right)dx",
    values: {
      f: "x",
      g: "0",
      a: "0",
      b: "1",
      axis: "x",
      method: "disks",
      axisOffset: "0",
    },
    fields: [
      { key: "f", label: "Curva superior y=f(x)" },
      { key: "g", label: "Curva inferior y=g(x)" },
      ...limits,
      { key: "axis", label: "Eje de giro", options: ["x", "y"] },
      { key: "axisOffset", label: "Desplazamiento del eje" },
      {
        key: "method",
        label: "Método",
        options: ["disks", "washers", "shells"],
      },
    ],
  },
  {
    mode: "green",
    label: "10 · Integral de línea / teorema de Green",
    help: "Curva cerrada y simple, campo C¹; compara circulación y rotacional interior.",
    formula: "∮ P dx + Q dy = ∬ (Qₓ−Pᵧ) dA",
    latex: "\\oint_{C} P\\,dx + Q\\,dy = \\iint_{D} \\left(\\frac{\\partial Q}{\\partial x} - \\frac{\\partial P}{\\partial y}\\right)dA",
    values: {
      paramX: "cos(t)",
      paramY: "sin(t)",
      fieldP: "-y/2",
      fieldQ: "x/2",
      a: "0",
      b: "2*pi",
    },
    fields: [
      { key: "paramX", label: "Contorno x(t)" },
      { key: "paramY", label: "Contorno y(t)" },
      { key: "fieldP", label: "P(x,y)" },
      { key: "fieldQ", label: "Q(x,y)" },
      { key: "a", label: "t inicial" },
      { key: "b", label: "t final" },
    ],
  },
];

export const CALCULUS_PRESETS: Partial<Record<CalculusVizMode, readonly CalculusPresetItem[]>> = {
  riemann: [
    {
      id: "riemann-classic",
      icon: "riemann",
      label: "Recta x y x² [0, 1]",
      values: { f: "x", g: "x^2", a: "0", b: "1", partitions: "10" },
    },
    {
      id: "riemann-sin",
      icon: "waves",
      label: "Seno sin(x) [0, π]",
      values: { f: "sin(x)", g: "0", a: "0", b: "pi", partitions: "12" },
    },
    {
      id: "riemann-parabola",
      icon: "bowl",
      label: "Arco 4 − x² [-2, 2]",
      values: { f: "4 - x^2", g: "0", a: "-2", b: "2", partitions: "16" },
    },
    {
      id: "riemann-trig",
      icon: "calculus",
      label: "cos(x) y sin(x) [0, π/2]",
      values: { f: "cos(x)", g: "sin(x)", a: "0", b: "pi/2", partitions: "14" },
    },
  ],
  "area-dx": [
    {
      id: "area-dx-classic",
      icon: "calculus",
      label: "2x y x² [0, 2]",
      values: { f: "2*x", g: "x^2", a: "0", b: "2" },
    },
    {
      id: "area-dx-lente",
      icon: "bowl",
      label: "4 − x² y x² [-1.4, 1.4]",
      values: { f: "4 - x^2", g: "x^2", a: "-1.414", b: "1.414" },
    },
    {
      id: "area-dx-sin",
      icon: "waves",
      label: "sin(x) [0, π]",
      values: { f: "sin(x)", g: "0", a: "0", b: "pi" },
    },
    {
      id: "area-dx-exp",
      icon: "plot2d",
      label: "exp(x) y x [0, 1]",
      values: { f: "exp(x)", g: "x", a: "0", b: "1" },
    },
  ],
  "area-polar": [
    {
      id: "polar-cardioid",
      icon: "cardioid",
      label: "Cardioide 1+cos(θ)",
      values: { f: "1+cos(theta)", g: "0", a: "0", b: "2*pi" },
    },
    {
      id: "polar-rose",
      icon: "rose4",
      label: "Rosa 2·cos(2θ)",
      values: { f: "abs(2*cos(2*theta))", g: "0", a: "0", b: "2*pi" },
    },
    {
      id: "polar-annulus",
      icon: "polar2d",
      label: "Corona r ∈ [1, 2]",
      values: { f: "2", g: "1", a: "0", b: "2*pi" },
    },
  ],
  revolution: [
    {
      id: "rev-cone",
      icon: "surface3d",
      label: "Cono y = x (eje X)",
      values: { f: "x", g: "0", a: "0", b: "1", axis: "x", method: "disks", axisOffset: "0" },
    },
    {
      id: "rev-washer",
      icon: "bowl",
      label: "Arandela √x y x²",
      values: { f: "sqrt(x)", g: "x^2", a: "0", b: "1", axis: "x", method: "washers", axisOffset: "0" },
    },
    {
      id: "rev-shell",
      icon: "waves",
      label: "Cascarones y = sin(x) (eje Y)",
      values: { f: "sin(x)", g: "0", a: "0", b: "pi", axis: "y", method: "shells", axisOffset: "0" },
    },
  ],
};

const EXPRESSION_KEYS: ReadonlySet<keyof CalculusGraphConfig> = new Set([
  "f",
  "g",
  "integrand",
  "paramX",
  "paramY",
  "fieldP",
  "fieldQ",
  "reverseLower",
  "reverseUpper",
]);

export function calculusTemplate(mode: string): CalculusTemplate | undefined {
  return CALCULUS_TEMPLATES.find((template) => template.mode === mode);
}

export function createCalculusConfig(
  mode: CalculusVizMode = "area-dx",
): CalculusGraphConfig {
  const template = calculusTemplate(mode) ?? CALCULUS_TEMPLATES[0];
  return {
    mode: template.mode,
    f: "",
    g: "",
    a: "0",
    b: "1",
    color: "#a5b4fc",
    partitions: "10",
    riemannMethod: "midpoint",
    integrand: "",
    paramX: "",
    paramY: "",
    fieldP: "",
    fieldQ: "",
    reverseLower: "",
    reverseUpper: "",
    reverseA: "0",
    reverseB: "1",
    order: "dydx",
    axis: "x",
    axisOffset: "0",
    method: "disks",
    showInfo: true,
    ...template.values,
  };
}

export function calculusExpressions(config: CalculusGraphConfig): string[] {
  const template = calculusTemplate(config.mode);
  return (
    template?.fields
      .filter((field) => EXPRESSION_KEYS.has(field.key))
      .map((field) => String(config[field.key] ?? "")) ?? []
  );
}

/** Retains the wizard's constant expressions and the other graphs' π shorthand. */
function parseCalculusConstant(value: unknown): number | undefined {
  const literal = parseDomainLimit(value);
  if (literal !== undefined) return literal;
  if (typeof value !== "string" || !value.trim() || value.length > 64)
    return undefined;
  try {
    const result = evaluateExpression(
      compileExpression(value.replace(/π/g, "pi")),
      {},
    );
    return Number.isFinite(result) ? result : undefined;
  } catch {
    return undefined;
  }
}

function validRange(a: string, b: string): boolean {
  const start = parseCalculusConstant(a),
    end = parseCalculusConstant(b);
  return start !== undefined && end !== undefined && start < end;
}

export function validateCalculusConfig(
  config: CalculusGraphConfig,
): string | null {
  if (!calculusTemplate(config.mode))
    return "Selecciona un tipo de cálculo válido.";
  if (!validRange(config.a, config.b)) {
    return "Escribe límites válidos con inicio menor que el final (admite π, 2pi y π/2).";
  }
  if (
    typeof config.color !== "string" ||
    !/^#[\da-f]{6}$/i.test(config.color)
  ) {
    return "Selecciona un color válido para la gráfica.";
  }
  const expressions = calculusExpressions(config);
  if (
    expressions.some(
      (expression) =>
        typeof expression !== "string" ||
        !expression.trim() ||
        expression.length > 1024,
    )
  ) {
    return "Completa las expresiones del cálculo seleccionado.";
  }
  try {
    expressions.forEach((expression) => compileExpression(expression));
    extractFreeParameters(expressions);
  } catch {
    return "Revisa las expresiones del cálculo seleccionado.";
  }
  if (config.mode === "riemann") {
    const n = Number(config.partitions);
    if (!Number.isInteger(n) || n < 1 || n > 500) {
      return "El número de rectángulos debe ser un entero entre 1 y 500.";
    }
    if (!["midpoint", "left", "right"].includes(config.riemannMethod)) {
      return "Selecciona un método de muestreo válido para la suma de Riemann.";
    }
  }
  if (
    (config.mode === "double-region" &&
      !["dydx", "dxdy"].includes(config.order)) ||
    (config.mode === "change-order" && config.order !== "dydx")
  ) {
    return "Selecciona un orden de integración válido.";
  }
  if (
    config.mode === "change-order" &&
    !validRange(config.reverseA, config.reverseB)
  ) {
    return "Escribe límites válidos para el orden invertido con inicio menor que el final.";
  }
  if (config.mode === "revolution") {
    if (!(
      (config.axis === "x" && ["disks", "washers"].includes(config.method)) ||
      (config.axis === "y" && config.method === "shells")
    )) {
      return "Usa discos o arandelas con el eje X, o cascarones con el eje Y.";
    }
    if (parseCalculusConstant(config.axisOffset) === undefined) {
      return "Escribe un desplazamiento de eje finito.";
    }
  }
  return null;
}

export function updateCalculusField(
  config: CalculusGraphConfig,
  key: string,
  value: string,
): CalculusGraphConfig {
  if (key === "__preset__") {
    const presets = CALCULUS_PRESETS[config.mode];
    const match = presets?.find((item) => item.id === value);
    return match ? { ...config, ...match.values } : config;
  }
  if (key === "mode") {
    const template = calculusTemplate(value);
    return template && template.mode !== config.mode
      ? {
          ...createCalculusConfig(template.mode),
          color: config.color,
          showInfo: config.showInfo,
        }
      : config;
  }
  if (key === "showInfo") {
    return { ...config, showInfo: value === "true" };
  }
  if (key === "axis") {
    return {
      ...config,
      axis: value,
      method: value === "y" ? "shells" : "washers",
    };
  }
  return Object.prototype.hasOwnProperty.call(config, key) && key !== "mode"
    ? { ...config, [key]: value }
    : config;
}

const OPTION_LABELS: Readonly<Record<string, string>> = {
  dydx: "Tipo I (dy dx)",
  dxdy: "Tipo II (dx dy)",
  disks: "Discos",
  washers: "Arandelas",
  shells: "Cascarones",
  midpoint: "Punto medio",
  left: "Extremo izquierdo",
  right: "Extremo derecho",
  x: "Horizontal X",
  y: "Vertical Y",
};

export function calculusFields(
  config: CalculusGraphConfig,
  includeMode: boolean,
): GraphFieldSpec[] {
  const template = calculusTemplate(config.mode) ?? CALCULUS_TEMPLATES[0];
  const fields: GraphFieldSpec[] = includeMode
    ? [
        {
          kind: "select",
          key: "mode",
          label: "Tipo de cálculo",
          fullWidth: true,
          options: CALCULUS_TEMPLATES.map((item) => ({
            value: item.mode,
            label: item.label.replace(/^\d+ · /, ""),
          })),
        },
      ]
    : [];
  const presets = CALCULUS_PRESETS[config.mode];
  if (presets && presets.length > 0) {
    const activePreset = presets.find((item) =>
      Object.entries(item.values).every(
        ([k, v]) => config[k as keyof CalculusGraphConfig] === v,
      ),
    );
    fields.push({
      kind: "presets",
      key: "__preset__",
      legend:
        config.mode === "riemann"
          ? "Ejemplos clásicos de sumas de Riemann"
          : "Ejemplos rápidos",
      presets: presets.map((p) => [p.icon, p.label, p.id] as const),
      selectedValue: activePreset?.id ?? "",
    });
  }
  fields.push(
    { kind: "note", text: template.help },
    { kind: "formula", text: template.formula, latex: template.latex },
  );
  if (includeMode) fields.push({ kind: "integration-guide" });
  for (const field of template.fields) {
    if (field.options) {
      const options =
        field.key === "method"
          ? config.axis === "y"
            ? ["shells"]
            : ["disks", "washers"]
          : field.options;
      fields.push({
        kind: "select",
        key: field.key,
        label: field.label,
        options: options.map((value) => ({
          value,
          label: OPTION_LABELS[value] ?? value,
        })),
      });
    } else if (field.key === "partitions") {
      fields.push({
        kind: "number",
        key: field.key,
        label: "Número de rectángulos (n)",
        min: 1,
        max: 500,
        step: "1",
      });
    } else {
      fields.push({
        kind: "text",
        key: field.key,
        label: field.label,
        fullWidth: EXPRESSION_KEYS.has(field.key),
        ariaLabel: field.label,
      });
    }
  }
  fields.push(
    {
      kind: "color",
      key: "color",
      label:
        config.mode === "revolution"
          ? "Color de la superficie"
          : config.mode === "riemann"
            ? "Color de los rectángulos"
            : "Color de la región",
    },
    {
      kind: "checkbox",
      key: "showInfo",
      label: "Mostrar cuadro de datos matemáticos",
    },
  );
  return fields;
}

/** Canonical generator: all numeric constants are parsed before being emitted as YAML. */
export function serializeCalculusConfig(config: CalculusGraphConfig): string {
  const template = calculusTemplate(config.mode) ?? CALCULUS_TEMPLATES[0];
  const lines = [
    "```calculusviz",
    "mode: " + template.mode,
    "domain: " +
      JSON.stringify([
        parseCalculusConstant(config.a),
        parseCalculusConstant(config.b),
      ]),
    "samples: 160",
    "color: " + JSON.stringify(config.color),
  ];
  for (const field of template.fields) {
    if (EXPRESSION_KEYS.has(field.key))
      lines.push(field.key + ": " + JSON.stringify(config[field.key]));
  }
  if (config.mode === "double-region")
    lines.push("order: " + JSON.stringify(config.order));
  if (config.mode === "change-order")
    lines.push(
      "order: dydx",
      "reverseDomain: " +
        JSON.stringify([
          parseCalculusConstant(config.reverseA),
          parseCalculusConstant(config.reverseB),
        ]),
    );
  if (config.mode === "revolution")
    lines.push(
      "axis: " + JSON.stringify(config.axis),
      "method: " + JSON.stringify(config.method),
      "axisOffset: " +
        JSON.stringify(parseCalculusConstant(config.axisOffset) ?? null),
    );
  if (config.mode === "riemann") {
    lines.push("partitions: " + JSON.stringify(Number(config.partitions)));
    if (config.riemannMethod && config.riemannMethod !== "midpoint") {
      lines.push("riemannMethod: " + JSON.stringify(config.riemannMethod));
    }
  }
  if (config.showInfo === false) {
    lines.push("showInfo: false");
  }
  return [...lines, "```"].join("\n");
}
