import {
  capturePlotlySnapshot,
  extractPlotlyFigureSpec,
  type SerializedPlotlyFigure,
} from "@mathmd/renderer-plotly";

export interface ExportHtmlOptions {
  plotlyFigures?: readonly SerializedPlotlyFigure[];
  extraStyles?: string;
}

export interface PreparedInteractiveHtml {
  renderedBody: string;
  plotlyFigures: SerializedPlotlyFigure[];
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Serializa JSON seguro para incrustar dentro de <script type="application/json">
 * evitando cualquier cierre prematuro de etiqueta </script> (protección XSS).
 */
export function serializeJsonForScript(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * Prepara la hoja científica para exportación HTML interactiva:
 * - Extrae la especificación { data, layout, config } de cada gráfica Plotly activa
 *   para re-hidratarla interactivamente (rotación 3D, zoom y hover) al abrir el .html.
 * - Captura una vista previa PNG 2x como respaldo offline automático.
 * - Limpia controles exclusivos del editor (Personalizar gráfica, modebar, botones SVG).
 */
export async function prepareInteractiveHtmlPayload(
  sheetElement: HTMLElement | null,
): Promise<PreparedInteractiveHtml> {
  if (!sheetElement) {
    return { renderedBody: "", plotlyFigures: [] };
  }

  const clone = sheetElement.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll(
      ".bwjm-graph-settings, .bwjm-export-svg, .modebar, .modebar-container, .bwjm-inline-playback",
    )
    .forEach((node) => node.parentNode?.removeChild(node));

  const livePlots = Array.from(sheetElement.querySelectorAll<HTMLElement>(".js-plotly-plot"));
  const clonedPlots = Array.from(clone.querySelectorAll<HTMLElement>(".js-plotly-plot"));
  const plotlyFigures: SerializedPlotlyFigure[] = [];

  for (let i = 0; i < livePlots.length; i++) {
    const livePlot = livePlots[i];
    const targetPlot = clonedPlots[i];
    if (!livePlot || !targetPlot || !targetPlot.parentNode) continue;

    const spec = extractPlotlyFigureSpec(livePlot);
    const snapshot = await capturePlotlySnapshot(livePlot, { scale: 2 });
    const rect = livePlot.getBoundingClientRect?.();
    const heightPx = Math.max(320, Math.round(rect?.height || 420));

    const host = livePlot.ownerDocument.createElement("div");
    host.className = "bwjm-exported-plotly";
    host.style.width = "100%";
    host.style.minHeight = `${heightPx}px`;
    host.style.height = `${heightPx}px`;

    if (spec) {
      const figIndex = plotlyFigures.length;
      plotlyFigures.push(spec);
      host.setAttribute("data-plot-index", String(figIndex));
    }

    if (snapshot) {
      const fallbackImg = livePlot.ownerDocument.createElement("img");
      fallbackImg.className = "bwjm-exported-plotly-fallback";
      fallbackImg.src = snapshot;
      fallbackImg.alt = "Gráfica científica BWJM";
      host.appendChild(fallbackImg);
    }

    targetPlot.parentNode.replaceChild(host, targetPlot);
  }

  return {
    renderedBody: clone.innerHTML,
    plotlyFigures,
  };
}

const STANDALONE_CARD_STYLES = `
  .bwjm-export-bar {
    position: sticky; top: 0; z-index: 20;
    display: flex; align-items: center; justify-content: space-between; gap: 1rem;
    max-width: 900px; width: 100%; margin: 0 auto 1rem;
    padding: 0.6rem 1rem; border-radius: 8px;
    background: #111827; color: #f8fafc; border: 1px solid #1e293b;
    font-size: 0.85rem; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.28);
  }
  .bwjm-export-bar-brand { display: flex; align-items: center; gap: 0.55rem; font-weight: 600; }
  .bwjm-export-badge {
    display: inline-flex; align-items: center; padding: 0.15rem 0.55rem;
    border-radius: 999px; background: #0284c7; color: #ffffff;
    font-size: 0.72rem; letter-spacing: 0.04em; font-weight: 700;
  }
  .bwjm-export-print-btn {
    cursor: pointer; border: 1px solid #334155; background: #1e293b; color: #f8fafc;
    border-radius: 6px; padding: 0.35rem 0.75rem; font-size: 0.8rem; font-weight: 600;
  }
  .bwjm-export-print-btn:hover { background: #334155; }
  .bwjm-node-card {
    margin: 1.5rem 0; border: 1px solid #e2e8f0; border-radius: 10px;
    background: #ffffff; overflow: hidden; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05);
  }
  .bwjm-node-header {
    display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between;
    gap: 0.65rem; padding: 0.65rem 1rem; background: #f8fafc; border-bottom: 1px solid #e2e8f0;
  }
  .bwjm-node-tag {
    display: inline-flex; align-items: center; gap: 0.35rem;
    font-size: 0.72rem; font-weight: 700; text-transform: uppercase;
    letter-spacing: 0.05em; color: #0369a1;
  }
  .bwjm-node-equation { font-size: 0.96rem; color: #0f172a; overflow-x: auto; max-width: 100%; }
  .bwjm-node-body { padding: 1rem; display: flex; flex-direction: column; gap: 0.9rem; }
  .bwjm-exported-plotly { position: relative; width: 100%; }
  .bwjm-exported-plotly-fallback {
    display: block; width: 100%; height: 100%; object-fit: contain; margin: 0 auto;
  }
  .bwjm-circle-report, .bwjm-calculus-report {
    display: flex; flex-direction: column; gap: 0.75rem; padding: 0.95rem 1.05rem;
    border: 1px solid #dbeafe; border-radius: 9px; background: #f8fbff; color: #0f172a;
  }
  .bwjm-circle-report-header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem; }
  .bwjm-circle-report-header h3 { margin: 0; font-size: 0.98rem; color: #0f172a; }
  .bwjm-circle-main-equation {
    padding: 0.7rem 0.9rem; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 7px;
  }
  .bwjm-circle-eyebrow { display: block; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; color: #64748b; margin-bottom: 0.25rem; }
  .bwjm-circle-highlights {
    display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 0.6rem; margin: 0;
  }
  .bwjm-circle-highlights > div {
    background: #ffffff; border: 1px solid #e2e8f0; border-radius: 7px; padding: 0.55rem 0.75rem;
  }
  .bwjm-circle-highlights dt, .bwjm-circle-detail-list dt { font-size: 0.74rem; font-weight: 600; color: #64748b; }
  .bwjm-circle-highlights dd, .bwjm-circle-detail-list dd { margin: 0.2rem 0 0; font-size: 0.88rem; color: #0f172a; }
  .bwjm-circle-details { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 0.75rem; }
  .bwjm-circle-section { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 7px; padding: 0.7rem 0.85rem; }
  .bwjm-circle-section h4 { margin: 0 0 0.5rem; font-size: 0.84rem; color: #1e293b; }
  .bwjm-circle-detail-list { margin: 0; display: flex; flex-direction: column; gap: 0.45rem; }
  .bwjm-scientific-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
  .bwjm-scientific-table th, .bwjm-scientific-table td { border: 1px solid #e2e8f0; padding: 0.45rem 0.65rem; text-align: left; }
  .bwjm-scientific-table th { background: #f8fafc; font-weight: 600; }
  .bwjm-visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; }
  @media print {
    body { background: #ffffff !important; padding: 0 !important; }
    .bwjm-export-bar { display: none !important; }
    .bwjm-sheet { box-shadow: none !important; max-width: 100% !important; padding: 0 !important; }
  }
`;

export function buildExportedHtml(
  filename: string,
  renderedBody: string,
  readerStyles: string,
  options: ExportHtmlOptions = {},
): string {
  const figures = options.plotlyFigures ?? [];
  const hasInteractivePlots = figures.length > 0;
  const plotlyBootstrap = hasInteractivePlots
    ? `
  <script type="application/json" id="bwjm-plotly-data">${serializeJsonForScript(figures)}</script>
  <script defer src="https://cdn.jsdelivr.net/npm/plotly.js-dist-min@2.35.2/plotly.min.js"></script>
  <script>
    window.addEventListener("load", function () {
      if (!window.Plotly || typeof window.Plotly.newPlot !== "function") return;
      var payloadEl = document.getElementById("bwjm-plotly-data");
      if (!payloadEl) return;
      var figures;
      try { figures = JSON.parse(payloadEl.textContent || "[]"); } catch (e) { return; }
      var hosts = document.querySelectorAll(".bwjm-exported-plotly[data-plot-index]");
      hosts.forEach(function (host) {
        var idx = Number(host.getAttribute("data-plot-index"));
        var fig = figures[idx];
        if (!fig || !Array.isArray(fig.data)) return;
        var fallback = host.innerHTML;
        host.innerHTML = "";
        Promise.resolve(window.Plotly.newPlot(host, fig.data, fig.layout || {}, fig.config || { responsive: true, displaylogo: false }))
          .catch(function () { host.innerHTML = fallback; });
      });
    });
  </script>`
    : "";

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(filename)} • BWJM Document</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css">
  <style>
    ${readerStyles}
    ${STANDALONE_CARD_STYLES}
    ${options.extraStyles ?? ""}
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b1120; color: #0f172a; padding: 1.5rem; display: flex; flex-direction: column; align-items: center; }
    .bwjm-sheet { box-sizing: border-box; background: #ffffff; max-width: 900px; width: 100%; min-width: 0; padding: clamp(1.25rem, 5vw, 3rem); border-radius: 10px; box-shadow: 0 4px 20px rgba(0,0,0,0.3); }
    h1 { font-size: 2rem; font-weight: 800; color: #0f172a; margin-bottom: 1.5rem; }
    h2 { font-size: 1.4rem; font-weight: 700; color: #1e293b; margin: 2rem 0 1rem; }
    p { font-size: 1.05rem; line-height: 1.7; color: #334155; margin-bottom: 1rem; }
    .math-display-box { display: flex; overflow-x: auto; margin: 1.5rem 0; padding: 1rem; background: #f8fafc; border-radius: 6px; }
    .math-display-box > * { flex: none; margin-inline: auto; }
    .bwjm-svg-plot > svg { display: block; max-inline-size: 100%; block-size: auto; margin: 0 auto; }
  </style>
</head>
<body>
  <header class="bwjm-export-bar">
    <div class="bwjm-export-bar-brand">
      <span class="bwjm-export-badge">BWJM</span>
      <span>${escapeHtml(filename)}${hasInteractivePlots ? " · Gráficas 3D interactivas" : ""}</span>
    </div>
    <button type="button" class="bwjm-export-print-btn" onclick="window.print()">🖨️ Imprimir / PDF</button>
  </header>
  <article class="bwjm-sheet">
    ${renderedBody}
  </article>${plotlyBootstrap}
</body>
</html>`;
}

export async function exportarDocumentoHTML(
  filename: string,
  sheetElement: HTMLElement | null,
  readerStyles: string,
): Promise<void> {
  const payload = await prepareInteractiveHtmlPayload(sheetElement);
  const html = buildExportedHtml(filename, payload.renderedBody, readerStyles, {
    plotlyFigures: payload.plotlyFigures,
  });
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = filename.replace(/\.(bwjm|jm|md)$/i, "") + ".html";
  anchor.click();
  URL.revokeObjectURL(url);
}
