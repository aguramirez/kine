import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('🔄 Iniciando copia de seguridad...');
  
  const backupData: Record<string, any> = {
    _timestamp: new Date().toISOString(),
    admins: await prisma.admin.findMany(),
    pacientes: await prisma.paciente.findMany(),
    patientTests: await prisma.patientTest.findMany(),
    ejercicios: await prisma.ejercicio.findMany(),
    rutinas: await prisma.rutina.findMany(),
    dias: await prisma.dia.findMany(),
    ejerciciosEnDia: await prisma.ejercicioEnDia.findMany(),
    notasClinicas: await prisma.notaClinica.findMany(),
    horariosSemanales: await prisma.horarioSemanal.findMany(),
    excepcionesHorarios: await prisma.excepcionHorario.findMany(),
    turnos: await prisma.turno.findMany(),
    notificaciones: await prisma.notificacion.findMany(),
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const targetDir = path.join(process.cwd(), '.agent');
  if (!fs.existsSync(targetDir)) {
    fs.mkdirSync(targetDir, { recursive: true });
  }

  const outPath = path.join(targetDir, `backup_${todayStr}.json`);
  fs.writeFileSync(outPath, JSON.stringify(backupData, null, 2), 'utf-8');

  console.log(`✅ Backup completado con éxito en: ${outPath}`);
  for (const [key, val] of Object.entries(backupData)) {
    if (Array.isArray(val)) {
      console.log(`- ${key}: ${val.length} registros`);
    }
  }
}

main()
  .catch((e) => {
    console.error('❌ Error en backup:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
