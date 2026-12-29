const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { notify } = require('../lib/notify');

const router = express.Router();

router.get('/pending', authenticate, authorize('reviewer', 'admin'), async (req, res) => {
  const versions = await prisma.documentVersion.findMany({
    where: { status: 'pending' },
    include: { document: true },
    orderBy: { createdAt: 'asc' },
  });
  res.json(versions);
});

router.get('/mine', authenticate, authorize('reviewer', 'admin'), async (req, res) => {
  const reviews = await prisma.review.findMany({
    where: { reviewerId: req.user.id },
    orderBy: { reviewDate: 'desc' },
    take: 10,
    include: {
      documentVersion: {
        include: { document: { select: { title: true } } },
      },
    },
  });
  res.json(reviews);
});

router.post('/versions/:id/review', authenticate, authorize('reviewer', 'admin'), async (req, res) => {
  const versionId = Number(req.params.id);
  const { decision, comments } = req.body;

  const allowed = ['approved', 'rejected', 'changes_requested'];
  if (!allowed.includes(decision)) {
    return res.status(400).json({ message: 'Decision must be approved, rejected or changes_requested' });
  }

  const needsReason = ['rejected', 'changes_requested'].includes(decision);
  if (needsReason && (!comments || comments.trim().length < 5)) {
    return res.status(400).json({
      message: 'A reason (at least 5 characters) is required when rejecting or requesting changes',
    });
  }

  const version = await prisma.documentVersion.findUnique({
    where: { id: versionId },
    include: { document: true },
  });
  if (!version) {
    return res.status(404).json({ message: 'Version not found' });
  }
  if (version.status !== 'pending') {
    return res.status(400).json({ message: 'This version has already been reviewed' });
  }
  if (version.createdById === req.user.id) {
    return res.status(403).json({ message: 'You cannot review a version you created' });
  }

  const [review] = await prisma.$transaction([
    prisma.review.create({
      data: {
        decision,
        comments,
        documentVersionId: versionId,
        reviewerId: req.user.id,
      },
    }),
    prisma.documentVersion.update({
      where: { id: versionId },
      data: { status: decision },
    }),
    prisma.auditLog.create({
      data: {
        action: 'VERSION_REVIEWED',
        entity: 'DocumentVersion',
        entityId: versionId,
        details: `Decision: ${decision}`,
        userId: req.user.id,
      },
    }),
  ]);

  await notify(
    version.createdById,
    `Version v${version.versionNumber} of "${version.document.title}" was ${decision.replace('_', ' ')}${comments ? '. Note: ' + comments : ''}`
  );

  res.status(201).json(review);
});

module.exports = router;