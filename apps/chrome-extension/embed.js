(function () {
  const REMOTE_STUDIO_ORIGIN = "https://blackwolfjm.github.io";
  const REMOTE_EMBED_URL = REMOTE_STUDIO_ORIGIN + "/BWJM-WEB-/?embed=1";
  const LOCAL_EMBED_URL = chrome.runtime.getURL("viewer.html?embed=1");
  const REMOTE_TIMEOUT_MS = 4500;

  const frame = document.getElementById("bwjm-engine-frame");
  let activeEngine = "remote";
  let engineReady = false;
  let fallbackTimer = 0;
  let pendingDoc = null;

  function sendDocToEngine() {
    if (!engineReady || !pendingDoc || !frame || !frame.contentWindow) return;
    const targetOrigin =
      activeEngine === "remote" ? REMOTE_STUDIO_ORIGIN : window.location.origin;
    frame.contentWindow.postMessage(
      {
        type: "bwjm:render",
        source: pendingDoc.source,
        filename: pendingDoc.filename,
        theme: pendingDoc.theme,
      },
      targetOrigin,
    );
  }

  function loadEngine(mode) {
    if (fallbackTimer) {
      clearTimeout(fallbackTimer);
      fallbackTimer = 0;
    }
    engineReady = false;

    if (mode === "local" || !navigator.onLine) {
      activeEngine = "local";
      window.parent.postMessage({ type: "bwjm:engine", engine: "local" }, "*");
      frame.src = LOCAL_EMBED_URL;
      return;
    }

    activeEngine = "remote";
    frame.src = REMOTE_EMBED_URL;
    fallbackTimer = setTimeout(() => {
      if (!engineReady && activeEngine === "remote") {
        activeEngine = "local";
        window.parent.postMessage(
          { type: "bwjm:engine", engine: "local-fallback" },
          "*",
        );
        frame.src = LOCAL_EMBED_URL;
      }
    }, REMOTE_TIMEOUT_MS);
  }

  window.addEventListener("message", (event) => {
    const data = event.data;
    if (!data || typeof data !== "object") return;

    // Mensajes desde el content script en GitHub.com (parent)
    if (event.source === window.parent) {
      if (data.type === "bwjm:init" && typeof data.source === "string") {
        const theme = data.theme === "dark" ? "dark" : "light";
        const bg = theme === "dark" ? "#0d1117" : "#f6f8fa";
        document.documentElement.style.background = bg;
        document.body.style.background = bg;
        if (frame) frame.style.background = bg;
        pendingDoc = {
          source: data.source,
          filename: data.filename || "documento.bwjm",
          theme,
        };
        const desiredMode = data.mode === "local" ? "local" : "auto";
        if (!frame.src || (desiredMode === "local" && activeEngine !== "local") || (desiredMode === "auto" && activeEngine !== "remote")) {
          loadEngine(desiredMode);
        } else {
          sendDocToEngine();
        }
      } else if (data.type === "bwjm:switch-engine") {
        loadEngine(data.mode === "local" ? "local" : "auto");
      }
      return;
    }

    // Mensajes desde el motor activo (BWJM Web remoto o visor local)
    if (frame && event.source === frame.contentWindow) {
      if (data.type === "bwjm:ready") {
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = 0;
        }
        engineReady = true;
        window.parent.postMessage(
          {
            type: "bwjm:engine",
            engine: activeEngine === "remote" ? "remote" : "local",
          },
          "*",
        );
        sendDocToEngine();
      } else if (data.type === "bwjm:resize" && typeof data.height === "number") {
        window.parent.postMessage(
          { type: "bwjm:resize", height: data.height },
          "*",
        );
      }
    }
  });

  window.parent.postMessage({ type: "bwjm:bridge-ready" }, "*");
})();
