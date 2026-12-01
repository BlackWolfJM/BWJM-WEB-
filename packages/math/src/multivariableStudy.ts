import { compileExpression, evaluateExpression } from "./mathEngine.js";
import type { ReportStepItem } from "./nodeReports.js";
import type { Vector3 } from "./vectorOps.js";

export type QuadricPresetKind =
  | "ellipsoid"
  | "hyperboloid-one"
  | "hyperboloid-two"
  | "elliptic-cone"
  | "elliptic-paraboloid"
  | "hyperbolic-paraboloid"
  | "cylinder";

export interface QuadricMeshPatch {
  x: number[][];
  y: number[][];
  z: number[][];
  name: string;
}

export interface QuadricTraceCurve3D {
  x: number[];
  y: number[];
  z: number[];
  name: string;
}

export interface Quadric3DStudyResult {
  preset: QuadricPresetKind;
  title: string;
  canonicalLatex: string;
  canonicalPlain: string;
  traceAxis: "x" | "y" | "z";
  traceValue: number;
  traceEquationLatex: string;
  traceClassification: string;
  traceSummaryXY: string;
  traceSummaryXZ: string;
  traceSummaryYZ: string;
  meshes: QuadricMeshPatch[];
  traceCurves: QuadricTraceCurve3D[];
  tracePlaneMesh: QuadricMeshPatch;
  steps: ReportStepItem[];
}

const fmt = (n: number): string =>
  !Number.isFinite(n) ? "0" : Object.is(n, -0) ? "0" : String(Number(n.toPrecision(5)));

export function computeQuadric3DStudy(input: {
  preset?: QuadricPresetKind;
  a?: number;
  b?: number;
  c?: number;
  center?: [number, number, number];
  traceAxis?: "x" | "y" | "z";
  traceValue?: number;
  samples?: number;
}): Quadric3DStudyResult {
  const preset = input.preset ?? "ellipsoid";
  const a = Math.max(0.2, Math.abs(input.a ?? 2));
  const b = Math.max(0.2, Math.abs(input.b ?? 1.5));
  const c = Math.max(0.2, Math.abs(input.c ?? 1.2));
  const [x0, y0, z0] = input.center ?? [0, 0, 0];
  const traceAxis = input.traceAxis ?? "z";
  const k = Number.isFinite(input.traceValue) ? (input.traceValue as number) : 0.5;
  const nu = Math.min(48, Math.max(16, input.samples ?? 28));
  const nv = Math.min(48, Math.max(16, Math.round(nu * 0.75)));

  const shiftTerm = (varName: string, centerVal: number): string => {
    if (Math.abs(centerVal) < 1e-12) return `${varName}^2`;
    return centerVal > 0 ? `(${varName}-${fmt(centerVal)})^2` : `(${varName}+${fmt(Math.abs(centerVal))})^2`;
  };
  const shiftLinear = (varName: string, centerVal: number): string => {
    if (Math.abs(centerVal) < 1e-12) return varName;
    return centerVal > 0 ? `(${varName}-${fmt(centerVal)})` : `(${varName}+${fmt(Math.abs(centerVal))})`;
  };

  const sx = shiftTerm("x", x0);
  const sy = shiftTerm("y", y0);
  const sz = shiftTerm("z", z0);
  const a2 = fmt(a * a);
  const b2 = fmt(b * b);
  const c2 = fmt(c * c);

  const meshes: QuadricMeshPatch[] = [];
  const traceCurves: QuadricTraceCurve3D[] = [];
  let title = "Elipsoide";
  let canonicalLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} + \\frac{${sz}}{${c2}} = 1`;
  let canonicalPlain = `x²/${a2} + y²/${b2} + z²/${c2} = 1`;
  let traceSummaryXY = "Elipses (si |z - z₀| < c)";
  let traceSummaryXZ = "Elipses (si |y - y₀| < b)";
  let traceSummaryYZ = "Elipses (si |x - x₀| < a)";
  let traceEquationLatex = "";
  let traceClassification = "";

  const buildParamMesh = (
    uMin: number,
    uMax: number,
    vMin: number,
    vMax: number,
    name: string,
    fn: (u: number, v: number) => [number, number, number],
  ): QuadricMeshPatch => {
    const mx: number[][] = [];
    const my: number[][] = [];
    const mz: number[][] = [];
    for (let i = 0; i <= nv; i++) {
      const v = vMin + (i / nv) * (vMax - vMin);
      const rx: number[] = [];
      const ry: number[] = [];
      const rz: number[] = [];
      for (let j = 0; j <= nu; j++) {
        const u = uMin + (j / nu) * (uMax - uMin);
        const [px, py, pz] = fn(u, v);
        rx.push(px);
        ry.push(py);
        rz.push(pz);
      }
      mx.push(rx);
      my.push(ry);
      mz.push(rz);
    }
    return { x: mx, y: my, z: mz, name };
  };

  if (preset === "ellipsoid") {
    title = Math.abs(a - b) < 1e-9 && Math.abs(b - c) < 1e-9 ? "Esfera" : "Elipsoide";
    meshes.push(
      buildParamMesh(0, 2 * Math.PI, 0, Math.PI, title, (u, v) => [
        x0 + a * Math.sin(v) * Math.cos(u),
        y0 + b * Math.sin(v) * Math.sin(u),
        z0 + c * Math.cos(v),
      ]),
    );
    const dk = traceAxis === "x" ? (k - x0) / a : traceAxis === "y" ? (k - y0) / b : (k - z0) / c;
    const rhs = 1 - dk * dk;
    if (rhs > 1e-6) {
      const rad = Math.sqrt(rhs);
      const cx: number[] = [];
      const cy: number[] = [];
      const cz: number[] = [];
      for (let i = 0; i <= 64; i++) {
        const t = (2 * Math.PI * i) / 64;
        if (traceAxis === "z") {
          cx.push(x0 + a * rad * Math.cos(t));
          cy.push(y0 + b * rad * Math.sin(t));
          cz.push(k);
        } else if (traceAxis === "x") {
          cx.push(k);
          cy.push(y0 + b * rad * Math.cos(t));
          cz.push(z0 + c * rad * Math.sin(t));
        } else {
          cx.push(x0 + a * rad * Math.cos(t));
          cy.push(k);
          cz.push(z0 + c * rad * Math.sin(t));
        }
      }
      traceCurves.push({ x: cx, y: cy, z: cz, name: `Traza ${traceAxis} = ${fmt(k)}` });
      traceClassification = "Elipse real";
      traceEquationLatex =
        traceAxis === "z"
          ? `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} = ${fmt(rhs)}`
          : traceAxis === "x"
            ? `\\frac{${sy}}{${b2}} + \\frac{${sz}}{${c2}} = ${fmt(rhs)}`
            : `\\frac{${sx}}{${a2}} + \\frac{${sz}}{${c2}} = ${fmt(rhs)}`;
    } else if (Math.abs(rhs) <= 1e-6) {
      traceClassification = "Punto único (tangencia en el vértice)";
      traceEquationLatex = `${traceAxis} = ${fmt(k)} \\implies \\text{Vértice}`;
    } else {
      traceClassification = "Conjunto vacío (plano exterior al elipsoide)";
      traceEquationLatex = `\\text{Lado derecho } ${fmt(rhs)} < 0 \\implies \\emptyset`;
    }
  } else if (preset === "hyperboloid-one") {
    title = "Hiperboloide de una hoja";
    canonicalLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} - \\frac{${sz}}{${c2}} = 1`;
    canonicalPlain = `x²/${a2} + y²/${b2} - z²/${c2} = 1`;
    traceSummaryXY = "Elipses para todo z = k";
    traceSummaryXZ = "Hipérbolas (o rectas si |y - y₀| = b)";
    traceSummaryYZ = "Hipérbolas (o rectas si |x - x₀| = a)";
    meshes.push(
      buildParamMesh(0, 2 * Math.PI, -1.35, 1.35, title, (u, v) => [
        x0 + a * Math.cosh(v) * Math.cos(u),
        y0 + b * Math.cosh(v) * Math.sin(u),
        z0 + c * Math.sinh(v),
      ]),
    );
    if (traceAxis === "z") {
      const rad = Math.sqrt(1 + ((k - z0) / c) ** 2);
      const cx: number[] = [];
      const cy: number[] = [];
      const cz: number[] = [];
      for (let i = 0; i <= 64; i++) {
        const t = (2 * Math.PI * i) / 64;
        cx.push(x0 + a * rad * Math.cos(t));
        cy.push(y0 + b * rad * Math.sin(t));
        cz.push(k);
      }
      traceCurves.push({ x: cx, y: cy, z: cz, name: `Traza z = ${fmt(k)}` });
      traceClassification = "Elipse horizontal (garganta en z = z₀)";
      traceEquationLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} = ${fmt(rad * rad)}`;
    } else {
      const d = traceAxis === "x" ? (k - x0) / a : (k - y0) / b;
      const rhs = 1 - d * d;
      const otherSq = traceAxis === "x" ? `\\frac{${sy}}{${b2}}` : `\\frac{${sx}}{${a2}}`;
      traceEquationLatex = `${otherSq} - \\frac{${sz}}{${c2}} = ${fmt(rhs)}`;
      const pushBranch = (
        label: string,
        fn: (s: number) => [number, number, number],
        sMax: number,
      ) => {
        const bx: number[] = [];
        const by: number[] = [];
        const bz: number[] = [];
        for (let i = -32; i <= 32; i++) {
          const s = (i / 32) * sMax;
          const [px, py, pz] = fn(s);
          bx.push(px);
          by.push(py);
          bz.push(pz);
        }
        traceCurves.push({ x: bx, y: by, z: bz, name: label });
      };
      if (rhs > 1e-6) {
        const root = Math.sqrt(rhs);
        const sMax = Math.min(1.35, Math.asinh(Math.sinh(1.35) / root));
        for (const sign of [-1, 1] as const) {
          pushBranch(
            `Traza ${traceAxis} = ${fmt(k)}`,
            (s) =>
              traceAxis === "x"
                ? [k, y0 + sign * b * root * Math.cosh(s), z0 + c * root * Math.sinh(s)]
                : [x0 + sign * a * root * Math.cosh(s), k, z0 + c * root * Math.sinh(s)],
            Math.max(0.5, sMax),
          );
        }
        traceClassification = "Hipérbola vertical (dos ramas laterales)";
      } else if (Math.abs(rhs) <= 1e-6) {
        for (const sign of [-1, 1] as const) {
          pushBranch(
            `Generatriz ${traceAxis} = ${fmt(k)}`,
            (s) =>
              traceAxis === "x"
                ? [k, y0 + b * s, z0 + sign * c * s]
                : [x0 + a * s, k, z0 + sign * c * s],
            Math.sinh(1.35),
          );
        }
        traceClassification = "Par de rectas generatrices que se cruzan";
      } else {
        const rPos = Math.sqrt(-rhs);
        const sMax = 0.95;
        for (const sign of [-1, 1] as const) {
          pushBranch(
            `Traza ${traceAxis} = ${fmt(k)}`,
            (s) =>
              traceAxis === "x"
                ? [k, y0 + b * rPos * Math.sinh(s), z0 + sign * c * rPos * Math.cosh(s)]
                : [x0 + a * rPos * Math.sinh(s), k, z0 + sign * c * rPos * Math.cosh(s)],
            sMax,
          );
        }
        traceClassification = "Hipérbola vertical (ramas superior e inferior)";
      }
    }
  } else if (preset === "hyperboloid-two") {
    title = "Hiperboloide de dos hojas";
    canonicalLatex = `\\frac{${sz}}{${c2}} - \\frac{${sx}}{${a2}} - \\frac{${sy}}{${b2}} = 1`;
    canonicalPlain = `z²/${c2} - x²/${a2} - y²/${b2} = 1`;
    traceSummaryXY = "Elipses si |z - z₀| > c (vacío si |z - z₀| < c)";
    traceSummaryXZ = "Hipérbolas con eje focal Z";
    traceSummaryYZ = "Hipérbolas con eje focal Z";
    meshes.push(
      buildParamMesh(0, 2 * Math.PI, 0, 1.25, "Hoja superior", (u, v) => [
        x0 + a * Math.sinh(v) * Math.cos(u),
        y0 + b * Math.sinh(v) * Math.sin(u),
        z0 + c * Math.cosh(v),
      ]),
      buildParamMesh(0, 2 * Math.PI, 0, 1.25, "Hoja inferior", (u, v) => [
        x0 + a * Math.sinh(v) * Math.cos(u),
        y0 + b * Math.sinh(v) * Math.sin(u),
        z0 - c * Math.cosh(v),
      ]),
    );
    if (traceAxis === "z") {
      const rhs = ((k - z0) / c) ** 2 - 1;
      if (rhs > 1e-6) {
        const rad = Math.sqrt(rhs);
        const cx: number[] = [];
        const cy: number[] = [];
        const cz: number[] = [];
        for (let i = 0; i <= 64; i++) {
          const t = (2 * Math.PI * i) / 64;
          cx.push(x0 + a * rad * Math.cos(t));
          cy.push(y0 + b * rad * Math.sin(t));
          cz.push(k);
        }
        traceCurves.push({ x: cx, y: cy, z: cz, name: `Traza z = ${fmt(k)}` });
        traceClassification = "Elipse real sobre una de las hojas";
        traceEquationLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} = ${fmt(rhs)}`;
      } else if (Math.abs(rhs) <= 1e-6) {
        traceClassification = "Vértice de una hoja (punto único)";
        traceEquationLatex = `z = ${fmt(k)} \\implies \\text{Vértice}`;
      } else {
        traceClassification = "Sin corte real (|z - z₀| < c entre las dos hojas)";
        traceEquationLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} = ${fmt(rhs)} < 0 \\implies \\emptyset`;
      }
    } else {
      const d = traceAxis === "x" ? (k - x0) / a : (k - y0) / b;
      const rhs = 1 + d * d;
      const root = Math.sqrt(rhs);
      const sMax = Math.min(1.15, Math.asinh(Math.max(0.5, Math.sinh(1.25) / root)));
      for (const sign of [1, -1] as const) {
        const bx: number[] = [];
        const by: number[] = [];
        const bz: number[] = [];
        for (let i = -32; i <= 32; i++) {
          const s = (i / 32) * Math.max(0.55, sMax);
          if (traceAxis === "x") {
            bx.push(k);
            by.push(y0 + b * root * Math.sinh(s));
            bz.push(z0 + sign * c * root * Math.cosh(s));
          } else {
            bx.push(x0 + a * root * Math.sinh(s));
            by.push(k);
            bz.push(z0 + sign * c * root * Math.cosh(s));
          }
        }
        traceCurves.push({ x: bx, y: by, z: bz, name: `Traza ${traceAxis} = ${fmt(k)}` });
      }
      const otherSq = traceAxis === "x" ? `\\frac{${sy}}{${b2}}` : `\\frac{${sx}}{${a2}}`;
      traceClassification = "Hipérbola de dos ramas (hoja superior e inferior)";
      traceEquationLatex = `\\frac{${sz}}{${c2}} - ${otherSq} = ${fmt(rhs)}`;
    }
  } else if (preset === "elliptic-cone") {
    title = "Cono elíptico";
    canonicalLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} = \\frac{${sz}}{${c2}}`;
    canonicalPlain = `x²/${a2} + y²/${b2} = z²/${c2}`;
    traceSummaryXY = "Elipses (punto en z = z₀)";
    traceSummaryXZ = "Hipérbolas (dos rectas que se cortan si y = y₀)";
    traceSummaryYZ = "Hipérbolas (dos rectas que se cortan si x = x₀)";
    meshes.push(
      buildParamMesh(0, 2 * Math.PI, -1.8, 1.8, title, (u, v) => [
        x0 + a * v * Math.cos(u),
        y0 + b * v * Math.sin(u),
        z0 + c * v,
      ]),
    );
    if (traceAxis === "z") {
      const rad = Math.abs((k - z0) / c);
      if (rad > 1e-6) {
        const cx: number[] = [];
        const cy: number[] = [];
        const cz: number[] = [];
        for (let i = 0; i <= 64; i++) {
          const t = (2 * Math.PI * i) / 64;
          cx.push(x0 + a * rad * Math.cos(t));
          cy.push(y0 + b * rad * Math.sin(t));
          cz.push(k);
        }
        traceCurves.push({ x: cx, y: cy, z: cz, name: `Traza z = ${fmt(k)}` });
        traceClassification = "Elipse horizontal";
        traceEquationLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} = ${fmt(rad * rad)}`;
      } else {
        traceClassification = "Vértice del cono (punto singular)";
        traceEquationLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} = 0 \\implies (${fmt(x0)}, ${fmt(y0)}, ${fmt(z0)})`;
      }
    } else {
      const d = traceAxis === "x" ? (k - x0) / a : (k - y0) / b;
      const otherSq = traceAxis === "x" ? `\\frac{${sy}}{${b2}}` : `\\frac{${sx}}{${a2}}`;
      traceEquationLatex = `\\frac{${sz}}{${c2}} - ${otherSq} = ${fmt(d * d)}`;
      if (Math.abs(d) <= 1e-6) {
        for (const sign of [1, -1] as const) {
          const bx: number[] = [];
          const by: number[] = [];
          const bz: number[] = [];
          for (let i = -32; i <= 32; i++) {
            const s = (i / 32) * 1.8;
            if (traceAxis === "x") {
              bx.push(k);
              by.push(y0 + b * s);
              bz.push(z0 + sign * c * s);
            } else {
              bx.push(x0 + a * s);
              by.push(k);
              bz.push(z0 + sign * c * s);
            }
          }
          traceCurves.push({ x: bx, y: by, z: bz, name: `Generatriz ${traceAxis} = ${fmt(k)}` });
        }
        traceClassification = "Par de rectas generatrices que se cortan en el vértice";
      } else {
        const sMax = Math.max(0.6, Math.sqrt(Math.max(0.36, 1.8 * 1.8 - d * d)));
        for (const sign of [1, -1] as const) {
          const bx: number[] = [];
          const by: number[] = [];
          const bz: number[] = [];
          for (let i = -32; i <= 32; i++) {
            const s = (i / 32) * sMax;
            const zMag = Math.sqrt(d * d + s * s);
            if (traceAxis === "x") {
              bx.push(k);
              by.push(y0 + b * s);
              bz.push(z0 + sign * c * zMag);
            } else {
              bx.push(x0 + a * s);
              by.push(k);
              bz.push(z0 + sign * c * zMag);
            }
          }
          traceCurves.push({ x: bx, y: by, z: bz, name: `Traza ${traceAxis} = ${fmt(k)}` });
        }
        traceClassification = "Hipérbola vertical de dos ramas";
      }
    }
  } else if (preset === "elliptic-paraboloid") {
    title = "Paraboloide elíptico";
    canonicalLatex = `\\frac{${shiftLinear("z", z0)}}{${fmt(c)}} = \\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}}`;
    canonicalPlain = `(z - ${fmt(z0)})/${fmt(c)} = x²/${a2} + y²/${b2}`;
    traceSummaryXY = "Elipses si z > z₀ (vértice en z = z₀)";
    traceSummaryXZ = "Parábolas que abren hacia +Z";
    traceSummaryYZ = "Parábolas que abren hacia +Z";
    meshes.push(
      buildParamMesh(0, 2 * Math.PI, 0, 1.6, title, (u, v) => [
        x0 + a * v * Math.cos(u),
        y0 + b * v * Math.sin(u),
        z0 + c * v * v,
      ]),
    );
    if (traceAxis === "z") {
      const rhs = (k - z0) / c;
      if (rhs > 1e-6) {
        const rad = Math.sqrt(rhs);
        const cx: number[] = [];
        const cy: number[] = [];
        const cz: number[] = [];
        for (let i = 0; i <= 64; i++) {
          const t = (2 * Math.PI * i) / 64;
          cx.push(x0 + a * rad * Math.cos(t));
          cy.push(y0 + b * rad * Math.sin(t));
          cz.push(k);
        }
        traceCurves.push({ x: cx, y: cy, z: cz, name: `Traza z = ${fmt(k)}` });
        traceClassification = "Elipse de nivel horizontal";
        traceEquationLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} = ${fmt(rhs)}`;
      } else {
        traceClassification = Math.abs(rhs) <= 1e-6 ? "Vértice del paraboloide" : "Vacío (z < z₀)";
        traceEquationLatex = `z = ${fmt(k)}`;
      }
    } else {
      const cx: number[] = [];
      const cy: number[] = [];
      const cz: number[] = [];
      for (let i = -32; i <= 32; i++) {
        const s = (i / 32) * 1.6;
        if (traceAxis === "x") {
          const yVal = y0 + b * s;
          cx.push(k);
          cy.push(yVal);
          cz.push(z0 + c * (((k - x0) / a) ** 2 + s * s));
        } else {
          const xVal = x0 + a * s;
          cx.push(xVal);
          cy.push(k);
          cz.push(z0 + c * (s * s + ((k - y0) / b) ** 2));
        }
      }
      traceCurves.push({ x: cx, y: cy, z: cz, name: `Traza ${traceAxis} = ${fmt(k)}` });
      traceClassification = "Parábola vertical";
      traceEquationLatex =
        traceAxis === "x"
          ? `z = ${fmt(z0 + c * ((k - x0) / a) ** 2)} + \\frac{${fmt(c)}}{${b2}}${sy}`
          : `z = ${fmt(z0 + c * ((k - y0) / b) ** 2)} + \\frac{${fmt(c)}}{${a2}}${sx}`;
    }
  } else if (preset === "hyperbolic-paraboloid") {
    title = "Paraboloide hiperbólico (silla de montar)";
    canonicalLatex = `\\frac{${shiftLinear("z", z0)}}{${fmt(c)}} = \\frac{${sx}}{${a2}} - \\frac{${sy}}{${b2}}`;
    canonicalPlain = `(z - ${fmt(z0)})/${fmt(c)} = x²/${a2} - y²/${b2}`;
    traceSummaryXY = "Hipérbolas (dos rectas que se cruzan en z = z₀)";
    traceSummaryXZ = "Parábolas que abren hacia +Z (cóncavas hacia arriba)";
    traceSummaryYZ = "Parábolas que abren hacia -Z (cóncavas hacia abajo)";
    meshes.push(
      buildParamMesh(-1.6, 1.6, -1.6, 1.6, title, (u, v) => [
        x0 + a * u,
        y0 + b * v,
        z0 + c * (u * u - v * v),
      ]),
    );
    if (traceAxis === "z") {
      const rhs = (k - z0) / c;
      traceEquationLatex = `\\frac{${sx}}{${a2}} - \\frac{${sy}}{${b2}} = ${fmt(rhs)}`;
      if (Math.abs(rhs) <= 1e-6) {
        for (const sign of [1, -1] as const) {
          const bx: number[] = [];
          const by: number[] = [];
          const bz: number[] = [];
          for (let i = -32; i <= 32; i++) {
            const s = (i / 32) * 1.6;
            bx.push(x0 + a * s);
            by.push(y0 + sign * b * s);
            bz.push(k);
          }
          traceCurves.push({ x: bx, y: by, z: bz, name: `Recta silla z = ${fmt(k)}` });
        }
        traceClassification = "Par de rectas secantes en el punto silla";
      } else if (rhs > 0) {
        const sMax = Math.max(0.4, Math.sqrt(Math.max(0.16, 1.6 * 1.6 - rhs)));
        for (const sign of [1, -1] as const) {
          const bx: number[] = [];
          const by: number[] = [];
          const bz: number[] = [];
          for (let i = -32; i <= 32; i++) {
            const s = (i / 32) * sMax;
            bx.push(x0 + sign * a * Math.sqrt(rhs + s * s));
            by.push(y0 + b * s);
            bz.push(k);
          }
          traceCurves.push({ x: bx, y: by, z: bz, name: `Traza z = ${fmt(k)}` });
        }
        traceClassification = "Hipérbola horizontal (eje focal X)";
      } else {
        const rPos = -rhs;
        const sMax = Math.max(0.4, Math.sqrt(Math.max(0.16, 1.6 * 1.6 - rPos)));
        for (const sign of [1, -1] as const) {
          const bx: number[] = [];
          const by: number[] = [];
          const bz: number[] = [];
          for (let i = -32; i <= 32; i++) {
            const s = (i / 32) * sMax;
            bx.push(x0 + a * s);
            by.push(y0 + sign * b * Math.sqrt(rPos + s * s));
            bz.push(k);
          }
          traceCurves.push({ x: bx, y: by, z: bz, name: `Traza z = ${fmt(k)}` });
        }
        traceClassification = "Hipérbola horizontal (eje focal Y)";
      }
    } else {
      const cx: number[] = [];
      const cy: number[] = [];
      const cz: number[] = [];
      for (let i = -32; i <= 32; i++) {
        const s = (i / 32) * 1.6;
        if (traceAxis === "x") {
          cx.push(k);
          cy.push(y0 + b * s);
          cz.push(z0 + c * (((k - x0) / a) ** 2 - s * s));
        } else {
          cx.push(x0 + a * s);
          cy.push(k);
          cz.push(z0 + c * (s * s - ((k - y0) / b) ** 2));
        }
      }
      traceCurves.push({ x: cx, y: cy, z: cz, name: `Traza ${traceAxis} = ${fmt(k)}` });
      traceClassification =
        traceAxis === "x" ? "Parábola cóncava hacia abajo (-Z)" : "Parábola cóncava hacia arriba (+Z)";
      traceEquationLatex =
        traceAxis === "x"
          ? `z = ${fmt(z0 + c * ((k - x0) / a) ** 2)} - \\frac{${fmt(c)}}{${b2}}${sy}`
          : `z = ${fmt(z0 - c * ((k - y0) / b) ** 2)} + \\frac{${fmt(c)}}{${a2}}${sx}`;
    }
  } else {
    title = "Cilindro elíptico";
    canonicalLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} = 1,\\quad z \\in \\mathbb{R}`;
    canonicalPlain = `x²/${a2} + y²/${b2} = 1 (z libre)`;
    traceSummaryXY = "Elipse constante en todo plano z = k";
    traceSummaryXZ = "Par de rectas verticales paralelas";
    traceSummaryYZ = "Par de rectas verticales paralelas";
    meshes.push(
      buildParamMesh(0, 2 * Math.PI, -2, 2, title, (u, v) => [
        x0 + a * Math.cos(u),
        y0 + b * Math.sin(u),
        z0 + c * v,
      ]),
    );
    if (traceAxis === "z") {
      const cx: number[] = [];
      const cy: number[] = [];
      const cz: number[] = [];
      for (let i = 0; i <= 64; i++) {
        const t = (2 * Math.PI * i) / 64;
        cx.push(x0 + a * Math.cos(t));
        cy.push(y0 + b * Math.sin(t));
        cz.push(k);
      }
      traceCurves.push({ x: cx, y: cy, z: cz, name: `Directriz en z = ${fmt(k)}` });
      traceClassification = "Elipse directriz idéntica para todo z";
      traceEquationLatex = `\\frac{${sx}}{${a2}} + \\frac{${sy}}{${b2}} = 1`;
    } else {
      const d = traceAxis === "x" ? (k - x0) / a : (k - y0) / b;
      const rhs = 1 - d * d;
      if (rhs > 1e-6) {
        const offset = Math.sqrt(rhs);
        for (const sign of [-1, 1] as const) {
          const px = traceAxis === "x" ? k : x0 + sign * a * offset;
          const py = traceAxis === "x" ? y0 + sign * b * offset : k;
          traceCurves.push({
            x: [px, px],
            y: [py, py],
            z: [z0 - 2 * c, z0 + 2 * c],
            name: `Generatriz ${traceAxis} = ${fmt(k)}`,
          });
        }
        traceClassification = "Par de rectas generatrices paralelas al eje Z";
        traceEquationLatex =
          traceAxis === "x"
            ? `x = ${fmt(k)},\\; y = ${fmt(y0)} \\pm ${fmt(b * offset)}`
            : `y = ${fmt(k)},\\; x = ${fmt(x0)} \\pm ${fmt(a * offset)}`;
      } else if (Math.abs(rhs) <= 1e-6) {
        const px = traceAxis === "x" ? k : x0;
        const py = traceAxis === "x" ? y0 : k;
        traceCurves.push({
          x: [px, px],
          y: [py, py],
          z: [z0 - 2 * c, z0 + 2 * c],
          name: `Recta tangente ${traceAxis} = ${fmt(k)}`,
        });
        traceClassification = "Recta generatriz única (plano tangente)";
        traceEquationLatex = `${traceAxis} = ${fmt(k)},\\; ${traceAxis === "x" ? `y = ${fmt(y0)}` : `x = ${fmt(x0)}`}`;
      } else {
        traceClassification = "Conjunto vacío (plano exterior al cilindro)";
        traceEquationLatex = `${traceAxis} = ${fmt(k)} \\implies \\emptyset`;
      }
    }
  }

  // Plano de corte x = k, y = k o z = k
  const span = Math.max(a, b, c) * 1.45;
  const tracePlaneMesh = buildParamMesh(-span, span, -span, span, `Plano ${traceAxis} = ${fmt(k)}`, (u, v) =>
    traceAxis === "x"
      ? [k, y0 + u, z0 + v]
      : traceAxis === "y"
        ? [x0 + u, k, z0 + v]
        : [x0 + u, y0 + v, k],
  );

  return {
    preset,
    title,
    canonicalLatex,
    canonicalPlain,
    traceAxis,
    traceValue: k,
    traceEquationLatex,
    traceClassification,
    traceSummaryXY,
    traceSummaryXZ,
    traceSummaryYZ,
    meshes,
    traceCurves,
    tracePlaneMesh,
    steps: [
      {
        title: "Identificar la forma canónica y semiejes",
        expression: `${canonicalPlain}  (a = ${fmt(a)}, b = ${fmt(b)}, c = ${fmt(c)})`,
        explanation: `La estructura de signos de los términos cuadráticos define un ${title.toLowerCase()} centrado en (${fmt(x0)}, ${fmt(y0)}, ${fmt(z0)}).`,
      },
      {
        title: `Sustituir el plano de traza ${traceAxis} = ${fmt(k)}`,
        expression: `Corte con ${traceAxis} = ${fmt(k)}  ⇒  ${traceClassification}`,
        explanation: "Al fijar una coordenada constante se obtiene una sección cónica plana sobre el plano de corte.",
      },
      {
        title: "Analizar las familias de trazas paralelas a los planos coordenados",
        expression: `XY: ${traceSummaryXY} | XZ: ${traceSummaryXZ} | YZ: ${traceSummaryYZ}`,
        explanation: "Las tres familias de trazas permiten reconstruir geométricamente toda la superficie cuádrica en ℝ³.",
      },
    ],
  };
}

export interface Coord3DStudyResult {
  system: "cylindrical" | "spherical";
  cartesian: Vector3;
  cylindrical: { r: number; thetaRad: number; thetaDeg: number; z: number };
  spherical: { rho: number; thetaRad: number; thetaDeg: number; phiRad: number; phiDeg: number };
  mainEquationLatex: string;
  mainEquationPlain: string;
  jacobianLatex: string;
  constantSurfaces: QuadricMeshPatch[];
  basisVectors: Array<{ label: string; vec: Vector3; color: string }>;
  steps: ReportStepItem[];
}

export function computeCoord3DStudy(input: {
  system?: "cylindrical" | "spherical";
  point: Vector3;
}): Coord3DStudyResult {
  const system = input.system ?? "cylindrical";
  const [x, y, z] = input.point;
  const r = Math.hypot(x, y);
  const rho = Math.hypot(x, y, z);
  const thetaRad = Math.atan2(y, x);
  const thetaDeg = (thetaRad * 180) / Math.PI;
  const phiRad = rho > 1e-12 ? Math.acos(Math.max(-1, Math.min(1, z / rho))) : 0;
  const phiDeg = (phiRad * 180) / Math.PI;

  const ct = Math.cos(thetaRad);
  const st = Math.sin(thetaRad);
  const cp = Math.cos(phiRad);
  const sp = Math.sin(phiRad);

  const basisVectors: Array<{ label: string; vec: Vector3; color: string }> =
    system === "cylindrical"
      ? [
          { label: "e_r", vec: [ct, st, 0], color: "#0284c7" },
          { label: "e_θ", vec: [-st, ct, 0], color: "#f59e0b" },
          { label: "e_z", vec: [0, 0, 1], color: "#10b981" },
        ]
      : [
          { label: "e_ρ", vec: [sp * ct, sp * st, cp], color: "#0284c7" },
          { label: "e_φ", vec: [cp * ct, cp * st, -sp], color: "#e11d48" },
          { label: "e_θ", vec: [-st, ct, 0], color: "#f59e0b" },
        ];

  const constantSurfaces: QuadricMeshPatch[] = [];
  const nu = 26;
  const nv = 16;
  const buildSurface = (
    uMin: number,
    uMax: number,
    vMin: number,
    vMax: number,
    name: string,
    fn: (u: number, v: number) => Vector3,
  ): QuadricMeshPatch => {
    const mx: number[][] = [];
    const my: number[][] = [];
    const mz: number[][] = [];
    for (let i = 0; i <= nv; i++) {
      const v = vMin + (i / nv) * (vMax - vMin);
      const rx: number[] = [];
      const ry: number[] = [];
      const rz: number[] = [];
      for (let j = 0; j <= nu; j++) {
        const u = uMin + (j / nu) * (uMax - uMin);
        const [px, py, pz] = fn(u, v);
        rx.push(px);
        ry.push(py);
        rz.push(pz);
      }
      mx.push(rx);
      my.push(ry);
      mz.push(rz);
    }
    return { x: mx, y: my, z: mz, name };
  };

  if (system === "cylindrical") {
    const rEff = Math.max(0.5, r);
    const zMin = Math.min(0, z) - 1;
    const zMax = Math.max(0, z) + 1;
    constantSurfaces.push(
      buildSurface(0, 2 * Math.PI, zMin, zMax, `Cilindro r = ${fmt(r)}`, (u, v) => [
        rEff * Math.cos(u),
        rEff * Math.sin(u),
        v,
      ]),
      buildSurface(0, rEff * 1.25, zMin, zMax, `Semiplano θ = ${fmt(thetaDeg)}°`, (u, v) => [
        u * ct,
        u * st,
        v,
      ]),
    );
  } else {
    const rhoEff = Math.max(0.6, rho);
    constantSurfaces.push(
      buildSurface(0, 2 * Math.PI, 0, Math.PI, `Esfera ρ = ${fmt(rho)}`, (u, v) => [
        rhoEff * Math.sin(v) * Math.cos(u),
        rhoEff * Math.sin(v) * Math.sin(u),
        rhoEff * Math.cos(v),
      ]),
    );
    if (phiRad > 0.08 && phiRad < Math.PI - 0.08) {
      constantSurfaces.push(
        buildSurface(0, 2 * Math.PI, 0, rhoEff * 1.15, `Cono φ = ${fmt(phiDeg)}°`, (u, v) => [
          v * sp * Math.cos(u),
          v * sp * Math.sin(u),
          v * cp,
        ]),
      );
    }
  }

  const mainEquationLatex =
    system === "cylindrical"
      ? `P(x,y,z)=(${fmt(x)},\\;${fmt(y)},\\;${fmt(z)}) \\iff (r,\\theta,z)=\\left(${fmt(r)},\\;${fmt(thetaDeg)}^\\circ,\\;${fmt(z)}\\right)`
      : `P(x,y,z)=(${fmt(x)},\\;${fmt(y)},\\;${fmt(z)}) \\iff (\\rho,\\theta,\\phi)=\\left(${fmt(rho)},\\;${fmt(thetaDeg)}^\\circ,\\;${fmt(phiDeg)}^\\circ\\right)`;

  const mainEquationPlain =
    system === "cylindrical"
      ? `(r, θ, z) = (${fmt(r)}, ${fmt(thetaDeg)}°, ${fmt(z)})`
      : `(ρ, θ, φ) = (${fmt(rho)}, ${fmt(thetaDeg)}°, ${fmt(phiDeg)}°)`;

  const jacobianLatex =
    system === "cylindrical"
      ? `dV = r\\,dr\\,d\\theta\\,dz = ${fmt(r)}\\,dr\\,d\\theta\\,dz`
      : `dV = \\rho^2\\sin\\phi\\,d\\rho\\,d\\phi\\,d\\theta = ${fmt(rho * rho * Math.sin(phiRad))}\\,d\\rho\\,d\\phi\\,d\\theta`;

  return {
    system,
    cartesian: [x, y, z],
    cylindrical: { r, thetaRad, thetaDeg, z },
    spherical: { rho, thetaRad, thetaDeg, phiRad, phiDeg },
    mainEquationLatex,
    mainEquationPlain,
    jacobianLatex,
    constantSurfaces,
    basisVectors,
    steps: [
      {
        title: "Calcular el radio polar en el plano XY",
        expression: `r = √(x² + y²) = √((${fmt(x)})² + (${fmt(y)})²) = ${fmt(r)}`,
        explanation: "La distancia proyectada al eje Z es común a las coordenadas cilíndricas y esféricas.",
      },
      {
        title: "Determinar el ángulo acimutal θ con atención al cuadrante",
        expression: `θ = atan2(${fmt(y)}, ${fmt(x)}) = ${fmt(thetaRad)} rad = ${fmt(thetaDeg)}°`,
        explanation: "Se mide desde el semieje +X hacia +Y en el plano XY.",
      },
      system === "cylindrical"
        ? {
            title: "Conservar la cota vertical z para formar (r, θ, z)",
            expression: `(r, θ, z) = (${fmt(r)}, ${fmt(thetaDeg)}°, ${fmt(z)})`,
            explanation: "El punto queda en la intersección del cilindro r = cte, el semiplano θ = cte y el plano z = cte.",
          }
        : {
            title: "Calcular distancia radial ρ y colatitud φ desde +Z",
            expression: `ρ = √(x² + y² + z²) = ${fmt(rho)};  φ = arccos(z / ρ) = ${fmt(phiDeg)}°`,
            explanation: "En esféricas φ ∈ [0, π] se mide desde el semieje +Z.",
          },
    ],
  };
}

export interface LimitPathSample {
  label: string;
  kind: "line" | "parabola";
  paramValue: number;
  limitValue: number;
  x: number[];
  y: number[];
  z: number[];
  color: string;
}

export interface Limit2DStudyResult {
  functionExpr: string;
  point: [number, number];
  existsNumerically: boolean;
  estimatedLimit: number | null;
  minPathLimit: number;
  maxPathLimit: number;
  spread: number;
  statusBadge: string;
  diagnosis: string;
  paths: LimitPathSample[];
  steps: ReportStepItem[];
}

export function computeLimit2DStudy(input: {
  functionExpr: string;
  point: [number, number];
  slopes?: readonly number[];
  parabolas?: readonly number[];
  radius?: number;
  scope?: Record<string, number>;
}): Limit2DStudyResult {
  const [x0, y0] = input.point;
  const slopes = input.slopes && input.slopes.length > 0 ? input.slopes : [-2, -1, 0, 1, 2];
  const parabolas = input.parabolas && input.parabolas.length > 0 ? input.parabolas : [-1, 1];
  const radius = Math.max(0.5, input.radius ?? 2);
  const scope = input.scope ?? {};
  const compiled = compileExpression(input.functionExpr);

  const evalAt = (x: number, y: number): number => {
    try {
      return evaluateExpression(compiled, { ...scope, x, y });
    } catch {
      return Number.NaN;
    }
  };

  const palette = ["#e11d48", "#0284c7", "#f59e0b", "#10b981", "#9333ea", "#ea580c", "#06b6d4"];
  const paths: LimitPathSample[] = [];
  let colorIdx = 0;

  const sampleCurve = (
    label: string,
    kind: "line" | "parabola",
    paramValue: number,
    yOfDx: (dx: number) => number,
  ) => {
    const xs: number[] = [];
    const ys: number[] = [];
    const zs: number[] = [];
    const n = 40;
    for (let i = -n; i <= n; i++) {
      if (i === 0) continue; // skip exact singularity
      const frac = i / n;
      const dx = frac * radius * 0.7;
      const dy = yOfDx(dx);
      if (Math.hypot(dx, dy) > radius) continue;
      const x = x0 + dx;
      const y = y0 + dy;
      const z = evalAt(x, y);
      if (Number.isFinite(z) && Math.abs(z) < 1e4) {
        xs.push(x);
        ys.push(y);
        zs.push(z);
      }
    }
    const eps = 1e-4;
    const zPlus = evalAt(x0 + eps, y0 + yOfDx(eps));
    const zMinus = evalAt(x0 - eps, y0 + yOfDx(-eps));
    const limitValue =
      Number.isFinite(zPlus) && Number.isFinite(zMinus)
        ? 0.5 * (zPlus + zMinus)
        : Number.isFinite(zPlus)
          ? zPlus
          : zMinus;
    paths.push({
      label,
      kind,
      paramValue,
      limitValue,
      x: xs,
      y: ys,
      z: zs,
      color: palette[colorIdx++ % palette.length]!,
    });
  };

  for (const m of slopes) {
    sampleCurve(`Recta m = ${fmt(m)}`, "line", m, (dx) => m * dx);
  }
  for (const k of parabolas) {
    sampleCurve(`Parábola k = ${fmt(k)}`, "parabola", k, (dx) => k * dx * dx);
  }

  // Also test axis y -> y0 along x = x0
  const zAxisYPlus = evalAt(x0, y0 + 1e-4);
  const zAxisYMinus = evalAt(x0, y0 - 1e-4);

  const finiteLimits = paths.map((p) => p.limitValue).filter(Number.isFinite);
  if (Number.isFinite(zAxisYPlus)) finiteLimits.push(zAxisYPlus);
  if (Number.isFinite(zAxisYMinus)) finiteLimits.push(zAxisYMinus);

  const minPathLimit = finiteLimits.length > 0 ? Math.min(...finiteLimits) : Number.NaN;
  const maxPathLimit = finiteLimits.length > 0 ? Math.max(...finiteLimits) : Number.NaN;
  const spread =
    finiteLimits.length > 0 ? Math.abs(maxPathLimit - minPathLimit) : Number.POSITIVE_INFINITY;
  const existsNumerically = finiteLimits.length > 0 && spread < 1e-2;
  const estimatedLimit = existsNumerically
    ? finiteLimits.reduce((acc, v) => acc + v, 0) / finiteLimits.length
    : null;

  const statusBadge = existsNumerically
    ? `Coincidencia en trayectorias (L ≈ ${fmt(estimatedLimit!)})`
    : "Límite NO existe (depende de la trayectoria)";

  const minPath = paths.find((p) => Math.abs(p.limitValue - minPathLimit) < 1e-4) ?? paths[0];
  const maxPath = paths.find((p) => Math.abs(p.limitValue - maxPathLimit) < 1e-4) ?? paths[paths.length - 1];

  const diagnosis = existsNumerically
    ? `Todas las trayectorias rectas y parabólicas evaluadas convergen a L ≈ ${fmt(estimatedLimit!)}. (Recuerda: coincidir en finitas trayectorias sugiere existencia, pero debe justificarse por acotación o polares).`
    : `Al acercarse por ${minPath?.label ?? "C₁"} se obtiene ${fmt(minPathLimit)}, mientras que por ${maxPath?.label ?? "C₂"} se obtiene ${fmt(maxPathLimit)}. Como los límites laterales por caminos distintos difieren, el límite doble NO existe.`;

  return {
    functionExpr: input.functionExpr,
    point: [x0, y0],
    existsNumerically,
    estimatedLimit,
    minPathLimit,
    maxPathLimit,
    spread,
    statusBadge,
    diagnosis,
    paths,
    steps: [
      {
        title: "Aproximación mediante haz de rectas y - y₀ = m(x - x₀)",
        expression: paths
          .filter((p) => p.kind === "line")
          .map((p) => `${p.label}: L ≈ ${fmt(p.limitValue)}`)
          .join("  |  "),
        explanation: "Se evalúa el comportamiento de f(x, y) a lo largo de rectas con distintas pendientes que pasan por P₀.",
      },
      {
        title: "Aproximación mediante haz de parábolas y - y₀ = k(x - x₀)²",
        expression: paths
          .filter((p) => p.kind === "parabola")
          .map((p) => `${p.label}: L ≈ ${fmt(p.limitValue)}`)
          .join("  |  "),
        explanation: "Algunas funciones tienen el mismo límite en todas las rectas pero difieren sobre trayectorias parabólicas.",
      },
      {
        title: "Criterio de unicidad del límite multivariable",
        expression: existsNumerically
          ? `ΔL = |L_max - L_min| = ${fmt(spread)} ≈ 0  ⇒  Candidato L ≈ ${fmt(estimatedLimit!)}`
          : `L(${minPath?.label ?? "C₁"}) = ${fmt(minPathLimit)} ≠ L(${maxPath?.label ?? "C₂"}) = ${fmt(maxPathLimit)}  ⇒  No existe`,
        explanation: diagnosis,
      },
    ],
  };
}

export type CriticalPointClassification =
  | "local-min"
  | "local-max"
  | "saddle"
  | "inconclusive"
  | "non-critical";

export interface Hessian3DStudyResult {
  functionExpr: string;
  point: [number, number];
  z0: number;
  fx: number;
  fy: number;
  gradNorm: number;
  fxx: number;
  fyy: number;
  fxy: number;
  discriminant: number;
  eigenvalues: [number, number];
  classification: CriticalPointClassification;
  classificationLabel: string;
  taylor2Latex: string;
  taylor2Plain: string;
  evalTaylor2: (x: number, y: number) => number;
  steps: ReportStepItem[];
}

export function computeHessian3DStudy(input: {
  functionExpr: string;
  point: [number, number];
  scope?: Record<string, number>;
}): Hessian3DStudyResult {
  const [x0, y0] = input.point;
  const scope = input.scope ?? {};
  const compiled = compileExpression(input.functionExpr);
  const f = (x: number, y: number): number => evaluateExpression(compiled, { ...scope, x, y });

  const h = 1e-4;
  const z0 = f(x0, y0);
  const fx = (f(x0 + h, y0) - f(x0 - h, y0)) / (2 * h);
  const fy = (f(x0, y0 + h) - f(x0, y0 - h)) / (2 * h);
  const gradNorm = Math.hypot(fx, fy);

  const fxx = (f(x0 + h, y0) - 2 * z0 + f(x0 - h, y0)) / (h * h);
  const fyy = (f(x0, y0 + h) - 2 * z0 + f(x0, y0 - h)) / (h * h);
  const fxy =
    (f(x0 + h, y0 + h) - f(x0 + h, y0 - h) - f(x0 - h, y0 + h) + f(x0 - h, y0 - h)) /
    (4 * h * h);

  const discriminant = fxx * fyy - fxy * fxy;
  const trace = fxx + fyy;
  const root = Math.sqrt(Math.max(0, 0.25 * (fxx - fyy) ** 2 + fxy * fxy));
  const eigenvalues: [number, number] = [0.5 * trace - root, 0.5 * trace + root];

  let classification: CriticalPointClassification;
  let classificationLabel: string;
  if (gradNorm > 1e-2) {
    classification = "non-critical";
    classificationLabel = "Punto regular (∇f ≠ 0, no es punto crítico)";
  } else if (discriminant > 1e-5 && fxx > 0) {
    classification = "local-min";
    classificationLabel = "Mínimo local estricto (D > 0, f_xx > 0)";
  } else if (discriminant > 1e-5 && fxx < 0) {
    classification = "local-max";
    classificationLabel = "Máximo local estricto (D > 0, f_xx < 0)";
  } else if (discriminant < -1e-5) {
    classification = "saddle";
    classificationLabel = "Punto silla / ensilladura (D < 0)";
  } else {
    classification = "inconclusive";
    classificationLabel = "Criterio no concluyente (D ≈ 0)";
  }

  const dxStr = Math.abs(x0) < 1e-12 ? "x" : x0 > 0 ? `(x-${fmt(x0)})` : `(x+${fmt(Math.abs(x0))})`;
  const dyStr = Math.abs(y0) < 1e-12 ? "y" : y0 > 0 ? `(y-${fmt(y0)})` : `(y+${fmt(Math.abs(y0))})`;
  const taylor2Latex = `T_2(x,y) = ${fmt(z0)} + (${fmt(fx)})${dxStr} + (${fmt(fy)})${dyStr} + \\frac{1}{2}\\left[(${fmt(fxx)})${dxStr}^2 + 2(${fmt(fxy)})${dxStr}${dyStr} + (${fmt(fyy)})${dyStr}^2\\right]`;
  const taylor2Plain = `T₂(x,y) = ${fmt(z0)} + ${fmt(fx)}${dxStr} + ${fmt(fy)}${dyStr} + 0.5*(${fmt(fxx)}${dxStr}² + 2*${fmt(fxy)}${dxStr}${dyStr} + ${fmt(fyy)}${dyStr}²)`;

  const evalTaylor2 = (x: number, y: number): number => {
    const dx = x - x0;
    const dy = y - y0;
    return z0 + fx * dx + fy * dy + 0.5 * (fxx * dx * dx + 2 * fxy * dx * dy + fyy * dy * dy);
  };

  return {
    functionExpr: input.functionExpr,
    point: [x0, y0],
    z0,
    fx,
    fy,
    gradNorm,
    fxx,
    fyy,
    fxy,
    discriminant,
    eigenvalues,
    classification,
    classificationLabel,
    taylor2Latex,
    taylor2Plain,
    evalTaylor2,
    steps: [
      {
        title: "Verificar condición estacionaria de primer orden",
        expression: `∇f(${fmt(x0)}, ${fmt(y0)}) = (${fmt(fx)}, ${fmt(fy)}),  ‖∇f‖ = ${fmt(gradNorm)}`,
        explanation:
          gradNorm <= 1e-2
            ? "El gradiente se anula en P₀, por lo que es un punto crítico estacionario."
            : "El gradiente no es nulo en P₀; el polinomio de Taylor describe la curvatura local en un punto regular.",
      },
      {
        title: "Construir la matriz Hessiana de segundas derivadas",
        expression: `f_xx = ${fmt(fxx)},  f_yy = ${fmt(fyy)},  f_xy = ${fmt(fxy)}`,
        explanation: "Las segundas derivadas parciales capturan la concavidad en X, en Y y la torsión cruzada.",
      },
      {
        title: "Aplicar el criterio del discriminante D = det(H)",
        expression: `D = (${fmt(fxx)})(${fmt(fyy)}) - (${fmt(fxy)})² = ${fmt(discriminant)}  ⇒  ${classificationLabel}`,
        explanation: `Autovalores de la Hessiana: λ₁ = ${fmt(eigenvalues[0])}, λ₂ = ${fmt(eigenvalues[1])}.`,
      },
    ],
  };
}

export interface LagrangeCandidatePoint {
  x: number;
  y: number;
  fVal: number;
  lambda: number;
  gradF: [number, number];
  gradG: [number, number];
}

export interface LagrangeStudyResult {
  objectiveExpr: string;
  constraintExpr: string;
  constraintValue: number;
  constraintCurve: Array<[number, number, number]>;
  constraintSegments: Array<Array<[number, number, number]>>;
  maxPoint: LagrangeCandidatePoint | null;
  minPoint: LagrangeCandidatePoint | null;
  steps: ReportStepItem[];
}

export function computeLagrangeStudy(input: {
  objectiveExpr: string;
  constraintExpr: string;
  constraintValue: number;
  xDomain?: [number, number];
  yDomain?: [number, number];
  scope?: Record<string, number>;
}): LagrangeStudyResult {
  const scope = input.scope ?? {};
  const xDomain = input.xDomain ?? [-3, 3];
  const yDomain = input.yDomain ?? [-3, 3];
  const c = input.constraintValue;
  const fComp = compileExpression(input.objectiveExpr);
  const gComp = compileExpression(input.constraintExpr);

  const f = (x: number, y: number): number => evaluateExpression(fComp, { ...scope, x, y });
  const g = (x: number, y: number): number => evaluateExpression(gComp, { ...scope, x, y }) - c;

  const h = 1e-4;
  const gradFAt = (x: number, y: number): [number, number] => [
    (f(x + h, y) - f(x - h, y)) / (2 * h),
    (f(x, y + h) - f(x, y - h)) / (2 * h),
  ];
  const gradGAt = (x: number, y: number): [number, number] => [
    (g(x + h, y) - g(x - h, y)) / (2 * h),
    (g(x, y + h) - g(x, y - h)) / (2 * h),
  ];

  // Extract points along g(x, y) - c = 0 on a 70x70 grid with Newton refinement
  const n = 64;
  const [xMin, xMax] = xDomain;
  const [yMin, yMax] = yDomain;
  const dx = (xMax - xMin) / n;
  const dy = (yMax - yMin) / n;
  const rawPts: Array<[number, number]> = [];

  const refineOnConstraint = (xInit: number, yInit: number): [number, number] | null => {
    let x = xInit;
    let y = yInit;
    for (let iter = 0; iter < 5; iter++) {
      const val = g(x, y);
      if (!Number.isFinite(val)) return null;
      if (Math.abs(val) < 1e-7) break;
      const [gx, gy] = gradGAt(x, y);
      const g2 = gx * gx + gy * gy;
      if (g2 < 1e-12) break;
      x -= (val * gx) / g2;
      y -= (val * gy) / g2;
    }
    return Math.abs(g(x, y)) < 1e-3 ? [x, y] : null;
  };

  for (let i = 0; i < n; i++) {
    const xA = xMin + i * dx;
    const xB = xA + dx;
    for (let j = 0; j < n; j++) {
      const yA = yMin + j * dy;
      const yB = yA + dy;
      const g00 = g(xA, yA);
      const g10 = g(xB, yA);
      const g01 = g(xA, yB);
      if (Number.isFinite(g00) && Number.isFinite(g10) && g00 * g10 <= 0) {
        const t = Math.abs(g00 - g10) > 1e-12 ? g00 / (g00 - g10) : 0.5;
        const pt = refineOnConstraint(xA + t * dx, yA);
        if (pt) rawPts.push(pt);
      }
      if (Number.isFinite(g00) && Number.isFinite(g01) && g00 * g01 <= 0) {
        const t = Math.abs(g00 - g01) > 1e-12 ? g00 / (g00 - g01) : 0.5;
        const pt = refineOnConstraint(xA, yA + t * dy);
        if (pt) rawPts.push(pt);
      }
    }
  }

  // Deduplicate nearby grid-crossing samples before chaining
  const cellDiag = Math.hypot(dx, dy);
  const dedupTol = cellDiag * 0.15;
  const uniquePts: Array<[number, number]> = [];
  for (const pt of rawPts) {
    if (
      pt[0] < xMin - cellDiag * 0.5 ||
      pt[0] > xMax + cellDiag * 0.5 ||
      pt[1] < yMin - cellDiag * 0.5 ||
      pt[1] > yMax + cellDiag * 0.5
    ) {
      continue;
    }
    const duplicate = uniquePts.some((u) => Math.hypot(u[0] - pt[0], u[1] - pt[1]) < dedupTol);
    if (!duplicate) uniquePts.push(pt);
  }

  // Chain points into continuous polyline segments (supports closed loops, open lines, and multi-branch curves)
  const maxStep = cellDiag * 2.75;
  const visited = new Uint8Array(uniquePts.length);
  const rawSegments: Array<Array<[number, number]>> = [];

  for (let start = 0; start < uniquePts.length; start++) {
    if (visited[start]) continue;
    visited[start] = 1;
    const chain: Array<[number, number]> = [uniquePts[start]!];

    const extend = (appendAtEnd: boolean) => {
      for (;;) {
        const tip = appendAtEnd ? chain[chain.length - 1]! : chain[0]!;
        let bestIdx = -1;
        let bestDist = maxStep;
        for (let k = 0; k < uniquePts.length; k++) {
          if (visited[k]) continue;
          const d = Math.hypot(uniquePts[k]![0] - tip[0], uniquePts[k]![1] - tip[1]);
          if (d < bestDist) {
            bestDist = d;
            bestIdx = k;
          }
        }
        if (bestIdx === -1) break;
        visited[bestIdx] = 1;
        if (appendAtEnd) chain.push(uniquePts[bestIdx]!);
        else chain.unshift(uniquePts[bestIdx]!);
      }
    };

    extend(true);
    extend(false);

    if (chain.length >= 2) {
      const first = chain[0]!;
      const last = chain[chain.length - 1]!;
      if (chain.length >= 6 && Math.hypot(first[0] - last[0], first[1] - last[1]) < maxStep) {
        chain.push(first);
      }
      rawSegments.push(chain);
    }
  }

  const constraintSegments: Array<Array<[number, number, number]>> = [];
  const constraintCurve: Array<[number, number, number]> = [];
  let maxPoint: LagrangeCandidatePoint | null = null;
  let minPoint: LagrangeCandidatePoint | null = null;

  for (const seg of rawSegments) {
    const seg3d: Array<[number, number, number]> = [];
    for (const [px, py] of seg) {
      const fVal = f(px, py);
      if (!Number.isFinite(fVal)) continue;
      const pt3: [number, number, number] = [px, py, fVal];
      seg3d.push(pt3);
      constraintCurve.push(pt3);
      const gf = gradFAt(px, py);
      const gg = gradGAt(px, py);
      const ggNormSq = gg[0] * gg[0] + gg[1] * gg[1];
      const lambda = ggNormSq > 1e-10 ? (gf[0] * gg[0] + gf[1] * gg[1]) / ggNormSq : 0;
      const cand: LagrangeCandidatePoint = { x: px, y: py, fVal, lambda, gradF: gf, gradG: gg };
      if (!maxPoint || fVal > maxPoint.fVal) maxPoint = cand;
      if (!minPoint || fVal < minPoint.fVal) minPoint = cand;
    }
    if (seg3d.length >= 2) {
      constraintSegments.push(seg3d);
    }
  }

  return {
    objectiveExpr: input.objectiveExpr,
    constraintExpr: input.constraintExpr,
    constraintValue: c,
    constraintCurve,
    constraintSegments,
    maxPoint,
    minPoint,
    steps: [
      {
        title: "Plantear el sistema de multiplicadores de Lagrange",
        expression: `∇f(x, y) = λ ∇g(x, y),   g(x, y) = ${fmt(c)}`,
        explanation: "En un extremo restringido, las curvas de nivel de f(x, y) son tangentes a la curva de restricción g(x, y) = c.",
      },
      {
        title: "Identificar el máximo restringido sobre g(x, y) = c",
        expression: maxPoint
          ? `P_max ≈ (${fmt(maxPoint.x)}, ${fmt(maxPoint.y)})  ⇒  f_max ≈ ${fmt(maxPoint.fVal)}  (λ ≈ ${fmt(maxPoint.lambda)})`
          : "No se encontraron puntos de la restricción en el dominio actual.",
        explanation: "Punto de la curva de restricción donde la función objetivo alcanza su mayor cota.",
      },
      {
        title: "Identificar el mínimo restringido sobre g(x, y) = c",
        expression: minPoint
          ? `P_min ≈ (${fmt(minPoint.x)}, ${fmt(minPoint.y)})  ⇒  f_min ≈ ${fmt(minPoint.fVal)}  (λ ≈ ${fmt(minPoint.lambda)})`
          : "No se encontraron puntos de la restricción en el dominio actual.",
        explanation: "Punto de la curva de restricción donde la función objetivo alcanza su menor cota.",
      },
    ],
  };
}
