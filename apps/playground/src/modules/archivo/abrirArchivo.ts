import { clearDraft } from "./documentos.js";

export const ACCEPTED_DOCUMENT_EXTENSIONS = ".bwjm,.jm,.md,.txt";

export function isSupportedDocumentFilename(filename: string): boolean {
  return /\.(bwjm|jm|md|txt)$/i.test(filename.trim());
}

export function readDocumentFileText(file: File): Promise<{ filename: string; content: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = typeof event.target?.result === "string" ? event.target.result : "";
      resolve({ filename: file.name, content });
    };
    reader.onerror = () => reject(new Error("No se pudo leer el archivo seleccionado."));
    reader.readAsText(file);
  });
}

export async function abrirArchivoDesdeInput(
  file: File | undefined,
  onOpenDocument: (filename: string, content: string) => void,
): Promise<void> {
  if (!file) return;
  const { filename, content } = await readDocumentFileText(file);
  onOpenDocument(filename, content);
  clearDraft(filename);
}
