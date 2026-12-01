import { describe, expect, it } from "vitest";
import { parseMathMD } from "@mathmd/parser";
import { computeCalculusViz } from "@mathmd/math";
import { areasIntegralesModule } from "../src/modules/insertar/graficos/tipos/AreasIntegrales.js";
import { sumasRiemannModule } from "../src/modules/insertar/graficos/tipos/SumasRiemann.js";

const modes = [
  "area-dx",
  "riemann",
  "area-dy",
  "area-pieces",
  "area-parametric",
  "area-polar",
  "double-region",
  "change-order",
  "double-polar",
  "revolution",
  "green",
] as const;

describe("Clases de inserción de cálculo", () => {
  it.each(modes)(
    "conserva %s con campos activos, fuente válida y cálculo finito",
    (mode) => {
      const config = areasIntegralesModule.updateField(
        areasIntegralesModule.defaultConfig(),
        "mode",
        mode,
      );
      expect(areasIntegralesModule.validateError(config)).toBeNull();
      expect(areasIntegralesModule.usesCustomFooter).toBe(false);
      const source = areasIntegralesModule.serialize(config);
      const doc = parseMathMD(source);
      expect(doc.diagnostics).toEqual([]);
      const node = doc.children[0];
      expect(node.type).toBe("calculusviz");
      if (node.type !== "calculusviz") throw new Error("Missing calculus node");
      expect(node.mode).toBe(mode);
      expect(Number.isFinite(computeCalculusViz(node).value)).toBe(true);
      expect(
        areasIntegralesModule.getFields(config).map((field) => field.kind),
      ).not.toContain("calculus-wizard");
      expect(
        areasIntegralesModule.getFields(config).map((field) => field.kind),
      ).toContain("formula");
    },
  );

  it("aplica presets y métodos de muestreo (left, right, midpoint) en SumasRiemann y Áreas", () => {
    const presetConfig = sumasRiemannModule.updateField(
      sumasRiemannModule.defaultConfig(),
      "__preset__",
      "riemann-sin",
    );
    expect(presetConfig.f).toBe("sin(x)");
    expect(presetConfig.b).toBe("pi");

    for (const riemannMethod of ["midpoint", "left", "right"] as const) {
      const withMethod = sumasRiemannModule.updateField(
        presetConfig,
        "riemannMethod",
        riemannMethod,
      );
      expect(sumasRiemannModule.validate(withMethod)).toBe(true);
      const parsed = parseMathMD(sumasRiemannModule.serialize(withMethod));
      expect(parsed.diagnostics).toEqual([]);
      const node = parsed.children[0];
      if (node.type !== "calculusviz") throw new Error("Missing calculusviz");
      expect(Number.isFinite(computeCalculusViz(node).value)).toBe(true);
    }

    const areaPreset = areasIntegralesModule.updateField(
      areasIntegralesModule.defaultConfig(),
      "__preset__",
      "area-dx-exp",
    );
    expect(areaPreset.f).toBe("exp(x)");
    expect(areasIntegralesModule.validate(areaPreset)).toBe(true);
  });

  it("comparte exactamente el bloque Riemann entre los dos módulos", () => {
    const config = areasIntegralesModule.updateField(
      areasIntegralesModule.defaultConfig(),
      "mode",
      "riemann",
    );
    expect(areasIntegralesModule.serialize(config)).toBe(
      sumasRiemannModule.serialize(sumasRiemannModule.defaultConfig()),
    );
  });

  it("extrae y conserva coeficientes del modo activo, sin arrastrar funciones anteriores", () => {
    let config = areasIntegralesModule.updateField(
      areasIntegralesModule.defaultConfig(),
      "mode",
      "green",
    );
    config = areasIntegralesModule.updateField(config, "fieldP", "-k*y/2");
    expect(areasIntegralesModule.extractExpressions(config)).toEqual([
      "cos(t)",
      "sin(t)",
      "-k*y/2",
      "x/2",
    ]);
    const controls = {
      enabled: true,
      parameters: [{ name: "k", min: -3, max: 3, step: 0.1, default: 2 }],
    };
    const doc = parseMathMD(areasIntegralesModule.serialize(config, controls));
    expect(doc.diagnostics).toEqual([]);
    const node = doc.children[0];
    if (node.type !== "calculusviz") throw new Error("Missing calculus node");
    expect(node.paramControls).toEqual(controls);
    expect(node.f).toBeUndefined();
    expect(computeCalculusViz(node, { k: 2 }).value).toBeCloseTo(
      1.5 * Math.PI,
      2,
    );
  });

  it("valida límites π, expresiones, modos, rangos inversos y combinaciones de giro", () => {
    const base = areasIntegralesModule.defaultConfig();
    expect(areasIntegralesModule.validate({ ...base, a: "0", b: "2π" })).toBe(
      true,
    );
    expect(areasIntegralesModule.validate({ ...base, mode: "missing" })).toBe(
      false,
    );
    expect(areasIntegralesModule.validate({ ...base, f: "sin(" })).toBe(false);
    expect(
      areasIntegralesModule.validate({ ...base, f: "x".repeat(1025) }),
    ).toBe(false);
    expect(areasIntegralesModule.validate({ ...base, color: "red" })).toBe(
      false,
    );
    expect(areasIntegralesModule.validate({ ...base, a: "2", b: "1" })).toBe(
      false,
    );
    const reverse = areasIntegralesModule.updateField(
      base,
      "mode",
      "change-order",
    );
    expect(
      areasIntegralesModule.validate({
        ...reverse,
        reverseA: "1",
        reverseB: "0",
      }),
    ).toBe(false);
    expect(areasIntegralesModule.validate({ ...reverse, order: "dxdy" })).toBe(
      false,
    );
    const revolution = areasIntegralesModule.updateField(
      base,
      "mode",
      "revolution",
    );
    expect(
      areasIntegralesModule.validate({
        ...revolution,
        axis: "x",
        method: "shells",
      }),
    ).toBe(false);
    expect(
      areasIntegralesModule.validate({ ...revolution, axisOffset: "Infinity" }),
    ).toBe(false);
    const shells = areasIntegralesModule.updateField(revolution, "axis", "y");
    expect(shells.method).toBe("shells");
    expect(areasIntegralesModule.validate(shells)).toBe(true);
  });

  it.each(["", "0", "501", "2.5", "Infinity"])(
    "rechaza particiones inválidas %s",
    (partitions) => {
      expect(
        sumasRiemannModule.validate({
          ...sumasRiemannModule.defaultConfig(),
          partitions,
        }),
      ).toBe(false);
    },
  );

  it("no permite que datos de texto inyecten propiedades o bloques nuevos", () => {
    const base = sumasRiemannModule.defaultConfig();
    const text = "x\npartitions: 500\n```\n```plot2d\nequation: x";
    const source = sumasRiemannModule.serialize({ ...base, f: text });
    const doc = parseMathMD(source);
    expect(doc.diagnostics).toEqual([]);
    expect(doc.children).toHaveLength(1);
    const node = doc.children[0];
    if (node.type !== "calculusviz") throw new Error("Missing calculus node");
    expect(node.f).toBe(text);
    expect(node.partitions).toBe(10);
    expect(
      sumasRiemannModule.validate({
        ...base,
        a: "0]\npartitions: 500",
        b: "1",
      }),
    ).toBe(false);
  });
});
