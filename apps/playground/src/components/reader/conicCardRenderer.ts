import type { ConicNode } from "@mathmd/ast";
import {
  resolveCircle,
  resolveEllipse,
  resolveHyperbola,
  resolveParabola,
} from "@mathmd/math";
import { mountCircleControls } from "../../circleControls.js";
import { mountCircleDrag, type CircleInteraction } from "../../circleDrag.js";
import { createCircleSVG } from "../../circleFigure.js";
import { buildCircleReport } from "../../circleReport.js";
import { createConicSVG } from "../../conicFigure.js";
import { mountEllipseControls } from "../../ellipseControls.js";
import { mountEllipseDrag, type EllipseInteraction } from "../../ellipseDrag.js";
import { createEllipseSVG } from "../../ellipseFigure.js";
import { buildEllipseReport } from "../../ellipseReport.js";
import {
  updateCircleInteraction,
  updateEllipseInteraction,
  updateHyperbolaInteraction,
  updateParabolaInteraction,
} from "../../graphOptionSource.js";
import { mountHyperbolaControls } from "../../hyperbolaControls.js";
import { mountHyperbolaDrag, type HyperbolaInteraction } from "../../hyperbolaDrag.js";
import { createHyperbolaSVG } from "../../hyperbolaFigure.js";
import { buildHyperbolaReport } from "../../hyperbolaReport.js";
import { mountParabolaControls } from "../../parabolaControls.js";
import { mountParabolaDrag, type ParabolaInteraction } from "../../parabolaDrag.js";
import { createParabolaSVG } from "../../parabolaFigure.js";
import { buildParabolaReport } from "../../parabolaReport.js";

export function mountConicCard(
  cardBody: HTMLElement,
  node: ConicNode,
  openGraphSettings: Set<string>,
  setMarkdown: (updater: (previous: string) => string) => void,
): void {
  let figure = createConicSVG(node);
  cardBody.appendChild(figure);

  const showReport = node.showInfo !== false;

  if (!node.conicType || node.conicType === "circle") {
    const originalGeometry = resolveCircle(node);
    let report = showReport ? buildCircleReport(node, originalGeometry) : null;
    if (report) cardBody.appendChild(report);
    const previewCircle = (
      next: typeof originalGeometry,
      change: CircleInteraction = {},
    ) => {
      const visualNode = {
        ...node,
        ...change.angles,
        tangentPoint: change.tangentPoint ?? node.tangentPoint,
        viewCenter: node.viewCenter ?? originalGeometry.center,
        viewSpan: node.viewSpan ?? Math.max(3, originalGeometry.radius * 1.55),
      };
      const fresh = createCircleSVG(visualNode, next);
      figure.replaceWith(fresh);
      figure = fresh;
      if (report) {
        const updatedReport = buildCircleReport(visualNode, next);
        report.replaceWith(updatedReport);
        report = updatedReport;
      }
    };
    const persistCircle = (change: CircleInteraction) => {
      openGraphSettings.add(node.type + ":" + node.range.start.offset);
      setMarkdown((previous) =>
        updateCircleInteraction(
          previous,
          node.range,
          node,
          originalGeometry,
          change,
        ),
      );
    };
    mountCircleDrag(cardBody, node, originalGeometry, previewCircle, persistCircle);
    mountCircleControls(
      cardBody,
      node,
      originalGeometry,
      (next) =>
        previewCircle(next, {
          center: next.center,
          radius: next.radius,
        }),
      (center, radius) =>
        persistCircle({
          center: [center[0], center[1]],
          radius,
        }),
    );
  } else if (node.conicType === "ellipse") {
    const geometry = resolveEllipse(node);
    let report = showReport ? buildEllipseReport(node, geometry) : null;
    if (report) cardBody.appendChild(report);
    const previewEllipse = (
      next: typeof geometry,
      change: EllipseInteraction = {},
    ) => {
      const visualNode = {
        ...node,
        tangentAngle: change.tangentAngle ?? node.tangentAngle,
        viewCenter: node.viewCenter ?? geometry.center,
        viewSpan:
          node.viewSpan ??
          Math.max(
            4,
            geometry.a * 1.7,
            geometry.b * 2,
            node.showDirectrices &&
              geometry.directrixOffset !== undefined &&
              geometry.directrixOffset <= geometry.a * 4
              ? geometry.directrixOffset * 1.15
              : 0,
          ),
      };
      const fresh = createEllipseSVG(visualNode, next);
      figure.replaceWith(fresh);
      figure = fresh;
      if (report) {
        const updatedReport = buildEllipseReport(visualNode, next);
        report.replaceWith(updatedReport);
        report = updatedReport;
      }
    };
    const persistEllipse = (change: EllipseInteraction) => {
      openGraphSettings.add(node.type + ":" + node.range.start.offset);
      setMarkdown((previous) =>
        updateEllipseInteraction(previous, node.range, node, geometry, change),
      );
    };
    mountEllipseDrag(cardBody, node, geometry, previewEllipse, persistEllipse);
    mountEllipseControls(
      cardBody,
      node,
      geometry,
      (next) =>
        previewEllipse(next, {
          center: next.center,
          a: next.a,
          b: next.b,
        }),
      (center, a, b) =>
        persistEllipse({ center: [center[0], center[1]], a, b }),
    );
  } else if (node.conicType === "parabola") {
    const geometry = resolveParabola(node);
    let report = showReport ? buildParabolaReport(node, geometry) : null;
    if (report) cardBody.appendChild(report);
    const previewParabola = (
      next: typeof geometry,
      change: ParabolaInteraction = {},
    ) => {
      const viewNode: typeof node = {
        ...node,
        tangentParameter: change.tangentParameter ?? node.tangentParameter,
        viewCenter: node.viewCenter ?? geometry.vertex,
        viewSpan: node.viewSpan ?? Math.max(3, Math.abs(geometry.p) * 5),
      };
      const fresh = createParabolaSVG(viewNode, next);
      figure.replaceWith(fresh);
      figure = fresh;
      if (report) {
        const updatedReport = buildParabolaReport(viewNode, next);
        report.replaceWith(updatedReport);
        report = updatedReport;
      }
    };
    const persistParabola = (change: ParabolaInteraction) => {
      openGraphSettings.add(node.type + ":" + node.range.start.offset);
      setMarkdown((previous) =>
        updateParabolaInteraction(previous, node.range, node, geometry, change),
      );
    };
    mountParabolaDrag(cardBody, node, geometry, previewParabola, persistParabola);
    mountParabolaControls(
      cardBody,
      node,
      geometry,
      previewParabola,
      persistParabola,
    );
  } else if (node.conicType === "hyperbola") {
    const geometry = resolveHyperbola(node);
    let report = showReport ? buildHyperbolaReport(node, geometry) : null;
    if (report) cardBody.appendChild(report);
    const previewHyperbola = (
      next: typeof geometry,
      change: HyperbolaInteraction = {},
    ) => {
      const viewNode: typeof node = {
        ...node,
        tangentParameter: change.tangentParameter ?? node.tangentParameter,
        viewCenter: node.viewCenter ?? geometry.center,
        viewSpan:
          node.viewSpan ?? Math.max(4, geometry.c * 1.7, geometry.b * 2.1),
      };
      const fresh = createHyperbolaSVG(viewNode, next);
      figure.replaceWith(fresh);
      figure = fresh;
      if (report) {
        const newReport = buildHyperbolaReport(viewNode, next);
        report.replaceWith(newReport);
        report = newReport;
      }
    };
    const persistHyperbola = (change: HyperbolaInteraction) => {
      openGraphSettings.add(node.type + ":" + node.range.start.offset);
      setMarkdown((previous) =>
        updateHyperbolaInteraction(previous, node.range, node, geometry, change),
      );
    };
    mountHyperbolaDrag(
      cardBody,
      node,
      geometry,
      previewHyperbola,
      persistHyperbola,
    );
    mountHyperbolaControls(
      cardBody,
      node,
      geometry,
      previewHyperbola,
      persistHyperbola,
    );
  }

  const button = document.createElement("button");
  button.type = "button";
  button.className = "bwjm-export-svg";
  button.textContent = "↓ Exportar SVG";
  button.onclick = () => {
    const clone = figure.cloneNode(true) as SVGSVGElement;
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = node.id + ".svg";
    link.click();
    URL.revokeObjectURL(url);
  };
  cardBody.appendChild(button);
}
