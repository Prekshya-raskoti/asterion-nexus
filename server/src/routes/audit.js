const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, authorize('admin'), async (req, res) => {
  const { action } = req.query;

  const logs = await prisma.auditLog.findMany({
    where: action ? { action } : {},
    orderBy: { timestamp: 'desc' },
    take: 100,
    include: { user: { select: { name: true, role: true } } },
  });

  res.json(logs);
});

module.exports = router;