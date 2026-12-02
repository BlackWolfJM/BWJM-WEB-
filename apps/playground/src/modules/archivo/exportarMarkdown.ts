import type { MathMDNode } from "@mathmd/ast";
import { describeMathMDNodeHeader, sampleSurface } from "@mathmd/math";
import { parseMathMD } from "@mathmd/parser";
import { capturePlotlySnapshot } from "@mathmd/renderer-plotly";
import { createZipBlob, type ZipEntryInput } from "./zipBuilder.js";

export interface CapturedGraphAsset {
  nodeId: string;
  extension: "svg" | "png";
  data: string | Uint8Array;
  altText?: string;
}

export interface PortableMarkdownBundle {
  baseName: string;
  markdownPath: string;
  markdownContent: string;
  assets: Array<{ path: string; data: string | Uint8Array }>;
  entries: ZipEntryInput[];
}

function sanitizeAssetId(rawId: string, fallbackIndex: number): string {
  const cleaned = rawId
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || `grafica-${fallbackIndex + 1}`;
}

export function getPortableBaseName(filename: string): string {
  const base = filename
    .trim()
    .replace(/\.(bwjm|jm|md)$/i, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return base || "documento_bwjm";
}

function dataUrlToUint8Array(dataUrl: string): Uint8Array | null {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return null;
  const header = dataUrl.slice(0, comma);
  const body = dataUrl.slice(comma + 1);
  if (!/;base64$/i.test(header)) return null;
  try {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function buildSurfaceStl(node: Extract<MathMDNode, { type: "surface3d" }>): string | null {
  try {
    const samples = Math.min(40, Math.max(8, node.samples ?? 28));
    const surface = sampleSurface(
      node.equation,
      node.xDomain,
      node.yDomain,
      samples,
      samples,
    );
    const fmt = (v: number) => (Number.isFinite(v) ? Number(v.toFixed(6)).toString() : "0");
    const addFacet = (
      a: readonly [number, number, number],
      b: readonly [number, number, number],
      c: readonly [number, number, number],
    ): string => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      const nx = uy * vz - uz * vy;
      const ny = uz * vx - ux * vz;
      const nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      return (
        `  facet normal ${fmt(nx / len)} ${fmt(ny / len)} ${fmt(nz / len)}\n` +
        `    outer loop\n` +
        `      vertex ${fmt(a[0])} ${fmt(a[1])} ${fmt(a[2])}\n` +
        `      vertex ${fmt(b[0])} ${fmt(b[1])} ${fmt(b[2])}\n` +
        `      vertex ${fmt(c[0])} ${fmt(c[1])} ${fmt(c[2])}\n` +
        `    endloop\n` +
        `  endfacet\n`
      );
    };
    const parts: string[] = [`solid ${sanitizeAssetId(node.id, 0)}\n`];
    for (let r = 0; r < samples - 1; r++) {
      for (let c = 0; c < samples - 1; c++) {
        const p1: [number, number, number] = [surface.x[r]![c]!, surface.y[r]![c]!, surface.z[r]![c]!];
        const p2: [number, number, number] = [surface.x[r]![c + 1]!, surface.y[r]![c + 1]!, surface.z[r]![c + 1]!];
        const p3: [number, number, number] = [surface.x[r + 1]![c]!, surface.y[r + 1]![c]!, surface.z[r + 1]![c]!];
        const p4: [number, number, number] = [surface.x[r + 1]![c + 1]!, surface.y[r + 1]![c + 1]!, surface.z[r + 1]![c + 1]!];
        if ([...p1, ...p2, ...p3, ...p4].every(Number.isFinite)) {
          parts.push(addFacet(p1, p2, p3), addFacet(p2, p4, p3));
        }
      }
    }
    parts.push(`endsolid ${sanitizeAssetId(node.id, 0)}\n`);
    return parts.join("");
  } catch {
    return null;
  }
}

/**
 * Captura todos los activos visuales (SVG 2D y PNG 2x de gráficas 3D Plotly)
 * directamente desde la hoja renderizada en pantalla.
 */
export async function captureDocumentAssets(
  markdown: string,
  sheetElement: HTMLElement | null,
): Promise<Map<string, CapturedGraphAsset>> {
  const captured = new Map<string, CapturedGraphAsset>();
  if (!sheetElement) return captured;

  const doc = parseMathMD(markdown);
  const serializer =
    typeof XMLSerializer === "function" ? new XMLSerializer() : null;

  for (const node of doc.children) {
    const card = sheetElement.querySelector<HTMLElement>(`#node-${node.id}`);
    if (!card) continue;

    const svg = card.querySelector<SVGSVGElement>(".bwjm-svg-plot > svg");
    if (svg && serializer) {
      const clone = svg.cloneNode(true) as SVGSVGElement;
      clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      captured.set(node.id, {
        nodeId: node.id,
        extension: "svg",
        data: serializer.serializeToString(clone),
      });
      continue;
    }

    const plotEl = card.querySelector<HTMLElement>(".js-plotly-plot");
    if (plotEl) {
      const dataUrl = await capturePlotlySnapshot(plotEl, { scale: 2 });
      const pngBytes = dataUrl ? dataUrlToUint8Array(dataUrl) : null;
      if (pngBytes) {
        captured.set(node.id, {
          nodeId: node.id,
          extension: "png",
          data: pngBytes,
        });
      }
    }
  }

  return captured;
}

/**
 * Convierte un documento .bwjm en un paquete Markdown estándar portable
 * compatible con GitHub, Notion y Obsidian:
 * - Reemplaza bloques visuales por imágenes ./assets/<id>.(svg|png) + bloque desplegable <details> con el código .bwjm original.
 * - Genera un STL determinista opcional para bloques surface3d.
 * - Incluye también el archivo .bwjm original intacto en el paquete ZIP.
 */
export function buildPortableMarkdownBundle(
  filename: string,
  markdown: string,
  capturedAssets: ReadonlyMap<string, CapturedGraphAsset> = new Map(),
): PortableMarkdownBundle {
  const baseName = getPortableBaseName(filename);
  const doc = parseMathMD(markdown);
  const ordered = [...doc.children].sort(
    (a, b) => a.range.start.offset - b.range.start.offset,
  );

  const assets: Array<{ path: string; data: string | Uint8Array }> = [];
  let cursor = 0;
  let out = "";

  ordered.forEach((node, index) => {
    const start = node.range.start.offset;
    const end = node.range.end.offset;
    if (start < cursor || end > markdown.length || end <= start) return;

    out += markdown.slice(cursor, start);
    const originalBlock = markdown.slice(start, end);
    const header = describeMathMDNodeHeader(node);
    const safeId = sanitizeAssetId(node.id, index);

    if (node.type === "slider") {
      out += `> **Parámetro interactivo** \`${node.name}\` = \`${node.default}\` (rango \`[${node.min}, ${node.max}]\`, paso \`${node.step}\`)`;
    } else if (node.type === "checkbox") {
      out += `> **Opción interactiva** \`${node.name}\` = \`${node.default ? "activo" : "inactivo"}\``;
    } else if (node.type === "timeline") {
      out += `> **Línea temporal** \`${node.name}\` en \`[${node.domain[0]}, ${node.domain[1]}]\``;
    } else {
      const captured = capturedAssets.get(node.id);
      const lines: string[] = [];

      if (captured) {
        const assetPath = `assets/${safeId}.${captured.extension}`;
        assets.push({ path: assetPath, data: captured.data });
        const alt = header.rawTitle
          ? `${header.tagLabel}: ${header.rawTitle}`
          : header.tagLabel;
        lines.push(`![${alt.replace(/[\r\n\]]+/g, " ")}](./${assetPath})`);
      }

      if (node.type === "surface3d") {
        const stl = buildSurfaceStl(node);
        if (stl) {
          const stlPath = `assets/${safeId}.stl`;
          assets.push({ path: stlPath, data: stl });
          lines.push(`[Descargar modelo 3D (STL)](./${stlPath})`);
        }
      }

      if (lines.length > 0) {
        lines.push(
          "",
          `<details>`,
          `<summary>Código fuente BWJM (${header.tagLabel})</summary>`,
          "",
          originalBlock,
          "",
          `</details>`,
        );
        out += lines.join("\n");
      } else {
        out += originalBlock;
      }
    }

    cursor = end;
  });

  out += markdown.slice(cursor);

  const markdownPath = `${baseName}.md`;
  const entries: ZipEntryInput[] = [
    { path: markdownPath, data: out },
    { path: `${baseName}.bwjm`, data: markdown },
    ...assets,
  ];

  return {
    baseName,
    markdownPath,
    markdownContent: out,
    assets,
    entries,
  };
}

/**
 * Descarga el documento en formato Markdown estándar portable (.zip con .md + assets SVG/PNG/STL + .bwjm original,
 * o directamente .md si el apunte no contiene gráficas).
 */
export async function exportarDocumentoMarkdown(
  filename: string,
  markdown: string,
  sheetElement: HTMLElement | null,
): Promise<void> {
  const captured = await captureDocumentAssets(markdown, sheetElement);
  const bundle = buildPortableMarkdownBundle(filename, markdown, captured);

  const hasAssets = bundle.assets.length > 0;
  const blob = hasAssets
    ? createZipBlob(bundle.entries)
    : new Blob([bundle.markdownContent], { type: "text/markdown;charset=utf-8" });
  const downloadName = hasAssets
    ? `${bundle.baseName}-markdown-portable.zip`
    : bundle.markdownPath;

  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = downloadName;
  anchor.click();
  URL.revokeObjectURL(url);
}
