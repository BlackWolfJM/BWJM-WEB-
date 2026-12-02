import { BwjmSheetController } from "./mountBwjmSheet.js";

export interface EmbedRenderMessage {
  type: "bwjm:render";
  source: string;
  filename?: string;
  theme?: "light" | "dark";
}

function isEmbedRenderMessage(value: unknown): value is EmbedRenderMessage {
  if (!value || typeof value !== "object") return false;
  const msg = value as Partial<EmbedRenderMessage>;
  return msg.type === "bwjm:render" && typeof msg.source === "string";
}

/**
 * Modo lector embebido (?embed=1) para incrustar la vista de lectura interactiva
 * (solo texto científico, KaTeX, gráficas 2D/3D y controles — sin editor ni código)
 * dentro de la extensión de Chrome en GitHub.com.
 */
export function mountEmbedReader(rootEl: HTMLElement): void {
  document.documentElement.classList.add("bwjm-embed-mode");
  document.documentElement.style.height = "auto";
  document.documentElement.style.minHeight = "0";
  document.body.style.margin = "0";
  document.body.style.padding = "0";
  document.body.style.height = "auto";
  document.body.style.minHeight = "0";
  document.body.style.overflow = "hidden";
  rootEl.style.height = "auto";
  rootEl.style.minHeight = "0";

  const wrapper = document.createElement("div");
  wrapper.className = "bwjm-embed-reader-root";
  wrapper.style.width = "100%";
  wrapper.style.height = "auto";
  wrapper.style.boxSizing = "border-box";
  wrapper.style.padding = "18px 22px 24px";
  wrapper.style.background = "var(--bg-app, #ffffff)";

  const statusBanner = document.createElement("div");
  statusBanner.className = "bwjm-embed-waiting";
  statusBanner.style.padding = "28px 16px";
  statusBanner.style.textAlign = "center";
  statusBanner.style.color = "var(--text-secondary, #64748b)";
  statusBanner.style.fontFamily = "system-ui, -apple-system, sans-serif";
  statusBanner.style.fontSize = "0.95rem";
  statusBanner.textContent = "Cargando hoja científica interactiva BWJM…";

  const sheetHost = document.createElement("div");
  sheetHost.className = "bwjm-scroll-container";
  sheetHost.style.maxWidth = "980px";
  sheetHost.style.margin = "0 auto";
  sheetHost.style.padding = "0";
  sheetHost.style.height = "auto";
  sheetHost.style.overflow = "visible";

  wrapper.append(statusBanner, sheetHost);
  rootEl.replaceChildren(wrapper);

  let currentSource = "";
  let currentFilename = "documento.bwjm";
  const controller = new BwjmSheetController(sheetHost);

  let rafId = 0;
  let debounceTimer = 0;
  let lastReportedHeight = 0;

  const measureAndNotify = () => {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => {
      rafId = 0;
      // Measure ONLY content wrapper height (never documentElement.scrollHeight, which causes iframe growth loops)
      const measured = Math.ceil(wrapper.getBoundingClientRect().height);
      const height = Math.max(240, measured);
      if (Math.abs(height - lastReportedHeight) >= 2) {
        lastReportedHeight = height;
        window.parent?.postMessage({ type: "bwjm:resize", height }, "*");
      }
    });
  };

  const notifyHeight = () => {
    if (debounceTimer) window.clearTimeout(debounceTimer);
    debounceTimer = window.setTimeout(() => {
      debounceTimer = 0;
      measureAndNotify();
    }, 50);
  };

  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(notifyHeight);
    ro.observe(wrapper);
  }

  const applyInteractiveUpdate = (updater: (previous: string) => string) => {
    const next = updater(currentSource);
    if (next === currentSource) return;
    currentSource = next;
    controller.render({
      markdown: currentSource,
      activeId: currentFilename,
      setMarkdown: applyInteractiveUpdate,
    });
    notifyHeight();
  };

  const renderSource = (msg: EmbedRenderMessage) => {
    statusBanner.style.display = "none";
    currentSource = msg.source;
    currentFilename = msg.filename || "documento.bwjm";
    if (msg.theme === "dark" || msg.theme === "light") {
      document.documentElement.dataset.theme = msg.theme;
      const bg = msg.theme === "dark" ? "#0d1117" : "#f6f8fa";
      document.documentElement.style.background = bg;
      document.body.style.background = bg;
      wrapper.style.background = bg;
    }
    controller.render({
      markdown: currentSource,
      activeId: currentFilename,
      setMarkdown: applyInteractiveUpdate,
    });
    notifyHeight();
    setTimeout(notifyHeight, 350);
    setTimeout(notifyHeight, 1000);
  };

  window.addEventListener("message", (event: MessageEvent<unknown>) => {
    if (isEmbedRenderMessage(event.data)) {
      renderSource(event.data);
    }
  });

  window.parent?.postMessage({ type: "bwjm:ready", engine: "bwjm-web" }, "*");
}
