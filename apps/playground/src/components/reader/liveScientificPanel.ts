import type { MathMDDocument, MathMDNode } from "@mathmd/ast";
import type { MathMDCore } from "@mathmd/core";
import {
  buildTrajectoryReadoutData,
  computeCrossSection,
  computeExactArea,
  computeRevolutionVolume,
  computeRiemannPartition,
  findIntersections,
  sampleVectorField2D,
} from "@mathmd/math";
import { renderTrajectoryReadoutToDom } from "./structuredReportDom.js";

export function updateLiveScientificAnalysis(params: {
  doc: MathMDDocument;
  getCore: () => MathMDCore | null;
  curveReadouts: ReadonlyArray<[Extract<MathMDNode, { type: "curve3d" }>, HTMLElement]>;
  livePanel: HTMLElement;
  sliceX?: number;
}): void {
  const { doc, getCore, curveReadouts, livePanel, sliceX = 0.5 } = params;
  const core = getCore();
  const vars = core?.getVariables() || {};

  for (const [curve, panel] of curveReadouts) {
    try {
      const data = buildTrajectoryReadoutData(
        curve,
        core?.getGraphScope(curve.id) ?? vars,
      );
      renderTrajectoryReadoutToDom(panel, data);
    } catch (error) {
      panel.textContent = error instanceof Error ? error.message : String(error);
    }
  }

  const wantsInfo = (n: (typeof doc.children)[number]) =>
    (n as unknown as { showInfo?: boolean }).showInfo === true;

  const hasVisualNodes = doc.children.some(
    (node) => ["trajectory", "field", "plot2d"].includes(node.type) && wantsInfo(node),
  );
  if (!hasVisualNodes) {
    livePanel.style.display = "none";
    return;
  }
  livePanel.style.display = "block";

  const trajectoryNode = doc.children.find(
    (n) => n.type === "trajectory" && wantsInfo(n),
  );
  const fieldNode = doc.children.find(
    (n) => (n.type === "vectorfield2d" || n.type === "field") && wantsInfo(n),
  );
  const plot2dNodes = doc.children.filter((n) => n.type === "plot2d" && wantsInfo(n));
  const regionNode = doc.children.find((n) => n.type === "region");
  const frameNode = doc.children.find((n) => n.type === "frame");

  if (trajectoryNode && trajectoryNode.type === "trajectory") {
    const data = buildTrajectoryReadoutData(
      trajectoryNode,
      vars,
      frameNode?.type === "frame" ? frameNode : undefined,
    );
    renderTrajectoryReadoutToDom(livePanel, data);
    return;
  }

  if (fieldNode) {
    const is3D =
      (fieldNode as { dimensions?: number }).dimensions === 3 &&
      fieldNode.type === "field";
    const components =
      (fieldNode as { components?: string[]; field?: string[] }).components ||
      (fieldNode as { field?: string[] }).field ||
      ["-y", "x"];

    let fieldAnalysis = "";
    if (!is3D) {
      const sampleRes = sampleVectorField2D(
        { P: components[0], Q: components[1] },
        [-3, 3],
        [-3, 3],
        5,
        vars,
      );
      const curlVal = sampleRes.curlAt(0, 0);
      const divVal = sampleRes.divergenceAt(0, 0);
      const isConservative = Math.abs(curlVal) < 1e-3;

      fieldAnalysis = `
        <div class="bwjm-panel-col">
          <div class="bwjm-col-title">Campo Vectorial 2D F = (${components[0]}, ${components[1]})</div>
          <div class="bwjm-metric-row">
            <span>Divergencia ∇ · F:</span>
            <strong style="color: #10b981;">${divVal.toFixed(4)} ${Math.abs(divVal) < 1e-6 ? "(Incompresible)" : ""}</strong>
          </div>
          <div class="bwjm-metric-row">
            <span>Rotacional (∇ × F)_z:</span>
            <strong style="color: #ea580c;">${curlVal.toFixed(4)} k</strong>
          </div>
          <div class="bwjm-metric-row">
            <span>Conservativo (estimado):</span>
            <strong style="color: ${isConservative ? "#10b981" : "#f59e0b"};">${isConservative ? "Sí" : "No"}</strong>
          </div>
        </div>
      `;
    } else {
      fieldAnalysis = `
        <div class="bwjm-panel-col">
          <div class="bwjm-col-title">Campo Vectorial 3D F = (${components[0]}, ${components[1]}, ${components[2] || "0"})</div>
          <div class="bwjm-metric-row">
            <span>Visualización:</span>
            <strong style="color: #0284c7;">Flechas 3D muestreadas</strong>
          </div>
        </div>
      `;
    }

    let greensAnalysis = "";
    if (regionNode && regionNode.type === "region" && !is3D) {
      greensAnalysis = `
        <div class="bwjm-panel-col">
          <div class="bwjm-col-title">Región para Teorema de Green</div>
          <div class="bwjm-metric-row">
            <span>Frontera:</span>
            <strong>${regionNode.boundary}</strong>
          </div>
          <div class="bwjm-metric-row">
            <span>Orientación:</span>
            <strong>${regionNode.orientation ?? "ccw"}</strong>
          </div>
        </div>
      `;
    }

    livePanel.innerHTML = `
      <div class="bwjm-panel-header">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
        <strong>Motor Científico BWJM • Análisis de Campos Vectoriales${!is3D ? " & Teorema de Green" : ""}</strong>
      </div>
      <div class="bwjm-panel-grid">
        ${fieldAnalysis}
        ${greensAnalysis}
      </div>
    `;
    return;
  }

  if (plot2dNodes.length > 0) {
    const aVal = vars["a"] ?? 1.0;
    const nVal = Math.round(vars["n"] ?? 10);
    const alphaVal = vars["alpha"] ?? 2 * Math.PI;
    const fStr = aVal === 1.0 ? "x" : `${aVal} * x`;
    const gStr = "x^2";

    const intersections = findIntersections(fStr, gStr, [0, 2]);
    const exactArea = computeExactArea(fStr, gStr, [0, 1], vars);
    const riemann = computeRiemannPartition(
      fStr,
      gStr,
      [0, 1],
      nVal,
      "midpoint",
      vars,
    );
    const revVol = computeRevolutionVolume(fStr, gStr, [0, 1], "x", alphaVal, vars);
    const slice = computeCrossSection(fStr, gStr, sliceX, "x", vars);

    livePanel.innerHTML = `
      <div class="bwjm-panel-header">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 12h-4l-3 9L9 3l-3 9H2"/></svg>
        <strong>Motor Científico BWJM • Análisis de Área & Riemann</strong>
      </div>
      <div class="bwjm-panel-grid">
        <div class="bwjm-panel-col">
          <div class="bwjm-col-title">Puntos de Intersección</div>
          <div class="bwjm-metric-row">
            <span>Raíces resueltas:</span>
            <strong>${intersections.map((p) => `(${p.x}, ${p.y})`).join(" y ") || "Buscando..."}</strong>
          </div>
          <div class="bwjm-metric-row">
            <span>Área Exacta (∫):</span>
            <strong style="color: #0284c7;">${exactArea.exactFraction ? exactArea.exactFraction + " ≈ " : ""}${exactArea.value}</strong>
          </div>
        </div>
        <div class="bwjm-panel-col">
          <div class="bwjm-col-title">Suma de Riemann (n = ${nVal})</div>
          <div class="bwjm-metric-row">
            <span>Aproximación:</span>
            <strong style="color: #ea580c;">${riemann.riemannSum}</strong>
          </div>
          <div class="bwjm-metric-row">
            <span>Error Absoluto (|Δ|):</span>
            <strong style="color: ${riemann.error < 0.005 ? "#10b981" : "#f59e0b"};">${riemann.error}</strong>
          </div>
        </div>
        <div class="bwjm-panel-col">
          <div class="bwjm-col-title">Sólido de Revolución (α = ${Number(alphaVal.toFixed(2))} rad)</div>
          <div class="bwjm-metric-row">
            <span>Volumen Unión Espacial:</span>
            <strong style="color: #6366f1;">${revVol.rationalGuessOfPi ? revVol.rationalGuessOfPi + "π ≈ " : ""}${revVol.volume}</strong>
          </div>
          <div class="bwjm-metric-row">
            <span>Arandela en x = ${sliceX}:</span>
            <strong>R=${slice.outerRadius}, r=${slice.innerRadius} (Área: ${slice.washerArea})</strong>
          </div>
        </div>
      </div>
    `;
  }
}
