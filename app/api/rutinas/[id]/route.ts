import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getArgentinaDateKey } from '@/lib/date-utils';

// GET /api/rutinas/[id] — Obtener una rutina con sus días y ejercicios
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const todayKey = getArgentinaDateKey();
    const [rutina, completedRows] = await Promise.all([
      prisma.rutina.findUnique({
        where: { id },
        include: {
          dias: {
            include: { ejercicios: true },
            orderBy: { createdAt: 'asc' },
          },
          paciente: {
            select: { id: true, fullName: true, dni: true },
          },
        },
      }),
      prisma.ejercicioCompletado.findMany({
        where: { rutinaId: id, dateKey: todayKey, ejercicioEnDiaId: { not: null } },
        select: { ejercicioEnDiaId: true },
      }),
    ]);

    if (!rutina) {
      return NextResponse.json({ error: 'Rutina no encontrada' }, { status: 404 });
    }

    const completedSet = new Set(completedRows.map((c) => c.ejercicioEnDiaId));
    return NextResponse.json(
      {
        ...rutina,
        dias: rutina.dias.map((d) => ({
          ...d,
          ejercicios: d.ejercicios.map((e) => ({
            ...e,
            completedToday: completedSet.has(e.id),
          })),
        })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Get Rutina Error:', error);
    return NextResponse.json({ error: 'Error al obtener la rutina' }, { status: 500 });
  }
}

// PUT /api/rutinas/[id] — Actualizar rutina preservando IDs existentes de días/ejercicios
// (evita perder los checks diarios cuando se edita una rutina en curso).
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

    const existingRutina = await prisma.rutina.findUnique({
      where: { id },
      include: {
        dias: {
          include: { ejercicios: true },
        },
      },
    });

    if (!existingRutina) {
      return NextResponse.json({ error: 'Rutina no encontrada' }, { status: 404 });
    }

    const existingDayIds = new Set(existingRutina.dias.map((d) => d.id));
    const existingExMap = new Map(
      existingRutina.dias.flatMap((d) => d.ejercicios.map((e) => [e.id, e]))
    );

    const incomingDays: Array<Record<string, unknown>> = Array.isArray(data.dias) ? data.dias : [];
    const keptDayIds = new Set<string>();
    const keptExIds = new Set<string>();

    await prisma.$transaction(async (tx) => {
      await tx.rutina.update({
        where: { id },
        data: {
          name: data.name,
          description: data.description,
          pacienteId: data.pacienteId !== undefined ? data.pacienteId : undefined,
        },
      });

      for (const dia of incomingDays) {
        const diaId = typeof dia.id === 'string' && existingDayIds.has(dia.id) ? dia.id : null;
        let targetDayId: string;

        if (diaId) {
          keptDayIds.add(diaId);
          await tx.dia.update({
            where: { id: diaId },
            data: { name: String(dia.name || '') },
          });
          targetDayId = diaId;
        } else {
          const createdDia = await tx.dia.create({
            data: {
              name: String(dia.name || ''),
              rutinaId: id,
            },
          });
          targetDayId = createdDia.id;
        }

        const incomingEjercicios: Array<Record<string, unknown>> = Array.isArray(dia.ejercicios)
          ? dia.ejercicios
          : [];

        for (const ej of incomingEjercicios) {
          const exId = typeof ej.id === 'string' && existingExMap.has(ej.id) ? ej.id : null;
          const payload = {
            diaId: targetDayId,
            exerciseId: String(ej.exerciseId),
            sets: Number(ej.sets) || 0,
            reps: Number(ej.reps) || 0,
            time: ej.time ? String(ej.time) : null,
            bloque: ej.bloque ? String(ej.bloque) : null,
            peso: ej.peso ? String(ej.peso) : null,
            rir: ej.rir ? String(ej.rir) : null,
            descanso: ej.descanso ? String(ej.descanso) : null,
            anotaciones: ej.anotaciones ? String(ej.anotaciones) : null,
            isEditable: Boolean(ej.isEditable ?? false),
          };

          if (exId) {
            keptExIds.add(exId);
            await tx.ejercicioEnDia.update({
              where: { id: exId },
              data: payload,
            });
          } else {
            await tx.ejercicioEnDia.create({ data: payload });
          }
        }
      }

      // Eliminar ejercicios que ya no están en ningún día (seguro incluso si se movió entre días)
      const toDeleteExIds = Array.from(existingExMap.keys()).filter((eid) => !keptExIds.has(eid));
      if (toDeleteExIds.length > 0) {
        await tx.ejercicioEnDia.deleteMany({
          where: { id: { in: toDeleteExIds } },
        });
      }

      // Eliminar días que ya no están
      const toDeleteDayIds = existingRutina.dias
        .map((d) => d.id)
        .filter((did) => !keptDayIds.has(did));
      if (toDeleteDayIds.length > 0) {
        await tx.dia.deleteMany({
          where: { id: { in: toDeleteDayIds } },
        });
      }
    });

    const updated = await prisma.rutina.findUnique({
      where: { id },
      include: {
        dias: {
          include: { ejercicios: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    console.error('Update Rutina Error:', error);
    return NextResponse.json({ error: 'Error al actualizar la rutina' }, { status: 500 });
  }
}

// DELETE /api/rutinas/[id] — Eliminar una rutina (su cascade borra los Dia y EjercicioEnDia, pero mantiene intactos los objetos Ejercicio del catálogo)
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    await prisma.rutina.delete({ where: { id } });

    return NextResponse.json({ message: 'Rutina eliminada correctamente' }, { status: 200 });
  } catch (error) {
    console.error('Delete Rutina Error:', error);
    return NextResponse.json({ error: 'Error al eliminar la rutina' }, { status: 500 });
  }
}
