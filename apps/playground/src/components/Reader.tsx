import React, { useEffect, useRef } from "react";
import "katex/dist/katex.min.css";
import type { MathMDDocument } from "@mathmd/ast";
import type { MarkdownNode } from "@mathmd/parser";
import type { ViewMode } from "../modules/vista/modosVista.js";
import { renderMathToString } from "./reader/mathFormatting.js";
import { BwjmSheetController } from "./reader/mountBwjmSheet.js";

export { renderMathToString, BwjmSheetController };

export interface ReaderProps {
  sheetRef: React.RefObject<HTMLDivElement>;
  doc: MathMDDocument;
  markdownRoot: MarkdownNode;
  markdown: string;
  filename: string;
  activeId: string;
  viewMode: ViewMode;
  setMarkdown: (updater: (previous: string) => string) => void;
  onVariablesChange?: (variables: Record<string, number>) => void;
}

export const Reader: React.FC<ReaderProps> = ({
  sheetRef,
  doc,
  markdownRoot,
  markdown,
  filename,
  activeId,
  viewMode,
  setMarkdown,
  onVariablesChange,
}) => {
  const controllerRef = useRef<BwjmSheetController | null>(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.destroy();
      controllerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const container = sheetRef.current;
    if (!container) return;
    if (!controllerRef.current) {
      controllerRef.current = new BwjmSheetController(container);
    }
    controllerRef.current.render({
      markdown,
      doc,
      markdownRoot,
      activeId,
      setMarkdown,
      onVariablesChange,
    });
  }, [doc, markdownRoot, markdown, filename, activeId]);

  return (
    <section
      id="bwjm-reader-panel"
      className="bwjm-preview-panel"
      style={{ display: viewMode === "editor" ? "none" : undefined }}
    >
      <div ref={sheetRef} className="bwjm-scroll-container" />
    </section>
  );
};
