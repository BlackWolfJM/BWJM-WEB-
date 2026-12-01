import { describe, expect, it } from "vitest";
import katex from "katex";
import { buildStructuredNodeReport, describeMathMDNodeHeader } from "@mathmd/math";
import { parseMathMD } from "@mathmd/parser";
import { buildStudioCommands } from "../src/app/commands.js";
import { RIBBON_GROUPS } from "../src/components/Ribbon.js";
import { extractDocumentOutline } from "../src/components/Sidebar.js";
import {
  buildPrintablePdfHtml,
  getPdfDocumentTitle,
  getPdfFilename,
} from "../src/modules/archivo/exportarPDF.js";
import {
  insertarBloqueRiemannDesdeDatos,
  insertarCampoVectorialDesdeDatos,
} from "../src/modules/datos/analisisDatos.js";
import { crearBloqueTablaDatos } from "../src/modules/datos/tablasDatos.js";
import {
  aplicarCursiva,
  aplicarNegrita,
  insertarCita,
  insertarCodigo,
  insertarLista,
  insertarSeparador,
  insertarTitulo,
  type EditorTextController,
} from "../src/modules/inicio/herramientasTexto.js";
import { graphRegistry } from "../src/modules/insertar/graficos/Graficos.js";
import { campoVectorial2DModule } from "../src/modules/insertar/graficos/tipos/CampoVectorial2D.js";
import { conicasModule } from "../src/modules/insertar/graficos/tipos/Conicas.js";
import { coordenadasPolaresModule } from "../src/modules/insertar/graficos/tipos/CoordenadasPolares.js";
import { curvasNivel2DModule } from "../src/modules/insertar/graficos/tipos/CurvasNivel2D.js";
import { parametrosInteractivosModule } from "../src/modules/insertar/graficos/tipos/ParametrosInteractivos.js";
import { sumasRiemannModule } from "../src/modules/insertar/graficos/tipos/SumasRiemann.js";
import { anguloPlanos3DModule } from "../src/modules/insertar/graficos/tipos/AnguloPlanos3D.js";
import { anguloRectaPlano3DModule } from "../src/modules/insertar/graficos/tipos/AnguloRectaPlano3D.js";
import { anguloRectas3DModule } from "../src/modules/insertar/graficos/tipos/AnguloRectas3D.js";
import { campoVectorial3DModule } from "../src/modules/insertar/graficos/tipos/CampoVectorial3D.js";
import { coordenadas3DModule } from "../src/modules/insertar/graficos/tipos/Coordenadas3D.js";
import { cuadricas3DModule } from "../src/modules/insertar/graficos/tipos/Cuadricas3D.js";
import { distanciaPuntoPlano3DModule } from "../src/modules/insertar/graficos/tipos/DistanciaPuntoPlano3D.js";
import { distanciaPuntoRecta3DModule } from "../src/modules/insertar/graficos/tipos/DistanciaPuntoRecta3D.js";
import { distanciaRectas3DModule } from "../src/modules/insertar/graficos/tipos/DistanciaRectas3D.js";
import { gradiente2D3DModule } from "../src/modules/insertar/graficos/tipos/Gradiente2D3D.js";
import { hessianaExtremos3DModule } from "../src/modules/insertar/graficos/tipos/HessianaExtremos3D.js";
import { integralDoble3DModule } from "../src/modules/insertar/graficos/tipos/IntegralDoble3D.js";
import { integralLineaGreenModule } from "../src/modules/insertar/graficos/tipos/IntegralLineaGreen.js";
import { jacobiano2DModule } from "../src/modules/insertar/graficos/tipos/Jacobiano2D.js";
import { lagrangeOptimizacionModule } from "../src/modules/insertar/graficos/tipos/LagrangeOptimizacion.js";
import { limitesMultivariablesModule } from "../src/modules/insertar/graficos/tipos/LimitesMultivariables.js";
import { plano3DModule } from "../src/modules/insertar/graficos/tipos/Plano3D.js";
import { planoTangente3DModule } from "../src/modules/insertar/graficos/tipos/PlanoTangente3D.js";
import { puntosCoordenadosModule } from "../src/modules/insertar/graficos/tipos/PuntosCoordenados.js";
import { recta3DModule } from "../src/modules/insertar/graficos/tipos/Recta3D.js";
import { superficieParametrizada3DModule } from "../src/modules/insertar/graficos/tipos/SuperficieParametrizada3D.js";
import { teoremasVectoriales3DModule } from "../src/modules/insertar/graficos/tipos/TeoremasVectoriales3D.js";
import { vectores2DModule } from "../src/modules/insertar/graficos/tipos/Vectores2D.js";
import { vectores3DModule } from "../src/modules/insertar/graficos/tipos/Vectores3D.js";
import { crearBloqueMatriz } from "../src/modules/insertar/matrices/Matrices.js";
import { serializarParametroSlider } from "../src/modules/insertar/parametros/Parametros.js";
import { crearTablaMarkdown } from "../src/modules/insertar/tablas/Tablas.js";
import {
  INITIAL_SIDEBAR_PANEL,
  toggleSidebarPanel,
} from "../src/modules/vista/paneles.js";
import {
  DEFAULT_THEME_MODE,
  isThemeMode,
  resolveThemeMode,
  toggleThemeMode,
} from "../src/modules/vista/temas.js";

function createMemoryController(initial = ""): {
  controller: EditorTextController;
  getText: () => string;
} {
  let text = initial;
  return {
    getText: () => text,
    controller: {
      getMarkdown: () => text,
      setMarkdown: (next) => {
        text = next;
      },
      getTextarea: () => null,
    },
  };
}

describe("Módulo Inicio — herramientasTexto (Título 1..5 y formato)", () => {
  it("inserts headings from Título 1 to Título 5", () => {
    expect(insertarTitulo(1)).toBe("# ");
    expect(insertarTitulo(2)).toBe("## ");
    expect(insertarTitulo(3)).toBe("### ");
    expect(insertarTitulo(4)).toBe("#### ");
    expect(insertarTitulo(5)).toBe("##### ");
  });

  it("extracts document outline supporting headings H1 through H5", () => {
    const doc = [
      "# Nivel 1",
      "## Nivel 2",
      "### Nivel 3",
      "#### Nivel 4",
      "##### Nivel 5",
    ].join("\n");
    const outline = extractDocumentOutline(doc);
    expect(outline.map((item) => item.level)).toEqual([1, 2, 3, 4, 5]);
    expect(outline[3].text).toBe("Nivel 4");
    expect(outline[4].text).toBe("Nivel 5");
  });

  it("applies bold, italic, code, quote, list and separator via EditorTextController", () => {
    const mem = createMemoryController("");
    aplicarNegrita(mem.controller);
    expect(mem.getText()).toBe("****");
    aplicarCursiva(mem.controller);
    expect(mem.getText()).toBe("******");
    expect(insertarCodigo()).toBe("``");
    expect(insertarCita()).toBe("> ");
    expect(insertarLista()).toBe("- ");
    expect(insertarSeparador()).toBe("\n\n---\n\n");
  });
});

describe("Módulo Vista — panel lateral único y temas Claro/Oscuro", () => {
  it("starts with the sidebar closed and toggles or replaces a single panel", () => {
    let panel = INITIAL_SIDEBAR_PANEL;
    expect(panel).toBeNull();

    // Abrir Estructura del documento
    panel = toggleSidebarPanel(panel, "outline");
    expect(panel).toBe("outline");

    // Pulsar de nuevo Estructura del documento -> se cierra
    panel = toggleSidebarPanel(panel, "outline");
    expect(panel).toBeNull();

    // Abrir Estructura y luego pulsar Variables -> sustituye el contenido sin duplicar barra
    panel = toggleSidebarPanel(panel, "outline");
    panel = toggleSidebarPanel(panel, "variables");
    expect(panel).toBe("variables");

    // Pulsar Inspector -> sustituye por Inspector
    panel = toggleSidebarPanel(panel, "inspector");
    expect(panel).toBe("inspector");

    // Pulsar nuevamente Inspector -> se cierra
    panel = toggleSidebarPanel(panel, "inspector");
    expect(panel).toBeNull();
  });

  it("supports exclusively light and dark themes", () => {
    expect(DEFAULT_THEME_MODE).toBe("dark");
    expect(isThemeMode("light")).toBe(true);
    expect(isThemeMode("dark")).toBe(true);
    expect(isThemeMode("catppuccin")).toBe(false);
    expect(resolveThemeMode("light")).toBe("light");
    expect(resolveThemeMode("invalid")).toBe("dark");
    expect(toggleThemeMode("dark")).toBe("light");
    expect(toggleThemeMode("light")).toBe("dark");
  });
});

describe("Módulo Insertar → Gráficos (GraphRegistry POO)", () => {
  it("registers all 33 graph modules with unique IDs and valid default configurations", () => {
    const modules = graphRegistry.getAll();
    expect(modules.map((m) => m.id)).toEqual([
      "plot2d",
      "surface3d",
      "conics",
      "curve3d",
      "parametric2d",
      "polar2d",
      "contour",
      "vector2d",
      "vector3d",
      "point3d",
      "vectorfield2d",
      "field",
      "flow2d",
      "gradient",
      "tangentplane",
      "crossproduct",
      "line3d",
      "plane3d",
      "anglebetweenlines",
      "anglebetweenplanes",
      "lineplaneangle",
      "pointplanedistance",
      "pointlinedistance",
      "linesdistance",
      "quadric3d",
      "coord3d",
      "limit2d",
      "hessian3d",
      "lagrange",
      "doubleintegral3d",
      "jacobian2d",
      "lineintegral",
      "parametricsurface",
      "vectortheorem3d",
      "calculus",
      "riemann",
      "experiment",
      "slider",
    ]);

    for (const mod of modules) {
      const config = mod.defaultConfig();
      expect(mod.validate(config)).toBe(true);
      const serialized = mod.serialize(config);
      const parsed = parseMathMD(serialized);
      expect(parsed.diagnostics.filter((d) => d.severity === "error")).toEqual([]);
      expect(parsed.children.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("serializes all 4 conic types (circle, ellipse, parabola, hyperbola) cleanly", () => {
    for (const subtype of ["circle", "ellipse", "parabola", "hyperbola"] as const) {
      const cfg = { ...conicasModule.defaultConfig(), subtype };
      expect(conicasModule.validate(cfg)).toBe(true);
      const code = conicasModule.serialize(cfg);
      const parsed = parseMathMD(code);
      expect(parsed.diagnostics).toEqual([]);
      expect(parsed.children[0]?.type).toBe("conic");
    }
    expect(
      conicasModule.validate({ ...conicasModule.defaultConfig(), subtype: "circle", a: "-2" }),
    ).toBe(false);
  });

  it("serializes and parses Coordenadas Polares (polar2d) with presets and polar grid", () => {
    const cfg = coordenadasPolaresModule.defaultConfig();
    expect(coordenadasPolaresModule.validate(cfg)).toBe(true);
    const serialized = coordenadasPolaresModule.serialize(cfg);
    const parsed = parseMathMD(serialized);
    expect(parsed.diagnostics).toEqual([]);
    expect(parsed.children[0]).toMatchObject({
      type: "polar2d",
      r: "1 + cos(theta)",
      polarGrid: true,
      animated: true,
    });
  });

  it("serializes and parses Vectores 2D (vector2d) and Vectores 3D (vector3d) across study modes", () => {
    const modes = [
      "components",
      "sum",
      "difference",
      "scale",
      "displacement",
      "combination",
      "compare",
      "translate",
      "coordinates",
      "classify",
      "properties",
      "simple",
    ] as const;

    for (const mode of modes) {
      const cfg2d = { ...vectores2DModule.defaultConfig(), mode };
      expect(vectores2DModule.validate(cfg2d)).toBe(true);
      const doc2d = parseMathMD(vectores2DModule.serialize(cfg2d));
      expect(doc2d.diagnostics).toEqual([]);
      expect(doc2d.children[0]?.type).toBe("vector2d");

      const cfg3d = { ...vectores3DModule.defaultConfig(), mode };
      expect(vectores3DModule.validate(cfg3d)).toBe(true);
      const doc3d = parseMathMD(vectores3DModule.serialize(cfg3d));
      expect(doc3d.diagnostics).toEqual([]);
      expect(doc3d.children[0]?.type).toBe("vector3d");
    }

    expect(
      vectores2DModule.validate({ ...vectores2DModule.defaultConfig(), uX: "abc" }),
    ).toBe(false);
    expect(
      vectores3DModule.validate({ ...vectores3DModule.defaultConfig(), u: "1, 2" }),
    ).toBe(false);
  });

  it("serializes and parses Curvas de nivel 2D (contour) in both automatic count and custom levels modes", () => {
    const defaultCfg = curvasNivel2DModule.defaultConfig();
    expect(curvasNivel2DModule.validate(defaultCfg)).toBe(true);
    const parsedCount = parseMathMD(curvasNivel2DModule.serialize(defaultCfg));
    expect(parsedCount.diagnostics).toEqual([]);
    expect(parsedCount.children[0]).toMatchObject({
      type: "contour",
      function: "x^2 + y^2",
      levels: 10,
      grid: true,
      showLabels: true,
    });

    const customCfg = {
      ...defaultCfg,
      levelMode: "custom" as const,
      customLevels: "-2, -1, 0, 1, 2",
    };
    expect(curvasNivel2DModule.validate(customCfg)).toBe(true);
    const parsedCustom = parseMathMD(curvasNivel2DModule.serialize(customCfg));
    expect(parsedCustom.diagnostics).toEqual([]);
    expect(parsedCustom.children[0]).toMatchObject({
      type: "contour",
      levels: [-2, -1, 0, 1, 2],
    });

    expect(
      curvasNivel2DModule.validate({ ...defaultCfg, levelCount: "0" }),
    ).toBe(false);
    expect(
      curvasNivel2DModule.validate({
        ...customCfg,
        customLevels: "1, abc",
      }),
    ).toBe(false);
  });
});

describe("Reutilización entre Insertar (Matriz y Parámetro), Datos, Gráficos y Comandos", () => {
  it("organizes main ribbon tabs without the redundant Matemáticas tab and includes Matriz and Parámetro in Insertar", () => {
    expect(Object.keys(RIBBON_GROUPS)).toEqual([
      "Archivo",
      "Inicio",
      "Insertar",
      "Datos",
      "Vista",
    ]);
    const insertarActionIds = RIBBON_GROUPS.Insertar.flatMap((g) =>
      g.actions.map((a) => a.id),
    );
    expect(insertarActionIds).toEqual([
      "formula",
      "matrix",
      "table",
      "picture",
      "graph",
      "slider",
    ]);
  });

  it("shares the exact same implementation between Datos, Insertar and Gráficos", () => {
    const memField = createMemoryController("");
    insertarCampoVectorialDesdeDatos(memField.controller);
    expect(memField.getText().trim()).toBe(
      campoVectorial2DModule.serialize(campoVectorial2DModule.defaultConfig()),
    );

    const memRiemann = createMemoryController("");
    insertarBloqueRiemannDesdeDatos(memRiemann.controller);
    expect(memRiemann.getText().trim()).toBe(
      sumasRiemannModule.serialize(sumasRiemannModule.defaultConfig()),
    );

    const sliderFromInsertar = serializarParametroSlider(
      parametrosInteractivosModule.defaultConfig(),
    );
    const sliderFromGraphs = parametrosInteractivosModule.serialize(
      parametrosInteractivosModule.defaultConfig(),
    );
    expect(sliderFromInsertar).toBe(sliderFromGraphs);
  });

  it("validates scientific table, markdown table and matrix blocks in Insertar", () => {
    expect(crearTablaMarkdown()).toContain("| Columna 1 | Columna 2 |");
    expect(crearBloqueMatriz()).toContain("\\begin{bmatrix}");
    const tableDoc = parseMathMD(crearBloqueTablaDatos());
    expect(tableDoc.diagnostics).toEqual([]);
    expect(tableDoc.children[0]?.type).toBe("datatable");
  });

  it("registers central commands without duplicate IDs", () => {
    const mem = createMemoryController("");
    const noop = () => {};
    const commands = buildStudioCommands({
      editorController: mem.controller,
      onNewDocument: noop,
      onOpenFile: noop,
      onSaveFile: noop,
      onExportHtml: noop,
      onExportPdf: noop,
      onOpenFormulaModal: noop,
      onOpenGraphModal: noop,
      onPickLocalImage: noop,
      onOpenImageDialog: noop,
      onSetViewMode: noop,
      onTogglePanel: noop,
      onToggleTheme: noop,
      onOpenLesson: noop,
    });
    const ids = commands.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain("export-pdf");
  });

  it("formats PDF document titles and printable A4 HTML in module Archivo", () => {
    expect(getPdfDocumentTitle("calculo_vectorial.bwjm")).toBe("calculo_vectorial");
    expect(getPdfFilename("calculo_vectorial.bwjm")).toBe("calculo_vectorial.pdf");
    expect(getPdfFilename("   ")).toBe("sin_titulo.pdf");

    const html = buildPrintablePdfHtml(
      "demo.bwjm",
      "<h1>Demostración</h1>",
      ".bwjm-sheet { color: #0f172a; }",
    );
    expect(html).toContain("<title>demo</title>");
    expect(html).toContain("@page");
    expect(html).toContain("<h1>Demostración</h1>");
  });

  it("serializes, parses, and builds structured reports for all 12 Group A geometry & vector calculus modules", () => {
    const newModules = [
      recta3DModule,
      plano3DModule,
      anguloRectas3DModule,
      anguloPlanos3DModule,
      anguloRectaPlano3DModule,
      distanciaPuntoPlano3DModule,
      distanciaPuntoRecta3DModule,
      distanciaRectas3DModule,
      gradiente2D3DModule,
      planoTangente3DModule,
      campoVectorial3DModule,
      puntosCoordenadosModule,
      cuadricas3DModule,
      coordenadas3DModule,
      limitesMultivariablesModule,
      hessianaExtremos3DModule,
      lagrangeOptimizacionModule,
      integralDoble3DModule,
      jacobiano2DModule,
      integralLineaGreenModule,
      superficieParametrizada3DModule,
      teoremasVectoriales3DModule,
    ];
    for (const mod of newModules) {
      const cfg = mod.defaultConfig();
      expect(mod.validate(cfg)).toBe(true);
      const code = mod.serialize(cfg);
      const parsed = parseMathMD(code);
      expect(parsed.diagnostics).toEqual([]);
      const node = parsed.children[0]!;
      expect(node.type).toBe(mod.id);
      const header = describeMathMDNodeHeader(node);
      expect(header.latex).toBeTruthy();
      const report = buildStructuredNodeReport(node, node);
      expect(report).not.toBeNull();
      expect(report?.highlights.length).toBeGreaterThan(0);

      const hiddenCfg = mod.updateField(cfg as never, "showInfo", "false");
      expect(mod.serialize(hiddenCfg)).toContain("showInfo: false");
    }

    // 2D point mode in puntosCoordenadosModule
    const pt2dCfg = puntosCoordenadosModule.updateField(
      puntosCoordenadosModule.defaultConfig(),
      "dimension",
      "2d",
    );
    expect(puntosCoordenadosModule.validate(pt2dCfg)).toBe(true);
    const parsedPt2d = parseMathMD(puntosCoordenadosModule.serialize(pt2dCfg));
    expect(parsedPt2d.diagnostics).toEqual([]);
    expect(parsedPt2d.children[0]?.type).toBe("point2d");
    expect(buildStructuredNodeReport(parsedPt2d.children[0]!, parsedPt2d.children[0]!)).not.toBeNull();

    // Two-points line mode and three-points / general plane modes
    const twoPtsLine = recta3DModule.updateField(
      recta3DModule.defaultConfig(),
      "definitionMode",
      "two-points",
    );
    expect(recta3DModule.validate(twoPtsLine)).toBe(true);
    expect(parseMathMD(recta3DModule.serialize(twoPtsLine)).diagnostics).toEqual([]);

    for (const mode of ["three-points", "point-vectors", "general"] as const) {
      const planeCfg = plano3DModule.updateField(plano3DModule.defaultConfig(), "mode", mode);
      expect(plano3DModule.validate(planeCfg)).toBe(true);
      const parsedPlane = parseMathMD(plano3DModule.serialize(planeCfg));
      expect(parsedPlane.diagnostics).toEqual([]);
      expect(buildStructuredNodeReport(parsedPlane.children[0]!, parsedPlane.children[0]!)).not.toBeNull();
    }

    // Strict KaTeX (throwOnError: true) verification across all Group B modules & presets
    const groupBChecks = [
      cuadricas3DModule.serialize(cuadricas3DModule.defaultConfig()),
      coordenadas3DModule.serialize(coordenadas3DModule.defaultConfig()),
      limitesMultivariablesModule.serialize(limitesMultivariablesModule.defaultConfig()),
      hessianaExtremos3DModule.serialize(hessianaExtremos3DModule.defaultConfig()),
      lagrangeOptimizacionModule.serialize(lagrangeOptimizacionModule.defaultConfig()),
      integralDoble3DModule.serialize(integralDoble3DModule.defaultConfig()),
      integralDoble3DModule.serialize(
        integralDoble3DModule.updateField(integralDoble3DModule.defaultConfig(), "preset", "type1Triangle"),
      ),
      integralDoble3DModule.serialize(
        integralDoble3DModule.updateField(integralDoble3DModule.defaultConfig(), "preset", "polarDome"),
      ),
      jacobiano2DModule.serialize(jacobiano2DModule.defaultConfig()),
      integralLineaGreenModule.serialize(integralLineaGreenModule.defaultConfig()),
      superficieParametrizada3DModule.serialize(superficieParametrizada3DModule.defaultConfig()),
      teoremasVectoriales3DModule.serialize(teoremasVectoriales3DModule.defaultConfig()),
      teoremasVectoriales3DModule.serialize(
        teoremasVectoriales3DModule.updateField(
          teoremasVectoriales3DModule.defaultConfig(),
          "preset",
          "gaussSphere",
        ),
      ),
    ];

    for (const blockSrc of groupBChecks) {
      const parsed = parseMathMD(blockSrc);
      expect(parsed.diagnostics).toEqual([]);
      const node = parsed.children[0]!;
      const header = describeMathMDNodeHeader(node);
      if (header.latex) {
        expect(() => katex.renderToString(header.latex!, { throwOnError: true })).not.toThrow();
      }
      const report = buildStructuredNodeReport(node, node);
      expect(report).not.toBeNull();
      expect(() =>
        katex.renderToString(report!.mainEquationLatex, { throwOnError: true }),
      ).not.toThrow();
      for (const sec of report!.sections) {
        for (const item of sec.items) {
          if (item.isLatex) {
            expect(() => katex.renderToString(item.value, { throwOnError: true })).not.toThrow();
          }
        }
      }
    }

    // Verify dynamic modal fields hide unrelated region/theorem inputs
    const polarFields = integralDoble3DModule.getFields(
      integralDoble3DModule.updateField(integralDoble3DModule.defaultConfig(), "preset", "polarDome"),
    );
    expect(polarFields.some((f) => "key" in f && f.key === "rMax")).toBe(true);
    expect(polarFields.some((f) => "key" in f && f.key === "yLower")).toBe(false);

    const gaussCfg = teoremasVectoriales3DModule.updateField(
      teoremasVectoriales3DModule.defaultConfig(),
      "theorem",
      "gauss",
    );
    expect(gaussCfg.shape).toBe("sphere");
    const gaussFields = teoremasVectoriales3DModule.getFields(gaussCfg);
    expect(gaussFields.some((f) => "key" in f && f.key === "showBoundary")).toBe(false);
  });

  it("validates Chrome extension v0.4.0 manifest and future-proof embed bridge files", async () => {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const extDir = path.resolve(process.cwd(), "apps/chrome-extension");
    const manifest = JSON.parse(fs.readFileSync(path.join(extDir, "manifest.json"), "utf8"));
    expect(manifest.manifest_version).toBe(3);
    expect(manifest.content_security_policy.extension_pages).toContain("https://blackwolfjm.github.io");
    expect(manifest.content_scripts[0].matches).toContain("https://github.com/*");
    expect(manifest.content_scripts[0].js).toEqual(["content.js"]);
    expect(fs.existsSync(path.join(extDir, "embed.html"))).toBe(true);
    expect(fs.existsSync(path.join(extDir, "embed.js"))).toBe(true);
    expect(fs.existsSync(path.join(extDir, "icons/icon-128.png"))).toBe(true);
  });
});
