import React, {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
} from "react";
import { parseMarkdown, parseMathMDWithMarkdown } from "@mathmd/parser";
import { preloadPlotly } from "@mathmd/renderer-plotly";
import { CommandPalette } from "../CommandPalette.js";
import { compactImageEditor } from "../compactImageEditor.js";
import { extractDocumentOutline, type OutlineItem } from "../components/Sidebar.js";
import { insertEmbeddedImage } from "../documentImages.js";
import type { TextMatch } from "../DocumentSearch.js";
import markdownReaderStyles from "../markdownReader.css?inline";
import {
  abrirArchivoDesdeInput,
  ACCEPTED_DOCUMENT_EXTENSIONS,
} from "../modules/archivo/abrirArchivo.js";
import {
  getDraft,
  persistDraft,
  useDocumentWorkspace,
  type DocumentInsertSnapshot,
} from "../modules/archivo/documentos.js";
import { exportarDocumentoHTML } from "../modules/archivo/exportarHTML.js";
import { exportarDocumentoMarkdown } from "../modules/archivo/exportarMarkdown.js";
import { exportarDocumentoPDF } from "../modules/archivo/exportarPDF.js";
import { guardarArchivoBWJM } from "../modules/archivo/guardarArchivo.js";
import {
  aplicarCursiva,
  aplicarNegrita,
  applyControllerInsertion,
  type EditorTextController,
} from "../modules/inicio/herramientasTexto.js";
import { FormulaModal } from "../modules/insertar/formulas/Formulas.js";
import { GraficosModal } from "../modules/insertar/graficos/Graficos.js";
import {
  ImageModal,
  procesarInsercionImagenLocal,
  type ImageInsertion,
} from "../modules/insertar/imagenes/Imagenes.js";
import {
  isCompactWorkspace,
  resolveEffectiveViewMode,
  subscribeToCompactWorkspace,
  type ViewMode,
} from "../modules/vista/modosVista.js";
import {
  INITIAL_SIDEBAR_PANEL,
  toggleSidebarPanel,
  type ActiveSidebarPanel,
  type SidebarPanelId,
} from "../modules/vista/paneles.js";
import {
  persistThemeMode,
  readStoredThemeMode,
  toggleThemeMode,
  type ThemeMode,
} from "../modules/vista/temas.js";
import { AppLayout } from "./AppLayout.js";
import { buildStudioCommands } from "./commands.js";

export function App() {
  const {
    documents,
    activeId,
    markdown,
    filename,
    setMarkdown,
    openDocument,
    createDocument,
    selectDocument,
    closeDocument,
    markSaved,
    renameDocument,
    insertAtDocumentSnapshot,
  } = useDocumentWorkspace("sin_titulo.bwjm", "");

  const compactWorkspace = useSyncExternalStore(
    subscribeToCompactWorkspace,
    isCompactWorkspace,
  );
  const [desktopView, setDesktopView] = useState<ViewMode>("split");
  const [compactView, setCompactView] =
    useState<Exclude<ViewMode, "split">>("reader");
  const viewMode = resolveEffectiveViewMode(
    desktopView,
    compactView,
    compactWorkspace,
  );

  const [theme, setTheme] = useState<ThemeMode>(readStoredThemeMode);
  useEffect(() => {
    persistThemeMode(theme);
  }, [theme]);

  // Panel lateral: inicialmente cerrado (null) y controlado desde Vista
  const [activePanel, setActivePanel] = useState<ActiveSidebarPanel>(
    INITIAL_SIDEBAR_PANEL,
  );
  const [isRibbonCollapsed, setIsRibbonCollapsed] = useState(false);

  const [imageTarget, setImageTarget] = useState<{
    id: string;
    source: string;
    offset: number;
  }>();
  const [isFormulaModalOpen, setIsFormulaModalOpen] = useState(false);
  const [isGraphModalOpen, setIsGraphModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [imageMessage, setImageMessage] = useState<string | null>(null);
  const [currentVariables, setCurrentVariables] = useState<
    Record<string, number>
  >({});

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const workspaceLayoutRef = useRef<HTMLDivElement>(null);
  const compactViewRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageFileInputRef = useRef<HTMLInputElement>(null);
  const imageDestinationRef = useRef<DocumentInsertSnapshot | null>(null);

  const setViewMode = (mode: ViewMode) => {
    if (!compactWorkspace) {
      setDesktopView(mode);
    } else if (mode !== "split") {
      setCompactView(mode);
      setActivePanel(null);
    }
  };

  const handleTogglePanel = (panel: SidebarPanelId) => {
    setActivePanel((current) => toggleSidebarPanel(current, panel));
  };

  const handleClosePanel = () => {
    setActivePanel(null);
    if (compactWorkspace) {
      compactViewRef.current
        ?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]')
        ?.focus();
    }
  };

  // Precarga en segundo plano del motor Plotly 3D para evitar esperas y chunks obsoletos en GitHub Pages
  useEffect(() => {
    const timer = window.setTimeout(() => {
      void preloadPlotly();
    }, 650);
    return () => window.clearTimeout(timer);
  }, []);

  // Auto-persistencia de borrador
  useEffect(() => {
    const timeout = setTimeout(() => {
      const currentDoc = documents.find((d) => d.id === activeId);
      if (currentDoc && markdown !== currentDoc.savedContent) {
        persistDraft(filename, markdown);
      }
    }, 2000);
    return () => clearTimeout(timeout);
  }, [markdown, filename, activeId, documents]);

  // Apertura directa desde GitHub (?raw=https://raw.githubusercontent.com/...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawParam = params.get("raw");
    if (!rawParam) return;
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawParam);
    } catch {
      return;
    }
    const allowedHosts = new Set([
      "raw.githubusercontent.com",
      "gist.githubusercontent.com",
    ]);
    if (parsedUrl.protocol !== "https:" || !allowedHosts.has(parsedUrl.hostname)) {
      return;
    }
    const controller = new AbortController();
    const rawName = decodeURIComponent(
      parsedUrl.pathname.split("/").pop() || "documento.bwjm",
    );
    fetch(parsedUrl.toString(), { signal: controller.signal })
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error("HTTP " + res.status))))
      .then((text) => {
        if (text.trim().length > 0) {
          openDocument(rawName, text);
          setViewMode("reader");
        }
      })
      .catch(() => {
        // Ignorar errores de red o cancelación
      });
    return () => controller.abort();
  }, []);

  // Recuperación de borrador solo cuando se abre un documento con contenido base previo
  useEffect(() => {
    if (!markdown) return;
    const draft = getDraft(filename);
    if (
      draft &&
      draft !== markdown &&
      draft.length > markdown.length * 0.1
    ) {
      if (
        window.confirm(
          `Se encontró un borrador guardado de "${filename}" que no ha sido guardado.\n¿Desea recuperarlo?`,
        )
      ) {
        setMarkdown(draft);
      }
    }
  }, []);

  const editorView = useMemo(() => compactImageEditor(markdown), [markdown]);
  const { document: doc, root: markdownRoot } = useMemo(
    () => parseMathMDWithMarkdown(markdown),
    [markdown],
  );
  const outline = useMemo(() => extractDocumentOutline(markdown), [markdown]);

  const wordCount = useMemo(() => {
    const clean = markdown
      .replace(/^\[bwjm-imagen-\d+\]: data:image\/[^\r\n]*/gim, "")
      .replace(/[#*`>$~-]/g, " ")
      .trim();
    return clean ? clean.split(/\s+/).length : 0;
  }, [markdown]);

  const charCount = editorView.text.length;
  const lineCount = editorView.text.split("\n").length;

  const editorController: EditorTextController = useMemo(
    () => ({
      getMarkdown: () => markdown,
      setMarkdown: (next: string) => setMarkdown(next),
      getTextarea: () => textareaRef.current,
      onAfterEdit: () => {
        if (compactWorkspace) setViewMode("editor");
      },
    }),
    [markdown, setMarkdown, compactWorkspace],
  );

  const handleSaveFile = () => {
    guardarArchivoBWJM(filename, markdown, markSaved);
  };

  const handleOpenFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    await abrirArchivoDesdeInput(file, openDocument);
  };

  const handleExportHtml = () => {
    void exportarDocumentoHTML(filename, sheetRef.current, markdownReaderStyles);
  };

  const handleExportPdf = () => {
    void exportarDocumentoPDF(filename, sheetRef.current, markdownReaderStyles);
  };

  const handleExportMarkdown = () => {
    void exportarDocumentoMarkdown(filename, markdown, sheetRef.current);
  };

  const pickLocalImage = () => {
    const input = imageFileInputRef.current;
    if (!input) return;
    const textarea = textareaRef.current;
    const start =
      viewMode === "reader"
        ? markdown.length
        : editorView.toSourceOffset(
            Math.min(
              textarea?.selectionStart ?? editorView.text.length,
              editorView.text.length,
            ),
            "start",
          );
    const end =
      viewMode === "reader"
        ? markdown.length
        : editorView.toSourceOffset(
            Math.min(
              textarea?.selectionEnd ?? editorView.text.length,
              editorView.text.length,
            ),
            "end",
          );
    imageDestinationRef.current = {
      documentId: activeId,
      content: markdown,
      start,
      end,
    };
    setImageMessage(null);
    input.value = "";
    input.click();
  };

  const handleImageFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const target = imageDestinationRef.current;
    imageDestinationRef.current = null;
    event.target.value = "";
    if (!file || !target) return;
    try {
      const msg = await procesarInsercionImagenLocal(
        file,
        target,
        insertAtDocumentSnapshot,
      );
      setImageMessage(msg);
    } catch (error) {
      setImageMessage(
        error instanceof Error
          ? error.message
          : "No se pudo insertar la imagen.",
      );
    }
  };

  const openImageDialog = () => {
    const textarea = textareaRef.current;
    const caret = textarea
      ? editorView.toSourceOffset(
          Math.min(textarea.selectionEnd, editorView.text.length),
          "end",
        )
      : markdown.length;
    const block = markdownRoot.children?.find(
      (node) =>
        node.position &&
        node.position.start.offset <= caret &&
        caret <= node.position.end.offset,
    );
    const offset =
      block?.position && block.type !== "paragraph"
        ? block.position.end.offset
        : caret;
    setImageTarget({ id: activeId, source: markdown, offset });
  };

  const insertImageFromModal = ({
    dataUrl,
    alt,
    caption,
    width,
  }: ImageInsertion): string | undefined => {
    if (
      !imageTarget ||
      activeId !== imageTarget.id ||
      markdown !== imageTarget.source
    ) {
      return "El documento cambió. Abre Insertar imagen de nuevo.";
    }
    const { content, cursor, identifier } = insertEmbeddedImage(
      markdown,
      imageTarget.offset,
      dataUrl,
      alt,
      caption,
      width,
    );
    const children = parseMarkdown(content).children ?? [];
    const definition = children.some(
      (node) => node.type === "definition" && node.identifier === identifier,
    );
    const reference = children.some(
      (node) =>
        node.type === "paragraph" &&
        node.children?.some(
          (child) =>
            child.type === "imageReference" && child.identifier === identifier,
        ),
    );
    if (!definition || !reference) {
      return "Cierra el bloque de código o fórmula antes de insertar la imagen.";
    }
    setMarkdown(content);
    setImageTarget(undefined);
    setViewMode(compactWorkspace ? "reader" : "split");
    if (!compactWorkspace) {
      const visibleCursor = compactImageEditor(content).toVisibleOffset(
        cursor,
        "end",
      );
      window.requestAnimationFrame(() => {
        textareaRef.current?.setSelectionRange(visibleCursor, visibleCursor);
        textareaRef.current?.focus();
      });
    }
  };

  const handleNavigateOutline = (item: OutlineItem) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const lines = markdown.split("\n");
    let charIndex = 0;
    for (let i = 0; i < item.lineNumber - 1 && i < lines.length; i++) {
      charIndex += lines[i].length + 1;
    }
    const selectHeading = () => {
      textarea.focus();
      textarea.setSelectionRange(
        editorView.toVisibleOffset(charIndex, "start"),
        editorView.toVisibleOffset(
          charIndex + (lines[item.lineNumber - 1]?.length ?? 0),
          "end",
        ),
      );
    };
    if (compactWorkspace) {
      setViewMode("editor");
      window.requestAnimationFrame(selectHeading);
    } else {
      selectHeading();
    }
  };

  const handleCloseDocument = (id: string) => {
    const target = documents.find((item) => item.id === id);
    if (
      target?.content !== target?.savedContent &&
      !window.confirm(
        "El documento tiene cambios sin guardar. ¿Cerrar esta pestaña?",
      )
    ) {
      return;
    }
    closeDocument(id);
  };

  const handleSearchLocate = ({ start, end }: TextMatch) => {
    if (compactWorkspace) setViewMode("editor");
    else if (viewMode === "reader") setViewMode("split");
    window.requestAnimationFrame(() => {
      const textarea = textareaRef.current;
      if (!textarea) return;
      textarea.focus();
      textarea.setSelectionRange(
        editorView.toVisibleOffset(start, "start"),
        editorView.toVisibleOffset(end, "end"),
      );
      const row = markdown.slice(0, start).split("\n").length - 1;
      const lineHeight =
        parseFloat(window.getComputedStyle(textarea).lineHeight) || 23;
      textarea.scrollTop = Math.max(
        0,
        row * lineHeight - textarea.clientHeight / 3,
      );
    });
  };

  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (imageTarget) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f") {
        e.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      } else if ((e.ctrlKey || e.metaKey) && e.key === "F1") {
        e.preventDefault();
        setIsRibbonCollapsed((value) => !value);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      } else if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "m"
      ) {
        e.preventDefault();
        setIsFormulaModalOpen(true);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleSaveFile();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        handleExportPdf();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "o") {
        e.preventDefault();
        fileInputRef.current?.click();
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [filename, markdown, imageTarget]);

  const commandsList = buildStudioCommands({
    editorController,
    onNewDocument: createDocument,
    onOpenFile: () => fileInputRef.current?.click(),
    onSaveFile: handleSaveFile,
    onExportHtml: handleExportHtml,
    onExportPdf: handleExportPdf,
    onExportMarkdown: handleExportMarkdown,
    onOpenFormulaModal: () => setIsFormulaModalOpen(true),
    onOpenGraphModal: () => setIsGraphModalOpen(true),
    onPickLocalImage: pickLocalImage,
    onOpenImageDialog: openImageDialog,
    onSetViewMode: setViewMode,
    onTogglePanel: handleTogglePanel,
    onToggleTheme: () => setTheme((prev) => toggleThemeMode(prev)),
    onOpenLesson: openDocument,
  });

  const documentVariables = useMemo(
    () =>
      doc.children.flatMap((node) =>
        node.type === "slider" ||
        node.type === "checkbox" ||
        node.type === "timeline"
          ? [node.name]
          : [],
      ),
    [doc],
  );

  return (
    <AppLayout
      theme={theme}
      onToggleTheme={() => setTheme((prev) => toggleThemeMode(prev))}
      viewMode={viewMode}
      compactWorkspace={compactWorkspace}
      onSelectViewMode={setViewMode}
      activePanel={activePanel}
      onTogglePanel={handleTogglePanel}
      onClosePanel={handleClosePanel}
      isRibbonCollapsed={isRibbonCollapsed}
      onRibbonCollapseChange={setIsRibbonCollapsed}
      documents={documents}
      activeId={activeId}
      filename={filename}
      markdown={markdown}
      visibleEditorText={editorView.text}
      onChangeVisibleEditorText={(text) =>
        setMarkdown(editorView.restoreSource(text))
      }
      onSelectDocument={selectDocument}
      onCloseDocument={handleCloseDocument}
      onNewDocument={createDocument}
      onRenameDocument={renameDocument}
      onOpenFilePicker={() => fileInputRef.current?.click()}
      onSaveFile={handleSaveFile}
      onExportHtml={handleExportHtml}
      onExportPdf={handleExportPdf}
      onExportMarkdown={handleExportMarkdown}
      onOpenFormulaModal={() => setIsFormulaModalOpen(true)}
      onPickImage={pickLocalImage}
      onOpenGraphModal={() => setIsGraphModalOpen(true)}
      onOpenCommands={() => setIsCommandPaletteOpen(true)}
      onOpenDocument={openDocument}
      onBoldShortcut={() => aplicarNegrita(editorController)}
      onItalicShortcut={() => aplicarCursiva(editorController)}
      editorController={editorController}
      doc={doc}
      markdownRoot={markdownRoot}
      setMarkdown={setMarkdown}
      outline={outline}
      onNavigateOutline={handleNavigateOutline}
      variables={currentVariables}
      onVariablesChange={setCurrentVariables}
      wordCount={wordCount}
      charCount={charCount}
      lineCount={lineCount}
      imageMessage={imageMessage}
      searchRef={searchRef}
      onSearchLocate={handleSearchLocate}
      textareaRef={textareaRef}
      sheetRef={sheetRef}
      workspaceLayoutRef={workspaceLayoutRef}
      compactViewRef={compactViewRef}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_DOCUMENT_EXTENSIONS}
        style={{ display: "none" }}
        onChange={handleOpenFileChange}
      />
      <input
        ref={imageFileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        aria-label="Seleccionar imagen local"
        style={{ display: "none" }}
        onChange={handleImageFile}
      />

      {imageTarget && (
        <ImageModal
          onClose={() => setImageTarget(undefined)}
          onInsert={insertImageFromModal}
        />
      )}

      <FormulaModal
        isOpen={isFormulaModalOpen}
        onClose={() => setIsFormulaModalOpen(false)}
        onInsert={(formulaText) =>
          applyControllerInsertion(editorController, formulaText, "")
        }
      />

      <GraficosModal
        isOpen={isGraphModalOpen}
        documentVariables={documentVariables}
        onClose={() => setIsGraphModalOpen(false)}
        onInsert={(codeBlock) =>
          applyControllerInsertion(editorController, codeBlock, "")
        }
      />

      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        commands={
          compactWorkspace
            ? commandsList.filter((cmd) => cmd.id !== "mode-split")
            : commandsList
        }
      />
    </AppLayout>
  );
}
