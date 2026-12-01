import React from "react";
import { IconSliders } from "../../../icons.js";
import {
  applyControllerInsertion,
  type EditorTextController,
} from "../../inicio/herramientasTexto.js";

export interface SliderConfig {
  name: string;
  min: string | number;
  max: string | number;
  step: string | number;
  defaultValue: string | number;
}

export const DEFAULT_SLIDER_CONFIG: SliderConfig = {
  name: "a",
  min: "0.1",
  max: "5",
  step: "0.1",
  defaultValue: "1",
};

export function serializarParametroSlider(
  config: SliderConfig = DEFAULT_SLIDER_CONFIG,
): string {
  const fence = String.fromCharCode(96).repeat(3);
  return [
    fence + "slider",
    `name: ${config.name.trim() || "a"}`,
    `min: ${config.min}`,
    `max: ${config.max}`,
    `step: ${config.step}`,
    `default: ${config.defaultValue}`,
    fence,
  ].join("\n");
}

export function insertarParametro(
  controller?: EditorTextController,
  config: SliderConfig = DEFAULT_SLIDER_CONFIG,
): string {
  return applyControllerInsertion(
    controller,
    `\n${serializarParametroSlider(config)}\n`,
    "",
  );
}

export interface ParametrosActionProps {
  editorController: EditorTextController;
}

export const Parametros: React.FC<ParametrosActionProps> = ({
  editorController,
}) => (
  <button
    type="button"
    className="bwjm-ribbon-action"
    title="Insertar parámetro interactivo"
    onClick={() => insertarParametro(editorController)}
  >
    <IconSliders size={17} />
    <span>Parámetro</span>
  </button>
);
