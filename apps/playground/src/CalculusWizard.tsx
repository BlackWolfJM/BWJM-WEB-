import React, { useState } from "react";
import { GraphConfigForm } from "./modules/insertar/graficos/componentes/GraphConfigForm.js";
import { areasIntegralesModule } from "./modules/insertar/graficos/tipos/AreasIntegrales.js";

/** Compatibility adapter; graph insertion uses the shared modal and its coefficient controls. */
export const CalculusWizard: React.FC<{
  onInsert: (block: string) => void;
}> = ({ onInsert }) => {
  const [config, setConfig] = useState(areasIntegralesModule.defaultConfig());
  const error = areasIntegralesModule.validateError(config);
  return (
    <section aria-label="Asistente de cálculo integral">
      <GraphConfigForm
        module={areasIntegralesModule}
        config={config}
        onChange={(next) => setConfig(next as typeof config)}
        onDirectInsert={onInsert}
      />
      {error && (
        <p className="bwjm-calculus-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={Boolean(error)}
        onClick={() =>
          onInsert("\n" + areasIntegralesModule.serialize(config) + "\n")
        }
      >
        Insertar
      </button>
    </section>
  );
};
