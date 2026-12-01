import type {
  CheckboxNode,
  DataTableNode,
  FunctionTableNode,
  MathMDDocument,
  SliderNode,
} from "@mathmd/ast";
import type { MathMDCore } from "@mathmd/core";
import { serializeScientificTable } from "@mathmd/math";

export type TableDataNode =
  | DataTableNode
  | (FunctionTableNode & {
      rows: Array<Array<string | number | boolean | null>>;
    });

export function renderTableBody(
  tbody: HTMLTableSectionElement,
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null>>,
  precision = 6,
): void {
  tbody.replaceChildren();
  rows.forEach((values) => {
    const tr = document.createElement("tr");
    values.forEach((value) => {
      const td = document.createElement("td");
      const display =
        typeof value === "number" ? Number(value.toFixed(precision)) : value;
      td.textContent = display === null ? "—" : String(display);
      if (typeof value === "number") td.className = "numeric";
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  });
}

export function renderStatisticsPanel(
  report: HTMLElement,
  data: {
    error?: string;
    summary?: Record<string, unknown>;
    regression?: Record<string, unknown>;
  } | null,
): void {
  report.replaceChildren();
  if (data?.error) {
    report.textContent = data.error;
    return;
  }
  if (!data?.summary) {
    report.textContent = "No hay muestras numéricas válidas.";
    return;
  }
  const metrics = { ...data.summary, ...(data.regression ?? {}) };
  Object.entries(metrics).forEach(([key, value]) => {
    const item = document.createElement("div");
    item.className = "bwjm-statistic";
    const label = document.createElement("span");
    label.textContent = key;
    const figure = document.createElement("strong");
    figure.textContent =
      typeof value === "number"
        ? String(Number(value.toPrecision(8)))
        : String(value);
    item.append(label, figure);
    report.appendChild(item);
  });
}

export function mountTableCard(
  cardBody: HTMLElement,
  nodeId: string,
  tableNode: TableDataNode,
  getCore: () => MathMDCore | null,
): void {
  const tableWrapper = document.createElement("div");
  tableWrapper.className = "bwjm-table-scroll";
  const table = document.createElement("table");
  table.className = "bwjm-scientific-table";
  if (tableNode.caption) {
    const caption = document.createElement("caption");
    caption.textContent = tableNode.caption;
    table.appendChild(caption);
  }
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  tableNode.columns.forEach((name, col) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = name;
    if (tableNode.units?.[col]) {
      const unit = document.createElement("small");
      unit.textContent = " [" + tableNode.units[col] + "]";
      th.appendChild(unit);
    }
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);
  const tbody = document.createElement("tbody");
  renderTableBody(tbody, tableNode.rows, tableNode.precision);
  table.appendChild(tbody);
  tableWrapper.appendChild(table);

  const toolbar = document.createElement("div");
  toolbar.className = "bwjm-table-actions";
  (["csv", "tsv", "json"] as const).forEach((format) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = "↓ " + format.toUpperCase();
    button.setAttribute("aria-label", "Exportar tabla a " + format.toUpperCase());
    button.addEventListener("click", () => {
      const live = (getCore()?.getNodeData(nodeId) as TableDataNode) ?? tableNode;
      const data = serializeScientificTable(live.columns, live.rows, format);
      const contentType = format === "json" ? "application/json" : "text/plain";
      const blob = new Blob([data], { type: contentType + ";charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = (tableNode.id || "tabla") + "." + format;
      anchor.click();
      URL.revokeObjectURL(url);
    });
    toolbar.appendChild(button);
  });

  const copy = document.createElement("button");
  copy.type = "button";
  copy.textContent = "Copiar TSV";
  copy.addEventListener("click", () => {
    const live = (getCore()?.getNodeData(nodeId) as TableDataNode) ?? tableNode;
    const data = serializeScientificTable(live.columns, live.rows, "tsv");
    void navigator.clipboard?.writeText(data);
  });
  toolbar.appendChild(copy);
  cardBody.appendChild(toolbar);
  cardBody.appendChild(tableWrapper);
}

export function mountSliderCard(
  cardBody: HTMLElement,
  sliderNode: SliderNode,
  doc: MathMDDocument,
  activeTimers: Map<string, number>,
  getCore: () => MathMDCore | null,
  onVariableChange: (name: string, value: number) => void,
): void {
  const row = document.createElement("div");
  row.className = "bwjm-slider-row";

  const playBtn = document.createElement("button");
  playBtn.className = "bwjm-play-btn";
  playBtn.title = "Animar barrido cinemático";
  playBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>`;

  let isPlaying = false;
  playBtn.onclick = () => {
    if (isPlaying) {
      const timerId = activeTimers.get(sliderNode.name);
      if (timerId) {
        window.clearInterval(timerId);
        activeTimers.delete(sliderNode.name);
      }
      isPlaying = false;
      playBtn.classList.remove("playing");
      playBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"/></svg>`;
    } else {
      isPlaying = true;
      playBtn.classList.add("playing");
      playBtn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`;

      const timerId = window.setInterval(() => {
        const currentVal =
          getCore()?.getVariables()[sliderNode.name] ?? sliderNode.default;
        let nextVal = currentVal + sliderNode.step;
        if (nextVal > sliderNode.max) {
          nextVal = sliderNode.min;
        }
        rangeInput.value = nextVal.toFixed(2);
        valBadge.textContent = nextVal.toFixed(2);
        onVariableChange(sliderNode.name, nextVal);
      }, 40);

      activeTimers.set(sliderNode.name, timerId);
    }
  };

  const label = document.createElement("label");
  label.htmlFor = "slider-" + sliderNode.id;
  label.textContent = sliderNode.label ?? sliderNode.name;

  const rangeInput = document.createElement("input");
  rangeInput.type = "range";
  rangeInput.id = label.htmlFor;
  rangeInput.min = String(sliderNode.min);
  rangeInput.max = String(sliderNode.max);
  rangeInput.step = String(sliderNode.step);
  rangeInput.value = String(sliderNode.default);
  rangeInput.className = "bwjm-range-input";

  const valBadge = document.createElement("span");
  valBadge.className = "bwjm-slider-val";
  valBadge.textContent = Number(sliderNode.default).toFixed(2);

  rangeInput.oninput = (e) => {
    const val = parseFloat((e.target as HTMLInputElement).value);
    valBadge.textContent = val.toFixed(2);
    onVariableChange(sliderNode.name, val);
  };

  const isRiemannParameter = doc.children.some(
    (graph) =>
      graph.type === "calculusviz" &&
      graph.mode === "riemann" &&
      (graph.partitions === sliderNode.name || graph.upperBound === sliderNode.name),
  );
  if (!isRiemannParameter) row.appendChild(playBtn);
  row.append(label, rangeInput, valBadge);
  cardBody.appendChild(row);
}

export function mountCheckboxCard(
  cardBody: HTMLElement,
  chkNode: CheckboxNode,
  onVariableChange: (name: string, value: number) => void,
): void {
  const label = document.createElement("label");
  label.style.display = "flex";
  label.style.alignItems = "center";
  label.style.gap = "0.75rem";
  label.style.cursor = "pointer";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = Boolean(chkNode.default);
  checkbox.style.width = "18px";
  checkbox.style.height = "18px";

  checkbox.onchange = (e) => {
    const checked = (e.target as HTMLInputElement).checked;
    onVariableChange(chkNode.name, checked ? 1 : 0);
  };

  const textSpan = document.createElement("span");
  textSpan.style.fontWeight = "600";
  textSpan.textContent = chkNode.label || chkNode.name;

  label.append(checkbox, textSpan);
  cardBody.appendChild(label);
}
