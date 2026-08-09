import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function main() {
  const backupPath = path.join(process.cwd(), 'backup_production.json');
  if (!fs.existsSync(backupPath)) {
    console.error('❌ No se encontró el archivo de copia de seguridad en:', backupPath);
    process.exit(1);
  }
  
  console.log('🔄 Iniciando restauración de la base de datos...');
  const backupData = JSON.parse(fs.readFileSync(backupPath, 'utf-8'));
  
  // Limpiar base de datos en orden inverso de dependencias para evitar errores de claves foráneas
  console.log('🧹 Limpiando base de datos...');
  await prisma.ejercicioEnDia.deleteMany();
  await prisma.dia.deleteMany();
  await prisma.rutina.deleteMany();
  await prisma.patientTest.deleteMany();
  await prisma.notaClinica.deleteMany();
  await prisma.turno.deleteMany();
  await prisma.notificacion.deleteMany();
  await prisma.horarioSemanal.deleteMany();
  await prisma.excepcionHorario.deleteMany();
  await prisma.paciente.deleteMany();
  await prisma.admin.deleteMany();
  await prisma.ejercicio.deleteMany();
  
  // Restaurar datos en orden correcto de dependencias
  console.log('📤 Insertando datos...');
  
  if (backupData.admins?.length) await prisma.admin.createMany({ data: backupData.admins });
  if (backupData.ejercicios?.length) await prisma.ejercicio.createMany({ data: backupData.ejercicios });
  if (backupData.pacientes?.length) await prisma.paciente.createMany({ data: backupData.pacientes });
  if (backupData.horariosSemanales?.length) await prisma.horarioSemanal.createMany({ data: backupData.horariosSemanales });
  if (backupData.excepcionesHorarios?.length) await prisma.excepcionHorario.createMany({ data: backupData.excepcionesHorarios });
  if (backupData.turnos?.length) await prisma.turno.createMany({ data: backupData.turnos });
  if (backupData.notificaciones?.length) await prisma.notificacion.createMany({ data: backupData.notificaciones });
  if (backupData.notasClinicas?.length) await prisma.notaClinica.createMany({ data: backupData.notasClinicas });
  if (backupData.patientTests?.length) await prisma.patientTest.createMany({ data: backupData.patientTests });
  if (backupData.rutinas?.length) await prisma.rutina.createMany({ data: backupData.rutinas });
  if (backupData.dias?.length) await prisma.dia.createMany({ data: backupData.dias });
  if (backupData.ejerciciosEnDia?.length) await prisma.ejercicioEnDia.createMany({ data: backupData.ejerciciosEnDia });
  
  console.log('✅ Base de datos restaurada con éxito desde la copia de seguridad.');
}

main()
  .catch((e) => {
    console.error('❌ Error al restaurar:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
