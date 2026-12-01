/**
 * Utilidades para URLs de video y miniaturas en Cloudinary.
 *
 * Objetivos:
 * 1. Generar miniaturas JPG ultralivianas (~30-45 KB) en vez de montar <video> en listados.
 * 2. Asegurar reproducción universal en MP4 H.264 (avc1) 720p para cualquier navegador/celular.
 * 3. Extraer el public_id de forma segura para limpiezas sin afectar recursos activos.
 */

export const CLOUDINARY_H264_EAGER_TRANSFORM = "f_mp4,vc_h264,w_720,c_limit,q_auto";
export const CLOUDINARY_THUMB_TRANSFORM = "so_0,w_480,c_limit,f_jpg,q_auto";

interface ParsedCloudinaryVideo {
  cloudName: string;
  transforms: string | null;
  version: string | null;
  publicId: string;
  extension: string | null;
}

/**
 * Parsea una URL de video de Cloudinary:
 * Ej: https://res.cloudinary.com/dx5dycvxv/video/upload/v1781396557/kineapp_ejercicios/abc.mp4
 * Ej con transform: https://res.cloudinary.com/dx5dycvxv/video/upload/f_mp4,vc_h264,w_720,c_limit,q_auto/v1781396557/kineapp_ejercicios/abc.mp4
 */
export function parseCloudinaryVideoUrl(url: string | null | undefined): ParsedCloudinaryVideo | null {
  if (!url || typeof url !== "string") return null;
  const trimmed = url.trim();
  if (!trimmed.includes("res.cloudinary.com") || !trimmed.includes("/video/upload/")) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    // pathname: /<cloudName>/video/upload/[transforms/][v12345/]<publicId>.<ext>
    const match = parsed.pathname.match(/^\/([^/]+)\/video\/upload\/(.+)$/);
    if (!match) return null;

    const cloudName = match[1];
    const rest = match[2];

    // Buscar segmento de versión /v12345678/
    const versionMatch = rest.match(/^(?:(.+?)\/)?(v\d+)\/(.+)$/);
    let transforms: string | null = null;
    let version: string | null = null;
    let publicIdWithExt: string;

    if (versionMatch) {
      transforms = versionMatch[1] || null;
      version = versionMatch[2];
      publicIdWithExt = versionMatch[3];
    } else {
      // Sin versión explícita: distinguir si el primer segmento es transformación (contiene _ o ,)
      const segments = rest.split("/");
      if (segments.length > 1 && (segments[0].includes("_") || segments[0].includes(","))) {
        transforms = segments[0];
        publicIdWithExt = segments.slice(1).join("/");
      } else {
        publicIdWithExt = rest;
      }
    }

    const extMatch = publicIdWithExt.match(/^(.+)\.([a-zA-Z0-9]+)$/);
    const publicId = extMatch ? extMatch[1] : publicIdWithExt;
    const extension = extMatch ? extMatch[2].toLowerCase() : null;

    if (!publicId) return null;

    return {
      cloudName,
      transforms,
      version,
      publicId,
      extension,
    };
  } catch {
    return null;
  }
}

/**
 * Extrae el public_id de Cloudinary (ej. "kineapp_ejercicios/abc123") o null si no es de Cloudinary.
 */
export function extractCloudinaryPublicId(url: string | null | undefined): string | null {
  const parsed = parseCloudinaryVideoUrl(url);
  return parsed ? parsed.publicId : null;
}

/**
 * Genera la URL de una imagen miniatura JPG (~35 KB) a partir del primer fotograma del video.
 * Evita descargar decenas de megabytes de video en grillas y listados.
 */
export function getVideoThumbnailUrl(videoUrl: string | null | undefined): string | null {
  const parsed = parseCloudinaryVideoUrl(videoUrl);
  if (!parsed) return null;

  const versionPart = parsed.version ? `${parsed.version}/` : "";
  return `https://res.cloudinary.com/${parsed.cloudName}/video/upload/${CLOUDINARY_THUMB_TRANSFORM}/${versionPart}${parsed.publicId}.jpg`;
}

/**
 * Devuelve la URL de reproducción óptima en MP4 H.264:
 * - Si la URL ya incluye transformación vc_h264, la respeta tal cual.
 * - Si es un archivo con extensión no-MP4 (.mov, .webm, .mkv, .avi, etc.), fuerza la entrega H.264 MP4.
 * - Si es un .mp4 directo de Cloudinary (ya migrado con ffmpeg a H.264), lo sirve directo sin gastar transformaciones.
 */
export function getPlayableVideoUrl(videoUrl: string | null | undefined): string {
  if (!videoUrl) return "";
  const parsed = parseCloudinaryVideoUrl(videoUrl);
  if (!parsed) return videoUrl;

  // Si ya tiene transformación H.264 (como los nuevos videos subidos con eager), mantenerla
  if (parsed.transforms && parsed.transforms.includes("vc_h264")) {
    const versionPart = parsed.version ? `${parsed.version}/` : "";
    return `https://res.cloudinary.com/${parsed.cloudName}/video/upload/${parsed.transforms}/${versionPart}${parsed.publicId}.mp4`;
  }

  // Si subieron o pegaron un formato no-mp4 (.webm, .mov, etc.) sin transformación, forzar H.264
  if (parsed.extension && parsed.extension !== "mp4") {
    const versionPart = parsed.version ? `${parsed.version}/` : "";
    return `https://res.cloudinary.com/${parsed.cloudName}/video/upload/${CLOUDINARY_H264_EAGER_TRANSFORM}/${versionPart}${parsed.publicId}.mp4`;
  }

  return videoUrl;
}

/**
 * Construye explícitamente la URL con transformación H.264 720p (usada al subir nuevos videos
 * junto con eager_async=true, y como fallback automático si un MP4 crudo tuviera codec incompatible).
 */
export function buildCloudinaryH264Url(videoUrl: string | null | undefined): string | null {
  const parsed = parseCloudinaryVideoUrl(videoUrl);
  if (!parsed) return null;
  const versionPart = parsed.version ? `${parsed.version}/` : "";
  return `https://res.cloudinary.com/${parsed.cloudName}/video/upload/${CLOUDINARY_H264_EAGER_TRANSFORM}/${versionPart}${parsed.publicId}.mp4`;
}

/**
 * Construye la URL original sin transformaciones (útil como respaldo temporal mientras
 * Cloudinary termina de procesar eager_async en segundo plano recién subido el video).
 */
export function buildCloudinaryRawVideoUrl(videoUrl: string | null | undefined): string | null {
  const parsed = parseCloudinaryVideoUrl(videoUrl);
  if (!parsed) return null;
  const versionPart = parsed.version ? `${parsed.version}/` : "";
  const ext = parsed.extension || "mp4";
  return `https://res.cloudinary.com/${parsed.cloudName}/video/upload/${versionPart}${parsed.publicId}.${ext}`;
}
