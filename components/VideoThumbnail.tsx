"use client";

import { useEffect, useRef, useState } from "react";
import { getVideoThumbnailUrl } from "@/lib/cloudinary-video";

interface VideoThumbnailProps {
  videoUrl: string | null | undefined;
  alt: string;
  imgClassName?: string;
  playButtonSize?: "sm" | "md";
  fallbackIconClassName?: string;
}

function buildFirstFrameVideoSrc(url: string): string {
  if (url.includes("#")) return url;
  return `${url}#t=0.05`;
}

/**
 * Renderiza una miniatura liviana del primer fotograma con lazy-loading:
 * - Si existe URL de miniatura JPG (legacy), usa <img loading="lazy">.
 * - Para videos directos en UploadThing (*.ufs.sh / utfs.io con FastStart),
 *   monta <video preload="metadata" src="...#t=0.05"> únicamente cuando la tarjeta
 *   entra cerca del viewport (IntersectionObserver), descargando solo la cabecera + primer frame.
 */
export default function VideoThumbnail({
  videoUrl,
  alt,
  imgClassName = "w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity",
  playButtonSize = "md",
  fallbackIconClassName = "text-4xl text-slate-300 dark:text-slate-600",
}: VideoThumbnailProps) {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});
  const [loadedUrls, setLoadedUrls] = useState<Record<string, boolean>>({});
  const [isInView, setIsInView] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!videoUrl || isInView) return;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setIsInView(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [videoUrl, isInView]);

  if (!videoUrl) {
    return (
      <span className={`material-symbols-outlined ${fallbackIconClassName}`}>
        fitness_center
      </span>
    );
  }

  const thumbUrl = getVideoThumbnailUrl(videoUrl);
  const hasFailed = failedUrls[videoUrl];
  const isLoaded = loadedUrls[videoUrl];

  const badgeClasses =
    playButtonSize === "sm"
      ? "w-6 h-6 text-[14px]"
      : "w-8 h-8 text-sm";

  return (
    <div ref={containerRef} className="w-full h-full flex items-center justify-center relative">
      {thumbUrl && !hasFailed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={thumbUrl}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => setFailedUrls((prev) => ({ ...prev, [videoUrl]: true }))}
          className={imgClassName}
        />
      ) : !hasFailed && isInView ? (
        <>
          {!isLoaded && (
            <span className={`material-symbols-outlined ${fallbackIconClassName}`}>
              smart_display
            </span>
          )}
          <video
            src={buildFirstFrameVideoSrc(videoUrl)}
            muted
            playsInline
            preload="metadata"
            tabIndex={-1}
            aria-label={alt}
            onLoadedData={() => setLoadedUrls((prev) => ({ ...prev, [videoUrl]: true }))}
            onError={() => setFailedUrls((prev) => ({ ...prev, [videoUrl]: true }))}
            className={`${imgClassName} pointer-events-none ${
              isLoaded ? "opacity-100" : "opacity-0 absolute inset-0"
            }`}
          />
        </>
      ) : (
        <span className={`material-symbols-outlined ${fallbackIconClassName}`}>
          smart_display
        </span>
      )}
      <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
        <div
          className={`${badgeClasses} rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white`}
        >
          <span
            className={`material-symbols-outlined ${
              playButtonSize === "sm" ? "text-[14px]" : "text-sm"
            }`}
          >
            play_arrow
          </span>
        </div>
      </div>
    </div>
  );
}
