import type {
  ReportMetricItem,
  StructuredNodeReport,
  TrajectoryReadoutData,
} from "@mathmd/math";
import { escapeHtml } from "../../modules/archivo/exportarHTML.js";
import { renderMathToString } from "./mathFormatting.js";

function createMetricRow(item: ReportMetricItem): HTMLElement {
  const row = document.createElement("div");
  const dt = document.createElement("dt");
  dt.textContent = item.label;
  const dd = document.createElement("dd");
  if (item.isLatex) {
    const span = document.createElement("span");
    span.className = "bwjm-circle-math";
    span.innerHTML = renderMathToString(item.value, false);
    dd.appendChild(span);
  } else {
    dd.textContent = item.value;
  }
  row.append(dt, dd);
  return row;
}

export function renderStructuredReportToDom(
  container: HTMLElement,
  report: StructuredNodeReport,
  extraClassName?: string,
): void {
  const expanded = container.querySelector("details")?.open ?? false;
  container.replaceChildren();
  const baseClass = "bwjm-curve-readout bwjm-circle-report bwjm-calculus-report";
  container.className = extraClassName
    ? `${baseClass} ${extraClassName}`
    : baseClass;
  container.setAttribute("aria-label", report.ariaLabel);

  if (report.error) {
    container.classList.add("has-error");
    container.textContent = report.error;
    return;
  }
  container.classList.remove("has-error");

  const header = document.createElement("div");
  header.className = "bwjm-circle-report-header";
  const h3 = document.createElement("h3");
  h3.textContent = report.title;
  const badge = document.createElement("span");
  badge.className = "bwjm-circle-mode";
  badge.textContent = report.badge;
  header.append(h3, badge);
  container.appendChild(header);

  const mainEq = document.createElement("div");
  mainEq.className = "bwjm-circle-main-equation";
  const eyebrow = document.createElement("span");
  eyebrow.className = "bwjm-circle-eyebrow";
  eyebrow.textContent = report.eyebrow;
  const mathContainer = document.createElement("div");
  mathContainer.className = "bwjm-circle-main-equation-math";
  mathContainer.innerHTML = renderMathToString(report.mainEquationLatex, false);
  mainEq.append(eyebrow, mathContainer);
  container.appendChild(mainEq);

  if (report.highlights.length > 0) {
    const highlights = document.createElement("dl");
    highlights.className = "bwjm-circle-highlights";
    for (const item of report.highlights) {
      highlights.appendChild(createMetricRow(item));
    }
    container.appendChild(highlights);
  }

  if (report.sections.length > 0) {
    const detailsGrid = document.createElement("div");
    detailsGrid.className = "bwjm-circle-details";
    for (const section of report.sections) {
      const col = document.createElement("div");
      col.className = "bwjm-circle-section";
      const h4 = document.createElement("h4");
      h4.textContent = section.title;
      const dl = document.createElement("dl");
      dl.className = "bwjm-circle-detail-list";
      for (const item of section.items) {
        dl.appendChild(createMetricRow(item));
      }
      col.append(h4, dl);
      detailsGrid.appendChild(col);
    }
    container.appendChild(detailsGrid);
  }

  if (report.warnings && report.warnings.length > 0) {
    const warningsBox = document.createElement("div");
    warningsBox.className = "bwjm-calculus-warnings";
    for (const message of report.warnings) {
      const warning = document.createElement("p");
      warning.className = "bwjm-calculus-warning";
      warning.textContent = message;
      warningsBox.appendChild(warning);
    }
    container.appendChild(warningsBox);
  }

  if (report.showSteps && report.steps && report.steps.length > 0) {
    const details = document.createElement("details");
    details.className = "bwjm-vector-steps";
    details.open = expanded;
    const summary = document.createElement("summary");
    summary.textContent = `Ver procedimiento paso a paso (${report.steps.length} pasos)`;
    details.appendChild(summary);
    const list = document.createElement("ol");
    for (const step of report.steps) {
      const li = document.createElement("li");
      const title = document.createElement("strong");
      title.textContent = step.title;
      li.appendChild(title);
      const math = document.createElement("code");
      math.className = "bwjm-property-value";
      math.textContent = step.expression;
      li.appendChild(math);
      const note = document.createElement("p");
      note.textContent = step.explanation;
      li.appendChild(note);
      list.appendChild(li);
    }
    details.appendChild(list);
    container.appendChild(details);
  }
}

export function renderTrajectoryReadoutToDom(
  panel: HTMLElement,
  data: TrajectoryReadoutData,
): void {
  panel.innerHTML = `
    <div class="bwjm-trajectory-header">
      <strong>${escapeHtml(data.title)}</strong>
      <span>${escapeHtml(data.timeLabel)}</span>
    </div>
    <dl class="bwjm-trajectory-values">
      ${data.metrics
        .map(
          ([label, value]) =>
            `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`,
        )
        .join("")}
    </dl>
  `;
}
