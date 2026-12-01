(function () {
  // Cuando se carga como respaldo embebido (?embed=1), espera el mensaje bwjm:render
  if (new URLSearchParams(window.location.search).get("embed") === "1") {
    return;
  }

  const DEMO_BWJM = [
    "# Documento Científico Interactivo BWJM",
    "",
    "Usa el botón **📂 Abrir .bwjm** de la barra superior o **arrastra y suelta** cualquier archivo `.bwjm` o `.jm` sobre esta pestaña para visualizarlo con todas sus gráficas, fórmulas y cuadros de datos.",
    "",
    "$$",
    "S_n = \\sum_{i=1}^{n} f(x_i^*)\\,\\Delta x \\approx \\int_{a}^{b} f(x)\\,dx",
    "$$",
    "",
    "```slider",
    "name: k",
    "label: Escalar k",
    "min: 0.5",
    "max: 3",
    "step: 0.1",
    "default: 1",
    "```",
    "",
    "## 1. Sumas de Riemann y Área bajo la Curva",
    "",
    "```calculusviz",
    "mode: riemann",
    "f: sin(x) + 1.2",
    "g: 0",
    "domain: [0, 3.14159]",
    "partitions: 14",
    "riemannMethod: midpoint",
    "```",
    "",
    "## 2. Secciones Cónicas Interactivas",
    "",
    "```conic",
    "conicType: ellipse",
    "mode: canonical",
    "center: [0, 0]",
    "semiMajorAxis: 4",
    "semiMinorAxis: 2.5",
    "showFocus: true",
    "showVertices: true",
    "```",
    "",
    "## 3. Vectores y Producto Vectorial en ℝ³",
    "",
    "```crossproduct",
    "u: [2, 1, 0]",
    "v: [0, 2, 1]",
    "showPlane: true",
    "showNormal: true",
    "showArea: true",
    "showDeterminant: true",
    "showSteps: true",
    "```",
    "",
    "## 4. Superficie 3D y Curvas de Nivel",
    "",
    "```surface3d",
    "equation: k * (x^2 - y^2) / 4",
    "x: [-4, 4]",
    "y: [-4, 4]",
    "contours: true",
    "```",
    "",
    "```contour",
    "function: x^2 + y^2",
    "x: [-4, 4]",
    "y: [-4, 4]",
    "levels: 8",
    "grid: true",
    "showLabels: true",
    "```",
  ].join("\n");

  function boot() {
    if (typeof window.renderBwjmDocument === "function") {
      window.renderBwjmDocument(DEMO_BWJM, "demo-interactivo.bwjm");
    } else {
      window.postMessage(
        {
          type: "update",
          source: DEMO_BWJM,
          documentUri: "demo-interactivo.bwjm",
        },
        "*",
      );
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
