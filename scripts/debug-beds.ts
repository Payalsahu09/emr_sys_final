import 'dotenv/config';
import { prisma } from '../src/lib/prisma';

async function main() {
  // Get beds exactly like the IPD page does
  const beds = await prisma.bed.findMany({
    orderBy: [
      { ward: 'asc' },
      { bedNumber: 'asc' },
    ],
  });
  
  console.log('=== Raw beds from Prisma ===');
  console.log('Total beds:', beds.length);
  console.log('First 5 beds (raw):');
  beds.slice(0, 5).forEach((bed, i) => {
    console.log(`  ${i + 1}. id: ${bed.id}, ward: "${bed.ward}", status: "${bed.status}", status type: ${typeof bed.status}`);
  });
  
  console.log('\n=== Filter test ===');
  const filter1 = beds.filter((bed) => bed.status === "AVAILABLE");
  console.log('beds.filter(bed => bed.status === "AVAILABLE"):', filter1.length);
  
  const filter2 = beds.filter((bed) => (bed.status || "").trim().toUpperCase() === "AVAILABLE");
  console.log('beds.filter(bed => (bed.status || "").trim().toUpperCase() === "AVAILABLE"):', filter2.length);
  
  console.log('\n=== Status values found ===');
  const statusCounts = beds.reduce((acc, bed) => {
    const s = (bed.status || "").trim();
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);
  console.log(JSON.stringify(statusCounts, null, 2));
  
  await prisma.$disconnect();
}

main().catch(console.error);