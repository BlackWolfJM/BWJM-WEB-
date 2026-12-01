import { describe, expect, it } from "vitest";
import {
  computeDoubleIntegral3DStudy,
  computeJacobian2DStudy,
  computeLineIntegralStudy,
  computeParametricSurfaceStudy,
  computeVectorTheorem3DStudy,
} from "../src/vectorCalculusStudy.js";

describe("computeDoubleIntegral3DStudy", () => {
  it("integrates rectangular, Type I, and polar regions accurately", () => {
    const rect = computeDoubleIntegral3DStudy({
      functionExpr: "x + y",
      regionType: "rect",
      xDomain: [0, 2],
      yDomain: [0, 2],
      nx: 6,
      ny: 6,
    });
    expect(rect.regionArea).toBeCloseTo(4, 3);
    expect(rect.integralValue).toBeCloseTo(8, 2);
    expect(rect.averageValue).toBeCloseTo(2, 2);
    expect(rect.prisms).toHaveLength(36);

    const type1 = computeDoubleIntegral3DStudy({
      functionExpr: "1",
      regionType: "type1",
      xDomain: [0, 2],
      yLower: "0",
      yUpper: "2 - x",
      nx: 6,
      ny: 6,
    });
    expect(type1.regionArea).toBeCloseTo(2, 2);
    expect(type1.integralValue).toBeCloseTo(2, 2);

    const polar = computeDoubleIntegral3DStudy({
      functionExpr: "4 - x^2 - y^2",
      regionType: "polar",
      rDomain: [0, 2],
      thetaDomain: [0, 2 * Math.PI],
      nx: 5,
      ny: 8,
    });
    expect(polar.regionArea).toBeCloseTo(4 * Math.PI, 1);
    expect(polar.integralValue).toBeCloseTo(8 * Math.PI, 1);
  });
});

describe("computeJacobian2DStudy", () => {
  it("computes polar, affine, and orientation-reversing Jacobians accurately", () => {
    const polar = computeJacobian2DStudy({
      xExpr: "u * cos(v)",
      yExpr: "u * sin(v)",
      uDomain: [0, 2],
      vDomain: [0, Math.PI / 2],
      point: [1.5, Math.PI / 4],
    });
    expect(polar.detAtPoint).toBeCloseTo(1.5, 4);
    expect(polar.imageArea).toBeCloseTo(Math.PI, 1);

    const affine = computeJacobian2DStudy({
      xExpr: "2*u + v",
      yExpr: "u + 3*v",
      uDomain: [0, 2],
      vDomain: [0, 2],
      point: [1, 1],
    });
    expect(affine.detAtPoint).toBeCloseTo(5, 4);
    expect(affine.avgScale).toBeCloseTo(5, 2);

    const flipped = computeJacobian2DStudy({
      xExpr: "v",
      yExpr: "u",
      uDomain: [0, 1],
      vDomain: [0, 1],
      point: [0.5, 0.5],
    });
    expect(flipped.detAtPoint).toBeCloseTo(-1, 4);
    expect(flipped.orientationLabel).toContain("Invierte");
  });
});

describe("computeLineIntegralStudy", () => {
  it("verifies Green's theorem, conservative fields, and open path work", () => {
    const green = computeLineIntegralStudy({
      fieldP: "-y",
      fieldQ: "x",
      xExpr: "2 * cos(t)",
      yExpr: "2 * sin(t)",
      tDomain: [0, 2 * Math.PI],
      closed: true,
    });
    expect(green.workIntegral).toBeCloseTo(8 * Math.PI, 1);
    expect(green.arcLength).toBeCloseTo(4 * Math.PI, 1);
    expect(green.greenDoubleIntegral).not.toBeNull();
    expect(green.greenDoubleIntegral!).toBeCloseTo(8 * Math.PI, 0);
    expect(green.isConservativeApprox).toBe(false);

    const conservative = computeLineIntegralStudy({
      fieldP: "2 * x",
      fieldQ: "2 * y",
      xExpr: "2 * cos(t)",
      yExpr: "1.5 * sin(t)",
      tDomain: [0, 2 * Math.PI],
      closed: true,
    });
    expect(Math.abs(conservative.workIntegral)).toBeLessThan(1e-4);
    expect(conservative.isConservativeApprox).toBe(true);

    const openPath = computeLineIntegralStudy({
      fieldP: "x",
      fieldQ: "y",
      xExpr: "t",
      yExpr: "t^2",
      tDomain: [0, 1],
      closed: false,
    });
    expect(openPath.workIntegral).toBeCloseTo(1, 3);
    expect(openPath.isClosed).toBe(false);
  });
});

describe("computeParametricSurfaceStudy", () => {
  it("computes torus area and spherical radial flux with orientation sign", () => {
    const torus = computeParametricSurfaceStudy({
      xExpr: "(2 + 0.7 * cos(v)) * cos(u)",
      yExpr: "(2 + 0.7 * cos(v)) * sin(u)",
      zExpr: "0.7 * sin(v)",
      uDomain: [0, 2 * Math.PI],
      vDomain: [0, 2 * Math.PI],
    });
    expect(torus.surfaceArea).toBeCloseTo(4 * Math.PI * Math.PI * 2 * 0.7, 0);

    const spherePos = computeParametricSurfaceStudy({
      xExpr: "2 * sin(u) * cos(v)",
      yExpr: "2 * sin(u) * sin(v)",
      zExpr: "2 * cos(u)",
      uDomain: [0.001, Math.PI - 0.001],
      vDomain: [0, 2 * Math.PI],
      field: ["x", "y", "z"],
      orientation: "positive",
    });
    expect(spherePos.surfaceArea).toBeCloseTo(16 * Math.PI, 0);
    expect(spherePos.fluxIntegral).not.toBeNull();
    expect(spherePos.fluxIntegral!).toBeCloseTo(32 * Math.PI, 0);

    const sphereNeg = computeParametricSurfaceStudy({
      xExpr: "2 * sin(u) * cos(v)",
      yExpr: "2 * sin(u) * sin(v)",
      zExpr: "2 * cos(u)",
      uDomain: [0.001, Math.PI - 0.001],
      vDomain: [0, 2 * Math.PI],
      field: ["x", "y", "z"],
      orientation: "negative",
    });
    expect(sphereNeg.fluxIntegral!).toBeCloseTo(-spherePos.fluxIntegral!, 1);
  });
});

describe("computeVectorTheorem3DStudy", () => {
  it("verifies Stokes theorem on hemisphere and paraboloid", () => {
    const hemi = computeVectorTheorem3DStudy({
      theorem: "stokes",
      shape: "hemisphere",
      radius: 2,
      field: ["-y", "x", "z"],
    });
    expect(hemi.lhsValue).toBeCloseTo(8 * Math.PI, 1);
    expect(hemi.rhsValue).toBeCloseTo(8 * Math.PI, 1);
    expect(hemi.verified).toBe(true);

    const para = computeVectorTheorem3DStudy({
      theorem: "stokes",
      shape: "paraboloid",
      radius: 2,
      height: 2.5,
      field: ["-y + z", "x", "x^2"],
    });
    expect(para.lhsValue).toBeCloseTo(8 * Math.PI, 1);
    expect(para.rhsValue).toBeCloseTo(8 * Math.PI, 1);
    expect(para.verified).toBe(true);
  });

  it("verifies Gauss divergence theorem on sphere, box, and closed cylinder", () => {
    const sphere = computeVectorTheorem3DStudy({
      theorem: "gauss",
      shape: "sphere",
      radius: 2,
      field: ["x", "y", "z"],
    });
    expect(sphere.lhsValue).toBeCloseTo(32 * Math.PI, 0);
    expect(sphere.rhsValue).toBeCloseTo(32 * Math.PI, 0);
    expect(sphere.verified).toBe(true);

    const box = computeVectorTheorem3DStudy({
      theorem: "gauss",
      shape: "box",
      radius: 1.5,
      height: 3,
      field: ["x", "2*y", "3*z"],
    });
    expect(box.lhsValue).toBeCloseTo(162, 0);
    expect(box.rhsValue).toBeCloseTo(162, 0);
    expect(box.verified).toBe(true);

    const cyl = computeVectorTheorem3DStudy({
      theorem: "gauss",
      shape: "cylinder",
      radius: 2,
      height: 3,
      field: ["x", "y", "z"],
    });
    expect(cyl.lhsValue).toBeCloseTo(36 * Math.PI, 0);
    expect(cyl.rhsValue).toBeCloseTo(36 * Math.PI, 0);
    expect(cyl.verified).toBe(true);
  });
});
