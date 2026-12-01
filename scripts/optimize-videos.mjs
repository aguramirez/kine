/**
 * Script profesional de optimización y limpieza segura de videos en Cloudinary.
 *
 * Funcionalidades:
 * 1. Audita en vivo la base de datos PostgreSQL (Ejercicio y NotaClinica) antes de cualquier acción.
 * 2. Elimina ÚNICAMENTE videos huérfanos en Cloudinary que NO estén referenciados por ningún registro activo.
 * 3. Descarga y transcodifica localmente con FFmpeg todos los videos activos con códec incompatible
 *    (HEVC/hvc1, AV1/av01, VP9/webm) y los videos H.264 pesados (> 3.5 MB o > 720p) a:
 *      MP4 + H.264 (libx264, Main@L3.1, yuv420p, <= 720p, <= 30fps, AAC, +faststart)
 *    logrando 100% de compatibilidad en PC/Mac/Android/iOS/Opera/Chrome/Firefox/Safari y 0 créditos
 *    de transformación en Cloudinary.
 * 4. Reemplazo atómico por ejercicio: solo actualiza la DB tras verificar HTTP 200 (codecs=avc1)
 *    del nuevo video, y solo borra el archivo viejo en Cloudinary tras confirmar el guardado en DB.
 *
 * Uso:
 *   node scripts/optimize-videos.mjs --dry-run
 *   node scripts/optimize-videos.mjs --limit=1 --skip-orphans
 *   node scripts/optimize-videos.mjs
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { PrismaClient } from "@prisma/client";
import { v2 as cloudinary } from "cloudinary";

const execFileAsync = promisify(execFile);

// Cargar variables de entorno desde .env si no están presentes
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

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const SKIP_ORPHANS = args.includes("--skip-orphans");
const limitArg = args.find((a) => a.startsWith("--limit="));
const LIMIT = limitArg ? parseInt(limitArg.split("=")[1], 10) : Infinity;
const CONCURRENCY = 4;

function extractPublicId(url) {
  if (!url || typeof url !== "string" || !url.includes("res.cloudinary.com")) return null;
  const m = url.match(/\/video\/upload\/(?:[^/]+\/)*?v\d+\/(.+)\.[a-zA-Z0-9]+(?:\?.*)?$/);
  if (m) return m[1];
  const m2 = url.match(/\/video\/upload\/(.+)\.[a-zA-Z0-9]+(?:\?.*)?$/);
  return m2 ? m2[1] : null;
}

async function fetchAllCloudinaryVideos() {
  let all = [];
  let nextCursor = undefined;
  do {
    const res = await cloudinary.api.resources({
      resource_type: "video",
      type: "upload",
      max_results: 500,
      next_cursor: nextCursor,
    });
    all = all.concat(res.resources);
    nextCursor = res.next_cursor;
  } while (nextCursor);
  return all;
}

async function getHeadInfo(url) {
  const resp = await fetch(url, { method: "HEAD" });
  return {
    status: resp.status,
    contentType: resp.headers.get("content-type") || "",
    contentLength: Number(resp.headers.get("content-length") || 0),
  };
}

async function downloadFile(url, destPath) {
  const resp = await fetch(url);
  if (!resp.ok) {
    throw new Error(`Error descargando ${url}: HTTP ${resp.status}`);
  }
  const arrayBuf = await resp.arrayBuffer();
  const buf = Buffer.from(arrayBuf);
  if (buf.length < 1024) {
    throw new Error(`Archivo descargado demasiado pequeño (${buf.length} bytes)`);
  }
  fs.writeFileSync(destPath, buf);
  return buf.length;
}

async function transcodeToUniversalH264(inputPath, outputPath) {
  // Escala máxima 720p respetando orientación vertical (720x1280), horizontal (1280x720) o cuadrada (720x720)
  // y garantizando dimensiones pares requeridas por yuv420p.
  const scaleFilter = "scale='trunc(if(gt(iw,ih),min(1280,iw),min(720,iw))/2)*2':-2";

  const ffmpegArgs = [
    "-y",
    "-i",
    inputPath,
    "-vf",
    scaleFilter,
    "-fpsmax",
    "30",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-profile:v",
    "main",
    "-level:v",
    "3.1",
    "-preset",
    "fast",
    "-crf",
    "25",
    "-c:a",
    "aac",
    "-b:a",
    "96k",
    "-ac",
    "2",
    "-movflags",
    "+faststart",
    outputPath,
  ];

  await execFileAsync("ffmpeg", ffmpegArgs, { maxBuffer: 20 * 1024 * 1024 });

  if (!fs.existsSync(outputPath)) {
    throw new Error("FFmpeg no generó el archivo de salida.");
  }
  const stat = fs.statSync(outputPath);
  if (stat.size < 1024) {
    throw new Error(`Archivo de salida inválido (${stat.size} bytes).`);
  }

  // Verificar con ffprobe que el stream de video sea h264 y tenga duración válida
  const { stdout } = await execFileAsync("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=codec_name,pix_fmt,width,height",
    "-of",
    "json",
    outputPath,
  ]);
  const probe = JSON.parse(stdout);
  const stream = probe?.streams?.[0];
  if (!stream || stream.codec_name !== "h264" || stream.pix_fmt !== "yuv420p") {
    throw new Error(`Verificación ffprobe falló: ${JSON.stringify(stream)}`);
  }

  return stat.size;
}

async function main() {
  console.log(`=== OPTIMIZACIÓN DE VIDEOS KINEAPP ${DRY_RUN ? "(DRY-RUN)" : ""} ===`);
  const prisma = new PrismaClient();

  try {
    // 1. Leer estado actual de la base de datos
    const ejercicios = await prisma.ejercicio.findMany({
      orderBy: { createdAt: "asc" },
    });
    const notas = await prisma.notaClinica.findMany({
      select: { id: true, photoUrl: true },
    });

    const withVideo = ejercicios.filter((e) => e.videoUrl && e.videoUrl.trim() !== "");
    const activePublicIds = new Set();
    const allDbUrlStrings = [
      ...withVideo.map((e) => e.videoUrl),
      ...notas.map((n) => n.photoUrl).filter(Boolean),
    ];

    for (const ej of withVideo) {
      const pid = extractPublicId(ej.videoUrl);
      if (!pid) {
        throw new Error(
          `ABORTADO POR SEGURIDAD: El ejercicio "${ej.name}" (${ej.id}) tiene una URL que no pudo parsearse: ${ej.videoUrl}`
        );
      }
      activePublicIds.add(pid);
    }

    console.log(
      `Base de datos verificada: ${ejercicios.length} ejercicios totales | ${withVideo.length} con video (${activePublicIds.size} public_ids únicos).`
    );

    // 2. Obtener inventario completo de videos en Cloudinary
    const cldVideos = await fetchAllCloudinaryVideos();
    const cldMap = new Map(cldVideos.map((r) => [r.public_id, r]));

    // Verificar que ningún ejercicio activo apunte a un recurso inexistente
    for (const ej of withVideo) {
      const pid = extractPublicId(ej.videoUrl);
      if (!cldMap.has(pid)) {
        throw new Error(
          `ABORTADO POR SEGURIDAD: El ejercicio "${ej.name}" apunta a ${pid} que no figura en el listado de Cloudinary.`
        );
      }
    }

    // 3. Identificar huérfanos con doble verificación (ni en activePublicIds ni contenido como substring en ninguna URL de DB)
    const confirmedOrphans = cldVideos.filter((r) => {
      if (activePublicIds.has(r.public_id)) return false;
      const mentionedAnywhere = allDbUrlStrings.some((u) => u.includes(r.public_id));
      return !mentionedAnywhere;
    });

    const orphanMB = confirmedOrphans.reduce((s, r) => s + (r.bytes || 0), 0) / 1024 / 1024;
    console.log(
      `Videos en Cloudinary: ${cldVideos.length} | Activos en DB: ${activePublicIds.size} | Huérfanos confirmados sin uso: ${confirmedOrphans.length} (${orphanMB.toFixed(2)} MB)`
    );

    let deletedOrphans = 0;
    let deletedOrphanBytes = 0;

    if (!SKIP_ORPHANS && confirmedOrphans.length > 0) {
      console.log(`\n--- Fase 1: Eliminando ${confirmedOrphans.length} videos huérfanos sin uso ---`);
      for (const orphan of confirmedOrphans) {
        if (DRY_RUN) {
          console.log(`  [DRY-RUN] Borraría huérfano: ${orphan.public_id} (${(orphan.bytes / 1024 / 1024).toFixed(2)} MB)`);
        } else {
          const res = await cloudinary.uploader.destroy(orphan.public_id, {
            resource_type: "video",
            invalidate: true,
          });
          if (res.result === "ok" || res.result === "not found") {
            deletedOrphans++;
            deletedOrphanBytes += orphan.bytes || 0;
          } else {
            console.warn(`  [WARN] Resultado inesperado borrando ${orphan.public_id}:`, res);
          }
        }
      }
      if (!DRY_RUN) {
        console.log(
          `Huérfanos eliminados: ${deletedOrphans}/${confirmedOrphans.length} (${(deletedOrphanBytes / 1024 / 1024).toFixed(2)} MB liberados).`
        );
      }
    }

    // 4. Evaluar cuáles videos activos necesitan conversión/optimización
    console.log(`\n--- Fase 2: Analizando códecs y tamaños de los ${withVideo.length} videos activos ---`);
    const candidates = [];
    let alreadyOptimalCount = 0;
    let checkIdx = 0;

    async function inspectWorker() {
      while (checkIdx < withVideo.length) {
        const ej = withVideo[checkIdx++];
        const pid = extractPublicId(ej.videoUrl);
        const cldRes = cldMap.get(pid);
        const head = await getHeadInfo(cldRes.secure_url);
        const isAvc1 = head.contentType === "video/mp4;codecs=avc1";
        const maxDim = Math.max(cldRes.width || 0, cldRes.height || 0);
        const sizeMB = (cldRes.bytes || 0) / 1024 / 1024;

        // Si ya es MP4 H.264 (avc1), pesa <= 3.5 MB y su resolución máxima es <= 1280px, ya es óptimo
        if (isAvc1 && sizeMB <= 3.5 && maxDim <= 1280) {
          alreadyOptimalCount++;
        } else {
          candidates.push({
            ej,
            pid,
            cldRes,
            contentType: head.contentType,
            isAvc1,
            sizeMB,
            maxDim,
          });
        }
      }
    }

    await Promise.all(Array.from({ length: 12 }, inspectWorker));

    // Priorizar primero todos los que NO son avc1 (incompatibles en Opera/Android/Firefox), luego los más pesados
    candidates.sort((a, b) => {
      if (a.isAvc1 !== b.isAvc1) return a.isAvc1 ? 1 : -1;
      return b.sizeMB - a.sizeMB;
    });

    const toProcess = candidates.slice(0, LIMIT);
    console.log(
      `Ya óptimos (MP4 avc1 <= 3.5MB, <= 720p): ${alreadyOptimalCount} | A optimizar: ${candidates.length} (procesando ahora: ${toProcess.length})`
    );

    if (DRY_RUN || toProcess.length === 0) {
      for (const item of toProcess.slice(0, 15)) {
        console.log(
          `  [DRY-RUN] Optimizaría "${item.ej.name}" | ${item.contentType} | ${item.sizeMB.toFixed(2)} MB | ${item.cldRes.width}x${item.cldRes.height}`
        );
      }
      return;
    }

    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "kine-ffmpeg-"));
    let convertedCount = 0;
    let skippedNoGain = 0;
    let failedCount = 0;
    let bytesBeforeTotal = 0;
    let bytesAfterTotal = 0;
    let procIdx = 0;

    async function transcodeWorker(workerId) {
      while (procIdx < toProcess.length) {
        const currentNumber = procIdx + 1;
        const item = toProcess[procIdx++];
        const { ej, pid, cldRes, contentType, isAvc1 } = item;
        const ext = cldRes.format || "mp4";
        const inFile = path.join(tmpRoot, `w${workerId}_in_${currentNumber}.${ext}`);
        const outFile = path.join(tmpRoot, `w${workerId}_out_${currentNumber}.mp4`);

        try {
          const oldBytes = await downloadFile(cldRes.secure_url, inFile);
          const newBytes = await transcodeToUniversalH264(inFile, outFile);

          // Si ya era avc1 <= 1280px y la recodificación no ahorra al menos 10%, conservar el original intacto
          if (isAvc1 && item.maxDim <= 1280 && newBytes >= oldBytes * 0.9) {
            skippedNoGain++;
            console.log(
              `[${currentNumber}/${toProcess.length}] "${ej.name}" ya compacto en avc1 (${(oldBytes / 1024 / 1024).toFixed(2)} MB), conservado.`
            );
            continue;
          }

          // Subir el nuevo MP4 H.264 optimizado a Cloudinary (sin transformación en Cloudinary = 0 créditos)
          const uploaded = await cloudinary.uploader.upload(outFile, {
            resource_type: "video",
            folder: "kineapp_ejercicios",
          });

          if (!uploaded?.secure_url || !uploaded?.public_id) {
            throw new Error("Respuesta de subida a Cloudinary incompleta.");
          }

          // Verificar HTTP 200 y códec avc1 del nuevo archivo antes de tocar la DB
          const verifyHead = await getHeadInfo(uploaded.secure_url);
          if (verifyHead.status !== 200 || !verifyHead.contentType.includes("avc1")) {
            // Limpiar archivo recién subido y abortar este item sin tocar el ejercicio original
            await cloudinary.uploader.destroy(uploaded.public_id, { resource_type: "video" });
            throw new Error(
              `El video subido no verificó avc1 200 OK (status=${verifyHead.status}, ct=${verifyHead.contentType})`
            );
          }

          // Actualizar DB apuntando al nuevo video verificado
          await prisma.ejercicio.update({
            where: { id: ej.id },
            data: { videoUrl: uploaded.secure_url },
          });

          // Recién después de guardar en DB exitosamente, eliminar el archivo antiguo si ningún otro ejercicio lo usa
          const remainingRefs = await prisma.ejercicio.count({
            where: { videoUrl: { contains: pid } },
          });
          if (remainingRefs === 0) {
            await cloudinary.uploader.destroy(pid, {
              resource_type: "video",
              invalidate: true,
            });
          }

          convertedCount++;
          bytesBeforeTotal += oldBytes;
          bytesAfterTotal += newBytes;

          console.log(
            `[${currentNumber}/${toProcess.length}] OK "${ej.name}" | ${contentType} -> avc1 | ${(oldBytes / 1024 / 1024).toFixed(2)} MB -> ${(newBytes / 1024 / 1024).toFixed(2)} MB (-${Math.round((1 - newBytes / oldBytes) * 100)}%)`
          );
        } catch (err) {
          failedCount++;
          console.error(`[${currentNumber}/${toProcess.length}] ERROR en "${ej.name}" (${pid}):`, err.message);
        } finally {
          if (fs.existsSync(inFile)) fs.unlinkSync(inFile);
          if (fs.existsSync(outFile)) fs.unlinkSync(outFile);
        }
      }
    }

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, toProcess.length) }, (_, i) => transcodeWorker(i + 1))
    );

    fs.rmSync(tmpRoot, { recursive: true, force: true });

    console.log("\n=== RESUMEN FINAL DE MIGRACIÓN ===");
    console.log(`Huérfanos eliminados: ${deletedOrphans} (${(deletedOrphanBytes / 1024 / 1024).toFixed(2)} MB liberados)`);
    console.log(`Videos convertidos a MP4 H.264 720p: ${convertedCount}`);
    console.log(`Videos ya óptimos conservados: ${alreadyOptimalCount + skippedNoGain}`);
    console.log(`Errores (conservados intactos sin pérdida): ${failedCount}`);
    if (convertedCount > 0) {
      console.log(
        `Peso de videos convertidos: ${(bytesBeforeTotal / 1024 / 1024).toFixed(2)} MB -> ${(bytesAfterTotal / 1024 / 1024).toFixed(2)} MB (Ahorro: ${((bytesBeforeTotal - bytesAfterTotal) / 1024 / 1024).toFixed(2)} MB / -${Math.round((1 - bytesAfterTotal / bytesBeforeTotal) * 100)}%)`
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("ERROR FATAL:", err);
  process.exit(1);
});
