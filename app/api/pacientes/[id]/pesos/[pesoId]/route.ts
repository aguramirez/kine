import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

async function syncPacienteLatestWeight(pacienteId: string) {
  const latest = await prisma.pesoRegistro.findFirst({
    where: { pacienteId },
    orderBy: [{ recordedAt: 'desc' }, { createdAt: 'desc' }],
    select: { weight: true },
  });

  await prisma.paciente.update({
    where: { id: pacienteId },
    data: { weight: latest ? latest.weight : null },
  });
}

// DELETE /api/pacientes/[id]/pesos/[pesoId] — Eliminar un registro de peso y recalcular el último
export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; pesoId: string }> }
) {
  try {
    const { id, pesoId } = await params;

    const existing = await prisma.pesoRegistro.findFirst({
      where: { id: pesoId, pacienteId: id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: 'Registro no encontrado' }, { status: 404 });
    }

    await prisma.pesoRegistro.delete({ where: { id: pesoId } });
    await syncPacienteLatestWeight(id);

    return NextResponse.json({ message: 'Registro eliminado correctamente' }, { status: 200 });
  } catch (error) {
    console.error('Delete Peso Error:', error);
    return NextResponse.json({ error: 'Error al eliminar registro de peso' }, { status: 500 });
  }
}
