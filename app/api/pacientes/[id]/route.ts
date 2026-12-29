import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getArgentinaDateKey, parseArgentinaDateOnly } from '@/lib/date-utils';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const paciente = await prisma.paciente.findUnique({
      where: { id },
      include: {
        rutinas: {
          include: { dias: { include: { ejercicios: true } } }
        },
        tests: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    if (!paciente) {
      return NextResponse.json({ error: 'Paciente no encontrado' }, { status: 404 });
    }

    return NextResponse.json(paciente, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: 'Error al obtener el paciente' }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const data = await req.json();

    const prevPaciente =
      data.weight !== undefined
        ? await prisma.paciente.findUnique({ where: { id }, select: { weight: true } })
        : null;

    // Regla de Negocio: Cálculo Financiero al actualizar
    if (data.totalInvoiced !== undefined || data.totalPaid !== undefined) {
      const dbPaciente = await prisma.paciente.findUnique({ where: { id } });
      if (!dbPaciente) return NextResponse.json({ error: 'Paciente no encontrado' }, { status: 404 });

      const finalInvoiced = data.totalInvoiced !== undefined ? data.totalInvoiced : dbPaciente.totalInvoiced;
      const finalPaid = data.totalPaid !== undefined ? data.totalPaid : dbPaciente.totalPaid;
      
      data.difference = finalInvoiced - finalPaid;
    }

    // Limpieza de campos legacy o calculados que no deben enviarse directo
    delete data.spadi;
    delete data.spadiEnd;
    delete data.id;
    delete data.createdAt;
    delete data.pesos;
    delete data.ejerciciosCompletados;

    const updatedPaciente = await prisma.paciente.update({
      where: { id },
      data,
      include: {
        tests: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });

    // Registrar historial de peso si cambió a un valor numérico positivo desde edición
    if (
      typeof data.weight === 'number' &&
      Number.isFinite(data.weight) &&
      data.weight > 0 &&
      prevPaciente &&
      prevPaciente.weight !== data.weight
    ) {
      await prisma.pesoRegistro.create({
        data: {
          pacienteId: id,
          weight: Math.round(data.weight * 100) / 100,
          recordedAt: parseArgentinaDateOnly(getArgentinaDateKey()),
          notes: 'Actualizado desde ficha del paciente',
          recordedBy: 'ADMIN',
        },
      });
    }

    return NextResponse.json(updatedPaciente, { status: 200 });
  } catch (error) {
    console.error("Update Paciente Error:", error);
    return NextResponse.json({ error: 'Error al actualizar el paciente' }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await prisma.paciente.delete({
      where: { id }
    });
    return NextResponse.json({ message: 'Paciente eliminado correctamente' }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ error: 'Error al eliminar el paciente' }, { status: 500 });
  }
}
