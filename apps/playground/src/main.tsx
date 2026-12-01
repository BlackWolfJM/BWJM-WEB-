import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.js";
import { mountEmbedReader } from "./components/reader/EmbedReader.js";
import "./markdownReader.css";
import "./theme.css";
import "./styles/variables.css";
import "./styles/layout.css";
import "./styles/ribbon.css";
import "./styles/editor.css";
import "./styles/reader.css";

export { escapeHtml } from "./modules/archivo/exportarHTML.js";
export { App as BWJMStudio } from "./app/App.js";

const rootEl = document.getElementById("root");
if (rootEl) {
  const params = new URLSearchParams(window.location.search);
  if (params.get("embed") === "1") {
    mountEmbedReader(rootEl);
  } else {
    createRoot(rootEl).render(<App />);
  }
}
