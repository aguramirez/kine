import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { extractUploadThingKey, utapi } from "@/lib/uploadthing-server";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; notaId: string }> }
) {
  try {
    const { notaId } = await params;
    const existing = await prisma.notaClinica.findUnique({
      where: { id: notaId },
      select: { photoUrl: true },
    });

    await prisma.notaClinica.delete({
      where: { id: notaId },
    });

    const utKey = extractUploadThingKey(existing?.photoUrl);
    if (utKey) {
      try {
        const stillUsed = await prisma.notaClinica.count({
          where: { photoUrl: { contains: utKey } },
        });
        if (stillUsed === 0) {
          await utapi.deleteFiles(utKey);
        }
      } catch (err) {
        console.error("Error limpiando imagen de nota en UploadThing:", err);
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error al eliminar nota:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
