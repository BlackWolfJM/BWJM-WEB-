import { describe, expect, it } from "vitest";
import { initialWorkspace, updateActiveContent, openWorkspaceDocument,
  closeWorkspaceDocument, markDocumentSaved, renameWorkspaceDocument, normalizeFilename
} from "../src/workspaceDocuments.js";
import { updateGraphOption, updateGraphNumericOption } from "../src/graphOptionSource.js";
import { supportsInlinePlayback } from "../src/inlineGraphPlayback.js";
import { RIBBON_GROUPS } from "../src/Ribbon.js";
import { findTextMatches } from "../src/DocumentSearch.js";

describe("multi-document studio workspace", () => {
  it("keeps two document contents isolated across tab switches", () => {
    let state = initialWorkspace("a.bwjm", "# A", "riemann");
    const first = state.activeId;
    state = updateActiveContent(state, previous => previous + "\neditado");
    state = openWorkspaceDocument(state, "b.bwjm", "# B");
    const second = state.activeId;
    state = updateActiveContent(state, "# B modificado");
    state = {...state, activeId:first};
    expect(state.documents.find(d=>d.id===first)?.content).toBe("# A\neditado");
    expect(state.documents.find(d=>d.id===second)?.content).toBe("# B modificado");
  });
  it("reuses a lesson tab and does not destroy unsaved changes", () => {
    let state = initialWorkspace("a.bwjm", "# A", "riemann");
    state = updateActiveContent(state, "# A modificado");
    state = openWorkspaceDocument(state, "b.bwjm", "# B");
    const count = state.documents.length;
    state = openWorkspaceDocument(state,"a.bwjm","# A","riemann");
    expect(state.documents.length).toBe(count);
    expect(state.documents.find(d=>d.id===state.activeId)?.content).toBe("# A modificado");
  });
  it("marks only the active tab as saved", () => {
    let state = initialWorkspace("a.bwjm", "# A");
    state = updateActiveContent(state, "changed");
    state = openWorkspaceDocument(state, "b.bwjm", "ok");
    state = markDocumentSaved(state);
    expect(state.documents[0].savedContent).toBe("# A");
    expect(state.documents[0].content).toBe("changed");
  });
  it("closes a tab and retains at least one editable document", () => {
    let state = initialWorkspace("a.bwjm","# A");
    state = openWorkspaceDocument(state,"b.bwjm","# B");
    const first = state.documents[0].id;
    state = closeWorkspaceDocument(state,state.activeId);
    expect(state.activeId).toBe(first);
    state = closeWorkspaceDocument(state,first);
    expect(state.documents.length).toBe(1);
    expect(state.documents[0]).toMatchObject({ filename: "sin_titulo.bwjm", content: "", savedContent: "" });
  });
});
describe("Word-like scientific ribbon and document search", () => {
  it("does not repeat action IDs across ribbon tabs", () => {
    const ids = Object.values(RIBBON_GROUPS).flatMap(groups=>
      groups.flatMap(group=>group.actions.map(action=>action.id)));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("finds case-insensitive words and exposes true selection positions", () => {
    expect(findTextMatches("Área entre curvas. ÁREA entre curvas.","área"))
      .toEqual([{start:0,end:4},{start:19,end:23}]);
    expect(findTextMatches("uno dos","")).toEqual([]);
  });
});


describe("personalizable scientific graphs and filenames", () => {
  it("renames the requested tab but leaves its content and other tabs intact", () => {
    let state = initialWorkspace("original.bwjm", "# área");
    const first = state.activeId;
    state = openWorkspaceDocument(state, "otra.bwjm", "# otro");
    state = renameWorkspaceDocument(state, first, "nuevo-nombre");
    expect(state.documents[0].filename).toBe("nuevo-nombre.bwjm");
    expect(state.documents[0].content).toBe("# área");
    expect(state.documents[1].filename).toBe("otra.bwjm");
    expect(state.documents[1].content).toBe("# otro");
  });
  it("preserves the .jm extension and rejects blank names", () => {
    expect(normalizeFilename("mi-curva.jm")).toBe("mi-curva.jm");
    expect(normalizeFilename("nuevo archivo")).toBe("nuevo archivo.bwjm");
    expect(normalizeFilename(" ")).toBeNull();
  });
  it("edits only the selected code block and preserves its other expressions", () => {
    const fence = String.fromCharCode(96).repeat(3);
    const block = [fence+"curve3d","x: cos(t)","y: sin(t)","z: t/3",fence].join("\n");
    const previous = "# Gráfica\n" + block + "\n\n" + fence+"surface3d\n" +
      "equation: x^2+y^2\n"+fence;
    const begin = "# Gráfica\n".length;
    const end = begin + block.length;
    const range = {
      start: { line: 2, column: 1, offset: begin },
      end: { line: 6, column: 4, offset: end },
    };
    const next = updateGraphOption(previous, range, "curve3d", "animated", true);
    expect(next).toContain("animated: true");
    expect(next).toContain("x: cos(t)");
    expect(next).toContain("equation: x^2+y^2");
    expect(next).toContain("# Gráfica\n");
  });
  it("refuses modifying a block whose source range does not match", () => {
    const code = "# Título\n";
    const range = { start:{line:1,column:1,offset:0}, end:{line:1,column:7,offset:7} };
    expect(updateGraphOption(code, range, "surface3d", "showInfo", true)).toBe(code);
  });
  it("does not permit arbitrary YAML keys to be injected", () => {
    const fence = String.fromCharCode(96).repeat(3);
    const code = fence+"surface3d\nequation: x+y\n"+fence;
    const range = { start:{line:1,column:1,offset:0}, end:{line:3,column:4,offset:code.length} };
    expect(updateGraphOption(code,range,"surface3d","constructor",true)).toBe(code);
  });
});


describe("compact, non-duplicated chart animation UI", () => {
  it("mounts playback only when an eligible curve or surface is animated", () => {
    expect(supportsInlinePlayback({ type: "curve3d", animated: true })).toBe(true);
    expect(supportsInlinePlayback({ type: "curve3d", animated: false })).toBe(false);
    expect(supportsInlinePlayback({ type: "surface3d", equation: "x + t", animated: true })).toBe(true);
    expect(supportsInlinePlayback({ type: "surface3d", equation: "sqrt(x^2 + y^2)", animated: true })).toBe(false);
    expect(supportsInlinePlayback({ type: "surface3d", animated: false })).toBe(false);
    expect(supportsInlinePlayback({ type: "flow2d", showParticles: false })).toBe(false);
  });
  it("keeps the legacy animated 2D trajectory playable until explicitly made static", () => {
    expect(supportsInlinePlayback({ type: "parametric2d" })).toBe(true);
    expect(supportsInlinePlayback({ type: "parametric2d", animated: false })).toBe(false);
    expect(supportsInlinePlayback({ type: "parametric2d", animated: true })).toBe(true);
  });
  it("does not add an animation transport to ordinary static graphs", () => {
    expect(supportsInlinePlayback({ type: "plot2d" })).toBe(false);
    expect(supportsInlinePlayback({ type: "vectorfield2d" })).toBe(false);
    expect(supportsInlinePlayback({ type: "calculusviz" })).toBe(false);
    expect(supportsInlinePlayback({ type: "trajectory" })).toBe(true);
  });
});


describe("single expandable editor for parametric graphs", () => {
  const fence = String.fromCharCode(96).repeat(3);
  const block = [
    fence + "parametric2d", "x: cos(t)", "y: sin(t)",
    "tDomain: [0, 6.283185307]", "samples: 180", fence,
  ].join("\n");
  const range = {
    start: { line: 1, column: 1, offset: 0 },
    end: { line: 6, column: 4, offset: block.length },
  };
  it("persists the formerly duplicated acceleration and camera controls", () => {
    const accelerated = updateGraphOption(block, range, "parametric2d", "showAcceleration", true);
    expect(accelerated).toContain("showAcceleration: true");
    const updatedRange = { ...range, end: { ...range.end, offset: accelerated.length } };
    const following = updateGraphOption(accelerated, updatedRange, "parametric2d", "followParticle", true);
    expect(following).toContain("followParticle: true");
    expect(following).toContain("x: cos(t)");
    expect(following).toContain("y: sin(t)");
  });
  it("stores trail length in the same block and validates its parser limits", () => {
    const next = updateGraphNumericOption(block, range, "parametric2d", "trailLength", 85);
    expect(next).toContain("trailLength: 85");
    expect(updateGraphNumericOption(block, range, "parametric2d", "trailLength", 501))
      .toBe(block);
    expect(updateGraphNumericOption(block, range, "parametric2d", "trailLength", 1.5))
      .toBe(block);
    expect(updateGraphNumericOption(block, range, "parametric2d", "trailLength", Number.NaN))
      .toBe(block);
  });
  it("updates an existing trail length without generating duplicate YAML properties", () => {
    const first = updateGraphNumericOption(block, range, "parametric2d", "trailLength", 70);
    const secondRange = { ...range, end: { ...range.end, offset: first.length } };
    const second = updateGraphNumericOption(first, secondRange, "parametric2d", "trailLength", 140);
    expect(second.match(/trailLength:/g)).toHaveLength(1);
    expect(second).toContain("trailLength: 140");
  });
  it("persists showInfo toggle across all visual graph block types", () => {
    const samples: Array<[Parameters<typeof updateGraphOption>[2], string]> = [
      ["plot2d", `${fence}plot2d\nequation: sin(x)\nx: [-5, 5]\n${fence}`],
      ["surface3d", `${fence}surface3d\nequation: x^2 + y^2\nx: [-3, 3]\ny: [-3, 3]\n${fence}`],
      ["curve3d", `${fence}curve3d\nx: cos(t)\ny: sin(t)\nz: t\n${fence}`],
      ["parametric2d", `${fence}parametric2d\nx: cos(t)\ny: sin(t)\n${fence}`],
      ["polar2d", `${fence}polar2d\nr: 1 + cos(theta)\n${fence}`],
      ["contour", `${fence}contour\nfunction: x^2 + y^2\n${fence}`],
      ["vector2d", `${fence}vector2d\nvector: [3, 2]\n${fence}`],
      ["vector3d", `${fence}vector3d\nvector: [3, 2, 1]\n${fence}`],
      ["vectorfield2d", `${fence}vectorfield2d\nfield: ["-y", "x"]\n${fence}`],
      ["flow2d", `${fence}flow2d\nfield: ["-y", "x"]\nseeds: [[1, 0]]\ntMax: 4\n${fence}`],
      ["crossproduct", `${fence}crossproduct\nu: [1, 0, 0]\nv: [0, 1, 0]\n${fence}`],
      ["line3d", `${fence}line3d\npoint: [1, 2, 0]\ndirection: [2, -1, 3]\n${fence}`],
      ["plane3d", `${fence}plane3d\nmode: point-normal\npoint: [1, 1, 2]\nnormal: [1, 2, 2]\n${fence}`],
      ["anglebetweenlines", `${fence}anglebetweenlines\nline1: { point: [0, 0, 0], direction: [2, 1, 1] }\nline2: { point: [0, 0, 0], direction: [1, 2, -1] }\n${fence}`],
      ["anglebetweenplanes", `${fence}anglebetweenplanes\nplane1: { point: [0, 0, 0], normal: [1, 1, 2] }\nplane2: { point: [0, 0, 0], normal: [1, -2, 2] }\n${fence}`],
      ["lineplaneangle", `${fence}lineplaneangle\nline: { point: [0, 0, 0], direction: [1, 1, 2] }\nplane: { point: [0, 0, 0], normal: [0, 1, 2] }\n${fence}`],
      ["pointplanedistance", `${fence}pointplanedistance\npoint: [3, 4, 5]\nplane: { point: [0, 0, 0], normal: [1, 2, 2] }\n${fence}`],
      ["pointlinedistance", `${fence}pointlinedistance\npoint: [2, 3, 4]\nline: { point: [0, 0, 0], direction: [1, 1, 1] }\n${fence}`],
      ["linesdistance", `${fence}linesdistance\nline1: { point: [0, 0, 0], direction: [1, 0, 0] }\nline2: { point: [0, 2, 3], direction: [0, 1, 0] }\n${fence}`],
      ["gradient", `${fence}gradient\nfunction: "4 - x^2 - y^2"\npoint: [1, 1]\n${fence}`],
      ["tangentplane", `${fence}tangentplane\nfunction: "4 - 0.5*x^2 - 0.5*y^2"\npoint: [1, 1]\n${fence}`],
      ["field", `${fence}field\ndimensions: 3\ncomponents: ["-y", "x", "1"]\nxDomain: [-3, 3]\nyDomain: [-3, 3]\nzDomain: [-3, 3]\n${fence}`],
      ["point2d", `${fence}point2d\nx: 3\ny: 4\n${fence}`],
      ["point3d", `${fence}point3d\nx: 3\ny: 4\nz: 5\n${fence}`],
      ["quadric3d", `${fence}quadric3d\npreset: ellipsoid\na: 2\nb: 1.5\nc: 1.2\n${fence}`],
      ["coord3d", `${fence}coord3d\nsystem: cylindrical\npoint: [2, 2, 3]\n${fence}`],
      ["limit2d", `${fence}limit2d\nfunction: "(x * y) / (x^2 + y^2)"\npoint: [0, 0]\n${fence}`],
      ["hessian3d", `${fence}hessian3d\nfunction: "x^2 - y^2"\npoint: [0, 0]\n${fence}`],
      ["lagrange", `${fence}lagrange\nobjective: "x + 2*y"\nconstraint: "x^2 + y^2"\nconstraintValue: 4\n${fence}`],
      ["calculusviz", `${fence}calculusviz\nmode: riemann\nf: "x^2"\ng: "0"\ndomain: [0, 2]\n${fence}`],
      ["conic", `${fence}conic\nconicType: circle\nmode: center-radius\ncenter: [0, 0]\nradius: 3\n${fence}`],
    ];
    for (const [blockType, code] of samples) {
      const r = {
        start: { line: 1, column: 1, offset: 0 },
        end: { line: code.split("\n").length, column: 4, offset: code.length },
      };
      const hidden = updateGraphOption(code, r, blockType, "showInfo", false);
      expect(hidden).toContain("showInfo: false");
      const r2 = { ...r, end: { ...r.end, offset: hidden.length } };
      const shown = updateGraphOption(hidden, r2, blockType, "showInfo", true);
      expect(shown).toContain("showInfo: true");
    }
  });
});
