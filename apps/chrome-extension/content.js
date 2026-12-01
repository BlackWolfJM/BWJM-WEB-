(function () {
  const BWJM_PATH_RE = /\.(bwjm|jm)$/i;
  let lastRenderedPath = "";

  function isBwjmPath(pathname) {
    return BWJM_PATH_RE.test(decodeURIComponent(pathname.split("?")[0] || ""));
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

  async function fetchGithubRawText() {
    const rawButton = document.querySelector(
      'a[data-testid="raw-button"], a#raw-url',
    );
    const rawUrl =
      rawButton && rawButton.href
        ? rawButton.href
        : window.location.href.replace(
            /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\//,
            "https://raw.githubusercontent.com/$1/$2/",
          );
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
        textarea.closest('[data-testid="repos-file-tree-container"] ~ div') ||
        textarea.parentElement?.parentElement;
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

  async function mountGithubInlineViewer() {
    if (!isBwjmPath(window.location.pathname)) {
      const existing = document.getElementById("mathmd-root");
      if (existing && existing.dataset.bwjmMode === "github-embed") {
        existing.remove();
      }
      lastRenderedPath = "";
      return;
    }

    if (
      lastRenderedPath === window.location.pathname &&
      document.getElementById("mathmd-root")
    ) {
      return;
    }

    let rawText = extractGithubBlobTextFromDom();
    if (!rawText) {
      rawText = await fetchGithubRawText();
    }
    if (!rawText || rawText.trim().length === 0) {
      return;
    }

    lastRenderedPath = window.location.pathname;
    const { host, codeElement } = findGithubCodeContainer();

    const oldRoot = document.getElementById("mathmd-root");
    if (oldRoot) oldRoot.remove();

    const mainRoot = document.createElement("div");
    mainRoot.id = "mathmd-root";
    mainRoot.dataset.bwjmMode = "github-embed";
    mainRoot.setAttribute("aria-live", "polite");

    if (codeElement && codeElement.parentElement === host) {
      host.insertBefore(mainRoot, codeElement);
      codeElement.style.display = "none";
      window.addEventListener("bwjm-github-toggle-source", (event) => {
        const showSource = Boolean(event?.detail?.showSource);
        codeElement.style.display = showSource ? "" : "none";
      });
    } else {
      host.prepend(mainRoot);
    }

    if (typeof window.renderBwjmDocument === "function") {
      window.renderBwjmDocument(rawText, window.location.pathname);
    } else {
      window.postMessage(
        {
          type: "update",
          source: rawText,
          documentUri: window.location.pathname,
        },
        window.location.origin,
      );
    }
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

    function dispatchUpdate() {
      window.postMessage(
        {
          type: "update",
          source: rawText,
          documentUri: window.location.href,
        },
        targetOrigin,
      );
    }

    dispatchUpdate();
    setTimeout(dispatchUpdate, 100);
  }

  function initBwjmViewer() {
    const host = window.location.hostname;
    if (host === "github.com" || host === "gist.github.com") {
      void mountGithubInlineViewer();
      document.addEventListener("turbo:load", () => {
        void mountGithubInlineViewer();
      });
      window.addEventListener("popstate", () => {
        setTimeout(() => void mountGithubInlineViewer(), 150);
      });
      let observedHref = window.location.href;
      const observer = new MutationObserver(() => {
        if (window.location.href !== observedHref) {
          observedHref = window.location.href;
          setTimeout(() => void mountGithubInlineViewer(), 200);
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
