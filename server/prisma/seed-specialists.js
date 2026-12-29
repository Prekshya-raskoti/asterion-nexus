const bcrypt = require('bcrypt');
const prisma = require('../src/lib/prisma');

function monthSlots() {
  const slots = [];
  for (let m = 0; m < 6; m++) {
    slots.push({
      startTime: new Date(Date.UTC(2027, m, 1, 8, 0)),
      endTime: new Date(Date.UTC(2027, m + 1, 0, 18, 0)),
    });
  }
  return slots;
}

const people = [
  {
    email: 'specialist2@asterion.com',
    name: 'Anna Structural',
    expertise: 'Structural Engineering',
    quals: [
      { name: 'Structural Safety Certificate', validFrom: '2026-01-01', validUntil: '2028-06-30' },
      { name: 'Working at Height', validFrom: '2026-03-01', validUntil: '2027-12-31' },
    ],
  },
  {
    email: 'specialist3@asterion.com',
    name: 'Omar Geotech',
    expertise: 'Geotechnical Survey',
    quals: [
      { name: 'Geotechnical Survey Licence', validFrom: '2025-06-01', validUntil: '2027-01-15' },
      { name: 'Site Safety Card', validFrom: '2026-01-01', validUntil: '2028-01-01' },
    ],
  },
];

async function main() {
  const password = await bcrypt.hash('password123', 10);

  // Sam Specialist (id 1) lai specialist@asterion.com sanga jodne
  const samUser = await prisma.user.findUnique({ where: { email: 'specialist@asterion.com' } });
  await prisma.specialist.upsert({
    where: { id: 1 },
    update: { userId: samUser.id },
    create: { name: 'Sam Specialist', expertise: 'Bridge Inspection', userId: samUser.id },
  });
  const samSlots = await prisma.availability.count({ where: { specialistId: 1 } });
  if (samSlots === 0) {
    await prisma.availability.createMany({
      data: monthSlots().map((s) => ({ ...s, specialistId: 1 })),
    });
  }

  for (const p of people) {
    const user = await prisma.user.upsert({
      where: { email: p.email },
      update: {},
      create: { name: p.name, email: p.email, role: 'specialist', password },
    });

    const existing = await prisma.specialist.findUnique({ where: { userId: user.id } });
    if (existing) continue;

    await prisma.specialist.create({
      data: {
        name: p.name,
        expertise: p.expertise,
        userId: user.id,
        qualifications: {
          create: p.quals.map((q) => ({
            name: q.name,
            validFrom: new Date(q.validFrom),
            validUntil: new Date(q.validUntil),
          })),
        },
        availabilities: { create: monthSlots() },
      },
    });
  }
  console.log('Specialists created');
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());