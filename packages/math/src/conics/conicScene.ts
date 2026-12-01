import type { ConicNode } from "@mathmd/ast";
import { resolveCircle } from "./circleGeometry.js";
import { ellipseParametricPoint } from "./ellipseEquation.js";
import { resolveEllipse } from "./ellipseGeometry.js";
import {
  parabolaParametricPoint,
  resolveParabola,
  type ParabolaLine,
} from "./parabolaGeometry.js";
import {
  hyperbolaParametricPoint,
  resolveHyperbola,
  type HyperbolaLine,
} from "./hyperbolaGeometry.js";

export interface ConicSceneCurve {
  points: Array<[number, number]>;
  color: string;
  dashed?: boolean;
  label?: string;
}

export interface ConicSceneMarker {
  point: [number, number];
  color: string;
  label: string;
}

export interface ConicSceneResult {
  conicType: "circle" | "ellipse" | "parabola" | "hyperbola";
  xDomain: [number, number];
  yDomain: [number, number];
  curves: ConicSceneCurve[];
  guides: ConicSceneCurve[];
  markers: ConicSceneMarker[];
  canonicalTex: string;
  generalTex: string;
  error?: string;
}

function clipLineToBox(
  line: ParabolaLine | HyperbolaLine,
  xDomain: [number, number],
  yDomain: [number, number],
): [number, number][] {
  const { a, b, c } = line;
  const [xMin, xMax] = xDomain;
  const [yMin, yMax] = yDomain;
  const hits: Array<[number, number]> = [];
  const eps = 1e-9;

  if (Math.abs(b) > eps) {
    const yAtLeft = -(a * xMin + c) / b;
    if (yAtLeft >= yMin - eps && yAtLeft <= yMax + eps) hits.push([xMin, yAtLeft]);
    const yAtRight = -(a * xMax + c) / b;
    if (yAtRight >= yMin - eps && yAtRight <= yMax + eps) hits.push([xMax, yAtRight]);
  }
  if (Math.abs(a) > eps) {
    const xAtBottom = -(b * yMin + c) / a;
    if (xAtBottom >= xMin - eps && xAtBottom <= xMax + eps) hits.push([xAtBottom, yMin]);
    const xAtTop = -(b * yMax + c) / a;
    if (xAtTop >= xMin - eps && xAtTop <= xMax + eps) hits.push([xAtTop, yMax]);
  }

  const deduped: Array<[number, number]> = [];
  for (const pt of hits) {
    if (!deduped.some((existing) => Math.hypot(existing[0] - pt[0], existing[1] - pt[1]) < 1e-6)) {
      deduped.push(pt);
    }
  }
  return deduped.length >= 2 ? [deduped[0], deduped[1]] : [];
}

export function computeConicScene(node: ConicNode): ConicSceneResult {
  const conicType = node.conicType ?? "circle";
  const curveColor = node.color ?? "#0284c7";
  const focusColor = node.colorFocus ?? "#dc2626";
  const centerColor = node.colorCenter ?? "#7c3aed";
  const vertexColor = node.colorVertices ?? "#0f766e";
  const guideColor = node.colorAxes ?? "#64748b";
  const directrixColor = node.colorDirectrix ?? "#ea580c";
  const asymptoteColor = node.colorAsymptotes ?? "#9333ea";

  try {
    if (conicType === "circle") {
      const g = resolveCircle(node);
      const span = node.viewSpan ?? Math.max(3, g.radius * 1.55);
      const cx = node.viewCenter?.[0] ?? g.center[0];
      const cy = node.viewCenter?.[1] ?? g.center[1];
      const xDomain = node.xDomain ?? [cx - span, cx + span];
      const yDomain = node.yDomain ?? [cy - span, cy + span];
      const samples = 180;
      const points: Array<[number, number]> = [];
      for (let i = 0; i <= samples; i++) {
        const theta = (2 * Math.PI * i) / samples;
        points.push([
          g.center[0] + g.radius * Math.cos(theta),
          g.center[1] + g.radius * Math.sin(theta),
        ]);
      }
      const markers: ConicSceneMarker[] = [];
      if (node.showCenter !== false) {
        markers.push({ point: g.center, color: centerColor, label: node.labelCenter ?? "C" });
      }
      const guides: ConicSceneCurve[] = [];
      if (node.showRadius) {
        const angle = ((node.radiusAngle ?? 35) * Math.PI) / 180;
        const rim: [number, number] = [
          g.center[0] + g.radius * Math.cos(angle),
          g.center[1] + g.radius * Math.sin(angle),
        ];
        guides.push({ points: [g.center, rim], color: guideColor, label: "r" });
      }
      return {
        conicType,
        xDomain,
        yDomain,
        curves: [{ points, color: curveColor }],
        guides,
        markers,
        canonicalTex: g.canonicalTex,
        generalTex: g.generalTex,
      };
    }

    if (conicType === "ellipse") {
      const g = resolveEllipse(node);
      const span = node.viewSpan ?? Math.max(4, g.a * 1.65, g.b * 1.9);
      const cx = node.viewCenter?.[0] ?? g.center[0];
      const cy = node.viewCenter?.[1] ?? g.center[1];
      const xDomain = node.xDomain ?? [cx - span, cx + span];
      const yDomain = node.yDomain ?? [cy - span, cy + span];
      const samples = 180;
      const points: Array<[number, number]> = [];
      for (let i = 0; i <= samples; i++) {
        points.push(ellipseParametricPoint(g, (2 * Math.PI * i) / samples));
      }
      const guides: ConicSceneCurve[] = [];
      if (node.showAxes !== false) {
        guides.push(
          { points: [g.vertices[0], g.vertices[1]], color: guideColor, dashed: true },
          { points: [g.coVertices[0], g.coVertices[1]], color: guideColor, dashed: true },
        );
      }
      const markers: ConicSceneMarker[] = [];
      if (node.showCenter !== false) {
        markers.push({ point: g.center, color: centerColor, label: "C" });
      }
      if (node.showFocus !== false && g.c > 1e-7) {
        markers.push(
          { point: g.focus1, color: focusColor, label: "F₁" },
          { point: g.focus2, color: focusColor, label: "F₂" },
        );
      }
      if (node.showVertices !== false) {
        markers.push(
          { point: g.vertices[0], color: vertexColor, label: "V₁" },
          { point: g.vertices[1], color: vertexColor, label: "V₂" },
        );
      }
      return {
        conicType,
        xDomain,
        yDomain,
        curves: [{ points, color: curveColor }],
        guides,
        markers,
        canonicalTex: g.canonicalTex,
        generalTex: g.generalTex,
      };
    }

    if (conicType === "parabola") {
      const g = resolveParabola(node);
      const span = node.viewSpan ?? Math.max(4, Math.abs(g.p) * 5);
      const cx = node.viewCenter?.[0] ?? g.vertex[0];
      const cy = node.viewCenter?.[1] ?? g.vertex[1];
      const xDomain = node.xDomain ?? [cx - span, cx + span];
      const yDomain = node.yDomain ?? [cy - span, cy + span];
      const maxExtent = Math.max(xDomain[1] - xDomain[0], yDomain[1] - yDomain[0]);
      const tLimit = Math.max(2.6, Math.sqrt(maxExtent / Math.max(0.2, Math.abs(g.p))) * 1.15);
      const samples = 160;
      const points: Array<[number, number]> = [];
      for (let i = 0; i <= samples; i++) {
        const t = -tLimit + (2 * tLimit * i) / samples;
        points.push(parabolaParametricPoint(g, t));
      }
      const guides: ConicSceneCurve[] = [];
      if (node.showDirectrix !== false) {
        const seg = clipLineToBox(g.directrix, xDomain, yDomain);
        if (seg.length === 2) {
          guides.push({ points: seg, color: directrixColor, dashed: true, label: "d" });
        }
      }
      if (node.showAxes !== false) {
        const seg = clipLineToBox(g.axisLine, xDomain, yDomain);
        if (seg.length === 2) {
          guides.push({ points: seg, color: guideColor, dashed: true });
        }
      }
      if (node.showLatusRectum) {
        guides.push({ points: [...g.latusEndpoints], color: focusColor, dashed: true });
      }
      const markers: ConicSceneMarker[] = [];
      if (node.showVertices !== false) {
        markers.push({ point: g.vertex, color: vertexColor, label: "V" });
      }
      if (node.showFocus !== false) {
        markers.push({ point: g.focus, color: focusColor, label: "F" });
      }
      return {
        conicType,
        xDomain,
        yDomain,
        curves: [{ points, color: curveColor }],
        guides,
        markers,
        canonicalTex: g.canonicalTex,
        generalTex: g.generalTex,
      };
    }

    const g = resolveHyperbola(node);
    const span = node.viewSpan ?? Math.max(5, g.c * 1.7, g.b * 2.1);
    const cx = node.viewCenter?.[0] ?? g.center[0];
    const cy = node.viewCenter?.[1] ?? g.center[1];
    const xDomain = node.xDomain ?? [cx - span, cx + span];
    const yDomain = node.yDomain ?? [cy - span, cy + span];
    const maxExtent = Math.max(xDomain[1] - xDomain[0], yDomain[1] - yDomain[0]);
    const coshArg = Math.max(1.5, (maxExtent * 0.85) / Math.max(0.2, g.a));
    const tLimit = Math.log(coshArg + Math.sqrt(coshArg * coshArg - 1));
    const samples = 120;
    const curves: ConicSceneCurve[] = ([1, -1] as const).map((branch) => {
      const points: Array<[number, number]> = [];
      for (let i = 0; i <= samples; i++) {
        const t = -tLimit + (2 * tLimit * i) / samples;
        points.push(hyperbolaParametricPoint(g, t, branch));
      }
      return { points, color: curveColor };
    });

    const guides: ConicSceneCurve[] = [];
    if (node.showAsymptotes !== false) {
      for (const asym of g.asymptotes) {
        const seg = clipLineToBox(asym, xDomain, yDomain);
        if (seg.length === 2) {
          guides.push({ points: seg, color: asymptoteColor, dashed: true });
        }
      }
    }
    if (node.showDirectrices) {
      for (const dir of g.directrices) {
        const seg = clipLineToBox(dir, xDomain, yDomain);
        if (seg.length === 2) {
          guides.push({ points: seg, color: directrixColor, dashed: true });
        }
      }
    }
    const markers: ConicSceneMarker[] = [];
    if (node.showCenter !== false) {
      markers.push({ point: g.center, color: centerColor, label: "C" });
    }
    if (node.showVertices !== false) {
      markers.push(
        { point: g.vertices[0], color: vertexColor, label: "V₁" },
        { point: g.vertices[1], color: vertexColor, label: "V₂" },
      );
    }
    if (node.showFocus !== false) {
      markers.push(
        { point: g.focus1, color: focusColor, label: "F₁" },
        { point: g.focus2, color: focusColor, label: "F₂" },
      );
    }
    return {
      conicType,
      xDomain,
      yDomain,
      curves,
      guides,
      markers,
      canonicalTex: g.canonicalTex,
      generalTex: g.generalTex,
    };
  } catch (err) {
    return {
      conicType,
      xDomain: node.xDomain ?? [-5, 5],
      yDomain: node.yDomain ?? [-5, 5],
      curves: [],
      guides: [],
      markers: [],
      canonicalTex: "",
      generalTex: "",
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
