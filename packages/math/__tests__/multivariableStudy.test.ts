import { describe, expect, it } from "vitest";
import {
  computeCoord3DStudy,
  computeHessian3DStudy,
  computeLagrangeStudy,
  computeLimit2DStudy,
  computeQuadric3DStudy,
  type QuadricPresetKind,
} from "../src/multivariableStudy.js";

function evalQuadricResidual(
  preset: QuadricPresetKind,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  c: number,
  center: [number, number, number],
): number {
  const u = (x - center[0]) / a;
  const v = (y - center[1]) / b;
  const w = (z - center[2]) / c;
  switch (preset) {
    case "ellipsoid":
      return u * u + v * v + w * w - 1;
    case "hyperboloid-one":
      return u * u + v * v - w * w - 1;
    case "hyperboloid-two":
      return w * w - u * u - v * v - 1;
    case "elliptic-cone":
      return u * u + v * v - w * w;
    case "elliptic-paraboloid":
      return u * u + v * v - w;
    case "hyperbolic-paraboloid":
      return u * u - v * v - w;
    case "cylinder":
      return u * u + v * v - 1;
  }
}

describe("computeQuadric3DStudy", () => {
  const presets: QuadricPresetKind[] = [
    "ellipsoid",
    "hyperboloid-one",
    "hyperboloid-two",
    "elliptic-cone",
    "elliptic-paraboloid",
    "hyperbolic-paraboloid",
    "cylinder",
  ];
  const axes: Array<"x" | "y" | "z"> = ["x", "y", "z"];

  for (const preset of presets) {
    for (const axis of axes) {
      it(`computes exact trace points for ${preset} along ${axis} = k`, () => {
        const a = 2;
        const b = 1.5;
        const c = 1.2;
        const center: [number, number, number] = [0.2, -0.3, 0.1];
        // Choose a cutting value guaranteed to intersect each quadric
        const k =
          preset === "hyperboloid-two" && axis === "z"
            ? center[2] + c * 1.5
            : axis === "x"
              ? center[0] + 0.5
              : axis === "y"
                ? center[1] + 0.4
                : center[2] + 0.6;

        const study = computeQuadric3DStudy({ preset, a, b, c, center, traceAxis: axis, traceValue: k });
        expect(study.meshes.length).toBeGreaterThan(0);
        expect(study.traceCurves.length).toBeGreaterThan(0);

        for (const curve of study.traceCurves) {
          expect(curve.x.length).toBeGreaterThan(1);
          for (let i = 0; i < curve.x.length; i++) {
            const px = curve.x[i]!;
            const py = curve.y[i]!;
            const pz = curve.z[i]!;
            if (axis === "x") expect(px).toBeCloseTo(k, 8);
            if (axis === "y") expect(py).toBeCloseTo(k, 8);
            if (axis === "z") expect(pz).toBeCloseTo(k, 8);
            expect(Math.abs(evalQuadricResidual(preset, px, py, pz, a, b, c, center))).toBeLessThan(1e-6);
          }
        }
      });
    }
  }

  it("handles degenerate and empty cuts cleanly", () => {
    const emptyEllipsoid = computeQuadric3DStudy({ preset: "ellipsoid", a: 2, b: 1.5, c: 1.2, traceAxis: "z", traceValue: 5 });
    expect(emptyEllipsoid.traceCurves).toHaveLength(0);

    const emptyGap = computeQuadric3DStudy({ preset: "hyperboloid-two", a: 2, b: 1.5, c: 1.2, traceAxis: "z", traceValue: 0 });
    expect(emptyGap.traceCurves).toHaveLength(0);

    const saddleLines = computeQuadric3DStudy({ preset: "hyperbolic-paraboloid", a: 2, b: 1.5, c: 1, traceAxis: "z", traceValue: 0 });
    expect(saddleLines.traceCurves).toHaveLength(2);

    const coneGeneratrices = computeQuadric3DStudy({ preset: "elliptic-cone", a: 2, b: 1.5, c: 1.2, traceAxis: "x", traceValue: 0 });
    expect(coneGeneratrices.traceCurves).toHaveLength(2);

    const emptyCylinder = computeQuadric3DStudy({ preset: "cylinder", a: 2, b: 1.5, c: 1.2, traceAxis: "x", traceValue: 4 });
    expect(emptyCylinder.traceCurves).toHaveLength(0);
  });
});

describe("computeCoord3DStudy", () => {
  it("converts Cartesian to cylindrical and spherical accurately with orthonormal basis", () => {
    for (const system of ["cylindrical", "spherical"] as const) {
      const study = computeCoord3DStudy({ system, point: [2, 2, 3] });
      const { r, thetaRad, z } = study.cylindrical;
      const { rho, phiRad } = study.spherical;

      expect(r * Math.cos(thetaRad)).toBeCloseTo(2, 9);
      expect(r * Math.sin(thetaRad)).toBeCloseTo(2, 9);
      expect(z).toBeCloseTo(3, 9);

      expect(rho * Math.sin(phiRad) * Math.cos(thetaRad)).toBeCloseTo(2, 9);
      expect(rho * Math.sin(phiRad) * Math.sin(thetaRad)).toBeCloseTo(2, 9);
      expect(rho * Math.cos(phiRad)).toBeCloseTo(3, 9);

      expect(study.basisVectors).toHaveLength(3);
      for (let i = 0; i < 3; i++) {
        const u = study.basisVectors[i]!.vec;
        expect(Math.hypot(u[0], u[1], u[2])).toBeCloseTo(1, 9);
        for (let j = i + 1; j < 3; j++) {
          const v = study.basisVectors[j]!.vec;
          expect(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]).toBeCloseTo(0, 9);
        }
      }
    }
  });
});

describe("computeLimit2DStudy", () => {
  it("detects non-existence along straight lines for xy/(x^2+y^2)", () => {
    const study = computeLimit2DStudy({ functionExpr: "(x*y)/(x^2 + y^2)", point: [0, 0] });
    expect(study.existsNumerically).toBe(false);
    expect(study.spread).toBeGreaterThan(0.5);
  });

  it("detects non-existence along parabolas when all lines agree for (x^2*y)/(x^4+y^2)", () => {
    const study = computeLimit2DStudy({ functionExpr: "(x^2*y)/(x^4 + y^2)", point: [0, 0] });
    expect(study.existsNumerically).toBe(false);
    const parabolaPos = study.paths.find((p) => p.kind === "parabola" && p.paramValue === 1);
    expect(parabolaPos?.limitValue).toBeCloseTo(0.5, 2);
  });

  it("recognizes numeric agreement for (x^2*y)/(x^2+y^2)", () => {
    const study = computeLimit2DStudy({ functionExpr: "(x^2*y)/(x^2 + y^2)", point: [0, 0] });
    expect(study.existsNumerically).toBe(true);
    expect(study.estimatedLimit).toBeCloseTo(0, 4);
  });
});

describe("computeHessian3DStudy", () => {
  it("classifies local min, local max, saddle, and non-critical points accurately", () => {
    const minStudy = computeHessian3DStudy({ functionExpr: "x^2 + y^2", point: [0, 0] });
    expect(minStudy.classification).toBe("local-min");
    expect(minStudy.discriminant).toBeCloseTo(4, 2);
    expect(minStudy.evalTaylor2(1, 2)).toBeCloseTo(5, 3);

    const maxStudy = computeHessian3DStudy({ functionExpr: "-x^2 - 2*y^2", point: [0, 0] });
    expect(maxStudy.classification).toBe("local-max");
    expect(maxStudy.discriminant).toBeCloseTo(8, 2);

    const saddleStudy = computeHessian3DStudy({ functionExpr: "x^2 - y^2", point: [0, 0] });
    expect(saddleStudy.classification).toBe("saddle");
    expect(saddleStudy.discriminant).toBeCloseTo(-4, 2);

    const regularStudy = computeHessian3DStudy({ functionExpr: "x^2 + y^2", point: [1, 1] });
    expect(regularStudy.classification).toBe("non-critical");
  });
});

describe("computeLagrangeStudy", () => {
  it("finds exact optima on a closed circle constraint", () => {
    const study = computeLagrangeStudy({
      objectiveExpr: "x + 2*y",
      constraintExpr: "x^2 + y^2",
      constraintValue: 4,
      xDomain: [-3, 3],
      yDomain: [-3, 3],
    });
    expect(study.constraintSegments.length).toBe(1);
    expect(study.maxPoint?.fVal).toBeCloseTo(2 * Math.sqrt(5), 1);
    expect(study.minPoint?.fVal).toBeCloseTo(-2 * Math.sqrt(5), 1);
  });

  it("chains open linear and multi-branch hyperbolic constraints without spurious cross-graph chords", () => {
    const linear = computeLagrangeStudy({
      objectiveExpr: "x^2 + y^2",
      constraintExpr: "x + y",
      constraintValue: 2,
      xDomain: [-3, 3],
      yDomain: [-3, 3],
    });
    expect(linear.constraintSegments.length).toBeGreaterThanOrEqual(1);
    expect(linear.minPoint?.fVal).toBeCloseTo(2, 1);
    for (const seg of linear.constraintSegments) {
      for (let i = 1; i < seg.length; i++) {
        const jump = Math.hypot(seg[i]![0] - seg[i - 1]![0], seg[i]![1] - seg[i - 1]![1]);
        expect(jump).toBeLessThan(0.5);
      }
    }

    const hyperbola = computeLagrangeStudy({
      objectiveExpr: "x^2 + y^2",
      constraintExpr: "x * y",
      constraintValue: 1,
      xDomain: [-3, 3],
      yDomain: [-3, 3],
    });
    expect(hyperbola.constraintSegments.length).toBe(2);
    for (const seg of hyperbola.constraintSegments) {
      for (let i = 1; i < seg.length; i++) {
        const jump = Math.hypot(seg[i]![0] - seg[i - 1]![0], seg[i]![1] - seg[i - 1]![1]);
        expect(jump).toBeLessThan(0.5);
      }
    }
  });
});
