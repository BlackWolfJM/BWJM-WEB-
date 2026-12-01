import React from "react";
import { IconFunction } from "../../../icons.js";

export { FormulaModal } from "../../../FormulaModal.js";

export interface FormulasActionProps {
  onOpenFormulaModal: () => void;
}

export const Formulas: React.FC<FormulasActionProps> = ({ onOpenFormulaModal }) => (
  <button
    type="button"
    className="bwjm-ribbon-action"
    title="Fórmula · Ctrl+Mayús+M"
    onClick={onOpenFormulaModal}
  >
    <IconFunction size={17} />
    <span>Fórmula</span>
  </button>
);
