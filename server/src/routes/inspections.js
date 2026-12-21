const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname),
  }),
});

// Inspection record garne (engineer)
router.post('/', authenticate, authorize('engineer', 'admin'), async (req, res) => {
  const { projectId, procedureVersionId, inspectionDate, findings } = req.body;

  if (!projectId || !procedureVersionId || !inspectionDate || !findings) {
    return res.status(400).json({ message: 'Project, procedure version, date and findings are required' });
  }

  const procedure = await prisma.procedureVersion.findUnique({
    where: { id: Number(procedureVersionId) },
  });
  if (!procedure) {
    return res.status(404).json({ message: 'Procedure version not found' });
  }
  // Business rule: approved procedure matra
  if (procedure.approvalStatus !== 'approved') {
    return res.status(400).json({ message: 'Only approved procedure versions can be used for inspections' });
  }

  const record = await prisma.inspectionRecord.create({
    data: {
      projectId: Number(projectId),
      procedureVersionId: Number(procedureVersionId),
      inspectionDate: new Date(inspectionDate),
      findings,
      recordedById: req.user.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      action: 'INSPECTION_RECORDED',
      entity: 'InspectionRecord',
      entityId: record.id,
      details: `Procedure version ${procedureVersionId} used`,
      userId: req.user.id,
    },
  });

  res.status(201).json(record);
});

// Evidence upload (engineer)
router.post('/:id/evidence', authenticate, authorize('engineer', 'admin'), upload.single('file'), async (req, res) => {
  const id = Number(req.params.id);

  if (!req.file) {
    return res.status(400).json({ message: 'File is required' });
  }

  const record = await prisma.inspectionRecord.findUnique({ where: { id } });
  if (!record) {
    return res.status(404).json({ message: 'Inspection record not found' });
  }

  const evidence = await prisma.evidence.create({
    data: {
      inspectionRecordId: id,
      evidenceType: req.body.evidenceType || 'document',
      description: req.body.description,
      fileLocation: req.file.filename,
    },
  });

  await prisma.auditLog.create({
    data: {
      action: 'EVIDENCE_UPLOADED',
      entity: 'Evidence',
      entityId: evidence.id,
      userId: req.user.id,
    },
  });

  res.status(201).json(evidence);
});

// Inspection herne (engineer, manager, client)
router.get('/:id', authenticate, authorize('engineer', 'manager', 'client', 'admin'), async (req, res) => {
  const record = await prisma.inspectionRecord.findUnique({
    where: { id: Number(req.params.id) },
    include: { evidence: true, procedureVersion: true, recordedBy: { select: { name: true } } },
  });
  if (!record) {
    return res.status(404).json({ message: 'Inspection record not found' });
  }
  res.json(record);
});

module.exports = router;