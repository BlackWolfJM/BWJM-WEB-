(function () {
  const BWJM_PATH_RE = /\.(bwjm|jm)$/i;
  const STUDIO_PUBLIC_URL = "https://blackwolfjm.github.io/BWJM-WEB-/";
  const BRIDGE_URL = chrome.runtime.getURL("embed.html");
  const BRIDGE_ORIGIN = new URL(BRIDGE_URL).origin;

  let lastRenderedHref = "";
  let activeHiddenCodeEl = null;
  let activeEmbedFrame = null;
  let activeStatusBadge = null;
  let activeEngineMode = "auto"; // "auto" (siempre actualizado desde BWJM Web) | "local" (offline)
  let activePayload = null;
  let retryTimer = 0;

  function isBwjmPath(pathname) {
    try {
      return BWJM_PATH_RE.test(decodeURIComponent((pathname || "").split("?")[0] || ""));
    } catch {
      return BWJM_PATH_RE.test((pathname || "").split("?")[0] || "");
    }
  }

  function detectGithubTheme() {
    const docEl = document.documentElement;
    const mode = docEl.getAttribute("data-color-mode");
    if (mode === "dark") return "dark";
    if (mode === "light") return "light";
    if (mode === "auto") {
      return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    return "light";
  }

  function extractGithubBlobTextFromDom() {
    const textarea = document.querySelector(
      'textarea[data-testid="read-only-cursor-text-area"], textarea#read-only-cursor-text-area',
    );
    if (textarea && typeof textarea.value === "string" && textarea.value.trim().length > 0) {
      return textarea.value;
    }

    const scripts = document.querySelectorAll(
      'script[type="application/json"][data-target="react-app.embeddedData"]',
    );
    for (const script of scripts) {
      try {
        const parsed = JSON.parse(script.textContent || "{}");
        const rawLines = parsed?.payload?.blob?.rawLines;
        if (Array.isArray(rawLines) && rawLines.length > 0) {
          return rawLines.join("\n");
        }
      } catch {
        // Ignorar JSON no relacionado
      }
    }

    const legacyLines = document.querySelectorAll(".blob-code-inner");
    if (legacyLines.length > 0) {
      return Array.from(legacyLines)
        .map((el) => el.textContent || "")
        .join("\n");
    }

    return null;
  }

  function resolveRawUrl() {
    const rawButton = document.querySelector(
      'a[data-testid="raw-button"], a#raw-url',
    );
    if (rawButton && rawButton.href) {
      return rawButton.href;
    }
    if (/^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\//.test(window.location.href)) {
      return window.location.href.replace(
        /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\//,
        "https://raw.githubusercontent.com/$1/$2/",
      );
    }
    return null;
  }

  async function fetchGithubRawText() {
    const rawUrl = resolveRawUrl();
    if (!rawUrl) return null;
    try {
      const response = await fetch(rawUrl, { credentials: "same-origin" });
      if (!response.ok) return null;
      return await response.text();
    } catch {
      return null;
    }
  }

  function findGithubCodeContainer() {
    const textarea = document.querySelector(
      'textarea[data-testid="read-only-cursor-text-area"], textarea#read-only-cursor-text-area',
    );
    if (textarea) {
      const codeBox =
        textarea.closest(".react-code-view-wrapper") ||
        textarea.closest('[data-testid="code-view"]') ||
        textarea.closest("section") ||
        textarea.parentElement?.parentElement;
      if (codeBox && codeBox.parentElement) {
        return { host: codeBox.parentElement, codeElement: codeBox };
      }
    }

    const reactCodeLines = document.querySelector(".react-code-lines, .react-blob-print-hide");
    if (reactCodeLines) {
      const codeBox =
        reactCodeLines.closest(".react-code-view-wrapper") ||
        reactCodeLines.closest("section") ||
        reactCodeLines.parentElement;
      if (codeBox && codeBox.parentElement) {
        return { host: codeBox.parentElement, codeElement: codeBox };
      }
    }

    const legacyBlob = document.querySelector(".blob-wrapper, .Box-body");
    if (legacyBlob && legacyBlob.parentElement) {
      return { host: legacyBlob.parentElement, codeElement: legacyBlob };
    }

    const main = document.querySelector("main") || document.body;
    return { host: main, codeElement: null };
  }

  function cleanupGithubMount() {
    if (activeHiddenCodeEl) {
      activeHiddenCodeEl.style.display = "";
      activeHiddenCodeEl = null;
    }
    const existing = document.getElementById("bwjm-github-root");
    if (existing) existing.remove();
    activeEmbedFrame = null;
    activeStatusBadge = null;
    activePayload = null;
    lastRenderedHref = "";
  }

  function updateEngineBadge(engine) {
    if (!activeStatusBadge) return;
    if (engine === "remote") {
      activeStatusBadge.textContent = "🌐 Siempre actualizado (BWJM Web)";
      activeStatusBadge.style.background = "rgba(16, 185, 129, 0.14)";
      activeStatusBadge.style.color = "#059669";
      activeStatusBadge.style.borderColor = "rgba(16, 185, 129, 0.35)";
    } else if (engine === "local-fallback") {
      activeStatusBadge.textContent = "📦 Motor local (respaldo offline)";
      activeStatusBadge.style.background = "rgba(2, 132, 199, 0.14)";
      activeStatusBadge.style.color = "#0284c7";
      activeStatusBadge.style.borderColor = "rgba(2, 132, 199, 0.35)";
    } else {
      activeStatusBadge.textContent = "📦 Motor local";
      activeStatusBadge.style.background = "rgba(2, 132, 199, 0.14)";
      activeStatusBadge.style.color = "#0284c7";
      activeStatusBadge.style.borderColor = "rgba(2, 132, 199, 0.35)";
    }
  }

  function postPayloadToBridge() {
    if (!activeEmbedFrame || !activeEmbedFrame.contentWindow || !activePayload) return;
    activeEmbedFrame.contentWindow.postMessage(
      {
        type: "bwjm:init",
        source: activePayload.source,
        filename: activePayload.filename,
        theme: activePayload.theme,
        mode: activeEngineMode,
      },
      BRIDGE_ORIGIN,
    );
  }

  // Listener único global para mensajes del bridge iframe
  window.addEventListener("message", (event) => {
    if (event.origin !== BRIDGE_ORIGIN) return;
    const data = event.data;
    if (!data || typeof data !== "object") return;

    if (data.type === "bwjm:bridge-ready") {
      postPayloadToBridge();
    } else if (data.type === "bwjm:engine") {
      updateEngineBadge(data.engine);
    } else if (data.type === "bwjm:resize" && typeof data.height === "number") {
      if (activeEmbedFrame) {
        activeEmbedFrame.style.height = Math.max(420, Math.ceil(data.height)) + "px";
      }
    }
  });

  async function mountGithubInlineViewer(attempt = 0) {
    if (retryTimer) {
      clearTimeout(retryTimer);
      retryTimer = 0;
    }

    if (!isBwjmPath(window.location.pathname)) {
      cleanupGithubMount();
      return;
    }

    if (
      lastRenderedHref === window.location.href &&
      document.getElementById("bwjm-github-root")
    ) {
      return;
    }

    let rawText = extractGithubBlobTextFromDom();
    if (!rawText) {
      rawText = await fetchGithubRawText();
    }
    if (!rawText || rawText.trim().length === 0) {
      if (attempt < 5) {
        retryTimer = setTimeout(() => void mountGithubInlineViewer(attempt + 1), 350);
      }
      return;
    }

    const { host, codeElement } = findGithubCodeContainer();
    if (!host) return;

    cleanupGithubMount();
    lastRenderedHref = window.location.href;

    const theme = detectGithubTheme();
    const isDark = theme === "dark";
    const fileName = decodeURIComponent(
      window.location.pathname.split("/").pop() || "documento.bwjm",
    );

    const card = document.createElement("section");
    card.id = "bwjm-github-root";
    card.setAttribute("aria-label", "Visor interactivo BWJM");
    card.style.cssText = [
      "margin: 12px 0 16px;",
      "border-radius: 10px;",
      "overflow: hidden;",
      "border: 1px solid " + (isDark ? "#30363d" : "#d0d7de") + ";",
      "background: " + (isDark ? "#0d1117" : "#ffffff") + ";",
      "box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);",
      "font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;",
    ].join("");

    // Barra superior estilo GitHub (lectura primero)
    const bar = document.createElement("header");
    bar.style.cssText = [
      "display: flex;",
      "flex-wrap: wrap;",
      "align-items: center;",
      "justify-content: space-between;",
      "gap: 8px 12px;",
      "padding: 10px 14px;",
      "border-bottom: 1px solid " + (isDark ? "#30363d" : "#d0d7de") + ";",
      "background: " + (isDark ? "#161b22" : "#f6f8fa") + ";",
      "color: " + (isDark ? "#e6edf3" : "#1f2328") + ";",
      "font-size: 13px;",
    ].join("");

    const left = document.createElement("div");
    left.style.cssText = "display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;";

    const brand = document.createElement("strong");
    brand.textContent = "BWJM";
    brand.style.cssText =
      "display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;background:#0284c7;color:#ffffff;font-size:11px;letter-spacing:0.04em;";

    const title = document.createElement("span");
    title.textContent = fileName;
    title.style.cssText = "font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";

    const statusBadge = document.createElement("span");
    statusBadge.textContent = "⏳ Conectando con BWJM Web…";
    statusBadge.style.cssText =
      "display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600;border:1px solid rgba(100,116,139,0.3);background:rgba(100,116,139,0.12);color:" +
      (isDark ? "#94a3b8" : "#475569") +
      ";";
    activeStatusBadge = statusBadge;

    left.append(brand, title, statusBadge);

    const actions = document.createElement("div");
    actions.style.cssText = "display:flex;align-items:center;gap:6px;flex-wrap:wrap;";

    const btnStyle = [
      "cursor:pointer;",
      "border-radius:6px;",
      "padding:5px 10px;",
      "font-size:12px;",
      "font-weight:600;",
      "line-height:1.2;",
      "border:1px solid " + (isDark ? "#30363d" : "#d0d7de") + ";",
      "background:" + (isDark ? "#21262d" : "#ffffff") + ";",
      "color:" + (isDark ? "#e6edf3" : "#1f2328") + ";",
      "text-decoration:none;",
      "display:inline-flex;",
      "align-items:center;",
      "gap:5px;",
    ].join("");

    // Botón alternar Lectura vs Código fuente
    let showingSource = false;
    const toggleBtn = document.createElement("button");
    toggleBtn.type = "button";
    toggleBtn.textContent = "💻 Ver código";
    toggleBtn.title = "Alternar entre la vista de lectura interactiva y el código fuente";
    toggleBtn.style.cssText = btnStyle;

    // Botón cambiar motor (Siempre actualizado vs Local)
    const engineBtn = document.createElement("button");
    engineBtn.type = "button";
    engineBtn.textContent = activeEngineMode === "auto" ? "🔄 Motor: Auto" : "🔄 Motor: Local";
    engineBtn.title = "Auto usa la última versión en línea de BWJM Studio (con respaldo local offline)";
    engineBtn.style.cssText = btnStyle;
    engineBtn.addEventListener("click", () => {
      activeEngineMode = activeEngineMode === "auto" ? "local" : "auto";
      engineBtn.textContent = activeEngineMode === "auto" ? "🔄 Motor: Auto" : "🔄 Motor: Local";
      if (activeEmbedFrame && activeEmbedFrame.contentWindow) {
        activeEmbedFrame.contentWindow.postMessage(
          { type: "bwjm:switch-engine", mode: activeEngineMode },
          BRIDGE_ORIGIN,
        );
      }
    });

    // Enlace "Abrir en Studio"
    const rawUrl = resolveRawUrl();
    const studioLink = document.createElement("a");
    studioLink.href = rawUrl
      ? STUDIO_PUBLIC_URL + "?raw=" + encodeURIComponent(rawUrl)
      : STUDIO_PUBLIC_URL;
    studioLink.target = "_blank";
    studioLink.rel = "noopener noreferrer";
    studioLink.textContent = "✏️ Abrir en Studio";
    studioLink.style.cssText = btnStyle;

    actions.append(toggleBtn, engineBtn, studioLink);
    bar.append(left, actions);

    // Iframe aislado del visor interactivo
    const iframe = document.createElement("iframe");
    iframe.src = BRIDGE_URL;
    iframe.title = "Hoja científica interactiva BWJM: " + fileName;
    iframe.style.cssText =
      "display:block;width:100%;height:680px;min-height:420px;border:0;background:" +
      (isDark ? "#0d1117" : "#ffffff") +
      ";";
    activeEmbedFrame = iframe;

    card.append(bar, iframe);

    // Ocultar el código fuente de GitHub por defecto (mostrar solo lectura)
    if (codeElement && codeElement.parentElement === host) {
      host.insertBefore(card, codeElement);
      codeElement.style.display = "none";
      activeHiddenCodeEl = codeElement;

      toggleBtn.addEventListener("click", () => {
        showingSource = !showingSource;
        iframe.style.display = showingSource ? "none" : "block";
        codeElement.style.display = showingSource ? "" : "none";
        toggleBtn.textContent = showingSource ? "📖 Ver lectura interactiva" : "💻 Ver código";
      });
    } else {
      host.prepend(card);
      toggleBtn.style.display = "none";
    }

    activePayload = {
      source: rawText,
      filename: fileName,
      theme,
    };
  }

  function mountStandaloneViewer() {
    if (
      window.location.hostname === "raw.githubusercontent.com" &&
      !isBwjmPath(window.location.pathname)
    ) {
      return;
    }

    const pre = document.querySelector("pre");
    const rawText = pre
      ? pre.textContent
      : document.body
        ? document.body.innerText
        : "";
    if (!rawText || rawText.trim().length === 0) {
      return;
    }

    const fileName =
      window.location.pathname.split("/").pop() || "documento.bwjm";
    document.title = "BWJM • " + decodeURIComponent(fileName);

    const mainRoot = document.createElement("main");
    mainRoot.id = "mathmd-root";
    mainRoot.setAttribute("aria-live", "polite");
    document.body.replaceChildren(mainRoot);

    if (typeof window.renderBwjmDocument === "function") {
      window.renderBwjmDocument(rawText, window.location.href);
      return;
    }

    const targetOrigin =
      window.location.origin === "null" ? "*" : window.location.origin;
    window.postMessage(
      {
        type: "update",
        source: rawText,
        documentUri: window.location.href,
      },
      targetOrigin,
    );
  }

  function initBwjmViewer() {
    const host = window.location.hostname;
    if (host === "github.com" || host === "gist.github.com") {
      void mountGithubInlineViewer();
      document.addEventListener("turbo:load", () => {
        void mountGithubInlineViewer();
      });
      document.addEventListener("turbo:render", () => {
        void mountGithubInlineViewer();
      });
      window.addEventListener("popstate", () => {
        setTimeout(() => void mountGithubInlineViewer(), 150);
      });
      let observedHref = window.location.href;
      const observer = new MutationObserver(() => {
        if (window.location.href !== observedHref) {
          observedHref = window.location.href;
          setTimeout(() => void mountGithubInlineViewer(), 220);
        }
      });
      if (document.body) {
        observer.observe(document.body, { childList: true, subtree: true });
      }
      return;
    }

    mountStandaloneViewer();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initBwjmViewer);
  } else {
    initBwjmViewer();
  }
})();
