import React from "react";
import { IconImage } from "../../../icons.js";
import { MAX_LOCAL_IMAGE_BYTES, portableImageMarkdown, validateLocalRaster } from "../../../localImages.js";
import type { DocumentInsertSnapshot, DocumentInsertStatus } from "../../../workspaceDocuments.js";

export { ImageModal, type ImageInsertion } from "../../../ImageModal.js";

/**
 * Valida la firma binaria y la decodificación en navegador antes de incrustar una imagen local.
 */
export async function readLocalImageData(file: File): Promise<string> {
  if (file.size > MAX_LOCAL_IMAGE_BYTES) {
    throw new Error("La imagen supera 3 MiB. Comprímela antes de insertarla.");
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = validateLocalRaster(bytes, file.name, file.type);
  const blob = new Blob([bytes], { type: mime });
  try {
    if (typeof window.createImageBitmap === "function") {
      const bitmap = await window.createImageBitmap(blob);
      bitmap.close();
    } else {
      await new Promise<void>((resolve, reject) => {
        const url = URL.createObjectURL(blob);
        const image = new Image();
        image.onload = () => {
          URL.revokeObjectURL(url);
          resolve();
        };
        image.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error("La imagen está corrupta o no se puede decodificar."));
        };
        image.src = url;
      });
    }
  } catch {
    throw new Error("La imagen está corrupta o no se puede decodificar.");
  }
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("La lectura de la imagen no produjo datos."));
    reader.onerror = () => reject(new Error("No se pudo leer la imagen seleccionada."));
    reader.onabort = () => reject(new Error("La lectura de la imagen fue cancelada."));
    reader.readAsDataURL(blob);
  });
}

export async function procesarInsercionImagenLocal(
  file: File,
  target: DocumentInsertSnapshot,
  insertAtDocumentSnapshot: (target: DocumentInsertSnapshot, markup: string) => DocumentInsertStatus,
): Promise<string> {
  const dataUrl = await readLocalImageData(file);
  const markup = portableImageMarkdown(file.name, dataUrl);
  const status = insertAtDocumentSnapshot(target, markup);
  if (status === "inserted") {
    return "Imagen integrada en el documento original. Guárdalo para conservarla sin el archivo de origen.";
  }
  if (status === "too-large") {
    return "El documento superaría el límite de 12 MiB. Reduce la imagen o utiliza un documento más pequeño.";
  }
  if (status === "edited") {
    return "El documento se editó durante la lectura. No se insertó la imagen y se conservaron todos los cambios; inténtalo de nuevo.";
  }
  return "La pestaña de destino se cerró o ya no admite la posición original. No se modificó ningún documento.";
}

export interface ImagenesActionProps {
  onPickImage: () => void;
}

export const Imagenes: React.FC<ImagenesActionProps> = ({ onPickImage }) => (
  <button
    type="button"
    className="bwjm-ribbon-action"
    title="Insertar imagen"
    onClick={onPickImage}
  >
    <IconImage size={17} />
    <span>Imagen</span>
  </button>
);
