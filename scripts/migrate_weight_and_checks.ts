import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';

const prisma = new PrismaClient();

/**
 * Migración aditiva y segura (sin DROP ni RESET):
 * 1. Crea la tabla "PesoRegistro" si no existe.
 * 2. Crea la tabla "EjercicioCompletado" si no existe.
 * 3. Crea índices y foreign keys solo si no existen.
 * 4. Hace backfill del campo Paciente.weight como primer registro histórico
 *    únicamente para los pacientes que tienen weight > 0 y aún no tienen filas en PesoRegistro.
 */
async function main() {
  console.log('🚀 Ejecutando migración aditiva y segura...');

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "PesoRegistro" (
      "id" TEXT NOT NULL,
      "pacienteId" TEXT NOT NULL,
      "weight" DOUBLE PRECISION NOT NULL,
      "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "notes" TEXT,
      "recordedBy" TEXT,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "PesoRegistro_pkey" PRIMARY KEY ("id")
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "PesoRegistro_pacienteId_recordedAt_idx"
    ON "PesoRegistro"("pacienteId", "recordedAt");
  `);

  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'PesoRegistro_pacienteId_fkey'
      ) THEN
        ALTER TABLE "PesoRegistro"
        ADD CONSTRAINT "PesoRegistro_pacienteId_fkey"
        FOREIGN KEY ("pacienteId") REFERENCES "Paciente"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "EjercicioCompletado" (
      "id" TEXT NOT NULL,
      "ejercicioEnDiaId" TEXT,
      "pacienteId" TEXT,
      "rutinaId" TEXT NOT NULL,
      "exerciseId" TEXT NOT NULL,
      "dateKey" TEXT NOT NULL,
      "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "EjercicioCompletado_pkey" PRIMARY KEY ("id")
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "EjercicioCompletado_ejercicioEnDiaId_dateKey_key"
    ON "EjercicioCompletado"("ejercicioEnDiaId", "dateKey");
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "EjercicioCompletado_rutinaId_dateKey_idx"
    ON "EjercicioCompletado"("rutinaId", "dateKey");
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "EjercicioCompletado_pacienteId_dateKey_idx"
    ON "EjercicioCompletado"("pacienteId", "dateKey");
  `);

  await prisma.$executeRawUnsafe(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'EjercicioCompletado_ejercicioEnDiaId_fkey'
      ) THEN
        ALTER TABLE "EjercicioCompletado"
        ADD CONSTRAINT "EjercicioCompletado_ejercicioEnDiaId_fkey"
        FOREIGN KEY ("ejercicioEnDiaId") REFERENCES "EjercicioEnDia"("id")
        ON DELETE SET NULL ON UPDATE CASCADE;
      END IF;

      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'EjercicioCompletado_pacienteId_fkey'
      ) THEN
        ALTER TABLE "EjercicioCompletado"
        ADD CONSTRAINT "EjercicioCompletado_pacienteId_fkey"
        FOREIGN KEY ("pacienteId") REFERENCES "Paciente"("id")
        ON DELETE CASCADE ON UPDATE CASCADE;
      END IF;
    END $$;
  `);

  console.log('✅ Tablas, índices y foreign keys verificados.');

  // Backfill de pesos iniciales sin duplicar
  const pacientesConPeso = await prisma.$queryRawUnsafe<
    Array<{ id: string; weight: number; createdAt: Date }>
  >(`
    SELECT p."id", p."weight", p."createdAt"
    FROM "Paciente" p
    WHERE p."weight" IS NOT NULL
      AND p."weight" > 0
      AND NOT EXISTS (
        SELECT 1 FROM "PesoRegistro" pr WHERE pr."pacienteId" = p."id"
      );
  `);

  let backfilled = 0;
  for (const p of pacientesConPeso) {
    await prisma.$executeRawUnsafe(
      `
      INSERT INTO "PesoRegistro" ("id", "pacienteId", "weight", "recordedAt", "notes", "recordedBy", "createdAt")
      VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP);
      `,
      randomUUID(),
      p.id,
      p.weight,
      p.createdAt,
      'Peso inicial registrado previamente',
      'ADMIN'
    );
    backfilled++;
  }

  console.log(`✅ Backfill completado: ${backfilled} paciente(s) con peso inicial migrado.`);
}

main()
  .catch((e) => {
    console.error('❌ Error en migración aditiva:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
