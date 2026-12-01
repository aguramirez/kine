"use client";

import { useEffect, useRef, useState } from "react";
import {
  buildCloudinaryH264Url,
  buildCloudinaryRawVideoUrl,
  getPlayableVideoUrl,
  getVideoThumbnailUrl,
} from "@/lib/cloudinary-video";

interface ExerciseVideoPlayerProps {
  videoUrl: string;
  className?: string;
  autoPlay?: boolean;
  controlsList?: string;
}

/**
 * Reproductor HTML5 optimizado para compatibilidad universal (MP4 H.264):
 * - Muestra poster JPG instantáneo mientras carga metadata.
 * - Si un video recién subido aún está procesándose en segundo plano (HTTP 423),
 *   reintenta automáticamente cada 3.5s hasta que esté disponible.
 * - Si un MP4 crudo falla por códec no soportado en el navegador (ej. HEVC en Opera),
 *   conmuta automáticamente a la variante H.264 de Cloudinary.
 */
export default function ExerciseVideoPlayer({
  videoUrl,
  className = "w-full h-full object-contain",
  autoPlay = false,
  controlsList,
}: ExerciseVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const initialSrc = getPlayableVideoUrl(videoUrl);
  const posterUrl = getVideoThumbnailUrl(videoUrl) || undefined;

  const [currentSrc, setCurrentSrc] = useState(initialSrc);
  const [retryCount, setRetryCount] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState(false);

  // Resetear estado cuando cambia el video seleccionado
  useEffect(() => {
    setCurrentSrc(getPlayableVideoUrl(videoUrl));
    setRetryCount(0);
    setStatusMessage(null);
    setFatalError(false);

    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, [videoUrl]);

  // Intentar autoPlay seguro sin romper si el navegador bloquea reproducción con audio
  useEffect(() => {
    if (!autoPlay || !videoRef.current || fatalError) return;
    const el = videoRef.current;
    const playPromise = el.play();
    if (playPromise !== undefined) {
      playPromise.catch(() => {
        // Si el navegador bloquea autoplay con sonido, reintentar muteado para no dejar pantalla quieta
        if (videoRef.current) {
          videoRef.current.muted = true;
          videoRef.current.play().catch(() => {});
        }
      });
    }
  }, [autoPlay, currentSrc, fatalError]);

  const handleVideoError = () => {
    if (retryTimerRef.current) clearTimeout(retryTimerRef.current);

    const h264Url = buildCloudinaryH264Url(videoUrl);
    const rawUrl = buildCloudinaryRawVideoUrl(videoUrl);
    const isUsingH264Transform = currentSrc.includes("vc_h264");

    // Caso 1: Estábamos usando un URL crudo y falló la decodificación (ej. hvc1 en Opera/Android)
    // -> Cambiar automáticamente a la versión H.264 de Cloudinary
    if (!isUsingH264Transform && h264Url && h264Url !== currentSrc) {
      setStatusMessage("Adaptando formato de video para tu dispositivo...");
      setCurrentSrc(h264Url);
      return;
    }

    // Caso 2: Estamos usando la versión H.264 (ej. video recién subido procesando eager_async -> HTTP 423)
    // -> Reintentar hasta 5 veces cada 3.5s
    if (isUsingH264Transform && h264Url && retryCount < 5) {
      const nextRetry = retryCount + 1;
      setRetryCount(nextRetry);
      setStatusMessage("Procesando video para todos los dispositivos, aguardá unos segundos...");
      retryTimerRef.current = setTimeout(() => {
        const sep = h264Url.includes("?") ? "&" : "?";
        setCurrentSrc(`${h264Url}${sep}r=${nextRetry}`);
      }, 3500);
      return;
    }

    // Caso 3: Último intento con el archivo original si fuera distinto
    if (isUsingH264Transform && rawUrl && !currentSrc.startsWith(rawUrl) && retryCount === 5) {
      setRetryCount(6);
      setStatusMessage(null);
      setCurrentSrc(rawUrl);
      return;
    }

    setStatusMessage(null);
    setFatalError(true);
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center">
      <video
        ref={videoRef}
        src={currentSrc}
        poster={posterUrl}
        controls
        playsInline
        preload="metadata"
        controlsList={controlsList}
        onLoadedData={() => {
          setStatusMessage(null);
          setFatalError(false);
        }}
        onError={handleVideoError}
        className={className}
      />

      {statusMessage && !fatalError && (
        <div className="absolute inset-0 bg-black/65 backdrop-blur-sm flex flex-col items-center justify-center gap-2.5 p-4 text-center z-10">
          <div className="w-7 h-7 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-semibold text-white max-w-xs">{statusMessage}</p>
        </div>
      )}

      {fatalError && (
        <div className="absolute inset-0 bg-slate-900/90 flex flex-col items-center justify-center gap-2 p-4 text-center z-10">
          <span className="material-symbols-outlined text-3xl text-amber-400">
            error_outline
          </span>
          <p className="text-xs font-semibold text-slate-200">
            No se pudo reproducir el video en este navegador.
          </p>
          <button
            type="button"
            onClick={() => {
              setFatalError(false);
              setRetryCount(0);
              setCurrentSrc(getPlayableVideoUrl(videoUrl));
            }}
            className="mt-1 px-3 py-1.5 bg-primary text-white text-xs font-bold rounded-lg hover:bg-primary/90 transition-colors"
          >
            Reintentar
          </button>
        </div>
      )}
    </div>
  );
}
