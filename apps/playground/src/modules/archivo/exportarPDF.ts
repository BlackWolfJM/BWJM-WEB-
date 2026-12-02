import { capturePlotlySnapshot } from "@mathmd/renderer-plotly";
import { escapeHtml } from "./exportarHTML.js";

/**
 * Obtiene el nombre base del archivo sin extensión (.bwjm, .jm, .md).
 */
export function getPdfDocumentTitle(filename: string): string {
  const base = filename.trim().replace(/\.(bwjm|jm|md)$/i, "");
  return base || "sin_titulo";
}

/**
 * Devuelve el nombre de archivo sugerido con extensión .pdf.
 */
export function getPdfFilename(filename: string): string {
  return `${getPdfDocumentTitle(filename)}.pdf`;
}

function stripEditorControls(clone: HTMLElement): void {
  clone
    .querySelectorAll(
      ".bwjm-graph-settings, .bwjm-export-svg, .modebar, .modebar-container, .bwjm-inline-playback",
    )
    .forEach((node) => node.parentNode?.removeChild(node));
}

function rasterizeRemainingCanvases(
  sheetElement: HTMLElement,
  clone: HTMLElement,
): void {
  const originalCanvases = sheetElement.querySelectorAll("canvas");
  const clonedCanvases = clone.querySelectorAll("canvas");

  originalCanvases.forEach((origCanvas, index) => {
    const targetCanvas = clonedCanvases[index];
    if (!targetCanvas || !targetCanvas.parentNode) return;
    try {
      const dataUrl = origCanvas.toDataURL("image/png");
      if (dataUrl && dataUrl.startsWith("data:image/")) {
        const img = origCanvas.ownerDocument.createElement("img");
        img.className = "bwjm-pdf-plot-img";
        img.src = dataUrl;
        img.alt = "Gráfica científica";
        img.style.maxWidth = "100%";
        img.style.height = "auto";
        img.style.display = "block";
        img.style.margin = "0 auto";
        targetCanvas.parentNode.replaceChild(img, targetCanvas);
      }
    } catch {
      // Si el canvas no permite lectura, se conserva el nodo original
    }
  });
}

/**
 * Serialización síncrona rápida de la hoja científica (.bwjm-sheet) para pruebas y fallback.
 */
export function serializeSheetForPdf(sheetElement: HTMLElement | null): string {
  if (!sheetElement) return "";

  const clone = sheetElement.cloneNode(true) as HTMLElement;
  stripEditorControls(clone);
  rasterizeRemainingCanvases(sheetElement, clone);
  return clone.innerHTML;
}

/**
 * Serializa la hoja científica para PDF capturando primero todas las gráficas Plotly 3D/2D
 * con Plotly.toImage() a resolución 2x (evita WebGL transparente/en blanco y preserva leyendas y ejes).
 */
export async function serializeSheetForPdfAsync(
  sheetElement: HTMLElement | null,
): Promise<string> {
  if (!sheetElement) return "";

  const clone = sheetElement.cloneNode(true) as HTMLElement;
  stripEditorControls(clone);

  const livePlots = Array.from(sheetElement.querySelectorAll<HTMLElement>(".js-plotly-plot"));
  const clonedPlots = Array.from(clone.querySelectorAll<HTMLElement>(".js-plotly-plot"));

  for (let i = 0; i < livePlots.length; i++) {
    const livePlot = livePlots[i];
    const targetPlot = clonedPlots[i];
    if (!livePlot || !targetPlot || !targetPlot.parentNode) continue;

    const dataUrl = await capturePlotlySnapshot(livePlot, { scale: 2 });
    if (dataUrl) {
      const img = livePlot.ownerDocument.createElement("img");
      img.className = "bwjm-pdf-plot-img";
      img.src = dataUrl;
      img.alt = "Gráfica científica 3D";
      img.style.width = "100%";
      img.style.maxWidth = "100%";
      img.style.height = "auto";
      img.style.display = "block";
      img.style.margin = "0 auto";
      targetPlot.parentNode.replaceChild(img, targetPlot);
    }
  }

  rasterizeRemainingCanvases(sheetElement, clone);
  return clone.innerHTML;
}

/**
 * Construye el documento HTML autónomo optimizado para generación de PDF científico (A4).
 */
export function buildPrintablePdfHtml(
  filename: string,
  renderedBody: string,
  readerStyles: string,
  extraHeadHtml = "",
): string {
  const docTitle = getPdfDocumentTitle(filename);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(docTitle)}</title>
  ${extraHeadHtml}
  <style>
    ${readerStyles}
    @page {
      size: A4 portrait;
      margin: 16mm 14mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff !important;
      color: #0f172a !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .bwjm-sheet {
      background: #ffffff !important;
      color: #0f172a !important;
      width: 100%;
      max-width: 100%;
      margin: 0 auto;
      padding: 0;
      border: none !important;
      box-shadow: none !important;
    }
    h1 { font-size: 1.85rem; font-weight: 800; color: #0f172a; margin: 0 0 1.1rem; page-break-after: avoid; break-after: avoid; }
    h2 { font-size: 1.35rem; font-weight: 700; color: #1e293b; margin: 1.5rem 0 0.75rem; page-break-after: avoid; break-after: avoid; }
    h3, h4, h5 { color: #1e293b; page-break-after: avoid; break-after: avoid; }
    p { font-size: 1rem; line-height: 1.65; color: #334155; margin-bottom: 0.85rem; }
    .math-display-box,
    .bwjm-node-card,
    .bwjm-svg-plot,
    .bwjm-pdf-plot-img,
    figure,
    table,
    pre,
    blockquote {
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .math-display-box {
      display: flex;
      overflow-x: visible;
      margin: 1.1rem 0;
      padding: 0.85rem;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
    }
    .math-display-box > * {
      flex: none;
      margin-inline: auto;
    }
    .bwjm-svg-plot > svg,
    .js-plotly-plot svg,
    .bwjm-pdf-plot-img,
    img {
      display: block;
      max-inline-size: 100% !important;
      block-size: auto !important;
    }
    .bwjm-graph-settings,
    .bwjm-export-svg,
    .bwjm-inline-playback,
    .modebar,
    .modebar-container {
      display: none !important;
    }
  </style>
</head>
<body>
  <div class="bwjm-sheet">
    ${renderedBody}
  </div>
</body>
</html>`;
}

/**
 * Recolecta las hojas de estilo activas del documento (incluyendo KaTeX) para el iframe de impresión.
 */
function collectHeadStyles(doc: Document): string {
  const tags: string[] = [];
  doc.head
    .querySelectorAll('link[rel="stylesheet"], style')
    .forEach((node) => {
      tags.push(node.outerHTML);
    });
  return tags.join("\n");
}

async function waitForPrintAssets(doc: Document): Promise<void> {
  const fontsReady =
    "fonts" in doc && doc.fonts && "ready" in doc.fonts
      ? doc.fonts.ready.catch(() => undefined)
      : Promise.resolve();
  const images = Array.from(doc.querySelectorAll("img"));
  const imagesReady = Promise.all(
    images.map((img) => {
      if (typeof img.decode === "function") {
        return img.decode().catch(() => undefined);
      }
      if (img.complete) return Promise.resolve();
      return new Promise<void>((resolve) => {
        img.addEventListener("load", () => resolve(), { once: true });
        img.addEventListener("error", () => resolve(), { once: true });
      });
    }),
  );
  await Promise.race([
    Promise.all([fontsReady, imagesReady]),
    new Promise((resolve) => window.setTimeout(resolve, 2500)),
  ]);
}

/**
 * Genera el PDF del documento científico activo rasterizando primero las gráficas 3D WebGL
 * con Plotly.toImage (2x) y esperando fuentes KaTeX e imágenes antes de abrir el diálogo de impresión.
 */
export async function exportarDocumentoPDF(
  filename: string,
  sheetElement: HTMLElement | null,
  readerStyles: string,
): Promise<void> {
  const renderedBody = await serializeSheetForPdfAsync(sheetElement);
  const extraHeadHtml = collectHeadStyles(window.document);
  const html = buildPrintablePdfHtml(
    filename,
    renderedBody,
    readerStyles,
    extraHeadHtml,
  );

  const previousTitle = window.document.title;
  const pdfTitle = getPdfDocumentTitle(filename);
  window.document.title = pdfTitle;

  const iframe = window.document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.style.opacity = "0";
  iframe.style.pointerEvents = "none";

  const cleanup = () => {
    window.document.title = previousTitle;
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  };

  iframe.onload = () => {
    const printWin = iframe.contentWindow;
    const printDoc = iframe.contentDocument ?? printWin?.document;
    if (!printWin || !printDoc) {
      cleanup();
      return;
    }
    void waitForPrintAssets(printDoc).then(() => {
      window.requestAnimationFrame(() => {
        try {
          printWin.focus();
          printWin.print();
        } finally {
          window.setTimeout(cleanup, 1200);
        }
      });
    });
  };

  window.document.body.appendChild(iframe);
  const frameDoc = iframe.contentDocument ?? iframe.contentWindow?.document;
  if (!frameDoc) {
    cleanup();
    return;
  }
  frameDoc.open();
  frameDoc.write(html);
  frameDoc.close();
}
