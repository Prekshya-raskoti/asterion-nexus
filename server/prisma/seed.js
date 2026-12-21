const bcrypt = require('bcrypt');
const prisma = require('../src/lib/prisma');

async function main() {
  const password = await bcrypt.hash('password123', 10);

  const users = [
    { name: 'Admin User', email: 'admin@asterion.com', role: 'admin' },
    { name: 'Emma Engineer', email: 'engineer@asterion.com', role: 'engineer' },
    { name: 'Kevin Steward', email: 'steward@asterion.com', role: 'steward' },
    { name: 'Rita Reviewer', email: 'reviewer@asterion.com', role: 'reviewer' },
    { name: 'Paul Manager', email: 'manager@asterion.com', role: 'manager' },
    { name: 'Sam Specialist', email: 'specialist@asterion.com', role: 'specialist' },
    { name: 'Clara Client', email: 'client@asterion.com', role: 'client' },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: { ...u, password },
    });
  }
    await prisma.project.upsert({
    where: { id: 1 },
    update: {},
    create: { name: 'Demo Bridge Inspection', location: 'London' },
  });
  
    await prisma.procedureVersion.upsert({
    where: { id: 1 },
    update: {},
    create: {
      name: 'Bridge Inspection Procedure - Standard',
      equipmentConfiguration: 'Standard',
      location: 'London',
      approvalStatus: 'approved',
      documentVersionId: 1,
    },
  });
  console.log('Demo users created');
}

main()
  .catch((e) => console.error(e))
  .finally(() => prisma.$disconnect());