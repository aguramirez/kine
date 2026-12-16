/**
 * Optimización automática de videos e imágenes en el navegador antes de subir a UploadThing.
 *
 * Objetivo para videos:
 * - Convertir cualquier grabación móvil/desktop (.mov, .webm, .mp4 HEVC/AV1/VP9, 4K/1080p, 60fps)
 *   a MP4 universal H.264 (avc) + AAC, máx 720p (1280x720 o 720x1280), <= 30fps, ~1.4 Mbps,
 *   con cabecera FastStart (moov al inicio) usando aceleración por hardware (WebCodecs vía Mediabunny).
 * - Así cada video ocupa ~1.5 - 3 MB (en vez de 30 - 80 MB) y reproduce instantáneamente en todos los dispositivos.
 */

const MAX_SHORT_SIDE = 720;
const MAX_LONG_SIDE = 1280;
const ALREADY_COMPACT_MAX_BYTES = 3.5 * 1024 * 1024;
const TARGET_VIDEO_BITRATE = 1_400_000; // ~1.4 Mbps -> ~2.5 MB por clip de 15s en 720p
const TARGET_AUDIO_BITRATE = 96_000;

function toEven(n: number): number {
  return Math.max(2, Math.round(n / 2) * 2);
}

function computeTargetDimensions(displayWidth: number, displayHeight: number): {
  width: number;
  height: number;
} {
  if (!displayWidth || !displayHeight) {
    return { width: 1280, height: 720 };
  }

  const isLandscape = displayWidth >= displayHeight;
  const maxW = isLandscape ? MAX_LONG_SIDE : MAX_SHORT_SIDE;
  const maxH = isLandscape ? MAX_SHORT_SIDE : MAX_LONG_SIDE;

  const scale = Math.min(1, maxW / displayWidth, maxH / displayHeight);
  return {
    width: toEven(displayWidth * scale),
    height: toEven(displayHeight * scale),
  };
}

function replaceExtension(filename: string, newExt: string): string {
  const base = filename.replace(/\.[^/.]+$/, "") || "video";
  return `${base}.${newExt}`;
}

export async function optimizeVideoForUpload(
  file: File,
  onProgress?: (percent: number) => void
): Promise<File> {
  // Si el navegador no soporta WebCodecs VideoEncoder, subir archivo original como respaldo seguro
  if (typeof window === "undefined" || typeof VideoEncoder === "undefined") {
    return file;
  }

  let disposeInput: (() => void) | null = null;

  try {
    const {
      ALL_FORMATS,
      BlobSource,
      BufferTarget,
      Conversion,
      Input,
      Mp4OutputFormat,
      Output,
      Quality,
      canEncodeAudio,
      canEncodeVideo,
    } = await import("mediabunny");

    const input = new Input({
      formats: ALL_FORMATS,
      source: new BlobSource(file),
    });
    disposeInput = () => {
      try {
        (input as unknown as { dispose?: () => void }).dispose?.();
      } catch {}
    };

    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) {
      return file;
    }

    const videoCodec = await videoTrack.getCodec();
    const dispW = await videoTrack.getDisplayWidth();
    const dispH = await videoTrack.getDisplayHeight();
    const rotation = await videoTrack.getRotation();

    const isMp4Container =
      file.type === "video/mp4" || file.name.toLowerCase().endsWith(".mp4");
    const maxDim = Math.max(dispW, dispH);
    const minDim = Math.min(dispW, dispH);

    // Si ya es MP4 H.264 (avc), <= 720p, sin rotación pendiente y liviano (<= 3.5 MB), no hace falta recodificar
    if (
      isMp4Container &&
      videoCodec === "avc" &&
      maxDim <= MAX_LONG_SIDE &&
      minDim <= MAX_SHORT_SIDE &&
      rotation === 0 &&
      file.size <= ALREADY_COMPACT_MAX_BYTES
    ) {
      onProgress?.(100);
      return file;
    }

    const { width, height } = computeTargetDimensions(dispW, dispH);
    const targetVideoQuality = new Quality(TARGET_VIDEO_BITRATE);

    const supportsAvc = await canEncodeVideo("avc", {
      width,
      height,
      frameRate: 30,
      quality: targetVideoQuality,
    });

    if (!supportsAvc) {
      return file;
    }

    // Configurar audio compatible con MP4 (AAC o descartar si el navegador no soporta codificar AAC)
    const audioTrack = await input.getPrimaryAudioTrack();
    const audioCodec = audioTrack ? await audioTrack.getCodec() : null;
    const supportsAac = audioTrack ? await canEncodeAudio("aac") : false;

    const audioOptions = !audioTrack
      ? { discard: true }
      : supportsAac
      ? {
          codec: "aac" as const,
          quality: new Quality(TARGET_AUDIO_BITRATE),
          numberOfChannels: 2,
          sampleRate: 44100,
        }
      : audioCodec === "aac"
      ? undefined // Copiar stream AAC existente sin recodificar
      : { discard: true };

    const target = new BufferTarget();
    const output = new Output({
      format: new Mp4OutputFormat({ fastStart: "in-memory" }),
      target,
    });

    const conversion = await Conversion.init({
      input,
      output,
      tracks: "primary",
      showWarnings: false,
      video: {
        codec: "avc",
        width,
        height,
        fit: "contain",
        frameRate: 30,
        keyFrameInterval: 2,
        quality: targetVideoQuality,
        allowTransformationMetadata: false,
        forceTranscode: true,
      },
      audio: audioOptions,
    });

    if (!conversion.isValid) {
      return file;
    }

    conversion.onProgress = (p) => {
      onProgress?.(Math.min(99, Math.max(1, Math.round(p * 100))));
    };

    await conversion.execute();

    const buffer = target.buffer;
    if (!buffer || buffer.byteLength < 1024) {
      return file;
    }

    // Si el original ya era MP4 H.264 sin rotación y el recodificado resultó más grande, conservar el original
    if (
      isMp4Container &&
      videoCodec === "avc" &&
      rotation === 0 &&
      maxDim <= MAX_LONG_SIDE &&
      buffer.byteLength >= file.size
    ) {
      onProgress?.(100);
      return file;
    }

    onProgress?.(100);
    return new File([buffer], replaceExtension(file.name, "mp4"), {
      type: "video/mp4",
      lastModified: Date.now(),
    });
  } catch (err) {
    console.warn("No se pudo optimizar el video en navegador, subiendo archivo original:", err);
    return file;
  } finally {
    disposeInput?.();
  }
}

/**
 * Comprime imágenes pesadas de notas clínicas (> 600 KB, excepto GIF animados) a JPEG máx 1600px.
 */
export async function optimizeImageForUpload(file: File): Promise<File> {
  if (
    typeof window === "undefined" ||
    file.type === "image/gif" ||
    file.size <= 600 * 1024
  ) {
    return file;
  }

  return new Promise<File>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        const MAX_DIM = 1600;
        const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size >= file.size) {
              resolve(file);
              return;
            }
            resolve(
              new File([blob], replaceExtension(file.name, "jpg"), {
                type: "image/jpeg",
                lastModified: Date.now(),
              })
            );
          },
          "image/jpeg",
          0.82
        );
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}
