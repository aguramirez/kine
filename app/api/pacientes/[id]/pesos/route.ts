import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getArgentinaDateKey, parseArgentinaDateOnly } from '@/lib/date-utils';

export const dynamic = 'force-dynamic';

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

  return latest?.weight ?? null;
}

// GET /api/pacientes/[id]/pesos — Obtener historial de peso del paciente
export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const registros = await prisma.pesoRegistro.findMany({
      where: { pacienteId: id },
      orderBy: [{ recordedAt: 'asc' }, { createdAt: 'asc' }],
    });

    return NextResponse.json(registros, { status: 200 });
  } catch (error) {
    console.error('Get Pesos Error:', error);
    return NextResponse.json({ error: 'Error al obtener registros de peso' }, { status: 500 });
  }
}

// POST /api/pacientes/[id]/pesos — Guardar un nuevo registro de peso
export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const rawWeight =
      typeof body.weight === 'string'
        ? body.weight.replace(',', '.').trim()
        : body.weight;
    const parsedWeight = Number(rawWeight);

    if (!Number.isFinite(parsedWeight) || parsedWeight <= 0 || parsedWeight > 400) {
      return NextResponse.json(
        { error: 'Ingresá un peso válido en kg (mayor a 0 y menor a 400).' },
        { status: 400 }
      );
    }

    const paciente = await prisma.paciente.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!paciente) {
      return NextResponse.json({ error: 'Paciente no encontrado' }, { status: 404 });
    }

    // Parsear fecha evitando desfase UTC (por defecto hoy en hora Argentina)
    let recordedAt: Date;
    if (typeof body.recordedAt === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.recordedAt.trim())) {
      recordedAt = parseArgentinaDateOnly(body.recordedAt.trim());
    } else if (body.recordedAt) {
      const d = new Date(body.recordedAt);
      recordedAt = Number.isNaN(d.getTime()) ? parseArgentinaDateOnly(getArgentinaDateKey()) : d;
    } else {
      recordedAt = parseArgentinaDateOnly(getArgentinaDateKey());
    }

    const roundedWeight = Math.round(parsedWeight * 100) / 100;
    const recordedBy =
      body.recordedBy === 'PACIENTE' || body.recordedBy === 'ADMIN'
        ? body.recordedBy
        : 'ADMIN';

    const created = await prisma.pesoRegistro.create({
      data: {
        pacienteId: id,
        weight: roundedWeight,
        recordedAt,
        notes: typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim() : null,
        recordedBy,
      },
    });

    await syncPacienteLatestWeight(id);

    return NextResponse.json(created, { status: 201 });
  } catch (error) {
    console.error('Create Peso Error:', error);
    return NextResponse.json({ error: 'Error al registrar el peso' }, { status: 500 });
  }
}
