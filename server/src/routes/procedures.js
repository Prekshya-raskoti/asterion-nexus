const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Approved procedure haru herne (sabai login gareko le)
router.get('/', authenticate, async (req, res) => {
  const procedures = await prisma.procedureVersion.findMany({
    where: { approvalStatus: 'approved' },
    orderBy: { createdAt: 'desc' },
  });
  res.json(procedures);
});

// Approved document version bata procedure banaune (steward)
router.post('/', authenticate, authorize('steward', 'admin'), async (req, res) => {
  const { name, equipmentConfiguration, location, documentVersionId } = req.body;

  if (!name || !equipmentConfiguration || !location || !documentVersionId) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  const version = await prisma.documentVersion.findUnique({
    where: { id: Number(documentVersionId) },
  });
  if (!version) {
    return res.status(404).json({ message: 'Document version not found' });
  }
  if (version.status !== 'approved') {
    return res.status(400).json({ message: 'Document version must be approved first' });
  }

  const procedure = await prisma.procedureVersion.create({
    data: {
      name,
      equipmentConfiguration,
      location,
      approvalStatus: 'approved',
      documentVersionId: Number(documentVersionId),
    },
  });

  await prisma.auditLog.create({
    data: {
      action: 'PROCEDURE_CREATED',
      entity: 'ProcedureVersion',
      entityId: procedure.id,
      userId: req.user.id,
    },
  });

  res.status(201).json(procedure);
});

module.exports = router;