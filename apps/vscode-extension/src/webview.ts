import { BwjmSheetController } from "../../playground/src/components/reader/mountBwjmSheet.js";
import type { PreviewUpdate } from "./services.js";

interface VsCodeWebviewApi {
  postMessage(message: unknown): void;
}

declare function acquireVsCodeApi(): VsCodeWebviewApi;

declare global {
  interface Window {
    renderBwjmDocument?: (source: string, documentUri?: string) => void;
  }
}

const WOLF_SVG = `<svg viewBox="0 0 64 64" width="24" height="24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <rect width="64" height="64" rx="14" fill="#050811"/>
  <path d="M10 44 C18 36, 26 26, 36 20 L42 10 L46 20 L52 14 L50 26 L58 34 L48 38 C42 42, 34 48, 20 52 Z" stroke="#38bdf8" stroke-width="2.2" fill="rgba(14,165,233,0.14)"/>
  <circle cx="46" cy="27" r="2" fill="#e0f2fe"/>
  <text x="14" y="38" fill="#bae6fd" font-size="11" font-family="Georgia, serif" font-style="italic">∫∇f</text>
</svg>`;

let vsCodeApi: VsCodeWebviewApi | undefined;
if (typeof acquireVsCodeApi === "function") {
  try {
    vsCodeApi = acquireVsCodeApi();
  } catch {
    vsCodeApi = undefined;
  }
}

let sheetController: BwjmSheetController | null = null;
let sheetControllerHost: HTMLElement | null = null;
let sheetMount: HTMLDivElement | null = null;
let titleEl: HTMLElement | null = null;
let currentSource = "";
let currentUri = "documento.bwjm";
let currentTheme: "dark" | "light" = "dark";
const IS_EMBED_IFRAME = new URLSearchParams(window.location.search).get("embed") === "1";

function extractFilename(uri: string): string {
  const clean = decodeURIComponent(uri.split("?")[0] ?? uri);
  const parts = clean.split(/[/\\]/);
  return parts[parts.length - 1] || "documento.bwjm";
}

function downloadCurrentBwjm(): void {
  const filename = extractFilename(currentUri);
  const finalName = /\.(bwjm|jm|md)$/i.test(filename)
    ? filename
    : `${filename}.bwjm`;
  const blob = new Blob([currentSource], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = finalName;
  link.click();
  URL.revokeObjectURL(url);
}

function ensureViewerShell(rootEl: HTMLElement): HTMLDivElement {
  if (sheetMount && rootEl.contains(sheetMount)) {
    return sheetMount;
  }

  if (IS_EMBED_IFRAME) {
    document.documentElement.classList.add("bwjm-embed-mode");
    rootEl.replaceChildren();
    const bg = currentTheme === "dark" ? "#0d1117" : "#f6f8fa";
    document.documentElement.style.height = "auto";
    document.documentElement.style.minHeight = "0";
    document.documentElement.style.background = bg;
    document.body.style.margin = "0";
    document.body.style.padding = "0";
    document.body.style.height = "auto";
    document.body.style.minHeight = "0";
    document.body.style.overflow = "hidden";
    document.body.style.background = bg;
    rootEl.style.height = "auto";
    rootEl.style.minHeight = "0";

    const stage = document.createElement("div");
    stage.id = "bwjm-embed-stage";
    stage.style.width = "100%";
    stage.style.height = "auto";
    stage.style.boxSizing = "border-box";
    stage.style.padding = "18px 22px 24px";
    stage.style.background = bg;

    sheetMount = document.createElement("div");
    sheetMount.className = "bwjm-scroll-container";
    sheetMount.style.maxWidth = "980px";
    sheetMount.style.margin = "0 auto";
    sheetMount.style.height = "auto";
    sheetMount.style.overflow = "visible";
    stage.appendChild(sheetMount);
    rootEl.appendChild(stage);
    return sheetMount;
  }

  const isGithubEmbed = rootEl.dataset.bwjmMode === "github-embed";
  rootEl.replaceChildren();
  if (!isGithubEmbed) {
    document.body.classList.add("bwjm-standalone-body");
    document.body.classList.toggle("bwjm-viewer-light", currentTheme === "light");
  }

  const shell = document.createElement("div");
  shell.className = isGithubEmbed
    ? "bwjm-viewer-shell bwjm-github-shell"
    : "bwjm-viewer-shell";

  const toolbar = document.createElement("header");
  toolbar.className = "bwjm-viewer-toolbar";

  const brandGroup = document.createElement("div");
  brandGroup.className = "bwjm-viewer-brand";
  const logoSpan = document.createElement("span");
  logoSpan.className = "bwjm-viewer-logo";
  logoSpan.innerHTML = WOLF_SVG;
  const brandName = document.createElement("strong");
  brandName.className = "bwjm-viewer-brand-name";
  brandName.textContent = "BWJM";
  const fileBadge = document.createElement("span");
  fileBadge.className = "bwjm-viewer-filename";
  fileBadge.textContent = extractFilename(currentUri);
  titleEl = fileBadge;
  brandGroup.append(logoSpan, brandName, fileBadge);

  const actionsGroup = document.createElement("div");
  actionsGroup.className = "bwjm-viewer-actions";

  if (isGithubEmbed) {
    const toggleSourceBtn = document.createElement("button");
    toggleSourceBtn.type = "button";
    toggleSourceBtn.className = "bwjm-viewer-btn";
    toggleSourceBtn.textContent = "💻 Ver código fuente";
    toggleSourceBtn.title = "Alternar entre la hoja interactiva BWJM y el código fuente de GitHub";
    let showingSource = false;
    toggleSourceBtn.addEventListener("click", () => {
      showingSource = !showingSource;
      if (stage) {
        stage.style.display = showingSource ? "none" : "flex";
      }
      toggleSourceBtn.textContent = showingSource
        ? "✨ Ver hoja interactiva"
        : "💻 Ver código fuente";
      window.dispatchEvent(
        new CustomEvent("bwjm-github-toggle-source", {
          detail: { showSource: showingSource },
        }),
      );
    });
    actionsGroup.appendChild(toggleSourceBtn);
  }

  if (!vsCodeApi && !isGithubEmbed) {
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".bwjm,.jm,.md,text/plain,text/markdown";
    fileInput.style.display = "none";
    fileInput.addEventListener("change", () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          renderDocument({
            type: "update",
            source: reader.result,
            documentUri: file.name,
          });
        }
      };
      reader.readAsText(file, "utf-8");
    });

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "bwjm-viewer-btn";
    openBtn.textContent = "📂 Abrir .bwjm";
    openBtn.title = "Abrir un archivo .bwjm, .jm o .md desde este dispositivo";
    openBtn.addEventListener("click", () => fileInput.click());
    actionsGroup.append(fileInput, openBtn);
  }

  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "bwjm-viewer-btn";
  saveBtn.textContent = "💾 Guardar .bwjm";
  saveBtn.title = "Descargar el documento .bwjm con los ajustes actuales";
  saveBtn.addEventListener("click", downloadCurrentBwjm);
  actionsGroup.appendChild(saveBtn);

  if (!vsCodeApi) {
    const printBtn = document.createElement("button");
    printBtn.type = "button";
    printBtn.className = "bwjm-viewer-btn";
    printBtn.textContent = "🖨️ Imprimir / PDF";
    printBtn.title = "Imprimir o guardar la hoja científica como PDF";
    printBtn.addEventListener("click", () => window.print());
    actionsGroup.appendChild(printBtn);
  }

  if (!isGithubEmbed) {
    const themeBtn = document.createElement("button");
    themeBtn.type = "button";
    themeBtn.className = "bwjm-viewer-btn";
    themeBtn.textContent =
      currentTheme === "dark" ? "☀️ Fondo claro" : "🌙 Fondo oscuro";
    themeBtn.title =
      "Alternar el contraste del visor alrededor de la hoja científica";
    themeBtn.addEventListener("click", () => {
      currentTheme = currentTheme === "dark" ? "light" : "dark";
      document.body.classList.toggle(
        "bwjm-viewer-light",
        currentTheme === "light",
      );
      themeBtn.textContent =
        currentTheme === "dark" ? "☀️ Fondo claro" : "🌙 Fondo oscuro";
    });
    actionsGroup.appendChild(themeBtn);
  }

  toolbar.append(brandGroup, actionsGroup);

  const stage = document.createElement("div");
  stage.className = "bwjm-viewer-stage";

  sheetMount = document.createElement("div");
  sheetMount.className = "bwjm-scroll-container";
  stage.appendChild(sheetMount);

  shell.append(toolbar, stage);
  rootEl.appendChild(shell);

  if (!vsCodeApi) {
    window.addEventListener("dragover", (event) => {
      event.preventDefault();
    });
    window.addEventListener("drop", (event) => {
      event.preventDefault();
      const file = event.dataTransfer?.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          renderDocument({
            type: "update",
            source: reader.result,
            documentUri: file.name,
          });
        }
      };
      reader.readAsText(file, "utf-8");
    });
  }

  return sheetMount;
}

function renderDocument(message: PreviewUpdate): void {
  const currentRoot = document.getElementById("mathmd-root");
  if (!currentRoot) return;

  currentSource = message.source;
  currentUri = message.documentUri || "documento.bwjm";

  const mount = ensureViewerShell(currentRoot);
  if (titleEl) {
    titleEl.textContent = extractFilename(currentUri);
  }

  if (!sheetController || sheetControllerHost !== mount) {
    sheetController?.destroy();
    sheetController = new BwjmSheetController(mount);
    sheetControllerHost = mount;
  }

  let lastEmbedHeight = 0;
  const notifyEmbedResize = () => {
    if (!IS_EMBED_IFRAME) return;
    const stageEl = document.getElementById("bwjm-embed-stage");
    if (!stageEl) return;
    const height = Math.max(240, Math.ceil(stageEl.getBoundingClientRect().height));
    if (Math.abs(height - lastEmbedHeight) >= 2) {
      lastEmbedHeight = height;
      window.parent?.postMessage({ type: "bwjm:resize", height }, "*");
    }
  };

  const applyInteractiveUpdate = (updater: (previous: string) => string) => {
    const next = updater(currentSource);
    if (next === currentSource) return;
    currentSource = next;
    sheetController?.render({
      markdown: currentSource,
      activeId: currentUri,
      setMarkdown: applyInteractiveUpdate,
    });
    notifyEmbedResize();
    if (vsCodeApi) {
      vsCodeApi.postMessage({
        type: "editDocument",
        source: currentSource,
      });
    }
  };

  sheetController.render({
    markdown: currentSource,
    activeId: currentUri,
    setMarkdown: applyInteractiveUpdate,
  });
  notifyEmbedResize();
  if (IS_EMBED_IFRAME) {
    setTimeout(notifyEmbedResize, 350);
    setTimeout(notifyEmbedResize, 1000);
  }
}

function isPreviewUpdate(value: unknown): value is PreviewUpdate {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Partial<PreviewUpdate>;
  return (
    candidate.type === "update" &&
    typeof candidate.source === "string" &&
    typeof candidate.documentUri === "string"
  );
}

function isEmbedRenderMessage(
  value: unknown,
): value is { type: "bwjm:render"; source: string; filename?: string; theme?: "light" | "dark" } {
  if (typeof value !== "object" || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return candidate.type === "bwjm:render" && typeof candidate.source === "string";
}

window.renderBwjmDocument = (source: string, documentUri = "documento.bwjm") => {
  renderDocument({ type: "update", source, documentUri });
};

window.addEventListener("message", (event: MessageEvent<unknown>) => {
  if (isPreviewUpdate(event.data)) {
    renderDocument(event.data);
  } else if (isEmbedRenderMessage(event.data)) {
    if (event.data.theme === "dark" || event.data.theme === "light") {
      currentTheme = event.data.theme;
      document.documentElement.dataset.theme = currentTheme;
      const bg = currentTheme === "dark" ? "#0d1117" : "#f6f8fa";
      document.documentElement.style.background = bg;
      document.body.style.background = bg;
      const stageEl = document.getElementById("bwjm-embed-stage");
      if (stageEl) stageEl.style.background = bg;
    }
    renderDocument({
      type: "update",
      source: event.data.source,
      documentUri: event.data.filename || "documento.bwjm",
    });
  }
});

if (IS_EMBED_IFRAME) {
  let lastRoHeight = 0;
  let roDebounce = 0;
  let roRaf = 0;
  const sendCoalescedHeight = () => {
    if (roDebounce) window.clearTimeout(roDebounce);
    roDebounce = window.setTimeout(() => {
      roDebounce = 0;
      if (roRaf) cancelAnimationFrame(roRaf);
      roRaf = requestAnimationFrame(() => {
        roRaf = 0;
        const stageEl = document.getElementById("bwjm-embed-stage");
        if (!stageEl) return;
        const height = Math.max(240, Math.ceil(stageEl.getBoundingClientRect().height));
        if (Math.abs(height - lastRoHeight) >= 2) {
          lastRoHeight = height;
          window.parent?.postMessage({ type: "bwjm:resize", height }, "*");
        }
      });
    }, 50);
  };
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(sendCoalescedHeight);
    const rootEl = document.getElementById("mathmd-root");
    if (rootEl) ro.observe(rootEl);
  }
  window.parent?.postMessage({ type: "bwjm:ready", engine: "bwjm-local" }, "*");
}

if (vsCodeApi) {
  vsCodeApi.postMessage({ type: "ready" });
}
