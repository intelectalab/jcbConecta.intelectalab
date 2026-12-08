/**
 * Tamaños máximos de archivos (E34). Son los mismos que valida el backend
 * (MediaService::MAX_KB_IMAGEN / MAX_KB_VIDEO y DocumentoService::MAX_KB_PDF).
 */
export const LIMITE_MB = { imagen: 5, pdf: 10, video: 100 }

/** Tipos que acepta el selector de archivos; deben coincidir con MediaService::reglasEvidencia(). */
export const ACEPTA_ARCHIVO = {
  evidencia: 'image/jpeg,image/png,image/webp,video/mp4,video/webm,application/pdf',
}

export const AYUDA_ARCHIVO = {
  imagen: `JPG, PNG o WebP de hasta ${LIMITE_MB.imagen} MB.`,
  video: `MP4 o WebM de hasta ${LIMITE_MB.video} MB.`,
  documento: `PDF de hasta ${LIMITE_MB.pdf} MB o imagen (JPG, PNG o WebP) de hasta ${LIMITE_MB.imagen} MB.`,
  evidencia: `Fotos (JPG, PNG o WebP) de hasta ${LIMITE_MB.imagen} MB, video (MP4 o WebM) de hasta ${LIMITE_MB.video} MB o el informe de control de calidad en PDF de hasta ${LIMITE_MB.pdf} MB.`,
}
