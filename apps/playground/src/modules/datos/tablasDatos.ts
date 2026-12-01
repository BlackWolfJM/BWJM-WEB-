import { applyControllerInsertion, type EditorTextController } from "../inicio/herramientasTexto.js";

export function crearBloqueTablaDatos(): string {
  const fence = String.fromCharCode(96).repeat(3);
  return (
    "\n" +
    fence +
    "datatable\ncaption: Medición experimental\ncolumns: [Tiempo, Posición, Velocidad]\nunits: [s, m, m/s]\nrows:\n" +
    "  - [0, 0, 0]\n  - [1, 1.5, 3]\n  - [2, 6, 6]\nprecision: 3\n" +
    fence +
    "\n"
  );
}

export function insertarTablaDatos(controller?: EditorTextController): string {
  return applyControllerInsertion(controller, crearBloqueTablaDatos(), "");
}
