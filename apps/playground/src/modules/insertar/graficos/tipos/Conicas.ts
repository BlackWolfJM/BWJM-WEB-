import { BaseGraphModule, type GraphFieldSpec } from "../GraphRegistry.js";

export type ConicaSubtype = "circle" | "ellipse" | "parabola" | "hyperbola";

export interface ConicasConfig {
  subtype: ConicaSubtype;
  h: string;
  k: string;
  a: string;
  b: string;
  p: string;
  color: string;
}

export class ConicasModule extends BaseGraphModule<ConicasConfig> {
  readonly id = "conics";
  readonly label = "Cónicas";
  readonly iconKind = "conics" as const;
  override readonly usesCustomFooter = true;

  defaultConfig(): ConicasConfig {
    return {
      subtype: "circle",
      h: "0",
      k: "0",
      a: "3",
      b: "2",
      p: "1",
      color: "#0284c7",
    };
  }

  validateError(config: ConicasConfig): string | null {
    const h = Number(config.h);
    const k = Number(config.k);
    const a = Number(config.a);
    const b = Number(config.b);
    const p = Number(config.p);
    if (!Number.isFinite(h) || !Number.isFinite(k)) {
      return "El centro o vértice (h, k) debe ser numérico.";
    }
    if (config.subtype === "circle" && (!Number.isFinite(a) || a <= 0)) {
      return "El radio de la circunferencia debe ser mayor que cero.";
    }
    if (
      (config.subtype === "ellipse" || config.subtype === "hyperbola") &&
      (!Number.isFinite(a) || a <= 0 || !Number.isFinite(b) || b <= 0)
    ) {
      return "Los semiejes a y b deben ser mayores que cero.";
    }
    if (config.subtype === "ellipse" && a < b) {
      return "En modo canónico de elipse, el semieje mayor a debe ser mayor o igual que b.";
    }
    if (config.subtype === "parabola" && (!Number.isFinite(p) || p === 0)) {
      return "La distancia focal p debe ser distinta de cero.";
    }
    return null;
  }

  protected serializeBody(config: ConicasConfig): string {
    const h = Number(config.h) || 0;
    const k = Number(config.k) || 0;
    const a = Number(config.a) || 3;
    const b = Number(config.b) || 2;
    const p = Number(config.p) || 1;

    switch (config.subtype) {
      case "circle":
        return [
          "```conic",
          "conicType: circle",
          "mode: center-radius",
          `center: [${h}, ${k}]`,
          `radius: ${a}`,
          `color: ${JSON.stringify(config.color)}`,
          "```",
        ].join("\n");
      case "ellipse":
        return [
          "```conic",
          "conicType: ellipse",
          "mode: canonical",
          `center: [${h}, ${k}]`,
          `semiMajorAxis: ${Math.max(a, b)}`,
          `semiMinorAxis: ${Math.min(a, b)}`,
          `color: ${JSON.stringify(config.color)}`,
          "```",
        ].join("\n");
      case "parabola":
        return [
          "```conic",
          "conicType: parabola",
          "mode: canonical",
          `center: [${h}, ${k}]`,
          "axis: y",
          `focalParameter: ${p}`,
          `color: ${JSON.stringify(config.color)}`,
          "```",
        ].join("\n");
      case "hyperbola":
        return [
          "```conic",
          "conicType: hyperbola",
          "mode: canonical",
          `center: [${h}, ${k}]`,
          `semiMajorAxis: ${a}`,
          `semiMinorAxis: ${b}`,
          `color: ${JSON.stringify(config.color)}`,
          "```",
        ].join("\n");
    }
  }

  getFields(): readonly GraphFieldSpec[] {
    return [{ kind: "conic-composer" }];
  }
}

export const conicasModule = new ConicasModule();
