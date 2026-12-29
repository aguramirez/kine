import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { extractUploadThingKey, utapi } from '@/lib/uploadthing-server';

// POST /api/ejercicios/cleanup-video
// Elimina un video temporal recién subido en UploadThing si ningún ejercicio en DB lo usa.
export async function POST(req: Request) {
  try {
    const { videoUrl } = await req.json();
    const utKey = extractUploadThingKey(videoUrl);
    if (!utKey) {
      return NextResponse.json({ cleaned: false }, { status: 200 });
    }

    const usedCount = await prisma.ejercicio.count({
      where: {
        videoUrl: { contains: utKey },
      },
    });

    if (usedCount === 0) {
      await utapi.deleteFiles(utKey);
      return NextResponse.json({ cleaned: true }, { status: 200 });
    }

    return NextResponse.json({ cleaned: false, reason: 'in_use' }, { status: 200 });
  } catch (error) {
    console.error('Cleanup Temp Video Error:', error);
    return NextResponse.json({ cleaned: false }, { status: 200 });
  }
}
