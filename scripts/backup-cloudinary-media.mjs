/**
 * Resguarda localmente todos los videos de Ejercicio y fotos de NotaClinica
 * almacenados en Cloudinary, generando un manifest.json completo para
 * restaurar o migrar a otro proveedor (Cloudflare R2 / UploadThing / etc.)
 * sin perder ninguna referencia en la base de datos.
 */
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { v2 as cloudinary } from "cloudinary";

const envPath = path.join(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf8");
  for (const line of envContent.split(/\r?\n/)) {
    const m = line.match(/^([^#=]+)=(.*)$/);
    if (m) {
      const key = m[1].trim();
      const val = m[2].trim().replace(/^["']|["']$/g, "");
      if (!process.env[key]) process.env[key] = val;
    }
  }
}

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

function slugify(str) {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function buildRawVideoUrl(url) {
  try {
    const parsed = new URL(url.trim());
    const m = parsed.pathname.match(/^\/([^/]+)\/video\/upload\/(?:.+?\/)?(v\d+\/.+)$/);
    if (m) {
      return `https://res.cloudinary.com/${m[1]}/video/upload/${m[2]}`;
    }
  } catch {}
  return url;
}

async function downloadWithFallback(primaryUrl, fallbackUrl, destPath) {
  let resp = await fetch(primaryUrl);
  let usedUrl = primaryUrl;

  if (!resp.ok && fallbackUrl && fallbackUrl !== primaryUrl) {
    resp = await fetch(fallbackUrl);
    usedUrl = fallbackUrl;
  }

  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} descargando ${usedUrl}`);
  }

  const buf = Buffer.from(await resp.arrayBuffer());
  if (buf.length < 512) {
    throw new Error(`Archivo descargado inválido (${buf.length} bytes) desde ${usedUrl}`);
  }
  fs.writeFileSync(destPath, buf);
  return { bytes: buf.length, usedUrl, contentType: resp.headers.get("content-type") || "" };
}

async function main() {
  const prisma = new PrismaClient();
  const backupRoot = path.join(process.cwd(), "backups_media");
  const videosDir = path.join(backupRoot, "videos");
  const notasDir = path.join(backupRoot, "notas");

  fs.mkdirSync(videosDir, { recursive: true });
  fs.mkdirSync(notasDir, { recursive: true });

  try {
    const ejercicios = await prisma.ejercicio.findMany({ orderBy: { createdAt: "asc" } });
    const notas = await prisma.notaClinica.findMany({ orderBy: { createdAt: "asc" } });

    const withVideo = ejercicios.filter((e) => e.videoUrl && e.videoUrl.trim() !== "");
    const withPhoto = notas.filter((n) => n.photoUrl && n.photoUrl.trim() !== "");

    console.log(`Resguardando ${withVideo.length} videos de ejercicios y ${withPhoto.length} imágenes de notas clínicas...`);

    const manifest = {
      exportedAt: new Date().toISOString(),
      cloudName: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
      ejercicios: [],
      notasClinicas: [],
    };

    let idx = 0;
    let downloadedVideos = 0;
    let totalVideoBytes = 0;
    const failed = [];
    const CONCURRENCY = 6;

    const resultsEjercicios = new Array(withVideo.length);

    async function videoWorker() {
      while (idx < withVideo.length) {
        const myIdx = idx++;
        const ej = withVideo[myIdx];
        const rawUrl = buildRawVideoUrl(ej.videoUrl);
        const extMatch = ej.videoUrl.match(/\.([a-zA-Z0-9]+)(?:\?.*)?$/);
        const ext = extMatch ? extMatch[1].toLowerCase() : "mp4";
        const fileName = `${slugify(ej.name || "ejercicio")}_${ej.id.slice(0, 8)}.${ext}`;
        const destPath = path.join(videosDir, fileName);

        try {
          let bytes;
          let usedUrl = ej.videoUrl;
          let contentType = "";

          if (fs.existsSync(destPath) && fs.statSync(destPath).size > 1024) {
            bytes = fs.statSync(destPath).size;
            contentType = "cached-local";
          } else {
            const res = await downloadWithFallback(ej.videoUrl, rawUrl, destPath);
            bytes = res.bytes;
            usedUrl = res.usedUrl;
            contentType = res.contentType;
          }

          downloadedVideos++;
          totalVideoBytes += bytes;
          resultsEjercicios[myIdx] = {
            ejercicioId: ej.id,
            name: ej.name,
            categories: ej.categories,
            dbVideoUrl: ej.videoUrl,
            downloadedFromUrl: usedUrl,
            localFile: `videos/${fileName}`,
            bytes,
            contentType,
          };

          if (downloadedVideos % 15 === 0 || downloadedVideos === withVideo.length) {
            console.log(`  Progreso videos: ${downloadedVideos}/${withVideo.length} (${(totalVideoBytes / 1024 / 1024).toFixed(2)} MB)`);
          }
        } catch (err) {
          console.error(`  [ERROR] Ejercicio "${ej.name}" (${ej.id}):`, err.message);
          failed.push({ type: "ejercicio", id: ej.id, name: ej.name, url: ej.videoUrl, error: err.message });
        }
      }
    }

    await Promise.all(Array.from({ length: CONCURRENCY }, videoWorker));
    manifest.ejercicios = resultsEjercicios.filter(Boolean);

    let totalPhotoBytes = 0;
    for (const nota of withPhoto) {
      const extMatch = nota.photoUrl.match(/\.([a-zA-Z0-9]+)(?:\?.*)?$/);
      const ext = extMatch ? extMatch[1].toLowerCase() : "jpg";
      const fileName = `${slugify(nota.title || "nota")}_${nota.id.slice(0, 8)}.${ext}`;
      const destPath = path.join(notasDir, fileName);

      try {
        const res = await downloadWithFallback(nota.photoUrl, null, destPath);
        totalPhotoBytes += res.bytes;
        manifest.notasClinicas.push({
          notaId: nota.id,
          pacienteId: nota.pacienteId,
          title: nota.title,
          dbPhotoUrl: nota.photoUrl,
          localFile: `notas/${fileName}`,
          bytes: res.bytes,
          contentType: res.contentType,
        });
      } catch (err) {
        console.error(`  [ERROR] Nota "${nota.title}" (${nota.id}):`, err.message);
        failed.push({ type: "nota", id: nota.id, title: nota.title, url: nota.photoUrl, error: err.message });
      }
    }

    manifest.summary = {
      videosExpected: withVideo.length,
      videosDownloaded: manifest.ejercicios.length,
      videosTotalMB: Number((totalVideoBytes / 1024 / 1024).toFixed(2)),
      notasExpected: withPhoto.length,
      notasDownloaded: manifest.notasClinicas.length,
      notasTotalMB: Number((totalPhotoBytes / 1024 / 1024).toFixed(2)),
      failedCount: failed.length,
      failed,
    };

    const manifestPath = path.join(backupRoot, "manifest.json");
    fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), "utf8");

    console.log("\n=== RESGUARDO COMPLETADO ===");
    console.log(`Carpeta: ${backupRoot}`);
    console.log(`Videos descargados: ${manifest.summary.videosDownloaded}/${manifest.summary.videosExpected} (${manifest.summary.videosTotalMB} MB)`);
    console.log(`Fotos descargadas:  ${manifest.summary.notasDownloaded}/${manifest.summary.notasExpected} (${manifest.summary.notasTotalMB} MB)`);
    console.log(`Errores:            ${manifest.summary.failedCount}`);
    if (failed.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Error fatal en backup:", err);
  process.exit(1);
});
