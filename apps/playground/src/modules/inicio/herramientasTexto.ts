import { compactImageEditor } from "../../compactImageEditor.js";

export interface EditorTextController {
  getMarkdown: () => string;
  setMarkdown: (next: string) => void;
  getTextarea: () => HTMLTextAreaElement | null;
  onAfterEdit?: () => void;
}

export interface TextFormatResult {
  content: string;
  selectionStart: number;
  selectionEnd: number;
}

export function computeWrappedInsertion(
  markdown: string,
  visibleSelectionStart: number,
  visibleSelectionEnd: number,
  prefix: string,
  suffix = "",
): TextFormatResult {
  const editorView = compactImageEditor(markdown);
  const start = editorView.toSourceOffset(visibleSelectionStart, "start");
  const end = editorView.toSourceOffset(visibleSelectionEnd, "end");
  const selected = markdown.substring(start, end);
  const replacement = prefix + selected + suffix;
  const next = markdown.substring(0, start) + replacement + markdown.substring(end);
  const nextEditor = compactImageEditor(next);
  return {
    content: next,
    selectionStart: nextEditor.toVisibleOffset(start + prefix.length, "start"),
    selectionEnd: nextEditor.toVisibleOffset(start + prefix.length + selected.length, "end"),
  };
}

export function applyControllerInsertion(
  controller: EditorTextController | undefined,
  prefix: string,
  suffix = "",
): string {
  const snippet = prefix + suffix;
  if (!controller) return snippet;
  const markdown = controller.getMarkdown();
  const textarea = controller.getTextarea();
  if (!textarea) {
    const next = markdown + snippet;
    controller.setMarkdown(next);
    controller.onAfterEdit?.();
    return next;
  }

  const result = computeWrappedInsertion(
    markdown,
    textarea.selectionStart,
    textarea.selectionEnd,
    prefix,
    suffix,
  );
  controller.setMarkdown(result.content);
  controller.onAfterEdit?.();
  setTimeout(() => {
    textarea.focus();
    textarea.setSelectionRange(result.selectionStart, result.selectionEnd);
  }, 10);
  return result.content;
}

export function insertarTitulo(nivel: number, controller?: EditorTextController): string {
  const clamped = Math.max(1, Math.min(5, Math.round(nivel)));
  const prefix = "#".repeat(clamped) + " ";
  return applyControllerInsertion(controller, prefix, "");
}

export function aplicarNegrita(controller?: EditorTextController): string {
  return applyControllerInsertion(controller, "**", "**");
}

export function aplicarCursiva(controller?: EditorTextController): string {
  return applyControllerInsertion(controller, "*", "*");
}

export function insertarCodigo(controller?: EditorTextController): string {
  const tick = String.fromCharCode(96);
  return applyControllerInsertion(controller, tick, tick);
}

export function insertarCita(controller?: EditorTextController): string {
  return applyControllerInsertion(controller, "> ", "");
}

export function insertarLista(controller?: EditorTextController): string {
  if (!controller) return "- ";
  const markdown = controller.getMarkdown();
  const textarea = controller.getTextarea();
  const editorView = compactImageEditor(markdown);
  const sourceCursor = editorView.toSourceOffset(
    textarea?.selectionStart ?? editorView.text.length,
    "start",
  );
  const prefix =
    sourceCursor === 0 || markdown.slice(0, sourceCursor).endsWith("\n") ? "- " : "\n\n- ";
  return applyControllerInsertion(controller, prefix, "");
}

export function insertarSeparador(controller?: EditorTextController): string {
  return applyControllerInsertion(controller, "\n\n---\n\n", "");
}
