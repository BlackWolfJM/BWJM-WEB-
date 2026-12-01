import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, "../..");

function buildSelfContainedPreviewCss() {
  const katexCssPath = resolve(rootDir, "packages/katex/dist/katex.min.css");
  const katexFontsDir = resolve(rootDir, "packages/katex/dist/fonts");
  const themeCssPath = resolve(rootDir, "apps/playground/src/theme.css");
  const markdownCssPath = resolve(rootDir, "apps/playground/src/markdownReader.css");
  const readerCssPath = resolve(rootDir, "apps/playground/src/styles/reader.css");

  let katexCss = existsSync(katexCssPath) ? readFileSync(katexCssPath, "utf8") : "";
  if (katexCss && existsSync(katexFontsDir)) {
    katexCss = katexCss.replace(
      /url\(fonts\/([A-Za-z0-9_-]+\.woff2)\)\s*format\("woff2"\)(?:,url\(fonts\/[A-Za-z0-9_.-]+\)\s*format\("[a-zA-Z0-9-]+"\))*/g,
      (fullMatch, fontFile) => {
        const fontPath = resolve(katexFontsDir, fontFile);
        if (!existsSync(fontPath)) return fullMatch;
        const b64 = readFileSync(fontPath).toString("base64");
        return `url("data:font/woff2;base64,${b64}") format("woff2")`;
      },
    );
  }

  let themeCss = existsSync(themeCssPath) ? readFileSync(themeCssPath, "utf8") : "";
  // Evitar que los selectores globales * y body de theme.css alteren páginas anfitrionas como github.com
  themeCss = themeCss
    .replace(
      /\*\s*\{\s*box-sizing:\s*border-box;\s*margin:\s*0;\s*padding:\s*0;\s*\}/,
      ".bwjm-viewer-shell *, .bwjm-sheet * { box-sizing: border-box; }",
    )
    .replace(
      /body\s*\{\s*font-family:\s*var\(--font-sans\);[\s\S]*?-webkit-font-smoothing:\s*antialiased;\s*\}/,
      "body.bwjm-standalone-body { font-family: var(--font-sans); background-color: var(--bg-app); color: var(--text-main); }",
    );
  const markdownCss = existsSync(markdownCssPath)
    ? readFileSync(markdownCssPath, "utf8")
    : "";
  const readerCss = existsSync(readerCssPath) ? readFileSync(readerCssPath, "utf8") : "";

  const viewerShellCss = `
/* BWJM Multi-Platform Interactive Viewer Shell (Chrome, GitHub.com & VS Code) */
body.bwjm-standalone-body {
  margin: 0 !important;
  padding: 0 !important;
  overflow: auto !important;
  height: auto !important;
  min-height: 100vh;
  background: #0b1120 !important;
  color: #f8fafc;
  font-family: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}

body.bwjm-standalone-body.bwjm-viewer-light {
  background: #e2e8f0 !important;
  color: #0f172a;
}

body.bwjm-standalone-body #mathmd-root {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.bwjm-github-shell {
  min-height: 0 !important;
  border: 1px solid #30363d;
  border-radius: 10px;
  overflow: hidden;
  background: #0d1117;
  margin: 0.75rem 0 1.5rem;
}

.bwjm-github-shell .bwjm-viewer-toolbar {
  position: relative;
}

.bwjm-viewer-shell {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}

.bwjm-viewer-toolbar {
  position: sticky;
  top: 0;
  z-index: 100;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.6rem 1.25rem;
  background: rgba(11, 17, 32, 0.94);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid rgba(56, 189, 248, 0.22);
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.32);
}

body.bwjm-viewer-light .bwjm-viewer-toolbar {
  background: rgba(255, 255, 255, 0.95);
  border-bottom: 1px solid #cbd5e1;
  box-shadow: 0 2px 10px rgba(15, 23, 42, 0.08);
}

.bwjm-viewer-brand {
  display: flex;
  align-items: center;
  gap: 0.65rem;
  min-width: 0;
}

.bwjm-viewer-logo {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 7px;
  overflow: hidden;
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.35);
}

.bwjm-viewer-brand-name {
  font-size: 0.95rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: #f8fafc;
}

body.bwjm-viewer-light .bwjm-viewer-brand-name {
  color: #0f172a;
}

.bwjm-viewer-filename {
  padding: 0.2rem 0.65rem;
  border-radius: 999px;
  font-size: 0.8rem;
  font-weight: 600;
  color: #38bdf8;
  background: rgba(56, 189, 248, 0.12);
  border: 1px solid rgba(56, 189, 248, 0.28);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 420px;
}

body.bwjm-viewer-light .bwjm-viewer-filename {
  color: #0369a1;
  background: #e0f2fe;
  border-color: #7dd3fc;
}

.bwjm-viewer-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

.bwjm-viewer-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.38rem 0.78rem;
  border-radius: 7px;
  border: 1px solid rgba(148, 163, 184, 0.28);
  background: rgba(30, 41, 59, 0.85);
  color: #f1f5f9;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.15s ease;
}

.bwjm-viewer-btn:hover {
  background: rgba(56, 189, 248, 0.18);
  border-color: #38bdf8;
  color: #ffffff;
}

body.bwjm-viewer-light .bwjm-viewer-btn {
  background: #f8fafc;
  color: #0f172a;
  border-color: #cbd5e1;
}

body.bwjm-viewer-light .bwjm-viewer-btn:hover {
  background: #e0f2fe;
  border-color: #0284c7;
  color: #0369a1;
}

.bwjm-viewer-stage {
  flex: 1;
  display: flex;
  justify-content: center;
  padding: 2rem 1rem 3.5rem;
}

.bwjm-viewer-stage > .bwjm-scroll-container {
  width: 100%;
  max-width: 920px;
  overflow: visible !important;
  padding: 0 !important;
}

.bwjm-viewer-stage .bwjm-sheet {
  margin: 0 auto;
  width: 100%;
  max-width: 900px;
}

@media print {
  .bwjm-viewer-toolbar {
    display: none !important;
  }
  body, .bwjm-viewer-stage {
    background: #ffffff !important;
    padding: 0 !important;
  }
  .bwjm-sheet {
    box-shadow: none !important;
    border: none !important;
    max-width: 100% !important;
  }
}
`;

  const mediaDir = resolve(__dirname, "media");
  if (!existsSync(mediaDir)) {
    mkdirSync(mediaDir, { recursive: true });
  }
  writeFileSync(
    resolve(mediaDir, "preview.css"),
    `${katexCss}\n${themeCss}\n${markdownCss}\n${readerCss}\n${viewerShellCss}`,
    "utf8",
  );
}

buildSelfContainedPreviewCss();

await Promise.all([
  build({
    entryPoints: ["src/extension.ts"],
    outfile: "dist/extension.cjs",
    bundle: true,
    format: "cjs",
    platform: "node",
    target: "node18",
    external: ["vscode"],
    sourcemap: true,
    logLevel: "info",
  }),
  build({
    entryPoints: ["src/webview.ts"],
    outfile: "dist/webview.js",
    bundle: true,
    format: "iife",
    platform: "browser",
    target: "es2020",
    define: {
      "process.env.NODE_ENV": '"production"',
    },
    sourcemap: true,
    logLevel: "info",
  }),
]);
