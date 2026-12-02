import React from "react";
import type { MathMDDocument } from "@mathmd/ast";
import type { MarkdownNode } from "@mathmd/parser";
import { DocumentTabs } from "../components/DocumentTabs.js";
import { Editor } from "../components/Editor.js";
import { Reader } from "../components/Reader.js";
import { Ribbon } from "../components/Ribbon.js";
import { Sidebar, type OutlineItem } from "../components/Sidebar.js";
import { DocumentSearch, type TextMatch } from "../DocumentSearch.js";
import { IconCheck } from "../icons.js";
import type { WorkspaceDocument } from "../modules/archivo/documentos.js";
import type { EditorTextController } from "../modules/inicio/herramientasTexto.js";
import type { ViewMode } from "../modules/vista/modosVista.js";
import type { ActiveSidebarPanel, SidebarPanelId } from "../modules/vista/paneles.js";
import type { ThemeMode } from "../modules/vista/temas.js";

export interface AppLayoutProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  viewMode: ViewMode;
  compactWorkspace: boolean;
  onSelectViewMode: (mode: ViewMode) => void;
  activePanel: ActiveSidebarPanel;
  onTogglePanel: (panel: SidebarPanelId) => void;
  onClosePanel: () => void;
  isRibbonCollapsed: boolean;
  onRibbonCollapseChange: (collapsed: boolean) => void;
  documents: readonly WorkspaceDocument[];
  activeId: string;
  filename: string;
  markdown: string;
  visibleEditorText: string;
  onChangeVisibleEditorText: (visibleText: string) => void;
  onSelectDocument: (id: string) => void;
  onCloseDocument: (id: string) => void;
  onNewDocument: () => void;
  onRenameDocument: (id: string, filename: string) => void;
  onOpenFilePicker: () => void;
  onSaveFile: () => void;
  onExportHtml: () => void;
  onExportPdf: () => void;
  onExportMarkdown: () => void;
  onOpenFormulaModal: () => void;
  onPickImage: () => void;
  onOpenGraphModal: () => void;
  onOpenCommands: () => void;
  onOpenDocument: (filename: string, content: string, lessonKey: string | null) => void;
  onBoldShortcut: () => void;
  onItalicShortcut: () => void;
  editorController: EditorTextController;
  doc: MathMDDocument;
  markdownRoot: MarkdownNode;
  setMarkdown: (updater: (previous: string) => string) => void;
  outline: readonly OutlineItem[];
  onNavigateOutline: (item: OutlineItem) => void;
  variables: Readonly<Record<string, number>>;
  onVariablesChange: (variables: Record<string, number>) => void;
  wordCount: number;
  charCount: number;
  lineCount: number;
  imageMessage: string | null;
  searchRef: React.RefObject<HTMLInputElement>;
  onSearchLocate: (match: TextMatch) => void;
  textareaRef: React.RefObject<HTMLTextAreaElement>;
  sheetRef: React.RefObject<HTMLDivElement>;
  workspaceLayoutRef: React.RefObject<HTMLDivElement>;
  compactViewRef: React.RefObject<HTMLDivElement>;
  children?: React.ReactNode;
}

export const AppLayout: React.FC<AppLayoutProps> = ({
  theme,
  onToggleTheme,
  viewMode,
  compactWorkspace,
  onSelectViewMode,
  activePanel,
  onTogglePanel,
  onClosePanel,
  isRibbonCollapsed,
  onRibbonCollapseChange,
  documents,
  activeId,
  filename,
  markdown,
  visibleEditorText,
  onChangeVisibleEditorText,
  onSelectDocument,
  onCloseDocument,
  onNewDocument,
  onRenameDocument,
  onOpenFilePicker,
  onSaveFile,
  onExportHtml,
  onExportPdf,
  onExportMarkdown,
  onOpenFormulaModal,
  onPickImage,
  onOpenGraphModal,
  onOpenCommands,
  onOpenDocument,
  onBoldShortcut,
  onItalicShortcut,
  editorController,
  doc,
  markdownRoot,
  setMarkdown,
  outline,
  onNavigateOutline,
  variables,
  onVariablesChange,
  wordCount,
  charCount,
  lineCount,
  imageMessage,
  searchRef,
  onSearchLocate,
  textareaRef,
  sheetRef,
  workspaceLayoutRef,
  compactViewRef,
  children,
}) => {
  const compactSidebarVisible = compactWorkspace && activePanel !== null;
  const errorCount = doc.diagnostics.filter((d) => d.severity === "error").length;

  return (
    <div
      className={`bwjm-app-container mode-${viewMode} theme-${theme}${compactWorkspace ? " is-compact" : ""}`}
    >
      <header className="bwjm-studio-header">
        <div className="bwjm-studio-brand">
          <span className="bwjm-studio-mark" title="BWJM">
            <img
              src={`${import.meta.env.BASE_URL}bwjm-wolf-icon.jpg`}
              alt="Icono BWJM"
              className="bwjm-studio-mark-img"
            />
          </span>
          <span className="bwjm-studio-name">BWJM</span>
        </div>
        <DocumentSearch
          ref={searchRef}
          text={markdown}
          onLocate={onSearchLocate}
        />
        <div className="bwjm-studio-header-meta">
          <span className="bwjm-studio-active-name" title={filename}>
            {filename}
          </span>
          <span
            className={
              "bwjm-studio-diagnostics " + (errorCount > 0 ? "has-errors" : "")
            }
            title={
              doc.diagnostics.length
                ? "Revisa los diagnósticos en Vista → Inspector"
                : "Sin errores de sintaxis"
            }
          >
            <IconCheck size={13} />
            {errorCount} errores
          </span>
        </div>
      </header>

      <DocumentTabs
        documents={documents}
        activeId={activeId}
        onSelect={onSelectDocument}
        onClose={onCloseDocument}
        onNew={onNewDocument}
        onRename={onRenameDocument}
      />

      <Ribbon
        editorController={editorController}
        onNewDocument={onNewDocument}
        onOpenFilePicker={onOpenFilePicker}
        onSaveFile={onSaveFile}
        onExportHtml={onExportHtml}
        onExportPdf={onExportPdf}
        onExportMarkdown={onExportMarkdown}
        onOpenFormulaModal={onOpenFormulaModal}
        onPickImage={onPickImage}
        onOpenGraphModal={onOpenGraphModal}
        onOpenDocument={onOpenDocument}
        activeView={viewMode}
        compactWorkspace={compactWorkspace}
        onSelectView={onSelectViewMode}
        activePanel={activePanel}
        onTogglePanel={onTogglePanel}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onOpenCommands={onOpenCommands}
        collapsed={isRibbonCollapsed}
        onCollapseChange={onRibbonCollapseChange}
      />

      {imageMessage && (
        <div className="bwjm-image-notice" role="status">
          {imageMessage}
        </div>
      )}

      {compactWorkspace && (
        <div
          ref={compactViewRef}
          className="bwjm-compact-view"
          role="group"
          aria-label="Vista del documento"
        >
          <button
            type="button"
            aria-pressed={viewMode === "editor"}
            aria-controls="bwjm-editor-panel"
            onClick={() => onSelectViewMode("editor")}
          >
            Editor
          </button>
          <button
            type="button"
            aria-pressed={viewMode === "reader"}
            aria-controls="bwjm-reader-panel"
            onClick={() => onSelectViewMode("reader")}
          >
            Lector
          </button>
        </div>
      )}

      <div
        ref={workspaceLayoutRef}
        className="bwjm-workspace-layout"
        onKeyDown={(event) => {
          if (compactSidebarVisible && event.key === "Escape") onClosePanel();
        }}
      >
        <Sidebar
          activePanel={activePanel}
          onClose={onClosePanel}
          outline={outline}
          onNavigateOutline={onNavigateOutline}
          variables={variables}
          wordCount={wordCount}
          charCount={charCount}
          lineCount={lineCount}
          nodes={doc.children}
          diagnostics={doc.diagnostics}
        />

        <main
          id="bwjm-workspace-active"
          className="bwjm-main-split"
          role="tabpanel"
          aria-labelledby={"tab-" + activeId}
          aria-hidden={compactSidebarVisible || undefined}
          style={{ visibility: compactSidebarVisible ? "hidden" : undefined }}
        >
          <Editor
            textareaRef={textareaRef}
            visibleText={visibleEditorText}
            charCount={charCount}
            viewMode={viewMode}
            onChangeVisibleText={onChangeVisibleEditorText}
            onBoldShortcut={onBoldShortcut}
            onItalicShortcut={onItalicShortcut}
          />

          <Reader
            sheetRef={sheetRef}
            doc={doc}
            markdownRoot={markdownRoot}
            markdown={markdown}
            filename={filename}
            activeId={activeId}
            viewMode={viewMode}
            setMarkdown={setMarkdown}
            onVariablesChange={onVariablesChange}
          />
        </main>
      </div>

      {children}
    </div>
  );
};
