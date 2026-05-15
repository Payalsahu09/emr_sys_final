import 'dotenv/config';
import { prisma } from '../src/lib/prisma';

async function main() {
  const beds = await prisma.bed.findMany({ select: { id: true, ward: true, bedNumber: true, status: true } });
  const patients = await prisma.patient.findMany({ select: { id: true, name: true, phone: true } });
  console.log(JSON.stringify({ beds, patients }, null, 2));
  await prisma.$disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await prisma.$disconnect();
  process.exit(1);
});