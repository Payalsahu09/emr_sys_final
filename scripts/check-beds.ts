import 'dotenv/config';
import { prisma } from '../src/lib/prisma';

async function main() {
  const beds = await prisma.bed.findMany({ 
    select: { id: true, ward: true, bedNumber: true, status: true },
    orderBy: [{ ward: 'asc' }, { bedNumber: 'asc' }]
  });
  
  console.log('Total beds:', beds.length);
  const available = beds.filter(b => b.status === 'AVAILABLE');
  console.log('Available beds:', available.length);
  console.log('\nBy ward:');
  
  const byWard = beds.reduce((acc: Record<string, { total: number; available: number }>, b) => {
    acc[b.ward] = acc[b.ward] || { total: 0, available: 0 };
    acc[b.ward].total++;
    if (b.status === 'AVAILABLE') acc[b.ward].available++;
    return acc;
  }, {});
  
  console.log(JSON.stringify(byWard, null, 2));
  
  console.log('\nAvailable beds list:');
  console.log(JSON.stringify(available.map(b => ({ id: b.id, ward: b.ward, bedNumber: b.bedNumber })), null, 2));
  
  await prisma.$disconnect();
}

main().catch(console.error);