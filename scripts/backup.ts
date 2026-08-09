import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  console.log('🔄 Iniciando copia de seguridad de la base de datos...');
  
  const backupData: any = {};
  
  backupData.admins = await prisma.admin.findMany();
  backupData.pacientes = await prisma.paciente.findMany();
  backupData.patientTests = await prisma.patientTest.findMany();
  backupData.ejercicios = await prisma.ejercicio.findMany();
  backupData.rutinas = await prisma.rutina.findMany();
  backupData.dias = await prisma.dia.findMany();
  backupData.ejerciciosEnDia = await prisma.ejercicioEnDia.findMany();
  backupData.notasClinicas = await prisma.notaClinica.findMany();
  backupData.horariosSemanales = await prisma.horarioSemanal.findMany();
  backupData.excepcionesHorarios = await prisma.excepcionHorario.findMany();
  backupData.turnos = await prisma.turno.findMany();
  backupData.notificaciones = await prisma.notificacion.findMany();
  
  const backupPath = path.join(process.cwd(), 'backup_production.json');
  fs.writeFileSync(backupPath, JSON.stringify(backupData, null, 2), 'utf-8');
  
  console.log(`\n✅ Copia de seguridad finalizada con éxito en: ${backupPath}`);
  console.log('Resumen de registros respaldados:');
  for (const [key, val] of Object.entries(backupData)) {
    console.log(`- ${key}: ${(val as any).length} registros`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Error al realizar la copia de seguridad:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
