const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.get('/', authenticate, async (req, res) => {
  const procedures = await prisma.procedureVersion.findMany({
    where: { approvalStatus: 'approved' },
    orderBy: { createdAt: 'desc' },
    include: {
      documentVersion: {
        select: {
          versionNumber: true,
          document: { select: { title: true } },
        },
      },
    },
  });
  res.json(procedures);
});

router.post('/', authenticate, authorize('steward', 'admin'), async (req, res) => {
  const { name, equipmentConfiguration, location, documentVersionId } = req.body;

  if (!name || !equipmentConfiguration || !location || !documentVersionId) {
    return res.status(400).json({ message: 'Name, equipment configuration, location and document version are required' });
  }
  if (name.trim().length < 3) {
    return res.status(400).json({ message: 'Name must be at least 3 characters' });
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

  const duplicate = await prisma.procedureVersion.findFirst({
    where: {
      documentVersionId: Number(documentVersionId),
      location: location.trim(),
      equipmentConfiguration: equipmentConfiguration.trim(),
    },
  });
  if (duplicate) {
    return res.status(409).json({ message: 'This variant already exists for the same document version, location and equipment' });
  }

  const procedure = await prisma.procedureVersion.create({
    data: {
      name: name.trim(),
      equipmentConfiguration: equipmentConfiguration.trim(),
      location: location.trim(),
      approvalStatus: 'approved',
      documentVersionId: Number(documentVersionId),
    },
  });

  await prisma.auditLog.create({
    data: {
      action: 'PROCEDURE_CREATED',
      entity: 'ProcedureVersion',
      entityId: procedure.id,
      details: `${procedure.name} (${procedure.location}, ${procedure.equipmentConfiguration})`,
      userId: req.user.id,
    },
  });

  res.status(201).json(procedure);
});

module.exports = router;