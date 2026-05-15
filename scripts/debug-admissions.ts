import 'dotenv/config';
import { prisma } from '../src/lib/prisma';

async function main() {
  // Check if there are any beds with status AVAILABLE but have active admissions
  const activeAdmissions = await prisma.ipdAdmission.findMany({
    where: { status: "ADMITTED" },
    select: { bedId: true }
  });
  
  const occupiedBedIds = new Set(activeAdmissions.map(a => a.bedId));
  console.log('Active admissions (bed IDs):', [...occupiedBedIds]);
  
  const allBeds = await prisma.bed.findMany({
    select: { id: true, ward: true, bedNumber: true, status: true }
  });
  
  console.log('\n=== Beds with status AVAILABLE but have active admission ===');
  const problematicBeds = allBeds.filter(bed => 
    bed.status === "AVAILABLE" && occupiedBedIds.has(bed.id)
  );
  console.log('Count:', problematicBeds.length);
  if (problematicBeds.length > 0) {
    console.log(JSON.stringify(problematicBeds, null, 2));
  }
  
  console.log('\n=== Beds with status OCCUPIED but NO active admission ===');
  const orphanedBeds = allBeds.filter(bed => 
    bed.status === "OCCUPIED" && !occupiedBedIds.has(bed.id)
  );
  console.log('Count:', orphanedBeds.length);
  if (orphanedBeds.length > 0) {
    console.log(JSON.stringify(orphanedBeds.slice(0, 5), null, 2));
  }
  
  await prisma.$disconnect();
}

main().catch(console.error);