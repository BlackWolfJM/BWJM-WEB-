import React from "react";
import { IconTable } from "../../../icons.js";
import { applyControllerInsertion, type EditorTextController } from "../../inicio/herramientasTexto.js";

export function crearTablaMarkdown(): string {
  return "\n\n| Columna 1 | Columna 2 |\n|---|---|\n| Dato 1 | Dato 2 |\n\n";
}

export function insertarTablaMarkdown(controller?: EditorTextController): string {
  return applyControllerInsertion(controller, crearTablaMarkdown(), "");
}

export interface TablasActionProps {
  editorController: EditorTextController;
}

export const Tablas: React.FC<TablasActionProps> = ({ editorController }) => (
  <button
    type="button"
    className="bwjm-ribbon-action"
    title="Insertar tabla"
    onClick={() => insertarTablaMarkdown(editorController)}
  >
    <IconTable size={17} />
    <span>Tabla</span>
  </button>
);
