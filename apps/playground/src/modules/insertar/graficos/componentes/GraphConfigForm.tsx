import React from "react";
import katex from "katex";
import { IntegrationGuide } from "../../../../IntegrationGuide.js";
import { ChartKindIcon } from "../../../../ChartKindIcon.js";
import { ConicComposer } from "../../../../ConicComposer.js";
import type { GraphFieldSpec, GraphModule } from "../GraphRegistry.js";

export interface GraphConfigFormProps {
  module: GraphModule<any>;
  config: Record<string, any>;
  onChange: (nextConfig: Record<string, any>) => void;
  onDirectInsert: (codeBlock: string) => void;
  onClose?: () => void;
}

export const GraphConfigForm: React.FC<GraphConfigFormProps> = ({
  module,
  config,
  onChange,
  onDirectInsert,
  onClose,
}) => {
  const fields: readonly GraphFieldSpec[] = module.getFields(config);
  const setField = (key: string, value: string) => {
    const next = module.updateField
      ? module.updateField(config, key, value)
      : { ...config, [key]: value };
    onChange(next);
  };

  if (fields.length === 1 && fields[0].kind === "conic-composer") {
    return (
      <ConicComposer
        onInsert={onDirectInsert}
        onClose={onClose ?? (() => {})}
      />
    );
  }

  return (
    <div className="bwjm-modal-grid">
      {fields.map((field, index) => {
        if (field.kind === "integration-guide") {
          return (
            <div key={index} style={{ gridColumn: "1 / -1" }}>
              <IntegrationGuide
                onSelectGreen={() => setField("mode", "green")}
              />
            </div>
          );
        }
        if (field.kind === "formula") {
          const formulaHtml = field.latex
            ? katex.renderToString(field.latex, {
                displayMode: false,
                throwOnError: false,
              })
            : null;
          return (
            <div
              key={index}
              className="bwjm-calculus-formula"
              title={field.text}
              style={{ gridColumn: "1 / -1" }}
              {...(formulaHtml
                ? { dangerouslySetInnerHTML: { __html: formulaHtml } }
                : { children: field.text })}
            />
          );
        }
        if (field.kind === "conic-composer") {
          return (
            <ConicComposer
              key={index}
              onInsert={onDirectInsert}
              onClose={onClose ?? (() => {})}
            />
          );
        }
        if (field.kind === "note") {
          return (
            <p
              key={index}
              style={{
                gridColumn: "1 / -1",
                color: "var(--text-secondary)",
                fontSize: "0.82rem",
              }}
            >
              {field.text}
            </p>
          );
        }
        if (field.kind === "presets") {
          const currentPreset = field.selectedValue ?? config[field.key];
          return (
            <fieldset key={index} className="bwjm-surface-presets full-width">
              <legend>{field.legend}</legend>
              <div className="bwjm-surface-choices">
                {field.presets.map(([iconId, label, equation]) => (
                  <button
                    key={`${iconId}-${label}-${equation}`}
                    type="button"
                    aria-pressed={currentPreset === equation}
                    onClick={() => setField(field.key, equation)}
                  >
                    <ChartKindIcon kind={iconId} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          );
        }
        if (field.kind === "color") {
          return (
            <label
              key={field.key}
              className="bwjm-modal-field bwjm-chart-color"
            >
              <span className="bwjm-modal-label">{field.label}</span>
              <input
                type="color"
                value={String(config[field.key] ?? "#0284c7")}
                onChange={(e) => setField(field.key, e.target.value)}
              />
            </label>
          );
        }
        if (field.kind === "checkbox") {
          return (
            <label
              key={field.key}
              className={
                "bwjm-modal-field bwjm-modal-checkbox" +
                (field.fullWidth ? " full-width" : "")
              }
            >
              <input
                type="checkbox"
                checked={config[field.key] === true}
                onChange={(e) => setField(field.key, String(e.target.checked))}
              />
              <span className="bwjm-modal-label">{field.label}</span>
            </label>
          );
        }
        if (field.kind === "select") {
          return (
            <label
              key={field.key}
              className={
                "bwjm-modal-field" + (field.fullWidth ? " full-width" : "")
              }
            >
              <span className="bwjm-modal-label">{field.label}</span>
              <select
                className="bwjm-modal-input"
                value={String(config[field.key] ?? "")}
                onChange={(e) => setField(field.key, e.target.value)}
              >
                {field.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
          );
        }
        if (field.kind === "range-pair") {
          return (
            <div
              key={`${field.minKey}-${field.maxKey}`}
              className={
                "bwjm-modal-field" + (field.fullWidth ? " full-width" : "")
              }
            >
              <label className="bwjm-modal-label">{field.label}</label>
              <div className="bwjm-modal-range-group bwjm-range-fields">
                <input
                  type="text"
                  className="bwjm-modal-input"
                  value={String(config[field.minKey] ?? "")}
                  aria-label={field.minAriaLabel ?? `${field.label}: mínimo`}
                  aria-describedby={field.ariaDescribedBy}
                  onChange={(e) => setField(field.minKey, e.target.value)}
                />
                <input
                  type="text"
                  className="bwjm-modal-input"
                  value={String(config[field.maxKey] ?? "")}
                  aria-label={field.maxAriaLabel ?? `${field.label}: máximo`}
                  aria-describedby={field.ariaDescribedBy}
                  onChange={(e) => setField(field.maxKey, e.target.value)}
                />
              </div>
            </div>
          );
        }
        return (
          <div
            key={field.key}
            className={
              "bwjm-modal-field" + (field.fullWidth ? " full-width" : "")
            }
          >
            <label className="bwjm-modal-label">{field.label}</label>
            <input
              type={field.kind}
              min={field.min}
              max={field.max}
              step={field.step}
              className="bwjm-modal-input"
              value={String(config[field.key] ?? "")}
              placeholder={field.placeholder}
              aria-label={field.ariaLabel ?? field.label}
              aria-describedby={field.ariaDescribedBy}
              onChange={(e) => setField(field.key, e.target.value)}
            />
          </div>
        );
      })}
    </div>
  );
};
