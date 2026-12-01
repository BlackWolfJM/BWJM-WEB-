import { SAMPLE_LESSONS } from "../archivo/documentos.js";
import { applyControllerInsertion, type EditorTextController } from "../inicio/herramientasTexto.js";
import { campoVectorial2DModule } from "../insertar/graficos/tipos/CampoVectorial2D.js";
import { sumasRiemannModule } from "../insertar/graficos/tipos/SumasRiemann.js";

/**
 * Reutiliza la misma implementación de CampoVectorial2DModule registrada en Gráficos,
 * evitando duplicar la generación de bloques vectorfield2d entre pestañas.
 */
export function insertarCampoVectorialDesdeDatos(controller?: EditorTextController): string {
  const block = campoVectorial2DModule.serialize(campoVectorial2DModule.defaultConfig());
  return applyControllerInsertion(controller, `\n${block}\n`, "");
}

/**
 * Reutiliza la implementación de SumasRiemannModule para insertar un bloque de Riemann.
 */
export function insertarBloqueRiemannDesdeDatos(controller?: EditorTextController): string {
  const block = sumasRiemannModule.serialize(sumasRiemannModule.defaultConfig());
  return applyControllerInsertion(controller, `\n${block}\n`, "");
}

/**
 * Abre la lección interactiva de Riemann o inserta el estudio usando la misma fuente canónica.
 */
export function ejecutarHerramientaRiemann(
  openDocument: (filename: string, content: string, lessonKey: string | null) => void,
): void {
  openDocument(
    SAMPLE_LESSONS.riemann.filename,
    SAMPLE_LESSONS.riemann.content,
    "riemann",
  );
}
