const prisma = require('./prisma');

async function notify(userId, message) {
  try {
    await prisma.notification.create({ data: { userId, message } });
    console.log(`[SIMULATED EMAIL] to user ${userId}: ${message}`);
  } catch (err) {
    console.error('Notification failed:', err.message);
  }
}

async function notifyRole(role, message) {
  try {
    const users = await prisma.user.findMany({ where: { role } });
    for (const u of users) {
      await notify(u.id, message);
    }
  } catch (err) {
    console.error('Role notification failed:', err.message);
  }
}

module.exports = { notify, notifyRole };