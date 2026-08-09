import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// PUT /api/rutinas/ejercicios-en-dia/[id] — Permite al paciente (o admin) actualizar los detalles editables de un ejercicio
export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    // Buscar el EjercicioEnDia existente
    const existing = await prisma.ejercicioEnDia.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Ejercicio en rutina no encontrado.' }, { status: 404 });
    }

    // Validar si es editable (el switch isEditable debe estar activo)
    if (!existing.isEditable) {
      return NextResponse.json(
        { error: 'Este ejercicio no está configurado como editable para el paciente.' },
        { status: 403 }
      );
    }

    // Actualizar campos
    const updated = await prisma.ejercicioEnDia.update({
      where: { id },
      data: {
        peso: body.peso !== undefined ? body.peso : existing.peso,
        rir: body.rir !== undefined ? body.rir : existing.rir,
        descanso: body.descanso !== undefined ? body.descanso : existing.descanso,
        anotaciones: body.anotaciones !== undefined ? body.anotaciones : existing.anotaciones,
      },
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    console.error('Update EjercicioEnDia Error:', error);
    return NextResponse.json({ error: 'Error al actualizar el ejercicio.' }, { status: 500 });
  }
}
