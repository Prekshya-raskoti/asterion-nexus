const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { notify, notifyRole } = require('../lib/notify');

const router = express.Router();

router.post('/', authenticate, authorize('engineer', 'admin'), async (req, res) => {
  const { reason, projectId, procedureVersionId } = req.body;

  if (!reason || !projectId || !procedureVersionId) {
    return res.status(400).json({ message: 'Reason, project and procedure version are required' });
  }

  const procedure = await prisma.procedureVersion.findUnique({
    where: { id: Number(procedureVersionId) },
  });
  if (!procedure) {
    return res.status(404).json({ message: 'Procedure version not found' });
  }
  if (procedure.approvalStatus !== 'approved') {
    return res.status(400).json({ message: 'Exceptions can only be requested for approved procedures' });
  }

  const duplicate = await prisma.exceptionRequest.findFirst({
    where: {
      projectId: Number(projectId),
      procedureVersionId: Number(procedureVersionId),
      requestedById: req.user.id,
      status: 'pending',
    },
  });
  if (duplicate) {
    return res.status(409).json({ message: 'A pending request already exists' });
  }

  const request = await prisma.exceptionRequest.create({
    data: {
      reason,
      projectId: Number(projectId),
      procedureVersionId: Number(procedureVersionId),
      requestedById: req.user.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      action: 'EXCEPTION_REQUESTED',
      entity: 'ExceptionRequest',
      entityId: request.id,
      details: reason,
      userId: req.user.id,
    },
  });

  await notifyRole(
    'manager',
    `New exception request #${request.id} for "${procedure.name}" is waiting for your decision. Reason: ${reason}`
  );

  res.status(201).json(request);
});

router.get('/', authenticate, authorize('engineer', 'manager', 'admin'), async (req, res) => {
  const where = req.user.role === 'engineer' ? { requestedById: req.user.id } : {};

  const items = await prisma.exceptionRequest.findMany({
    where,
    orderBy: { requestDate: 'desc' },
    take: 100,
    include: {
      procedureVersion: {
        select: { name: true, location: true, equipmentConfiguration: true },
      },
      project: { select: { name: true } },
      requestedBy: { select: { name: true } },
      decidedBy: { select: { name: true } },
    },
  });
  res.json(items);
});

router.get('/pending', authenticate, authorize('manager', 'admin'), async (req, res) => {
  const requests = await prisma.exceptionRequest.findMany({
    where: { status: 'pending' },
    orderBy: { requestDate: 'asc' },
  });
  res.json(requests);
});

router.patch('/:id/decision', authenticate, authorize('manager', 'admin'), async (req, res) => {
  const id = Number(req.params.id);
  const { decision } = req.body;

  if (!['approved', 'rejected'].includes(decision)) {
    return res.status(400).json({ message: 'Decision must be approved or rejected' });
  }

  const request = await prisma.exceptionRequest.findUnique({ where: { id } });
  if (!request) {
    return res.status(404).json({ message: 'Request not found' });
  }
  if (request.status !== 'pending') {
    return res.status(400).json({ message: 'This request has already been decided' });
  }

  const [updated] = await prisma.$transaction([
    prisma.exceptionRequest.update({
      where: { id },
      data: { status: decision, decidedById: req.user.id, decisionDate: new Date() },
    }),
    prisma.auditLog.create({
      data: {
        action: 'EXCEPTION_DECIDED',
        entity: 'ExceptionRequest',
        entityId: id,
        details: `Decision: ${decision}`,
        userId: req.user.id,
      },
    }),
  ]);

  await notify(
    request.requestedById,
    `Your exception request #${id} was ${decision}.`
  );

  res.json(updated);
});

module.exports = router;