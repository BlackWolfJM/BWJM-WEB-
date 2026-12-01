import katex from "katex";
import { escapeHtml } from "../../modules/archivo/exportarHTML.js";

declare global {
  interface Window {
    katex?: {
      renderToString(
        tex: string,
        options?: { displayMode?: boolean; throwOnError?: boolean },
      ): string;
    };
  }
}

export function renderMathToString(tex: string, displayMode: boolean): string {
  const renderer =
    typeof window !== "undefined" && window.katex ? window.katex : katex;
  if (renderer) {
    try {
      return renderer.renderToString(tex, { displayMode, throwOnError: false });
    } catch (_err) {
      void _err;
    }
  }

  const cleaned = escapeHtml(
    tex
      .replace(/\\implies/g, " ⟹ ")
      .replace(/\\ge/g, " ≥ ")
      .replace(/\\le/g, " ≤ ")
      .replace(/\\approx/g, " ≈ ")
      .replace(/\\int_{([^}]+)}\^{([^}]+)}/g, "∫_{$1}^{$2} ")
      .replace(/\\frac{([^}]+)}{([^}]+)}/g, "($1 / $2)")
      .replace(/\\left\[/g, "[")
      .replace(/\\right\]_0\^1/g, "]_{0}^{1}")
      .replace(/\\left\(/g, "(")
      .replace(/\\right\)/g, ")")
      .replace(/\\cdot/g, " · ")
      .replace(/\\pi/g, "π")
      .replace(/\\alpha/g, "α")
      .replace(/\\omega/g, "ω")
      .replace(/\\,/g, " ")
      .replace(/\\;/g, " ")
      .replace(/\\/g, ""),
  );

  if (displayMode) {
    return `<div style="font-family: 'Cambria Math', KaTeX_Math, serif; font-size: 1.25rem; font-style: italic; color: #0284c7;">${cleaned}</div>`;
  }
  return `<span style="font-family: 'Cambria Math', KaTeX_Math, serif; font-style: italic; color: #0369a1; padding: 0 2px;">${cleaned}</span>`;
}
