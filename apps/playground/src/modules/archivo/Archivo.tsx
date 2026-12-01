import React from "react";
import {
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
}

export const Archivo: React.FC<ArchivoProps> = ({
  onNew,
  onOpen,
  onSave,
  onExportHtml,
  onExportPdf,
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
          title="Exportar HTML"
          onClick={onExportHtml}
        >
          <IconFileText size={17} />
          <span>Exportar HTML</span>
        </button>
        <button
          type="button"
          className="bwjm-ribbon-action"
          title="Generar PDF · Ctrl+P"
          onClick={onExportPdf}
        >
          <IconFilePdf size={17} />
          <span>Generar PDF</span>
        </button>
      </div>
      <span className="bwjm-ribbon-group-label">Documento</span>
    </div>
  );
};
