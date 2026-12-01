import React from "react";
import type { EditorTextController } from "../inicio/herramientasTexto.js";
import { Formulas } from "./formulas/Formulas.js";
import { Graficos } from "./graficos/Graficos.js";
import { Imagenes } from "./imagenes/Imagenes.js";
import { Matrices } from "./matrices/Matrices.js";
import { Parametros } from "./parametros/Parametros.js";
import { Tablas } from "./tablas/Tablas.js";

export interface InsertarProps {
  editorController: EditorTextController;
  onOpenFormulaModal: () => void;
  onPickImage: () => void;
  onOpenGraphModal: () => void;
}

export const Insertar: React.FC<InsertarProps> = ({
  editorController,
  onOpenFormulaModal,
  onPickImage,
  onOpenGraphModal,
}) => {
  return (
    <>
      <div className="bwjm-ribbon-group">
        <div className="bwjm-ribbon-buttons">
          <Formulas onOpenFormulaModal={onOpenFormulaModal} />
          <Matrices editorController={editorController} />
          <Tablas editorController={editorController} />
          <Imagenes onPickImage={onPickImage} />
        </div>
        <span className="bwjm-ribbon-group-label">Contenido</span>
      </div>

      <div className="bwjm-ribbon-group">
        <div className="bwjm-ribbon-buttons">
          <Graficos onOpenGraphModal={onOpenGraphModal} />
          <Parametros editorController={editorController} />
        </div>
        <span className="bwjm-ribbon-group-label">Gráficos e interactividad</span>
      </div>
    </>
  );
};
