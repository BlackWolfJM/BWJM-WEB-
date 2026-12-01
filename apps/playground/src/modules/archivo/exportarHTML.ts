export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function buildExportedHtml(filename: string, renderedBody: string, readerStyles: string): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(filename)} • BWJM Document</title>
  <style>
    ${readerStyles}
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b1120; color: #0f172a; padding: 2rem; display: flex; justify-content: center; }
    .bwjm-sheet { box-sizing: border-box; background: #ffffff; max-width: 860px; width: 100%; min-width: 0; padding: clamp(1rem, 5vw, 3rem); border-radius: 8px; box-shadow: 0 4px 20px rgba(0,0,0,0.3); }
    h1 { font-size: 2rem; font-weight: 800; color: #0f172a; margin-bottom: 1.5rem; }
    h2 { font-size: 1.4rem; font-weight: 700; color: #1e293b; margin: 2rem 0 1rem; }
    p { font-size: 1.05rem; line-height: 1.7; color: #334155; margin-bottom: 1rem; }
    .math-display-box { display: flex; overflow-x: auto; margin: 1.5rem 0; padding: 1rem; background: #f8fafc; border-radius: 6px; }
    .math-display-box > * { flex: none; margin-inline: auto; }
    .bwjm-svg-plot > svg { display: block; max-inline-size: 100%; block-size: auto; }
  </style>
</head>
<body>
  <div class="bwjm-sheet">
    ${renderedBody}
  </div>
</body>
</html>`;
}

export function exportarDocumentoHTML(
  filename: string,
  sheetElement: HTMLElement | null,
  readerStyles: string,
): void {
  const renderedBody = sheetElement ? sheetElement.innerHTML : "";
  const html = buildExportedHtml(filename, renderedBody, readerStyles);
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = filename.replace(/\.(bwjm|jm|md)$/i, "") + ".html";
  anchor.click();
  URL.revokeObjectURL(url);
}
