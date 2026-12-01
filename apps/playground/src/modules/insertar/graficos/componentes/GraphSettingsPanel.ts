import type { MathMDDocument, MathMDNode } from "@mathmd/ast";
import {
  computeCrossProductScene,
  computeCrossProductStudy,
  describeCrossProductDeterminant,
} from "@mathmd/math";
import type { PlotlyRenderer } from "@mathmd/renderer-plotly";
import { supportsAdaptiveParameters } from "../../../../adaptiveGraphParameters.js";
import { createCrossProductEditor } from "../../../../CrossProductEditor.js";
import {
  resetSurfaceColor,
  updateCrossProductVector,
  updateGraphNumericOption,
  updateGraphOption,
} from "../../../../graphOptionSource.js";

function appendGraphSetting(
  table: HTMLTableSectionElement,
  name: string,
  control: HTMLInputElement | HTMLSelectElement,
  output?: HTMLOutputElement,
): void {
  const row = table.insertRow();
  const heading = document.createElement("th");
  heading.scope = "row";
  const label = document.createElement("label");
  control.id = (table.parentElement?.id ?? "graph-settings") + "-" + row.rowIndex;
  label.htmlFor = control.id;
  label.textContent = name;
  heading.append(label);
  row.append(heading);
  const value = row.insertCell();
  if (output) {
    const range = document.createElement("div");
    range.className = "bwjm-graph-setting-range";
    output.htmlFor.add(control.id);
    range.append(control, output);
    value.append(range);
  } else {
    value.append(control);
  }
}

function appendGraphSettingGroup(table: HTMLTableSectionElement, title: string): void {
  const heading = document.createElement("th");
  heading.colSpan = 2;
  heading.className = "bwjm-graph-settings-group";
  heading.textContent = title;
  table.insertRow().append(heading);
}

function appendGraphColor(
  controls: HTMLTableSectionElement,
  name: string,
  value: string | undefined,
  fallback: string,
  save: (color: string) => void,
): void {
  const input = document.createElement("input");
  input.type = "color";
  input.value = value && /^#[\da-f]{6}$/i.test(value) ? value : fallback;
  input.onchange = () => save(input.value);
  appendGraphSetting(controls, name, input);
}

export interface GraphSettingsBuilderParams {
  node: MathMDNode;
  doc: MathMDDocument;
  openGraphSettings: Set<string>;
  setMarkdown: (updater: (previous: string) => string) => void;
  plotlyRenderers: Map<string, PlotlyRenderer>;
  crossReport?: { element: HTMLElement; update: (study: any) => void };
  determinant?: { element: HTMLElement; update: (det: any) => void };
}

export function supportsGraphSettingsPanel(node: MathMDNode): boolean {
  return (
    supportsAdaptiveParameters(node) ||
    node.type === "conic" ||
    node.type === "crossproduct" ||
    node.type === "datachart" ||
    node.type === "line3d" ||
    node.type === "plane3d" ||
    node.type === "anglebetweenlines" ||
    node.type === "anglebetweenplanes" ||
    node.type === "lineplaneangle" ||
    node.type === "pointplanedistance" ||
    node.type === "pointlinedistance" ||
    node.type === "linesdistance" ||
    node.type === "gradient" ||
    node.type === "tangentplane" ||
    node.type === "field" ||
    node.type === "point2d" ||
    node.type === "point3d" ||
    node.type === "quadric3d" ||
    node.type === "coord3d" ||
    node.type === "limit2d" ||
    node.type === "hessian3d" ||
    node.type === "lagrange" ||
    node.type === "doubleintegral3d" ||
    node.type === "jacobian2d" ||
    node.type === "lineintegral" ||
    node.type === "parametricsurface" ||
    node.type === "vectortheorem3d" ||
    node.type === "vector2d" ||
    node.type === "vector3d"
  );
}

export function createGraphSettingsPanel({
  node,
  doc,
  openGraphSettings,
  setMarkdown,
  plotlyRenderers,
  crossReport,
  determinant,
}: GraphSettingsBuilderParams): HTMLDetailsElement {
  const options: Array<[string, string, string?]> =
    node.type === "curve3d"
      ? [
          ["animated", "Animar partícula"],
          ["showVectors", "Velocidad y aceleración"],
          ["showTNB", "Triedro de Frenet"],
          ["showLegend", "Leyenda"],
          ["showInfo", "Mostrar cuadro de datos"],
        ]
      : node.type === "surface3d"
        ? [
            ["contours", "Curvas de nivel"],
            ["animated", "Reproducir variación temporal"],
            ["showInfo", "Mostrar cuadro de datos"],
          ]
        : node.type === "parametric2d"
          ? [
              ["animated", "Animar partícula"],
              ["showTrail", "Estela"],
              ["showVelocity", "Velocidad"],
              ["showAcceleration", "Aceleración"],
              ["showTangent", "Tangente"],
              ["showNormal", "Normal"],
              ["followParticle", "Seguir partícula"],
              ["showInfo", "Mostrar cuadro de datos"],
            ]
          : node.type === "polar2d"
            ? [
                ["polarGrid", "Malla polar (círculos y rayos)"],
                ["animated", "Animar radio vector"],
                ["showRadiusVector", "Radio vector r(θ)"],
                ["showTangent", "Vector tangente"],
                ["showTrail", "Estela"],
                ["showInfo", "Mostrar cuadro de datos"],
              ]
            : node.type === "flow2d"
              ? [
                  ["showVectors", "Flechas del campo"],
                  ["showParticles", "Animar partículas"],
                  ["showInfo", "Mostrar cuadro de datos"],
                ]
              : node.type === "vectorfield2d"
                ? [["showInfo", "Mostrar cuadro de datos"]]
                : node.type === "plot2d"
                  ? [
                      ["grid", "Cuadrícula"],
                      ["showInfo", "Mostrar cuadro de datos"],
                    ]
                  : node.type === "contour"
                    ? [
                        ["grid", "Cuadrícula"],
                        ["showLabels", "Etiquetas de cota (c = k)"],
                        ["showInfo", "Mostrar cuadro de datos"],
                      ]
                    : node.type === "calculusviz"
                      ? [["showInfo", "Mostrar cuadro de datos"]]
                      : node.type === "crossproduct"
                        ? [
                            ["showPlane", "Plano generado", "Geometría"],
                            ["showNormal", "Normal orientada"],
                            ["showArea", "Área del paralelogramo"],
                            ["showTriangle", "Triángulo sombreado (1/2 |u×v|)"],
                            ["showVolume", "Volumen paralelepípedo (u·(v×w))"],
                            ["showCollapse", "Animar colapso del paralelepípedo", "Interacción"],
                            ["showSignChallenge", "Desafío visual de signos"],
                            ["reverseOrder", "Invertir orden"],
                            ["showSteps", "Mostrar procedimiento matemático", "Procedimiento"],
                            ["showDeterminant", "Mostrar determinante i, j, k"],
                            ["showRightHand", "Regla de la mano derecha"],
                            ["showAnticommutative", "Superponer normal opuesta (anticonmutatividad)"],
                            ["showDistributive", "Distribución sobre suma u × (v + w)"],
                            ["showIdentities", "Inspector de identidades guiadas"],
                            ["showInfo", "Mostrar cuadro de datos"],
                          ]
                        : node.type === "conic" && (!node.conicType || node.conicType === "circle")
                          ? [
                              ["showCenter", "Centro"],
                              ["showRadius", "Radio"],
                              ["showDiameter", "Diámetro"],
                              ["showChord", "Cuerda"],
                              ["showSecant", "Secante"],
                              ["showTangent", "Tangente"],
                              ["showIntersections", "Intersecciones con los ejes"],
                              ["showEquation", "Ecuación"],
                              ["showInteractiveControls", "Arrastrar centro y puntos de la gráfica"],
                              ["showInfo", "Mostrar cuadro de datos"],
                            ]
                          : node.type === "conic" && node.conicType === "ellipse"
                            ? [
                                ["showCenter", "Centro"],
                                ["showFocus", "Focos"],
                                ["showVertices", "Vértices"],
                                ["showCoVertices", "Co-vértices"],
                                ["showAxes", "Ejes mayor y menor"],
                                ["showDirectrices", "Directrices"],
                                ["showLatusRectum", "Lados rectos"],
                                ["showTangent", "Tangente"],
                                ["showNormal", "Normal"],
                                ["showIntersections", "Intersecciones con los ejes"],
                                ["showParametric", "Parametrización"],
                                ["showEquation", "Ecuación"],
                                ["showInteractiveControls", "Arrastrar centro y puntos geométricos"],
                                ["showInfo", "Mostrar cuadro de datos"],
                              ]
                            : node.type === "conic" && node.conicType === "parabola"
                              ? [
                                  ["showVertices", "Vértice"],
                                  ["showFocus", "Foco"],
                                  ["showDirectrix", "Directriz"],
                                  ["showAxes", "Eje de simetría y apertura"],
                                  ["showLatusRectum", "Lado recto"],
                                  ["showTangent", "Tangente"],
                                  ["showNormal", "Normal"],
                                  ["showIntersections", "Intersecciones con los ejes"],
                                  ["showParametric", "Parametrización"],
                                  ["showEquation", "Ecuaciones"],
                                  ["showInteractiveControls", "Arrastrar puntos y controles locales"],
                                  ["showInfo", "Mostrar cuadro de datos"],
                                ]
                              : node.type === "conic" && node.conicType === "hyperbola"
                                ? [
                                    ["showCenter", "Centro"],
                                    ["showFocus", "Focos"],
                                    ["showVertices", "Vértices"],
                                    ["showCoVertices", "Extremos del eje conjugado"],
                                    ["showAxes", "Ejes transverso y conjugado"],
                                    ["showAsymptotes", "Asíntotas"],
                                    ["showRectangle", "Rectángulo auxiliar"],
                                    ["showDirectrices", "Directrices"],
                                    ["showLatusRectum", "Lados rectos"],
                                    ["showTangent", "Tangente"],
                                    ["showNormal", "Normal"],
                                    ["showIntersections", "Intersecciones"],
                                    ["showParametric", "Parametrización"],
                                    ["showEquation", "Ecuaciones"],
                                    ["showInteractiveControls", "Arrastrar puntos geométricos"],
                                    ["showInfo", "Mostrar cuadro de datos"],
                                  ]
                                : node.type === "line3d"
                                  ? [
                                      ["showPoint", "Mostrar punto P"],
                                      ["showDirection", "Mostrar vector director v"],
                                      ["showSegment", "Mostrar segmento"],
                                      ["showSteps", "Mostrar procedimiento matemático"],
                                      ["showInfo", "Mostrar cuadro de datos"],
                                    ]
                                  : node.type === "plane3d"
                                    ? [
                                        ["showPoint", "Mostrar punto P"],
                                        ["showNormal", "Mostrar normal n"],
                                        ["showIntercepts", "Mostrar interceptos ejes"],
                                        ["showSteps", "Mostrar procedimiento matemático"],
                                        ["showInfo", "Mostrar cuadro de datos"],
                                      ]
                                    : node.type === "anglebetweenlines"
                                      ? [
                                          ["showArc", "Mostrar arco del ángulo agudo"],
                                          ["showSteps", "Mostrar procedimiento matemático"],
                                          ["showInfo", "Mostrar cuadro de datos"],
                                        ]
                                      : node.type === "anglebetweenplanes"
                                        ? [
                                            ["showDiedro", "Mostrar arco del ángulo diedro"],
                                            ["showNormals", "Mostrar vectores normales n₁ y n₂"],
                                            ["showIntersection", "Mostrar recta de intersección Π₁ ∩ Π₂"],
                                            ["showSteps", "Mostrar procedimiento matemático"],
                                            ["showInfo", "Mostrar cuadro de datos"],
                                          ]
                                        : node.type === "lineplaneangle"
                                          ? [
                                              ["showProjection", "Mostrar proyección ortogonal sobre Π"],
                                              ["showPerpendicular", "Mostrar normal del plano en el corte"],
                                              ["showSteps", "Mostrar procedimiento matemático"],
                                              ["showInfo", "Mostrar cuadro de datos"],
                                            ]
                                          : node.type === "pointplanedistance" ||
                                              node.type === "pointlinedistance"
                                            ? [
                                                ["showPerpendicular", "Mostrar segmento perpendicular PH"],
                                                ["showFoot", "Mostrar pie de la perpendicular H"],
                                                ["showSteps", "Mostrar procedimiento matemático"],
                                                ["showInfo", "Mostrar cuadro de datos"],
                                              ]
                                            : node.type === "linesdistance"
                                              ? [
                                                  ["showClosestPoints", "Mostrar puntos más cercanos H₁ y H₂"],
                                                  ["showCommonPerpendicular", "Mostrar perpendicular común H₁H₂"],
                                                  ["showSteps", "Mostrar procedimiento matemático"],
                                                  ["showInfo", "Mostrar cuadro de datos"],
                                                ]
                                              : node.type === "gradient"
                                                ? [
                                                    ["showSurface", "Mostrar superficie 3D z = f(x, y)"],
                                                    ["showLevelCurves", "Proyectar curvas de nivel"],
                                                    ["showSteps", "Mostrar procedimiento matemático"],
                                                    ["showInfo", "Mostrar cuadro de datos"],
                                                  ]
                                                : node.type === "tangentplane"
                                                  ? [
                                                      ["showNormal", "Mostrar vector normal n"],
                                                      ["showSteps", "Mostrar procedimiento matemático"],
                                                      ["showInfo", "Mostrar cuadro de datos"],
                                                    ]
                                                  : node.type === "field"
                                                    ? [["showInfo", "Mostrar cuadro de datos"]]
                                                    : node.type === "point2d" ||
                                                        node.type === "point3d"
                                                      ? [
                                                          ["showProjections", "Mostrar proyecciones a los ejes"],
                                                          ["showInfo", "Mostrar cuadro de datos"],
                                                        ]
                                                      : node.type === "quadric3d"
                                                        ? [
                                                            ["showTracePlane", "Mostrar plano de corte de traza"],
                                                            ["showTraceCurve", "Resaltar curva de traza"],
                                                            ["showSteps", "Mostrar procedimiento matemático"],
                                                            ["showInfo", "Mostrar cuadro de datos"],
                                                          ]
                                                        : node.type === "coord3d"
                                                          ? [
                                                              ["showSurfaces", "Mostrar superficies coordenadas"],
                                                              ["showBasis", "Mostrar vectores unitarios locales"],
                                                              ["showProjections", "Mostrar radio y proyecciones"],
                                                              ["showSteps", "Mostrar procedimiento matemático"],
                                                              ["showInfo", "Mostrar cuadro de datos"],
                                                            ]
                                                          : node.type === "limit2d"
                                                            ? [
                                                                ["showSurface", "Mostrar superficie 3D z = f(x, y)"],
                                                                ["showPaths", "Mostrar haz de trayectorias"],
                                                                ["showSteps", "Mostrar procedimiento matemático"],
                                                                ["showInfo", "Mostrar cuadro de datos"],
                                                              ]
                                                            : node.type === "hessian3d"
                                                              ? [
                                                                  ["showTaylor", "Mostrar superficie Taylor T₂(x, y)"],
                                                                  ["showContours", "Proyectar curvas de nivel"],
                                                                  ["showSteps", "Mostrar procedimiento matemático"],
                                                                  ["showInfo", "Mostrar cuadro de datos"],
                                                                ]
                                                              : node.type === "lagrange"
                                                                ? [
                                                                    ["showSurface", "Mostrar superficie z = f(x, y)"],
                                                                    ["showGradients", "Mostrar gradientes ∇f y ∇g"],
                                                                    ["showSteps", "Mostrar procedimiento matemático"],
                                                                    ["showInfo", "Mostrar cuadro de datos"],
                                                                  ]
                                                                : node.type === "doubleintegral3d"
                                                                  ? [
                                                                      ["showPrisms", "Mostrar prismas de Riemann 3D"],
                                                                      ["showSurface", "Mostrar superficie z = f(x, y)"],
                                                                      ["showBase", "Mostrar frontera R en z = 0"],
                                                                      ["showSteps", "Mostrar procedimiento matemático"],
                                                                      ["showInfo", "Mostrar cuadro de datos"],
                                                                    ]
                                                                  : node.type === "jacobian2d"
                                                                    ? [
                                                                        ["showSourceGrid", "Mostrar malla origen (u, v)"],
                                                                        ["showJacobianCell", "Resaltar celda |J| y T_u, T_v"],
                                                                        ["showSteps", "Mostrar procedimiento matemático"],
                                                                        ["showInfo", "Mostrar cuadro de datos"],
                                                                      ]
                                                                    : node.type === "lineintegral"
                                                                      ? [
                                                                          ["closed", "Evaluar Teorema de Green (cerrada)"],
                                                                          ["showField", "Mostrar flechas del campo F"],
                                                                          ["showCurlMap", "Mapa de rotacional (Q_x − P_y)"],
                                                                          ["showSteps", "Mostrar procedimiento matemático"],
                                                                          ["showInfo", "Mostrar cuadro de datos"],
                                                                        ]
                                                                      : node.type === "parametricsurface"
                                                                        ? [
                                                                            ["showGridCurves", "Curvas coordenadas u₀, v₀"],
                                                                            ["showNormal", "Mostrar vector normal n"],
                                                                            ["showField", "Mostrar flechas de flujo F"],
                                                                            ["showSteps", "Mostrar procedimiento matemático"],
                                                                            ["showInfo", "Mostrar cuadro de datos"],
                                                                          ]
                                                                        : node.type === "vectortheorem3d"
                                                                          ? [
                                                                              ["showNormals", "Mostrar normales exteriores n"],
                                                                              ["showField", "Mostrar flechas del campo F"],
                                                                              ["showBoundary", "Mostrar frontera ∂S (Stokes)"],
                                                                              ["showSteps", "Mostrar procedimiento matemático"],
                                                                              ["showInfo", "Mostrar cuadro de datos"],
                                                                            ]
                                                                          : node.type === "vector2d" || node.type === "vector3d"
                                      ? node.mode
                                        ? [
                                            ["showSteps", "Mostrar procedimiento matemático"],
                                            ["showInfo", "Mostrar cuadro de datos"],
                                          ]
                                        : [["showInfo", "Mostrar cuadro de datos"]]
                                      : [];

  const details = document.createElement("details");
  details.className = "bwjm-graph-settings";
  const settingsKey = node.type + ":" + node.range.start.offset;
  details.open = openGraphSettings.has(settingsKey);
  const summary = document.createElement("summary");
  summary.textContent = "Personalizar gráfica";
  details.appendChild(summary);

  const controls = document.createElement("div");
  controls.className = "bwjm-graph-settings-controls";
  const table = document.createElement("table");
  table.className = "bwjm-graph-settings-table";
  table.id = "settings-" + node.id;
  table.setAttribute("aria-label", "Ajustes de la gráfica");
  const settingsRows = table.createTBody();

  const saveOption = (key: string, value: boolean | string) => {
    openGraphSettings.add(settingsKey);
    setMarkdown((previous) => {
      const updated = updateGraphOption(previous, node.range, node.type as any, key, value);
      if (
        updated === previous ||
        value !== true ||
        (key !== "animated" && key !== "showParticles")
      ) {
        return updated;
      }
      const hasTimeControl = doc.children.some(
        (item) => (item.type === "timeline" || item.type === "slider") && item.name === "t",
      );
      if (hasTimeControl || ("timelineRef" in node && node.timelineRef)) return updated;
      const range =
        node.type === "curve3d" || node.type === "parametric2d"
          ? node.tDomain
          : node.type === "polar2d"
            ? node.thetaDomain
            : node.type === "flow2d"
              ? [0, node.tMax]
              : [0, 2 * Math.PI];
      const fence = String.fromCharCode(96).repeat(3);
      const newline = previous.includes("\r\n") ? "\r\n" : "\n";
      return (
        updated +
        [
          "",
          "",
          fence + "timeline",
          "name: t",
          "domain: [" + range.join(", ") + "]",
          "default: " + range[0],
          "loop: true",
          fence,
          "",
        ].join(newline)
      );
    });
  };

  options.forEach(([key, label, group]) => {
    if (node.type === "surface3d" && key === "animated" && !/\bt\b/.test(node.equation)) return;
    if (node.type === "curve3d" && !node.animated && (key === "showVectors" || key === "showTNB")) return;
    if (
      node.type === "parametric2d" &&
      node.animated === false &&
      key !== "animated" &&
      key !== "showInfo"
    )
      return;
    if (group) appendGraphSettingGroup(settingsRows, group);
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    const configured = (node as unknown as Record<string, unknown>)[key];
    const defaultOn =
      key === "showInfo" ||
      (node.type === "conic"
        ? node.conicType === "ellipse"
          ? [
              "showCenter",
              "showFocus",
              "showVertices",
              "showCoVertices",
              "showAxes",
              "showEquation",
            ].includes(key)
          : node.conicType === "parabola"
            ? [
                "showVertices",
                "showFocus",
                "showDirectrix",
                "showAxes",
                "showEquation",
              ].includes(key)
            : node.conicType === "hyperbola"
              ? [
                  "showCenter",
                  "showVertices",
                  "showFocus",
                  "showAxes",
                  "showAsymptotes",
                  "showEquation",
                ].includes(key)
              : ["showCenter", "showEquation"].includes(key)
        : node.type === "crossproduct"
          ? ["showPlane", "showNormal", "showArea"].includes(key)
          : key === "showSteps" ||
            (key === "grid" && (node.type === "plot2d" || node.type === "contour")) ||
            (key === "showLabels" && node.type === "contour") ||
            (key === "polarGrid" && node.type === "polar2d") ||
            (key === "showRadiusVector" && node.type === "polar2d") ||
            (key === "showTrail" && node.type === "polar2d") ||
            (key === "animated" && node.type === "parametric2d") ||
            (key === "showVectors" && node.type === "flow2d") ||
            ((node.type === "line3d" || node.type === "plane3d") &&
              ["showPoint", "showDirection", "showNormal", "showIntercepts"].includes(key)) ||
            (node.type === "anglebetweenlines" && key === "showArc") ||
            (node.type === "anglebetweenplanes" &&
              ["showDiedro", "showNormals", "showIntersection"].includes(key)) ||
            (node.type === "lineplaneangle" &&
              ["showProjection", "showPerpendicular"].includes(key)) ||
            ([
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
            ].includes(node.type) &&
              [
                "showTracePlane",
                "showTraceCurve",
                "showSurfaces",
                "showBasis",
                "showProjections",
                "showSurface",
                "showPaths",
                "showTaylor",
                "showContours",
                "showGradients",
                "showPrisms",
                "showBase",
                "showSourceGrid",
                "showJacobianCell",
                "closed",
                "showField",
                "showCurlMap",
                "showGridCurves",
                "showNormal",
                "showNormals",
                "showBoundary",
              ].includes(key)));
    checkbox.checked = typeof configured === "boolean" ? configured : defaultOn;
    checkbox.setAttribute("aria-label", label);
    checkbox.onchange = () => saveOption(key, checkbox.checked);
    appendGraphSetting(settingsRows, label, checkbox);
  });

  if (node.type === "surface3d") {
    const select = document.createElement("select");
    select.append(
      new Option("Escala por altura", "height"),
      new Option("Color uniforme", "solid"),
    );
    select.value = node.color ? "solid" : "height";
    select.onchange = () => {
      if (select.value === "solid") saveOption("color", "#0284c7");
      else {
        openGraphSettings.add(settingsKey);
        setMarkdown((previous) => resetSurfaceColor(previous, node.range));
      }
    };
    appendGraphSetting(settingsRows, "Color de la superficie", select);
    if (node.color) {
      appendGraphColor(settingsRows, "Color uniforme", node.color, "#0284c7", (color) =>
        saveOption("color", color),
      );
    }
    if (node.contours) {
      appendGraphColor(
        settingsRows,
        "Color de las curvas de nivel",
        node.contourColor,
        "#fbbf24",
        (color) => saveOption("contourColor", color),
      );
    }
  } else if (node.type === "conic") {
    appendGraphSettingGroup(settingsRows, "Apariencia");
    appendGraphColor(
      settingsRows,
      "Color de la cónica",
      node.color,
      "#0284c7",
      (color) => saveOption("color", color),
    );
  } else if (node.type === "crossproduct") {
    appendGraphSettingGroup(settingsRows, "Apariencia");
    appendGraphColor(settingsRows, "Color del vector u", node.colorU, "#0284c7", (color) =>
      saveOption("colorU", color),
    );
    if (node.showPlane !== false) {
      appendGraphColor(
        settingsRows,
        "Color del plano",
        node.colorPlane,
        "#cbd5e1",
        (color) => saveOption("colorPlane", color),
      );
    }
  } else if (node.type === "anglebetweenlines") {
    appendGraphColor(
      settingsRows,
      "Color recta L₁",
      node.colorLine1,
      "#0284c7",
      (color) => saveOption("colorLine1", color),
    );
    appendGraphColor(
      settingsRows,
      "Color recta L₂",
      node.colorLine2,
      "#ea580c",
      (color) => saveOption("colorLine2", color),
    );
  } else if (node.type === "anglebetweenplanes") {
    appendGraphColor(
      settingsRows,
      "Color plano Π₁",
      node.colorPlane1,
      "#6366f1",
      (color) => saveOption("colorPlane1", color),
    );
    appendGraphColor(
      settingsRows,
      "Color plano Π₂",
      node.colorPlane2,
      "#0ea5e9",
      (color) => saveOption("colorPlane2", color),
    );
  } else if (node.type === "lineplaneangle") {
    appendGraphColor(
      settingsRows,
      "Color recta L",
      node.colorLine,
      "#0284c7",
      (color) => saveOption("colorLine", color),
    );
    appendGraphColor(
      settingsRows,
      "Color plano Π",
      node.colorPlane,
      "#6366f1",
      (color) => saveOption("colorPlane", color),
    );
  } else if (node.type === "pointplanedistance") {
    appendGraphColor(
      settingsRows,
      "Color punto P",
      node.colorPoint,
      "#0284c7",
      (color) => saveOption("colorPoint", color),
    );
    appendGraphColor(
      settingsRows,
      "Color plano Π",
      node.colorPlane,
      "#6366f1",
      (color) => saveOption("colorPlane", color),
    );
  } else if (node.type === "pointlinedistance") {
    appendGraphColor(
      settingsRows,
      "Color punto P",
      node.colorPoint,
      "#0284c7",
      (color) => saveOption("colorPoint", color),
    );
    appendGraphColor(
      settingsRows,
      "Color recta L",
      node.colorLine,
      "#10b981",
      (color) => saveOption("colorLine", color),
    );
  } else if (node.type === "linesdistance") {
    appendGraphColor(
      settingsRows,
      "Color recta L₁",
      node.colorLine1,
      "#0284c7",
      (color) => saveOption("colorLine1", color),
    );
    appendGraphColor(
      settingsRows,
      "Color recta L₂",
      node.colorLine2,
      "#ea580c",
      (color) => saveOption("colorLine2", color),
    );
  } else if (
    node.type === "plot2d" ||
    node.type === "curve3d" ||
    node.type === "parametric2d" ||
    node.type === "polar2d" ||
    node.type === "contour" ||
    node.type === "vector2d" ||
    node.type === "vector3d" ||
    node.type === "vectorfield2d" ||
    node.type === "flow2d" ||
    node.type === "datachart" ||
    node.type === "calculusviz" ||
    node.type === "line3d" ||
    node.type === "plane3d" ||
    node.type === "gradient" ||
    node.type === "tangentplane" ||
    node.type === "field" ||
    node.type === "point2d" ||
    node.type === "point3d" ||
    node.type === "quadric3d" ||
    node.type === "coord3d" ||
    node.type === "hessian3d" ||
    node.type === "lagrange" ||
    node.type === "doubleintegral3d" ||
    node.type === "jacobian2d" ||
    node.type === "lineintegral" ||
    node.type === "parametricsurface" ||
    node.type === "vectortheorem3d"
  ) {
    const fallback =
      node.type === "flow2d"
        ? "#6366f1"
        : node.type === "calculusviz"
          ? "#a5b4fc"
          : "#0284c7";
    appendGraphColor(
      settingsRows,
      node.type === "calculusviz" ? "Color de la región" : "Color",
      node.color,
      fallback,
      (color) => saveOption("color", color),
    );
    if (node.type === "calculusviz" && node.mode === "riemann" && typeof node.partitions !== "string") {
      const partInput = document.createElement("input");
      partInput.type = "number";
      partInput.min = "1";
      partInput.max = "500";
      partInput.step = "1";
      partInput.value = String(node.partitions ?? 10);
      partInput.setAttribute("aria-label", "Número de rectángulos (n)");
      partInput.onchange = () => {
        const val = Math.max(1, Math.min(500, Math.round(Number(partInput.value) || 10)));
        partInput.value = String(val);
        saveOption("partitions", val as any);
      };
      appendGraphSetting(settingsRows, "Rectángulos (n)", partInput);

      const methodSelect = document.createElement("select");
      methodSelect.setAttribute("aria-label", "Método de Riemann");
      [
        { value: "midpoint", label: "Punto medio" },
        { value: "left", label: "Extremo izquierdo" },
        { value: "right", label: "Extremo derecho" },
      ].forEach((opt) => {
        methodSelect.appendChild(new Option(opt.label, opt.value));
      });
      methodSelect.value = node.riemannMethod ?? "midpoint";
      methodSelect.onchange = () => saveOption("riemannMethod", methodSelect.value);
      appendGraphSetting(settingsRows, "Método de muestreo", methodSelect);
    }
  }

  if (settingsRows.rows.length) controls.append(table);
  details.addEventListener("toggle", () => {
    if (details.open) openGraphSettings.add(settingsKey);
    else openGraphSettings.delete(settingsKey);
  });

  if (node.type === "crossproduct" && node.showCollapse) {
    appendGraphSettingGroup(settingsRows, "Colapso");
    const collapseRange = document.createElement("input");
    collapseRange.type = "range";
    collapseRange.min = "0";
    collapseRange.max = "1";
    collapseRange.step = "0.01";
    collapseRange.value = String(node.collapseFactor ?? 0);
    collapseRange.setAttribute("aria-label", "Factor de colapso del paralelepípedo");
    const collapseValue = document.createElement("output");
    collapseValue.textContent = `${Math.round((node.collapseFactor ?? 0) * 100)}%`;
    collapseRange.oninput = () => {
      collapseValue.textContent = `${Math.round(Number(collapseRange.value) * 100)}%`;
    };
    collapseRange.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(
          previous,
          node.range,
          node.type,
          "collapseFactor",
          Number(collapseRange.value),
        ),
      );
    };
    appendGraphSetting(settingsRows, "Factor de colapso", collapseRange, collapseValue);

    const targetSelect = document.createElement("select");
    targetSelect.setAttribute("aria-label", "Objetivo de colapso");
    [
      { value: "coplanar", label: "Coplanar (w en plano u,v)" },
      { value: "zero", label: "Vector cero (w → 0)" },
    ].forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt.value;
      option.textContent = opt.label;
      targetSelect.appendChild(option);
    });
    targetSelect.value = node.collapseTarget ?? "coplanar";
    targetSelect.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, node.type, "collapseTarget", targetSelect.value),
      );
    };
    appendGraphSetting(settingsRows, "Objetivo de colapso", targetSelect);
  }

  if (node.type === "crossproduct" && node.showSignChallenge) {
    appendGraphSettingGroup(settingsRows, "Desafío de signos");
    const modeSelect = document.createElement("select");
    modeSelect.setAttribute("aria-label", "Modo de desafío de signos");
    [
      { value: "random", label: "Aleatorio (nuevos vectores cada vez)" },
      { value: "fixed", label: "Fijo (usar u, v actuales)" },
      { value: "quiz", label: "Quiz (preguntas secuenciales)" },
    ].forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt.value;
      option.textContent = opt.label;
      modeSelect.appendChild(option);
    });
    modeSelect.value = node.signChallengeMode ?? "random";
    modeSelect.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, node.type, "signChallengeMode", modeSelect.value),
      );
    };
    appendGraphSetting(settingsRows, "Modo de desafío", modeSelect);

    const seedInput = document.createElement("input");
    seedInput.type = "number";
    seedInput.min = "0";
    seedInput.max = "2147483647";
    seedInput.step = "1";
    seedInput.value = String(node.signChallengeSeed ?? Math.floor(Math.random() * 1000000));
    seedInput.setAttribute("aria-label", "Semilla para generación aleatoria");
    seedInput.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(
          previous,
          node.range,
          node.type,
          "signChallengeSeed",
          Number(seedInput.value),
        ),
      );
    };
    appendGraphSetting(settingsRows, "Semilla aleatoria", seedInput);
  }

  if (node.type === "crossproduct") {
    controls.appendChild(
      createCrossProductEditor(node, {
        preview: (u, v) => {
          const study = crossReport
            ? computeCrossProductStudy(
                u,
                v,
                node.reverseOrder,
                node.showSteps && node.showDeterminant,
                node.w,
                node.showIdentities,
                node.origin,
              )
            : undefined;
          const crossScene =
            study?.scene ??
            computeCrossProductScene(u, v, node.reverseOrder, node.w, node.origin);
          plotlyRenderers
            .get(node.id)
            ?.render({ ...node, u, v, crossScene, hidePlotTitle: true } as any);
          if (study) crossReport?.update(study);
          determinant?.update(
            describeCrossProductDeterminant(u, v, crossScene, node.reverseOrder),
          );
        },
        save: (key, value) => {
          openGraphSettings.add(settingsKey);
          setMarkdown((previous) => updateCrossProductVector(previous, node.range, key, value));
        },
      }),
    );
  }

  if (node.type === "plane3d") {
    const modeSelect = document.createElement("select");
    modeSelect.setAttribute("aria-label", "Modo de definición del plano");
    [
      { value: "point-normal", label: "Punto + Normal (punto + normal)" },
      { value: "three-points", label: "3 Puntos (A, B, C no colineales)" },
      { value: "point-vectors", label: "Punto + 2 Vectores (P + u, v)" },
      { value: "parametric", label: "Paramétrico (P + s·u + t·v)" },
      { value: "general", label: "Ecuación General (Ax + By + Cz + D = 0)" },
    ].forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt.value;
      option.textContent = opt.label;
      modeSelect.appendChild(option);
    });
    modeSelect.value = node.mode ?? "point-normal";
    modeSelect.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, node.type, "mode", modeSelect.value),
      );
    };
    appendGraphSetting(settingsRows, "Definición del plano", modeSelect);

    const mode = node.mode ?? "point-normal";
    const addVector3Input = (key: string, labelText: string, defaultVal: number[]) => {
      const input = document.createElement("input");
      input.type = "text";
      input.value = (((node as any)[key] as number[] | undefined) ?? defaultVal).join(", ");
      input.placeholder = "x, y, z";
      input.setAttribute("aria-label", labelText);
      input.onchange = () => {
        openGraphSettings.add(settingsKey);
        const vals = input.value.split(",").map((v) => parseFloat(v.trim()));
        if (vals.length === 3 && vals.every(Number.isFinite)) {
          setMarkdown((previous) =>
            updateGraphOption(
              previous,
              node.range,
              node.type,
              key,
              vals as [number, number, number],
            ),
          );
        }
      };
      appendGraphSetting(settingsRows, labelText, input);
    };

    if (mode === "point-normal") {
      addVector3Input("point", "Punto P", [0, 0, 0]);
      addVector3Input("normal", "Normal n", [1, 1, 1]);
    } else if (mode === "three-points") {
      addVector3Input("pointA", "Punto A", [0, 0, 0]);
      addVector3Input("pointB", "Punto B", [1, 0, 0]);
      addVector3Input("pointC", "Punto C", [0, 1, 0]);
    } else if (mode === "point-vectors" || mode === "parametric") {
      addVector3Input("point", "Punto P", [0, 0, 0]);
      addVector3Input("vectorU", "Vector u", [1, 0, 0]);
      addVector3Input("vectorV", "Vector v", [0, 1, 0]);
    } else if (mode === "general") {
      (["A", "B", "C", "D"] as const).forEach((key, idx) => {
        const input = document.createElement("input");
        input.type = "number";
        input.step = "0.1";
        input.value = String(node[key] ?? (idx === 0 ? 1 : 0));
        input.setAttribute("aria-label", key);
        input.onchange = () => {
          openGraphSettings.add(settingsKey);
          setMarkdown((previous) =>
            updateGraphOption(previous, node.range, node.type, key, Number(input.value)),
          );
        };
        appendGraphSetting(settingsRows, key, input);
      });
    }
  }

  if (node.type === "line3d") {
    const tMinInput = document.createElement("input");
    tMinInput.type = "number";
    tMinInput.step = "0.1";
    tMinInput.value = String(node.tDomain?.[0] ?? -10);
    tMinInput.setAttribute("aria-label", "Valor mínimo del parámetro t");
    tMinInput.onchange = () => {
      openGraphSettings.add(settingsKey);
      const newTDomain = [Number(tMinInput.value), node.tDomain?.[1] ?? 10] as [number, number];
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, node.type, "tDomain", newTDomain),
      );
    };
    appendGraphSetting(settingsRows, "t mínimo", tMinInput);

    const tMaxInput = document.createElement("input");
    tMaxInput.type = "number";
    tMaxInput.step = "0.1";
    tMaxInput.value = String(node.tDomain?.[1] ?? 10);
    tMaxInput.setAttribute("aria-label", "Valor máximo del parámetro t");
    tMaxInput.onchange = () => {
      openGraphSettings.add(settingsKey);
      const newTDomain = [node.tDomain?.[0] ?? -10, Number(tMaxInput.value)] as [number, number];
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, node.type, "tDomain", newTDomain),
      );
    };
    appendGraphSetting(settingsRows, "t máximo", tMaxInput);

    const paramInput = document.createElement("input");
    paramInput.type = "text";
    paramInput.value = node.paramName ?? "t";
    paramInput.maxLength = 1;
    paramInput.setAttribute("aria-label", "Nombre del parámetro (t, s, u, etc.)");
    paramInput.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, node.type, "paramName", paramInput.value),
      );
    };
    appendGraphSetting(settingsRows, "Parámetro de la recta", paramInput);
  }

  if (node.type === "plane3d") {
    const addDomainBound = (
      domainKey: "xDomain" | "yDomain",
      index: 0 | 1,
      label: string,
      aria: string,
    ) => {
      const input = document.createElement("input");
      input.type = "number";
      input.step = "0.5";
      const current = node[domainKey] ?? [-5, 5];
      input.value = String(current[index]);
      input.setAttribute("aria-label", aria);
      input.onchange = () => {
        openGraphSettings.add(settingsKey);
        const nextDomain: [number, number] =
          index === 0 ? [Number(input.value), current[1]] : [current[0], Number(input.value)];
        setMarkdown((previous) =>
          updateGraphOption(previous, node.range, node.type, domainKey, nextDomain),
        );
      };
      appendGraphSetting(settingsRows, label, input);
    };
    addDomainBound("xDomain", 0, "x mínimo", "Límite mínimo del dominio x");
    addDomainBound("xDomain", 1, "x máximo", "Límite máximo del dominio x");
    addDomainBound("yDomain", 0, "y mínimo", "Límite mínimo del dominio y");
    addDomainBound("yDomain", 1, "y máximo", "Límite máximo del dominio y");
  }

  if (node.type === "parametric2d") {
    const trailRange = document.createElement("input");
    trailRange.type = "range";
    trailRange.min = "2";
    trailRange.max = String(Math.min(500, node.samples ?? 200));
    trailRange.step = "1";
    trailRange.value = String(
      Math.min(Number(trailRange.max), Math.max(2, node.trailLength ?? 100)),
    );
    trailRange.setAttribute("aria-label", "Longitud de estela");
    const trailValue = document.createElement("output");
    trailValue.textContent = trailRange.value;
    trailRange.oninput = () => {
      trailValue.textContent = trailRange.value;
    };
    trailRange.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphNumericOption(
          previous,
          node.range,
          "parametric2d",
          "trailLength",
          Number(trailRange.value),
        ),
      );
    };
    appendGraphSetting(settingsRows, "Longitud de estela", trailRange, trailValue);
  }

  if (node.type === "quadric3d") {
    const axisSelect = document.createElement("select");
    axisSelect.setAttribute("aria-label", "Plano de traza");
    [
      { value: "z", label: "Plano horizontal z = k" },
      { value: "x", label: "Plano vertical x = k" },
      { value: "y", label: "Plano vertical y = k" },
    ].forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt.value;
      option.textContent = opt.label;
      axisSelect.appendChild(option);
    });
    axisSelect.value = node.traceAxis ?? "z";
    axisSelect.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, "quadric3d", "traceAxis", axisSelect.value),
      );
    };
    appendGraphSetting(settingsRows, "Plano de traza", axisSelect);

    const kInput = document.createElement("input");
    kInput.type = "number";
    kInput.step = "0.25";
    kInput.value = String(node.traceValue ?? 0.5);
    kInput.setAttribute("aria-label", "Valor de corte k");
    kInput.onchange = () => {
      const val = Number(kInput.value);
      if (!Number.isFinite(val)) return;
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, "quadric3d", "traceValue", val),
      );
    };
    appendGraphSetting(settingsRows, "Valor de corte k", kInput);
  }

  if (node.type === "coord3d") {
    const sysSelect = document.createElement("select");
    sysSelect.setAttribute("aria-label", "Sistema de coordenadas");
    [
      { value: "cylindrical", label: "Cilíndricas (r, θ, z)" },
      { value: "spherical", label: "Esféricas (ρ, θ, φ)" },
    ].forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt.value;
      option.textContent = opt.label;
      sysSelect.appendChild(option);
    });
    sysSelect.value = node.system ?? "cylindrical";
    sysSelect.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, "coord3d", "system", sysSelect.value),
      );
    };
    appendGraphSetting(settingsRows, "Sistema de coordenadas", sysSelect);
  }

  if (node.type === "doubleintegral3d") {
    const addSubdiv = (key: "nx" | "ny", label: string) => {
      const inp = document.createElement("input");
      inp.type = "number";
      inp.min = "2";
      inp.max = "24";
      inp.step = "1";
      inp.value = String(node[key] ?? 6);
      inp.setAttribute("aria-label", label);
      inp.onchange = () => {
        const val = Math.round(Number(inp.value));
        if (!Number.isInteger(val) || val < 2 || val > 24) return;
        openGraphSettings.add(settingsKey);
        setMarkdown((previous) =>
          updateGraphOption(previous, node.range, "doubleintegral3d", key, val),
        );
      };
      appendGraphSetting(settingsRows, label, inp);
    };
    addSubdiv("nx", "Subdivisiones nx");
    addSubdiv("ny", "Subdivisiones ny");
  }

  if (node.type === "parametricsurface") {
    const oriSelect = document.createElement("select");
    oriSelect.setAttribute("aria-label", "Orientación normal");
    [
      { value: "positive", label: "Positiva (+r_u × r_v)" },
      { value: "negative", label: "Negativa (−r_u × r_v)" },
    ].forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt.value;
      option.textContent = opt.label;
      oriSelect.appendChild(option);
    });
    oriSelect.value = node.orientation ?? "positive";
    oriSelect.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, "parametricsurface", "orientation", oriSelect.value),
      );
    };
    appendGraphSetting(settingsRows, "Orientación normal", oriSelect);
  }

  if (node.type === "vectortheorem3d") {
    const shapeSelect = document.createElement("select");
    shapeSelect.setAttribute("aria-label", "Geometría del teorema");
    const shapeOptions =
      node.theorem === "gauss"
        ? [
            { value: "sphere", label: "Esfera cerrada" },
            { value: "box", label: "Caja cerrada" },
            { value: "cylinder", label: "Cilindro cerrado" },
          ]
        : [
            { value: "hemisphere", label: "Hemisferio superior" },
            { value: "paraboloid", label: "Paraboloide abierto" },
          ];
    shapeOptions.forEach((opt) => {
      const option = document.createElement("option");
      option.value = opt.value;
      option.textContent = opt.label;
      shapeSelect.appendChild(option);
    });
    shapeSelect.value = node.shape ?? (node.theorem === "gauss" ? "sphere" : "hemisphere");
    shapeSelect.onchange = () => {
      openGraphSettings.add(settingsKey);
      setMarkdown((previous) =>
        updateGraphOption(previous, node.range, "vectortheorem3d", "shape", shapeSelect.value),
      );
    };
    appendGraphSetting(settingsRows, "Superficie / Sólido", shapeSelect);
  }

  details.appendChild(controls);
  return details;
}
