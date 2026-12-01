"use client";

import { useState } from "react";
import { getVideoThumbnailUrl } from "@/lib/cloudinary-video";

interface VideoThumbnailProps {
  videoUrl: string | null | undefined;
  alt: string;
  imgClassName?: string;
  playButtonSize?: "sm" | "md";
  fallbackIconClassName?: string;
}

/**
 * Renderiza una miniatura JPG liviana (~35 KB) con lazy-loading nativo
 * en lugar de montar elementos <video> en grillas y listados.
 */
export default function VideoThumbnail({
  videoUrl,
  alt,
  imgClassName = "w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity",
  playButtonSize = "md",
  fallbackIconClassName = "text-4xl text-slate-300 dark:text-slate-600",
}: VideoThumbnailProps) {
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  if (!videoUrl) {
    return (
      <span className={`material-symbols-outlined ${fallbackIconClassName}`}>
        fitness_center
      </span>
    );
  }

  const thumbUrl = getVideoThumbnailUrl(videoUrl);
  const hasFailed = failedUrls[videoUrl];

  const badgeClasses =
    playButtonSize === "sm"
      ? "w-6 h-6 text-[14px]"
      : "w-8 h-8 text-sm";

  return (
    <>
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
    </>
  );
}
