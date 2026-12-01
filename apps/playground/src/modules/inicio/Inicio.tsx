import React from "react";
import {
  IconBold,
  IconCode,
  IconHeading1,
  IconHeading2,
  IconHeading3,
  IconHeading4,
  IconHeading5,
  IconItalic,
  IconList,
  IconQuote,
  IconSeparator,
} from "../../icons.js";
import {
  aplicarCursiva,
  aplicarNegrita,
  insertarCita,
  insertarCodigo,
  insertarLista,
  insertarSeparador,
  insertarTitulo,
  type EditorTextController,
} from "./herramientasTexto.js";

export interface InicioProps {
  editorController: EditorTextController;
}

export const Inicio: React.FC<InicioProps> = ({ editorController }) => {
  return (
    <>
      <div className="bwjm-ribbon-group">
        <div className="bwjm-ribbon-buttons">
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Título 1"
            onClick={() => insertarTitulo(1, editorController)}
          >
            <IconHeading1 size={17} />
            <span>Título 1</span>
          </button>
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Título 2"
            onClick={() => insertarTitulo(2, editorController)}
          >
            <IconHeading2 size={17} />
            <span>Título 2</span>
          </button>
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Título 3"
            onClick={() => insertarTitulo(3, editorController)}
          >
            <IconHeading3 size={17} />
            <span>Título 3</span>
          </button>
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Título 4"
            onClick={() => insertarTitulo(4, editorController)}
          >
            <IconHeading4 size={17} />
            <span>Título 4</span>
          </button>
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Título 5"
            onClick={() => insertarTitulo(5, editorController)}
          >
            <IconHeading5 size={17} />
            <span>Título 5</span>
          </button>
        </div>
        <span className="bwjm-ribbon-group-label">Estilos</span>
      </div>

      <div className="bwjm-ribbon-group">
        <div className="bwjm-ribbon-buttons">
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Negrita · Ctrl+B"
            onClick={() => aplicarNegrita(editorController)}
          >
            <IconBold size={17} />
            <span>Negrita</span>
          </button>
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Cursiva · Ctrl+I"
            onClick={() => aplicarCursiva(editorController)}
          >
            <IconItalic size={17} />
            <span>Cursiva</span>
          </button>
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Código"
            onClick={() => insertarCodigo(editorController)}
          >
            <IconCode size={17} />
            <span>Código</span>
          </button>
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Cita"
            onClick={() => insertarCita(editorController)}
          >
            <IconQuote size={17} />
            <span>Cita</span>
          </button>
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Lista"
            onClick={() => insertarLista(editorController)}
          >
            <IconList size={17} />
            <span>Lista</span>
          </button>
          <button
            type="button"
            className="bwjm-ribbon-action"
            title="Separador"
            onClick={() => insertarSeparador(editorController)}
          >
            <IconSeparator size={17} />
            <span>Separador</span>
          </button>
        </div>
        <span className="bwjm-ribbon-group-label">Formato</span>
      </div>
    </>
  );
};
