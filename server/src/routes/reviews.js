const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// Pending versions herne (reviewer matra)
router.get('/pending', authenticate, authorize('reviewer', 'admin'), async (req, res) => {
  const versions = await prisma.documentVersion.findMany({
    where: { status: 'pending' },
    include: { document: true },
    orderBy: { createdAt: 'asc' },
  });
  res.json(versions);
});

// Version approve / reject garne (reviewer matra)
router.post('/versions/:id/review', authenticate, authorize('reviewer', 'admin'), async (req, res) => {
  const versionId = Number(req.params.id);
  const { decision, comments } = req.body;

  const allowed = ['approved', 'rejected', 'changes_requested'];
  if (!allowed.includes(decision)) {
    return res.status(400).json({ message: 'Decision must be approved, rejected or changes_requested' });
  }

  const version = await prisma.documentVersion.findUnique({ where: { id: versionId } });
  if (!version) {
    return res.status(404).json({ message: 'Version not found' });
  }
  if (version.status !== 'pending') {
    return res.status(400).json({ message: 'This version has already been reviewed' });
  }
  // Reviewer le afnai banayeko version review garna paudaina (conflict of interest)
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

  res.status(201).json(review);
});

module.exports = router;