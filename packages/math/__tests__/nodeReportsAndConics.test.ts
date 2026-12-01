import { describe, expect, it } from "vitest";
import { parseMathMD } from "@mathmd/parser";
import { MathMDCore } from "@mathmd/core";
import {
  buildStructuredNodeReport,
  computeConicScene,
  describeMathMDNodeHeader,
} from "../src/index.js";

describe("Shared multi-surface mathematical reports and conic scenes (@mathmd/math)", () => {
  it("generates consistent headers and structured reports across calculusviz, vector, contour, crossproduct, and conic blocks", () => {
    const doc = parseMathMD(
      [
        "```calculusviz",
        "mode: riemann",
        "f: sin(x)",
        "g: 0",
        "domain: [0, 3.14159]",
        "partitions: 12",
        "riemannMethod: left",
        "```",
        "",
        "```vector3d",
        "mode: sum",
        "vector: [1, 2, 3]",
        "other: [4, -1, 2]",
        "```",
        "",
        "```contour",
        "function: x^2 + y^2",
        "x: [-3, 3]",
        "y: [-3, 3]",
        "levels: 6",
        "```",
        "",
        "```crossproduct",
        "u: [1, 0, 0]",
        "v: [0, 2, 0]",
        "showSteps: true",
        "```",
        "",
        "```conic",
        "conicType: ellipse",
        "mode: canonical",
        "center: [1, -2]",
        "semiMajorAxis: 5",
        "semiMinorAxis: 3",
        "```",
      ].join("\n"),
    );

    expect(doc.diagnostics).toEqual([]);
    const core = new MathMDCore(doc);

    // 1. Riemann calculusviz
    const riemannHeader = core.getNodeHeader(doc.children[0]!.id);
    expect(riemannHeader?.tagLabel).toBe("Sumas de Riemann");
    expect(riemannHeader?.latex).toContain("\\sum_{i=1}^{12}");
    const riemannReport = core.getNodeReport(doc.children[0]!.id);
    expect(riemannReport?.variant).toBe("calculus");
    expect(riemannReport?.highlights).toHaveLength(3);
    expect(
      riemannReport?.sections[1]?.items.find((i) => i.label === "Regla de muestreo")?.value,
    ).toBe("Extremo izquierdo");

    // 2. Vector 3D sum
    const vecReport = core.getNodeReport(doc.children[1]!.id);
    expect(vecReport?.variant).toBe("vector");
    expect(vecReport?.badge).toContain("Espacio ℝ³");
    expect(vecReport?.mainEquationLatex).toContain("\\langle 5,\\; 1,\\; 5 \\rangle");
    expect(vecReport?.steps?.length).toBeGreaterThan(0);

    // 3. Contour 2D
    const contourHeader = describeMathMDNodeHeader(doc.children[2]!);
    expect(contourHeader.latex).toContain("f(x,y)=");
    const contourReport = core.getNodeReport(doc.children[2]!.id);
    expect(contourReport?.variant).toBe("contour");
    expect(contourReport?.highlights[2]?.value).toBe("6 niveles");

    // 4. Cross product
    const crossReport = core.getNodeReport(doc.children[3]!.id);
    expect(crossReport?.variant).toBe("crossproduct");
    expect(crossReport?.mainEquationPlain).toContain("⟨0, 0, 2⟩");

    // 5. Conic (ellipse)
    const conicNode = doc.children[4]!;
    if (conicNode.type !== "conic") throw new Error("Expected conic");
    const scene = computeConicScene(conicNode);
    expect(scene.error).toBeUndefined();
    expect(scene.curves).toHaveLength(1);
    expect(scene.curves[0]!.points.length).toBeGreaterThan(100);
    const conicReport = buildStructuredNodeReport(conicNode, core.getNodeData(conicNode.id));
    expect(conicReport?.variant).toBe("conic");
    expect(conicReport?.badge).toContain("0.8");
  });
});
