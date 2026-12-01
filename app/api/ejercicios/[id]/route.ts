import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';
import prisma from '@/lib/prisma';
import { extractCloudinaryPublicId } from '@/lib/cloudinary-video';

cloudinary.config({
  cloud_name: process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME,
  api_key: process.env.NEXT_PUBLIC_CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**
 * Elimina un video de Cloudinary únicamente si pertenece a kineapp_ejercicios/
 * y ningún otro ejercicio en la base de datos lo sigue referenciando.
 */
async function deleteCloudinaryVideoIfUnused(videoUrl: string | null | undefined) {
  const publicId = extractCloudinaryPublicId(videoUrl);
  if (!publicId || !publicId.startsWith('kineapp_ejercicios/')) return;

  try {
    const stillUsedCount = await prisma.ejercicio.count({
      where: {
        videoUrl: { contains: publicId },
      },
    });

    if (stillUsedCount === 0) {
      await cloudinary.uploader.destroy(publicId, {
        resource_type: 'video',
        invalidate: true,
      });
    }
  } catch (err) {
    console.error('Error limpiando video antiguo en Cloudinary:', err);
  }
}

// GET /api/ejercicios/[id] — Obtener un ejercicio por ID
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const ejercicio = await prisma.ejercicio.findUnique({ where: { id } });

    if (!ejercicio) {
      return NextResponse.json({ error: 'Ejercicio no encontrado' }, { status: 404 });
    }

    return NextResponse.json(ejercicio, { status: 200 });
  } catch (error) {
    console.error('Get Ejercicio Error:', error);
    return NextResponse.json({ error: 'Error al obtener el ejercicio' }, { status: 500 });
  }
}

// PUT /api/ejercicios/[id] — Actualizar un ejercicio
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const data = await req.json();

    if (!data.name || !data.description) {
      return NextResponse.json({ error: 'Nombre y descripción son obligatorios.' }, { status: 400 });
    }

    const existing = await prisma.ejercicio.findUnique({
      where: { id },
      select: { videoUrl: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Ejercicio no encontrado' }, { status: 404 });
    }

    const nextVideoUrl = 'videoUrl' in data ? (data.videoUrl || null) : existing.videoUrl;

    const updated = await prisma.ejercicio.update({
      where: { id },
      data: {
        name: data.name,
        description: data.description,
        categories: data.categories,
        videoUrl: nextVideoUrl,
      },
    });

    const oldPublicId = extractCloudinaryPublicId(existing.videoUrl);
    const newPublicId = extractCloudinaryPublicId(updated.videoUrl);
    if (oldPublicId && oldPublicId !== newPublicId) {
      await deleteCloudinaryVideoIfUnused(existing.videoUrl);
    }

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    console.error('Update Ejercicio Error:', error);
    return NextResponse.json({ error: 'Error al actualizar el ejercicio' }, { status: 500 });
  }
}

// DELETE /api/ejercicios/[id] — Eliminar un ejercicio
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const existing = await prisma.ejercicio.findUnique({
      where: { id },
      select: { videoUrl: true },
    });

    await prisma.ejercicio.delete({ where: { id } });

    if (existing?.videoUrl) {
      await deleteCloudinaryVideoIfUnused(existing.videoUrl);
    }

    return NextResponse.json({ message: 'Ejercicio eliminado correctamente' }, { status: 200 });
  } catch (error) {
    console.error('Delete Ejercicio Error:', error);
    return NextResponse.json({ error: 'Error al eliminar el ejercicio' }, { status: 500 });
  }
}
