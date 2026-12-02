import { describe, expect, it } from "vitest";
import { parseMathMD } from "@mathmd/parser";
import {
  buildExportedHtml,
  serializeJsonForScript,
} from "../src/modules/archivo/exportarHTML.js";
import {
  buildPortableMarkdownBundle,
  getPortableBaseName,
  type CapturedGraphAsset,
} from "../src/modules/archivo/exportarMarkdown.js";
import {
  buildPrintablePdfHtml,
  getPdfFilename,
} from "../src/modules/archivo/exportarPDF.js";
import { crc32, createZipArchive } from "../src/modules/archivo/zipBuilder.js";

const FENCE = "```";

describe("Punto 3 — Exportación y portabilidad (.html interactivo, .pdf 3D, .md + assets .zip)", () => {
  it("calculates exact IEEE CRC-32 and creates deterministic PKZIP archives without path traversal", () => {
    const checkVector = new TextEncoder().encode("123456789");
    expect(crc32(checkVector)).toBe(0xcbf43926);

    const entries = [
      { path: "apunte.md", data: "# Título\n\nHola BWJM" },
      { path: "../assets/grafica.svg", data: "<svg></svg>" },
    ];
    const zipA = createZipArchive(entries);
    const zipB = createZipArchive(entries);

    // Determinism
    expect(zipA).toEqual(zipB);
    // Local file header signature PK\x03\x04
    expect(zipA[0]).toBe(0x50);
    expect(zipA[1]).toBe(0x4b);
    expect(zipA[2]).toBe(0x03);
    expect(zipA[3]).toBe(0x04);
    // EOCD signature PK\x05\x06 at tail - 22
    const eocdOffset = zipA.length - 22;
    expect(zipA[eocdOffset]).toBe(0x50);
    expect(zipA[eocdOffset + 1]).toBe(0x4b);
    expect(zipA[eocdOffset + 2]).toBe(0x05);
    expect(zipA[eocdOffset + 3]).toBe(0x06);

    const decoded = new TextDecoder().decode(zipA);
    expect(decoded).toContain("assets/grafica.svg");
    expect(decoded).not.toContain("../assets/grafica.svg");
  });

  it("escapes script-breaking sequences in serializeJsonForScript and builds interactive HTML with Plotly hydration", () => {
    const escaped = serializeJsonForScript({ title: "</script><img onerror=1>" });
    expect(escaped).not.toContain("</script>");
    expect(escaped).toContain("\\u003c/script\\u003e");

    const htmlWithPlots = buildExportedHtml(
      "paraboloide.bwjm",
      '<div class="bwjm-exported-plotly" data-plot-index="0"></div>',
      ".bwjm-sheet {}",
      {
        plotlyFigures: [
          {
            data: [{ type: "surface", z: [[0, 1], [1, 2]] }],
            layout: { autosize: true },
            config: { responsive: true, displaylogo: false },
          },
        ],
      },
    );

    expect(htmlWithPlots).toContain("katex.min.css");
    expect(htmlWithPlots).toContain('id="bwjm-plotly-data"');
    expect(htmlWithPlots).toContain("plotly.min.js");
    expect(htmlWithPlots).toContain("Gráficas 3D interactivas");

    const htmlStatic = buildExportedHtml("texto.bwjm", "<p>Solo texto</p>", "");
    expect(htmlStatic).toContain("katex.min.css");
    expect(htmlStatic).not.toContain('id="bwjm-plotly-data"');
  });

  it("generates clean A4 printable PDF HTML hiding editor controls and supporting rasterized 3D images", () => {
    expect(getPdfFilename("clase_03.bwjm")).toBe("clase_03.pdf");
    const pdfHtml = buildPrintablePdfHtml(
      "clase_03.bwjm",
      '<img class="bwjm-pdf-plot-img" src="data:image/png;base64,AAAA" />',
      "",
    );
    expect(pdfHtml).toContain("@page");
    expect(pdfHtml).toContain(".bwjm-pdf-plot-img");
    expect(pdfHtml).toContain(".bwjm-inline-playback");
    expect(pdfHtml).toContain("data:image/png;base64,AAAA");
  });

  it("builds a portable Markdown + SVG/PNG/STL + original .bwjm bundle ready for GitHub/Notion", () => {
    const source = [
      "# Apunte de Cálculo Vectorial",
      "",
      `${FENCE}slider`,
      "name: a",
      "min: 1",
      "max: 5",
      "step: 0.5",
      "default: 2",
      FENCE,
      "",
      `${FENCE}plot2d`,
      "id: curva1",
      "equation: a * x^2",
      "x: [-2, 2]",
      FENCE,
      "",
      `${FENCE}surface3d`,
      "id: sup1",
      "equation: x^2 + y^2",
      "x: [-2, 2]",
      "y: [-2, 2]",
      "samples: 10",
      FENCE,
    ].join("\n");

    const parsed = parseMathMD(source);
    expect(parsed.diagnostics).toEqual([]);

    const captured = new Map<string, CapturedGraphAsset>([
      [
        "curva1",
        {
          nodeId: "curva1",
          extension: "svg",
          data: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
        },
      ],
      [
        "sup1",
        {
          nodeId: "sup1",
          extension: "png",
          data: new Uint8Array([137, 80, 78, 71]),
        },
      ],
    ]);

    expect(getPortableBaseName("Mi Apunte #1.bwjm")).toBe("Mi_Apunte_1");
    const bundle = buildPortableMarkdownBundle("apunte_vectorial.bwjm", source, captured);

    expect(bundle.markdownPath).toBe("apunte_vectorial.md");
    expect(bundle.markdownContent).toContain("> **Parámetro interactivo** `a` = `2`");
    expect(bundle.markdownContent).toContain("](./assets/curva1.svg)");
    expect(bundle.markdownContent).toContain("](./assets/sup1.png)");
    expect(bundle.markdownContent).toContain("[Descargar modelo 3D (STL)](./assets/sup1.stl)");
    expect(bundle.markdownContent).toContain("<details>");
    expect(bundle.markdownContent).toContain("equation: a * x^2");

    const paths = bundle.entries.map((e) => e.path);
    expect(paths).toContain("apunte_vectorial.md");
    expect(paths).toContain("apunte_vectorial.bwjm");
    expect(paths).toContain("assets/curva1.svg");
    expect(paths).toContain("assets/sup1.png");
    expect(paths).toContain("assets/sup1.stl");

    const stlEntry = bundle.assets.find((a) => a.path === "assets/sup1.stl");
    expect(typeof stlEntry?.data).toBe("string");
    expect(String(stlEntry?.data)).toContain("solid sup1");
    expect(String(stlEntry?.data)).toContain("endsolid sup1");

    const zipBytes = createZipArchive(bundle.entries);
    expect(zipBytes.byteLength).toBeGreaterThan(200);
  });
});
