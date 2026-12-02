import type { CommandItem } from "../CommandPalette.js";
import { SAMPLE_LESSONS } from "../modules/archivo/documentos.js";
import {
  ejecutarHerramientaRiemann,
  insertarCampoVectorialDesdeDatos,
} from "../modules/datos/analisisDatos.js";
import { insertarTablaDatos } from "../modules/datos/tablasDatos.js";
import {
  aplicarCursiva,
  aplicarNegrita,
  insertarCita,
  insertarCodigo,
  insertarLista,
  insertarSeparador,
  insertarTitulo,
  type EditorTextController,
} from "../modules/inicio/herramientasTexto.js";
import { insertarMatriz } from "../modules/insertar/matrices/Matrices.js";
import { insertarParametro } from "../modules/insertar/parametros/Parametros.js";
import { insertarTablaMarkdown } from "../modules/insertar/tablas/Tablas.js";
import type { ViewMode } from "../modules/vista/modosVista.js";
import type { SidebarPanelId } from "../modules/vista/paneles.js";

export interface StudioCommandContext {
  editorController: EditorTextController;
  onNewDocument: () => void;
  onOpenFile: () => void;
  onSaveFile: () => void;
  onExportHtml: () => void;
  onExportPdf: () => void;
  onExportMarkdown?: () => void;
  onOpenFormulaModal: () => void;
  onOpenGraphModal: () => void;
  onPickLocalImage: () => void;
  onOpenImageDialog: () => void;
  onSetViewMode: (mode: ViewMode) => void;
  onTogglePanel: (panel: SidebarPanelId) => void;
  onToggleTheme: () => void;
  onOpenLesson: (filename: string, content: string, lessonKey: string | null) => void;
}

/**
 * Registro centralizado de todos los comandos de BWJM Studio.
 * Permite ejecutar exactamente la misma acción desde:
 * 1) La cinta de herramientas (Ribbon)
 * 2) Un atajo de teclado
 * 3) La paleta de comandos (Ctrl+K)
 */
export function buildStudioCommands(ctx: StudioCommandContext): CommandItem[] {
  return [
    {
      id: "new-doc",
      title: "Nuevo Documento (.bwjm)",
      category: "Archivo",
      action: ctx.onNewDocument,
    },
    {
      id: "open-doc",
      title: "Abrir Archivo (.bwjm)",
      category: "Archivo",
      shortcut: "Ctrl+O",
      action: ctx.onOpenFile,
    },
    {
      id: "save-doc",
      title: "Guardar Documento",
      category: "Archivo",
      shortcut: "Ctrl+S",
      action: ctx.onSaveFile,
    },
    {
      id: "export-html",
      title: "Exportar como HTML Interactivo",
      category: "Archivo",
      action: ctx.onExportHtml,
    },
    {
      id: "export-pdf",
      title: "Generar PDF del Documento",
      category: "Archivo",
      shortcut: "Ctrl+P",
      action: ctx.onExportPdf,
    },
    ...(ctx.onExportMarkdown
      ? [
          {
            id: "export-markdown",
            title: "Exportar Markdown Portable + Assets (.zip)",
            category: "Archivo" as const,
            action: ctx.onExportMarkdown,
          },
        ]
      : []),
    {
      id: "format-h1",
      title: "Título 1",
      category: "Inicio",
      action: () => insertarTitulo(1, ctx.editorController),
    },
    {
      id: "format-h2",
      title: "Título 2",
      category: "Inicio",
      action: () => insertarTitulo(2, ctx.editorController),
    },
    {
      id: "format-h3",
      title: "Título 3",
      category: "Inicio",
      action: () => insertarTitulo(3, ctx.editorController),
    },
    {
      id: "format-h4",
      title: "Título 4",
      category: "Inicio",
      action: () => insertarTitulo(4, ctx.editorController),
    },
    {
      id: "format-h5",
      title: "Título 5",
      category: "Inicio",
      action: () => insertarTitulo(5, ctx.editorController),
    },
    {
      id: "format-bold",
      title: "Negrita",
      category: "Inicio",
      shortcut: "Ctrl+B",
      action: () => aplicarNegrita(ctx.editorController),
    },
    {
      id: "format-italic",
      title: "Cursiva",
      category: "Inicio",
      shortcut: "Ctrl+I",
      action: () => aplicarCursiva(ctx.editorController),
    },
    {
      id: "format-code",
      title: "Código en línea",
      category: "Inicio",
      action: () => insertarCodigo(ctx.editorController),
    },
    {
      id: "format-quote",
      title: "Cita",
      category: "Inicio",
      action: () => insertarCita(ctx.editorController),
    },
    {
      id: "format-list",
      title: "Lista",
      category: "Inicio",
      action: () => insertarLista(ctx.editorController),
    },
    {
      id: "format-rule",
      title: "Separador",
      category: "Inicio",
      action: () => insertarSeparador(ctx.editorController),
    },
    {
      id: "insert-formula",
      title: "Insertar Fórmula Matemática",
      category: "Insertar",
      shortcut: "Ctrl+Shift+M",
      action: ctx.onOpenFormulaModal,
    },
    {
      id: "insert-matrix",
      title: "Insertar Matriz",
      category: "Insertar",
      action: () => insertarMatriz(ctx.editorController),
    },
    {
      id: "insert-table",
      title: "Insertar Tabla Markdown",
      category: "Insertar",
      action: () => insertarTablaMarkdown(ctx.editorController),
    },
    {
      id: "insert-image-local",
      title: "Insertar Imagen Local Autocontenida",
      category: "Insertar",
      action: ctx.onPickLocalImage,
    },
    {
      id: "insert-image-modal",
      title: "Insertar Imagen con Pie y Ancho",
      category: "Insertar",
      action: ctx.onOpenImageDialog,
    },
    {
      id: "insert-chart",
      title: "Insertar Gráfica o Superficie (Biblioteca)",
      category: "Insertar",
      action: ctx.onOpenGraphModal,
    },
    {
      id: "insert-slider",
      title: "Insertar Parámetro Interactivo (Slider)",
      category: "Insertar",
      action: () => insertarParametro(ctx.editorController),
    },
    {
      id: "insert-scientific-table",
      title: "Insertar Tabla Científica Exportable",
      category: "Datos",
      action: () => insertarTablaDatos(ctx.editorController),
    },
    {
      id: "data-vectorfield",
      title: "Insertar Campo Vectorial 2D",
      category: "Datos",
      action: () => insertarCampoVectorialDesdeDatos(ctx.editorController),
    },
    {
      id: "data-riemann",
      title: "Abrir Estudio de Sumas de Riemann",
      category: "Datos",
      action: () => ejecutarHerramientaRiemann(ctx.onOpenLesson),
    },
    {
      id: "mode-editor",
      title: "Modo Solo Editor",
      category: "Vista",
      action: () => ctx.onSetViewMode("editor"),
    },
    {
      id: "mode-split",
      title: "Vista Dividida (Editor + Lector)",
      category: "Vista",
      action: () => ctx.onSetViewMode("split"),
    },
    {
      id: "mode-reader",
      title: "Modo Solo Lector",
      category: "Vista",
      action: () => ctx.onSetViewMode("reader"),
    },
    {
      id: "panel-outline",
      title: "Alternar Panel: Estructura del documento",
      category: "Vista",
      action: () => ctx.onTogglePanel("outline"),
    },
    {
      id: "panel-variables",
      title: "Alternar Panel: Variables",
      category: "Vista",
      action: () => ctx.onTogglePanel("variables"),
    },
    {
      id: "panel-inspector",
      title: "Alternar Panel: Inspector",
      category: "Vista",
      action: () => ctx.onTogglePanel("inspector"),
    },
    {
      id: "theme-toggle",
      title: "Alternar Tema Claro / Oscuro",
      category: "Vista",
      action: ctx.onToggleTheme,
    },
    {
      id: "load-lesson-1",
      title: "Cargar Lección: Área entre Curvas & Riemann",
      category: "Lecciones",
      action: () =>
        ctx.onOpenLesson(
          SAMPLE_LESSONS.riemann.filename,
          SAMPLE_LESSONS.riemann.content,
          "riemann",
        ),
    },
    {
      id: "load-lesson-2",
      title: "Cargar Lección: Sólidos de Revolución (3π)",
      category: "Lecciones",
      action: () =>
        ctx.onOpenLesson(
          SAMPLE_LESSONS.revolution.filename,
          SAMPLE_LESSONS.revolution.content,
          "revolution",
        ),
    },
    {
      id: "load-lesson-3",
      title: "Cargar Lección: Superficie 3D y Oscilador Armónico",
      category: "Lecciones",
      action: () =>
        ctx.onOpenLesson(
          SAMPLE_LESSONS.surface.filename,
          SAMPLE_LESSONS.surface.content,
          "surface",
        ),
    },
    {
      id: "load-lesson-4",
      title: "Cargar Lección: Cinemática Espacial & Marco Frenet (TNB)",
      category: "Lecciones",
      action: () =>
        ctx.onOpenLesson(
          SAMPLE_LESSONS.vector_calculus.filename,
          SAMPLE_LESSONS.vector_calculus.content,
          "vector_calculus",
        ),
    },
    {
      id: "load-lesson-5",
      title: "Cargar Lección: Campos Vectoriales 2D & Teorema de Green",
      category: "Lecciones",
      action: () =>
        ctx.onOpenLesson(
          SAMPLE_LESSONS.vector_field.filename,
          SAMPLE_LESSONS.vector_field.content,
          "vector_field",
        ),
    },
  ];
}
