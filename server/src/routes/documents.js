const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');
const { notifyRole } = require('../lib/notify');

const router = express.Router();

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname),
  }),
});

router.post(
  '/',
  authenticate,
  authorize('steward', 'admin'),
  upload.single('file'),
  async (req, res) => {
    const { title, documentType, projectId } = req.body;

    if (!title || !documentType || !projectId || !req.file) {
      return res.status(400).json({ message: 'Title, type, project and file are required' });
    }

    const document = await prisma.document.create({
      data: {
        title,
        documentType,
        projectId: Number(projectId),
        versions: {
          create: {
            versionNumber: 1,
            filePath: req.file.filename,
            createdById: req.user.id,
          },
        },
      },
      include: { versions: true },
    });

    await prisma.auditLog.create({
      data: {
        action: 'DOCUMENT_UPLOADED',
        entity: 'Document',
        entityId: document.id,
        details: `Version 1 uploaded: ${title}`,
        userId: req.user.id,
      },
    });

    await notifyRole('reviewer', `New document "${title}" (v1) is waiting for review`);
    res.status(201).json(document);
  }
);

router.get('/', authenticate, async (req, res) => {
  const { search } = req.query;

  const documents = await prisma.document.findMany({
    where: search ? { title: { contains: search } } : {},
    include: {
      versions: {
        orderBy: { versionNumber: 'desc' },
        include: {
          createdBy: { select: { name: true } },
          reviews: {
            orderBy: { reviewDate: 'desc' },
            include: { reviewer: { select: { name: true } } },
          },
        },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json(documents);
});

router.get('/versions/:id/file', authenticate, async (req, res) => {
  const version = await prisma.documentVersion.findUnique({
    where: { id: Number(req.params.id) },
  });
  if (!version) {
    return res.status(404).json({ message: 'Version not found' });
  }

  const filePath = path.join(uploadDir, version.filePath);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({
      message: 'File is no longer on the server (free hosting storage is temporary)',
    });
  }

  res.sendFile(filePath);
});

router.post(
  '/:id/versions',
  authenticate,
  authorize('steward', 'admin'),
  upload.single('file'),
  async (req, res) => {
    const documentId = Number(req.params.id);

    if (!req.file) {
      return res.status(400).json({ message: 'File is required' });
    }

    const document = await prisma.document.findUnique({
      where: { id: documentId },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!document) {
      return res.status(404).json({ message: 'Document not found' });
    }

    const latest = document.versions[0];

    if (latest.status === 'pending') {
      // upload bhaisakeko file hataune, kinabhane yo version save hudaina
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        message: 'The latest version is still waiting for review. Wait for the reviewer decision before uploading a new version.',
      });
    }

    const nextNumber = latest.versionNumber + 1;

    const version = await prisma.documentVersion.create({
      data: {
        versionNumber: nextNumber,
        filePath: req.file.filename,
        documentId,
        createdById: req.user.id,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'VERSION_UPLOADED',
        entity: 'DocumentVersion',
        entityId: version.id,
        details: `Version ${nextNumber} uploaded for: ${document.title}`,
        userId: req.user.id,
      },
    });
    await notifyRole('reviewer', `Version v${nextNumber} of "${document.title}" is waiting for review`);
    res.status(201).json(version);
  }
);

// Document ko version history herne
router.get('/:id/history', authenticate, async (req, res) => {
  const versions = await prisma.documentVersion.findMany({
    where: { documentId: Number(req.params.id) },
    include: { reviews: true },
    orderBy: { versionNumber: 'asc' },
  });
  res.json(versions);
});

router.patch('/versions/:id/withdraw', authenticate, authorize('steward', 'admin'), async (req, res) => {
  const id = Number(req.params.id);

  const version = await prisma.documentVersion.findUnique({
    where: { id },
    include: {
      document: {
        include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
      },
    },
  });
  if (!version) {
    return res.status(404).json({ message: 'Version not found' });
  }
  if (version.document.versions[0].id !== version.id) {
    return res.status(400).json({ message: 'Only the latest version can be withdrawn' });
  }
  if (!['rejected', 'changes_requested'].includes(version.status)) {
    return res.status(400).json({
      message: 'Only a rejected version, or one with requested changes, can be withdrawn',
    });
  }

  await prisma.$transaction([
    prisma.documentVersion.update({ where: { id }, data: { status: 'withdrawn' } }),
    prisma.auditLog.create({
      data: {
        action: 'VERSION_WITHDRAWN',
        entity: 'DocumentVersion',
        entityId: id,
        details: `Withdrawn: ${version.document.title} v${version.versionNumber} (was ${version.status})`,
        userId: req.user.id,
      },
    }),
  ]);

  res.json({ message: 'Document withdrawn' });
});

module.exports = router;