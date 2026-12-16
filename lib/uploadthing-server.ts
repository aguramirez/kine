import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UTApi } from "uploadthing/server";

const f = createUploadthing();

export const utapi = new UTApi();

export const ourFileRouter = {
  ejercicioVideo: f({
    video: {
      maxFileSize: "64MB",
      maxFileCount: 1,
    },
  }).onUploadComplete(async ({ file }) => {
    return {
      ufsUrl: file.ufsUrl,
      key: file.key,
    };
  }),

  notaImagen: f({
    image: {
      maxFileSize: "16MB",
      maxFileCount: 1,
    },
  }).onUploadComplete(async ({ file }) => {
    return {
      ufsUrl: file.ufsUrl,
      key: file.key,
    };
  }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;

/**
 * Extrae el fileKey de una URL pública de UploadThing (*.ufs.sh/f/<key> o utfs.io/f/<key>).
 */
export function extractUploadThingKey(url: string | null | undefined): string | null {
  if (!url || typeof url !== "string") return null;
  try {
    const parsed = new URL(url.trim());
    if (
      !parsed.hostname.endsWith(".ufs.sh") &&
      parsed.hostname !== "utfs.io" &&
      parsed.hostname !== "uploadthing.com"
    ) {
      return null;
    }
    const match = parsed.pathname.match(/^\/f\/([^/?#]+)/);
    return match ? decodeURIComponent(match[1]) : null;
  } catch {
    return null;
  }
}
