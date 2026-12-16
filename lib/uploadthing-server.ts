import { createUploadthing, type FileRouter } from "uploadthing/next";
import { UTApi } from "uploadthing/server";

const f = createUploadthing();

/**
 * Limpia comillas simples/dobles o espacios accidentales en UPLOADTHING_TOKEN
 * (por ejemplo si en Vercel se pegó el valor rodeado de comillas '...' o "...").
 */
export function getCleanUploadThingToken(): string | undefined {
  const raw = process.env.UPLOADTHING_TOKEN;
  if (!raw) return undefined;
  return raw.trim().replace(/^['"]+|['"]+$/g, "").trim() || undefined;
}

export const utapi = new UTApi({
  token: getCleanUploadThingToken(),
});

export const ourFileRouter = {
  ejercicioVideo: f(
    {
      video: {
        maxFileSize: "64MB",
        maxFileCount: 1,
      },
    },
    { awaitServerData: false }
  ).onUploadComplete(async ({ file }) => {
    console.log("Video subido a UploadThing:", file.ufsUrl);
  }),

  notaImagen: f(
    {
      image: {
        maxFileSize: "16MB",
        maxFileCount: 1,
      },
    },
    { awaitServerData: false }
  ).onUploadComplete(async ({ file }) => {
    console.log("Imagen de nota subida a UploadThing:", file.ufsUrl);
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
