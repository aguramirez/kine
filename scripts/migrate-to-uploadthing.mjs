/**
 * Migra de forma atómica e idempotente todos los videos de Ejercicio e imágenes de NotaClinica
 * resguardados en backups_media/ hacia UploadThing, verificando HTTP 200 de cada nueva URL
 * antes de actualizar PostgreSQL (Neon).
 *
 * Uso:
 *   node scripts/migrate-to-uploadthing.mjs --limit=1
 *   node scripts/migrate-to-uploadthing.mjs
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { UTApi, UTFile } from "uploadthing/server";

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

const args = process.argv.slice(2);
const limitArg = args.find((a) => a.startsWith("--limit="));
const LIMIT = limitArg ? parseInt(limitArg.split("=")[1], 10) : Infinity;
const CONCURRENCY = 5;

function isAlreadyUploadThing(url) {
  if (!url || typeof url !== "string") return false;
  return url.includes(".ufs.sh/f/") || url.includes("utfs.io/f/");
}

function getMimeType(filePath, fallback) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".mp4") return "video/mp4";
  if (ext === ".webm") return "video/webm";
  if (ext === ".mov") return "video/quicktime";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".png") return "image/png";
  if (ext === ".gif") return "image/gif";
  if (ext === ".webp") return "image/webp";
  return fallback || "application/octet-stream";
}

async function verifyPublicUrl(url) {
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const resp = await fetch(url, {
        method: "GET",
        headers: { Range: "bytes=0-1023" },
      });
      if (resp.status === 200 || resp.status === 206) {
        await resp.body?.cancel();
        return true;
      }
      await resp.body?.cancel();
    } catch {}
    await new Promise((r) => setTimeout(r, 800 * attempt));
  }
  return false;
}

async function main() {
  if (!process.env.UPLOADTHING_TOKEN) {
    throw new Error("Falta UPLOADTHING_TOKEN en .env");
  }

  const utapi = new UTApi({ token: process.env.UPLOADTHING_TOKEN });
  const prisma = new PrismaClient();

  const backupRoot = path.join(process.cwd(), "backups_media");
  const manifestPath = path.join(backupRoot, "manifest.json");
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`No existe ${manifestPath}. Ejecutá primero backup-cloudinary-media.mjs.`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const hashToUrlCache = new Map();
  const migrationLog = {
    migratedAt: new Date().toISOString(),
    ejercicios: [],
    notasClinicas: [],
    errors: [],
  };

  try {
    // 1. Obtener estado actual de DB para que el script sea 100% idempotente/reanudable
    const dbEjercicios = await prisma.ejercicio.findMany({
      select: { id: true, name: true, videoUrl: true },
    });
    const dbEjMap = new Map(dbEjercicios.map((e) => [e.id, e]));

    const pendingEjercicios = manifest.ejercicios.filter((item) => {
      const current = dbEjMap.get(item.ejercicioId);
      if (!current) return false;
      return !isAlreadyUploadThing(current.videoUrl);
    });

    const targetEjercicios = pendingEjercicios.slice(0, LIMIT);
    console.log(
      `Ejercicios en manifest: ${manifest.ejercicios.length} | Pendientes de migrar: ${pendingEjercicios.length} | Procesando ahora: ${targetEjercicios.length}`
    );

    let ejIdx = 0;
    let migratedVideos = 0;

    async function videoWorker() {
      while (ejIdx < targetEjercicios.length) {
        const myIdx = ejIdx++;
        const item = targetEjercicios[myIdx];
        const absFile = path.join(backupRoot, item.localFile);

        try {
          if (!fs.existsSync(absFile)) {
            throw new Error(`Archivo local no encontrado: ${absFile}`);
          }

          const buf = fs.readFileSync(absFile);
          const sha256 = crypto.createHash("sha256").update(buf).digest("hex");

          let ufsUrl = hashToUrlCache.get(sha256);
          let fileKey = null;

          if (!ufsUrl) {
            const fileName = path.basename(absFile);
            const mime = getMimeType(absFile, "video/mp4");
            const utFile = new UTFile([buf], fileName, { type: mime });

            const uploadRes = await utapi.uploadFiles(utFile);
            if (uploadRes.error || !uploadRes.data?.ufsUrl) {
              throw new Error(
                `UploadThing error: ${JSON.stringify(uploadRes.error || uploadRes)}`
              );
            }

            ufsUrl = uploadRes.data.ufsUrl;
            fileKey = uploadRes.data.key;

            const ok = await verifyPublicUrl(ufsUrl);
            if (!ok) {
              throw new Error(`La URL subida no respondió HTTP 200/206: ${ufsUrl}`);
            }

            hashToUrlCache.set(sha256, ufsUrl);
          }

          await prisma.ejercicio.update({
            where: { id: item.ejercicioId },
            data: { videoUrl: ufsUrl },
          });

          migratedVideos++;
          migrationLog.ejercicios.push({
            ejercicioId: item.ejercicioId,
            name: item.name,
            oldUrl: item.dbVideoUrl,
            newUrl: ufsUrl,
            key: fileKey,
            bytes: buf.length,
          });

          if (
            migratedVideos === 1 ||
            migratedVideos % 10 === 0 ||
            migratedVideos === targetEjercicios.length
          ) {
            console.log(
              `  Videos migrados: ${migratedVideos}/${targetEjercicios.length} — último: "${item.name}" -> ${ufsUrl}`
            );
          }
        } catch (err) {
          console.error(`  [ERROR] Ejercicio "${item.name}" (${item.ejercicioId}):`, err.message);
          migrationLog.errors.push({
            type: "ejercicio",
            id: item.ejercicioId,
            name: item.name,
            error: err.message,
          });
        }
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, Math.max(1, targetEjercicios.length)) }, videoWorker)
    );

    // 2. Migrar imágenes de Notas Clínicas (si no estamos en modo --limit de prueba)
    if (!limitArg) {
      const dbNotas = await prisma.notaClinica.findMany({
        select: { id: true, title: true, photoUrl: true },
      });
      const dbNotaMap = new Map(dbNotas.map((n) => [n.id, n]));

      const pendingNotas = manifest.notasClinicas.filter((item) => {
        const current = dbNotaMap.get(item.notaId);
        if (!current) return false;
        return !isAlreadyUploadThing(current.photoUrl);
      });

      console.log(`Notas clínicas pendientes de migrar: ${pendingNotas.length}`);

      for (const item of pendingNotas) {
        const absFile = path.join(backupRoot, item.localFile);
        try {
          const buf = fs.readFileSync(absFile);
          const fileName = path.basename(absFile);
          const mime = getMimeType(absFile, "image/jpeg");
          const utFile = new UTFile([buf], fileName, { type: mime });

          const uploadRes = await utapi.uploadFiles(utFile);
          if (uploadRes.error || !uploadRes.data?.ufsUrl) {
            throw new Error(`UploadThing error: ${JSON.stringify(uploadRes.error || uploadRes)}`);
          }

          const ufsUrl = uploadRes.data.ufsUrl;
          const ok = await verifyPublicUrl(ufsUrl);
          if (!ok) {
            throw new Error(`La imagen subida no respondió HTTP 200/206: ${ufsUrl}`);
          }

          await prisma.notaClinica.update({
            where: { id: item.notaId },
            data: { photoUrl: ufsUrl },
          });

          migrationLog.notasClinicas.push({
            notaId: item.notaId,
            title: item.title,
            oldUrl: item.dbPhotoUrl,
            newUrl: ufsUrl,
            key: uploadRes.data.key,
            bytes: buf.length,
          });
          console.log(`  Nota migrada: "${item.title}" -> ${ufsUrl}`);
        } catch (err) {
          console.error(`  [ERROR] Nota "${item.title}" (${item.notaId}):`, err.message);
          migrationLog.errors.push({
            type: "nota",
            id: item.notaId,
            title: item.title,
            error: err.message,
          });
        }
      }
    }

    const usage = await utapi.getUsageInfo();
    console.log("\n=== USO ACTUAL EN UPLOADTHING ===");
    console.log(
      `Archivos en App: ${usage.filesUploaded} | Espacio usado: ${(usage.appTotalBytes / 1024 / 1024).toFixed(2)} MB / ${(usage.limitBytes / 1024 / 1024).toFixed(0)} MB`
    );

    const outLogPath = path.join(backupRoot, "uploadthing_migration_result.json");
    fs.writeFileSync(outLogPath, JSON.stringify(migrationLog, null, 2), "utf8");

    console.log(
      `Resumen corrida -> Videos migrados: ${migrationLog.ejercicios.length} | Notas migradas: ${migrationLog.notasClinicas.length} | Errores: ${migrationLog.errors.length}`
    );
    if (migrationLog.errors.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("Error fatal en migración a UploadThing:", err);
  process.exit(1);
});
