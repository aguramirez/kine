import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { getArgentinaDateKey, parseArgentinaDateOnly } from '@/lib/date-utils';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const adminId = searchParams.get('adminId');
    const where = adminId ? { adminId } : {};

    const todayKey = getArgentinaDateKey();
    const [pacientes, completedRows] = await Promise.all([
      prisma.paciente.findMany({
        where,
        include: {
          rutinas: {
            include: {
              dias: {
                include: { ejercicios: true },
                orderBy: { createdAt: 'asc' },
              },
            },
          },
          tests: {
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { createdAt: 'desc' }
      }),
      prisma.ejercicioCompletado.findMany({
        where: { dateKey: todayKey, ejercicioEnDiaId: { not: null } },
        select: { ejercicioEnDiaId: true },
      }),
    ]);

    const completedSet = new Set(completedRows.map((c) => c.ejercicioEnDiaId));
    const enriched = pacientes.map((p) => ({
      ...p,
      rutinas: p.rutinas.map((r) => ({
        ...r,
        dias: r.dias.map((d) => ({
          ...d,
          ejercicios: d.ejercicios.map((e) => ({
            ...e,
            completedToday: completedSet.has(e.id),
          })),
        })),
      })),
    }));

    return NextResponse.json(enriched, { status: 200 });
  } catch (error) {
    console.error('Fetch Pacientes Error:', error);
    return NextResponse.json({ error: 'Error al obtener pacientes' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const data = await req.json();

    // Solo fullName y DNI son obligatorios
    if (!data.fullName?.trim() || !data.dni?.trim()) {
      return NextResponse.json({ error: 'Nombre completo y DNI son obligatorios.' }, { status: 400 });
    }

    // Regla de Negocio: Cálculo Financiero
    const totalInvoiced = data.totalInvoiced || 0;
    const totalPaid = data.totalPaid || 0;
    const difference = totalInvoiced - totalPaid;

    const newPaciente = await prisma.paciente.create({
      data: {
        fullName: data.fullName.trim(),
        dni: data.dni.trim(),
        phone: data.phone?.trim() || null,
        email: data.email?.trim() || null,
        gender: data.gender || null,
        age: data.age ? Number(data.age) : null,
        height: data.height ? Number(data.height) : null,
        weight: data.weight ? Number(data.weight) : null,
        notes: data.notes?.trim() || null,
        healthInsurance: data.healthInsurance?.trim() || null,
        diagnoses: data.diagnoses || [],
        totalSessions: data.totalSessions ? Number(data.totalSessions) : 0,
        totalInvoiced,
        totalPaid,
        difference,
        adminId: data.adminId || null,
      },
      include: {
        tests: true,
      },
    });

    if (newPaciente.weight && newPaciente.weight > 0) {
      await prisma.pesoRegistro.create({
        data: {
          pacienteId: newPaciente.id,
          weight: newPaciente.weight,
          recordedAt: parseArgentinaDateOnly(getArgentinaDateKey()),
          notes: 'Peso inicial',
          recordedBy: 'ADMIN',
        },
      });
    }

    return NextResponse.json(newPaciente, { status: 201 });
  } catch (error: any) {
    if (error.code === 'P2002') {
      return NextResponse.json({ error: 'El DNI ya se encuentra registrado.' }, { status: 409 });
    }
    console.error('Create Paciente Error:', error);
    return NextResponse.json({ error: 'Error al crear el paciente' }, { status: 500 });
  }
}
