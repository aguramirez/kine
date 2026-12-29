import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getArgentinaDateKey } from '@/lib/date-utils';

// POST /api/rutinas/ejercicios-en-dia/[id]/toggle-complete
// Marca o desmarca un ejercicio en día como realizado en la fecha actual (hora Argentina).
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    let body: { dateKey?: string } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const dateKey =
      typeof body.dateKey === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dateKey)
        ? body.dateKey
        : getArgentinaDateKey();

    const ejEnDia = await prisma.ejercicioEnDia.findUnique({
      where: { id },
      include: {
        dia: {
          include: {
            rutina: {
              select: { id: true, pacienteId: true },
            },
          },
        },
      },
    });

    if (!ejEnDia) {
      return NextResponse.json({ error: 'Ejercicio en rutina no encontrado' }, { status: 404 });
    }

    const existing = await prisma.ejercicioCompletado.findUnique({
      where: {
        ejercicioEnDiaId_dateKey: {
          ejercicioEnDiaId: id,
          dateKey,
        },
      },
    });

    if (existing) {
      await prisma.ejercicioCompletado.delete({ where: { id: existing.id } });
      return NextResponse.json({ completed: false, dateKey, ejercicioEnDiaId: id }, { status: 200 });
    }

    await prisma.ejercicioCompletado.create({
      data: {
        ejercicioEnDiaId: id,
        pacienteId: ejEnDia.dia.rutina.pacienteId,
        rutinaId: ejEnDia.dia.rutina.id,
        exerciseId: ejEnDia.exerciseId,
        dateKey,
      },
    });

    return NextResponse.json({ completed: true, dateKey, ejercicioEnDiaId: id }, { status: 200 });
  } catch (error) {
    console.error('Toggle Ejercicio Completado Error:', error);
    return NextResponse.json({ error: 'Error al actualizar estado del ejercicio' }, { status: 500 });
  }
}
