import React from "react";
import type { ViewMode } from "../modules/vista/modosVista.js";

export interface EditorProps {
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  visibleText: string;
  charCount: number;
  viewMode: ViewMode;
  onChangeVisibleText: (visibleText: string) => void;
  onBoldShortcut: () => void;
  onItalicShortcut: () => void;
}

export const Editor: React.FC<EditorProps> = ({
  textareaRef,
  visibleText,
  charCount,
  viewMode,
  onChangeVisibleText,
  onBoldShortcut,
  onItalicShortcut,
}) => {
  return (
    <section
      id="bwjm-editor-panel"
      className="bwjm-editor-panel"
      style={{ display: viewMode === "reader" ? "none" : undefined }}
    >
      <div className="bwjm-panel-toolbar">
        <span className="bwjm-panel-title">Editor de Código .bwjm</span>
        <span className="bwjm-char-count">{charCount} caracteres</span>
      </div>
      <textarea
        ref={textareaRef}
        className="bwjm-code-textarea"
        value={visibleText}
        onChange={(e) => onChangeVisibleText(e.target.value)}
        aria-label="Editor del documento, imágenes embebidas con referencias cortas"
        onKeyDown={(event) => {
          if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey) {
            const key = event.key.toLowerCase();
            if (key === "b") {
              event.preventDefault();
              if (!event.repeat) onBoldShortcut();
            } else if (key === "i") {
              event.preventDefault();
              if (!event.repeat) onItalicShortcut();
            }
          }
        }}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
      />
    </section>
  );
};
