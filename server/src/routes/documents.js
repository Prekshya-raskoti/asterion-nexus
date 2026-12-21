const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// uploads folder banaune (chaina bhane)
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname),
  }),
});

// Document upload (steward matra) - pahilo version banaucha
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

    res.status(201).json(document);
  }
);

// Document list / search (login gareko sabai le)
router.get('/', authenticate, async (req, res) => {
  const { search } = req.query;

  const documents = await prisma.document.findMany({
    where: search ? { title: { contains: search } } : {},
    include: { versions: { orderBy: { versionNumber: 'desc' } } },
    orderBy: { createdAt: 'desc' },
  });

  res.json(documents);
});

module.exports = router;