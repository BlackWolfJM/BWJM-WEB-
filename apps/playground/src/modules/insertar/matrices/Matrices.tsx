import React from "react";
import { IconMatrix } from "../../../icons.js";
import {
  applyControllerInsertion,
  type EditorTextController,
} from "../../inicio/herramientasTexto.js";

export function crearBloqueMatriz(): string {
  return "\n\n$$\n\\begin{bmatrix}a & b \\\\ c & d\\end{bmatrix}\n$$\n\n";
}

export function insertarMatriz(controller?: EditorTextController): string {
  return applyControllerInsertion(controller, crearBloqueMatriz(), "");
}

export interface MatricesActionProps {
  editorController: EditorTextController;
}

export const Matrices: React.FC<MatricesActionProps> = ({ editorController }) => (
  <button
    type="button"
    className="bwjm-ribbon-action"
    title="Insertar matriz"
    onClick={() => insertarMatriz(editorController)}
  >
    <IconMatrix size={17} />
    <span>Matriz</span>
  </button>
);
