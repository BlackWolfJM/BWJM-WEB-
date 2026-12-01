import React from "react";
import { IconBarChart, IconIntegral, IconTable } from "../../icons.js";
import type { EditorTextController } from "../inicio/herramientasTexto.js";
import {
  ejecutarHerramientaRiemann,
  insertarCampoVectorialDesdeDatos,
} from "./analisisDatos.js";
import { insertarTablaDatos } from "./tablasDatos.js";

export interface DatosProps {
  editorController: EditorTextController;
  onOpenDocument: (filename: string, content: string, lessonKey: string | null) => void;
}

export const Datos: React.FC<DatosProps> = ({
  editorController,
  onOpenDocument,
}) => {
  return (
    <div className="bwjm-ribbon-group">
      <div className="bwjm-ribbon-buttons">
        <button
          type="button"
          className="bwjm-ribbon-action"
          title="Tabla de datos científica"
          onClick={() => insertarTablaDatos(editorController)}
        >
          <IconTable size={17} />
          <span>Tabla de datos</span>
        </button>
        <button
          type="button"
          className="bwjm-ribbon-action"
          title="Campo vectorial 2D"
          onClick={() => insertarCampoVectorialDesdeDatos(editorController)}
        >
          <IconBarChart size={17} />
          <span>Campo vectorial</span>
        </button>
        <button
          type="button"
          className="bwjm-ribbon-action"
          title="Sumas de Riemann"
          onClick={() => ejecutarHerramientaRiemann(onOpenDocument)}
        >
          <IconIntegral size={17} />
          <span>Riemann</span>
        </button>
      </div>
      <span className="bwjm-ribbon-group-label">Datos y análisis</span>
    </div>
  );
};
