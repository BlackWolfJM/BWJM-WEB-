import { parseMathMDWithMarkdown } from "@mathmd/parser";
import { MathMDCore } from "@mathmd/core";

/**
 * Genera el bloque de manifiesto reproducible con el estado actual del documento.
 */
export function generateDocumentManifest(doc: { children: ReadonlyArray<any> }, core: MathMDCore): string {
  const now = new Date().toISOString();
  const manifest = {
    manifestVersion: 1,
    engineVersion: "0.1.0",
    createdAt: now,
    updatedAt: now,
    initialConditions: {
      graphParameters: {} as Record<string, Record<string, number>>,
      timelinePositions: {} as Record<string, number>,
    },
  };

  doc.children.forEach((node: any) => {
    if ("paramControls" in node && node.paramControls?.enabled) {
      const params = core.getGraphParameters(node.id);
      if (Object.keys(params).length > 0) {
        manifest.initialConditions.graphParameters[node.id] = params;
      }
    }
    if (node.type === "timeline") {
      const value = core.getVariable(node.name);
      if (value !== undefined) {
        manifest.initialConditions.timelinePositions[node.name] = value;
      }
    }
  });

  const yaml = `manifestVersion: ${manifest.manifestVersion}
engineVersion: "${manifest.engineVersion}"
createdAt: "${manifest.createdAt}"
updatedAt: "${manifest.updatedAt}"
initialConditions:
  graphParameters: ${JSON.stringify(manifest.initialConditions.graphParameters, null, 2).replace(/\n/g, "\n  ")}
  timelinePositions: ${JSON.stringify(manifest.initialConditions.timelinePositions, null, 2).replace(/\n/g, "\n  ")}
`;

  return `\`\`\`manifest\n${yaml}\`\`\`\n\n`;
}

export function serializeDocumentWithManifest(markdown: string): string {
  const { document: mathmdDoc } = parseMathMDWithMarkdown(markdown);
  const core = new MathMDCore(mathmdDoc);
  const manifestBlock = generateDocumentManifest(mathmdDoc, core);
  const cleanMarkdown = markdown.replace(/^```manifest\n[\s\S]*?\n```\s*/, "");
  return manifestBlock + cleanMarkdown;
}

export function guardarArchivoBWJM(
  filename: string,
  markdown: string,
  onMarkSaved?: () => void,
): void {
  const contentWithManifest = serializeDocumentWithManifest(markdown);
  const blob = new Blob([contentWithManifest], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = window.document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
  onMarkSaved?.();
}
