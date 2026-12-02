import React from "react";
import {
  IconCode,
  IconDownload,
  IconFilePdf,
  IconFilePlus,
  IconFileText,
  IconFolderOpen,
} from "../../icons.js";

export interface ArchivoProps {
  onNew: () => void;
  onOpen: () => void;
  onSave: () => void;
  onExportHtml: () => void;
  onExportPdf: () => void;
  onExportMarkdown: () => void;
}

export const Archivo: React.FC<ArchivoProps> = ({
  onNew,
  onOpen,
  onSave,
  onExportHtml,
  onExportPdf,
  onExportMarkdown,
}) => {
  return (
    <div className="bwjm-ribbon-group">
      <div className="bwjm-ribbon-buttons">
        <button
          type="button"
          className="bwjm-ribbon-action"
          title="Nuevo documento"
          onClick={onNew}
        >
          <IconFilePlus size={17} />
          <span>Nuevo</span>
        </button>
        <button
          type="button"
          className="bwjm-ribbon-action"
          title="Abrir · Ctrl+O"
          onClick={onOpen}
        >
          <IconFolderOpen size={17} />
          <span>Abrir</span>
        </button>
        <button
          type="button"
          className="bwjm-ribbon-action"
          title="Guardar · Ctrl+S"
          onClick={onSave}
        >
          <IconDownload size={17} />
          <span>Guardar</span>
        </button>
        <button
          type="button"
          className="bwjm-ribbon-action"
          title="Exportar HTML interactivo (conserva gráficas 3D y KaTeX)"
          onClick={onExportHtml}
        >
          <IconFileText size={17} />
          <span>Exportar HTML</span>
        </button>
        <button
          type="button"
          className="bwjm-ribbon-action"
          title="Generar PDF · Ctrl+P (captura gráficas 3D en alta resolución)"
          onClick={onExportPdf}
        >
          <IconFilePdf size={17} />
          <span>Generar PDF</span>
        </button>
        <button
          type="button"
          className="bwjm-ribbon-action"
          title="Exportar Markdown estándar + assets SVG/PNG/STL (.zip) para GitHub o Notion"
          onClick={onExportMarkdown}
        >
          <IconCode size={17} />
          <span>Exportar MD</span>
        </button>
      </div>
      <span className="bwjm-ribbon-group-label">Documento</span>
    </div>
  );
};
