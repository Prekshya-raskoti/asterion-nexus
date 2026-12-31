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

const ALLOWED_TYPES = ['.pdf', '.png', '.jpg', '.jpeg', '.txt', '.doc', '.docx'];

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname),
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_TYPES.includes(ext)) {
      return cb(new Error('Unsupported file type. Allowed: ' + ALLOWED_TYPES.join(', ')));
    }
    cb(null, true);
  },
});

function receiveFile(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (err) {
      const message =
        err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (maximum 10 MB)' : err.message;
      return res.status(400).json({ message });
    }
    next();
  });
}

const READERS = ['engineer', 'manager', 'client', 'admin'];

function canView(user, record) {
  if (user.role === 'engineer') return record.recordedById === user.id;
  return READERS.includes(user.role);
}

function canModify(user, record) {
  return user.role === 'admin' || (user.role === 'engineer' && record.recordedById === user.id);
}

const recordInclude = {
  recordedBy: { select: { name: true } },
  project: { select: { name: true } },
  procedureVersion: {
    select: { id: true, name: true, location: true, equipmentConfiguration: true },
  },
  evidence: { orderBy: { uploadedAt: 'asc' } },
  amendments: {
    orderBy: { createdAt: 'asc' },
    include: { createdBy: { select: { name: true } } },
  },
};

router.post('/', authenticate, authorize('engineer', 'admin'), async (req, res) => {
  const { projectId, procedureVersionId, inspectionDate, findings } = req.body;

  if (!projectId || !procedureVersionId || !inspectionDate || !findings) {
    return res.status(400).json({ message: 'Project, procedure version, date and findings are required' });
  }
  if (findings.trim().length < 5) {
    return res.status(400).json({ message: 'Findings must be at least 5 characters' });
  }

  const date = new Date(inspectionDate);
  if (isNaN(date)) {
    return res.status(400).json({ message: 'Invalid inspection date' });
  }
  if (date > new Date()) {
    return res.status(400).json({ message: 'Inspection date cannot be in the future' });
  }

  const project = await prisma.project.findUnique({ where: { id: Number(projectId) } });
  if (!project) {
    return res.status(404).json({ message: 'Project not found' });
  }

  const procedure = await prisma.procedureVersion.findUnique({
    where: { id: Number(procedureVersionId) },
  });
  if (!procedure) {
    return res.status(404).json({ message: 'Procedure version not found' });
  }
  if (procedure.approvalStatus !== 'approved') {
    return res.status(400).json({ message: 'Only approved procedure versions can be used for inspections' });
  }

  const record = await prisma.inspectionRecord.create({
    data: {
      projectId: Number(projectId),
      procedureVersionId: Number(procedureVersionId),
      inspectionDate: date,
      findings: findings.trim(),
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

  await notifyRole(
    'manager',
    `Inspection #${record.id} was recorded using "${procedure.name}".`
  );

  res.status(201).json(record);
});

router.get('/', authenticate, authorize(...READERS), async (req, res) => {
  const where = req.user.role === 'engineer' ? { recordedById: req.user.id } : {};

  const records = await prisma.inspectionRecord.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: recordInclude,
  });
  res.json(records);
});

router.get('/evidence/:id/file', authenticate, authorize(...READERS), async (req, res) => {
  const evidence = await prisma.evidence.findUnique({
    where: { id: Number(req.params.id) },
    include: { inspectionRecord: true },
  });
  if (!evidence) {
    return res.status(404).json({ message: 'Evidence not found' });
  }
  if (!canView(req.user, evidence.inspectionRecord)) {
    return res.status(403).json({ message: 'You do not have permission' });
  }

  const filePath = path.join(uploadDir, evidence.fileLocation);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({
      message: 'File is no longer on the server (free hosting storage is temporary)',
    });
  }
  res.sendFile(filePath);
});

router.get('/:id', authenticate, authorize(...READERS), async (req, res) => {
  const record = await prisma.inspectionRecord.findUnique({
    where: { id: Number(req.params.id) },
    include: recordInclude,
  });
  if (!record) {
    return res.status(404).json({ message: 'Inspection record not found' });
  }
  if (!canView(req.user, record)) {
    return res.status(403).json({ message: 'You do not have permission' });
  }
  res.json(record);
});

router.post('/:id/evidence', authenticate, authorize('engineer', 'admin'), receiveFile, async (req, res) => {
  const id = Number(req.params.id);

  if (!req.file) {
    return res.status(400).json({ message: 'File is required' });
  }

  const record = await prisma.inspectionRecord.findUnique({ where: { id } });
  if (!record) {
    fs.unlink(req.file.path, () => {});
    return res.status(404).json({ message: 'Inspection record not found' });
  }
  if (!canModify(req.user, record)) {
    fs.unlink(req.file.path, () => {});
    return res.status(403).json({ message: 'Only the engineer who recorded this inspection can add evidence' });
  }

  const evidence = await prisma.evidence.create({
    data: {
      inspectionRecordId: id,
      evidenceType: req.body.evidenceType || 'document',
      description: req.body.description || null,
      fileLocation: req.file.filename,
    },
  });

  await prisma.auditLog.create({
    data: {
      action: 'EVIDENCE_UPLOADED',
      entity: 'Evidence',
      entityId: evidence.id,
      details: `Added to inspection #${id}`,
      userId: req.user.id,
    },
  });

  res.status(201).json(evidence);
});

router.post('/:id/amendments', authenticate, authorize('engineer', 'admin'), async (req, res) => {
  const id = Number(req.params.id);
  const { note } = req.body;

  if (!note || note.trim().length < 10) {
    return res.status(400).json({ message: 'Describe the amendment (at least 10 characters)' });
  }

  const record = await prisma.inspectionRecord.findUnique({ where: { id } });
  if (!record) {
    return res.status(404).json({ message: 'Inspection record not found' });
  }
  if (!canModify(req.user, record)) {
    return res.status(403).json({ message: 'Only the engineer who recorded this inspection can amend it' });
  }

  const amendment = await prisma.inspectionAmendment.create({
    data: {
      inspectionRecordId: id,
      note: note.trim(),
      createdById: req.user.id,
    },
    include: { createdBy: { select: { name: true } } },
  });

  await prisma.auditLog.create({
    data: {
      action: 'INSPECTION_AMENDED',
      entity: 'InspectionRecord',
      entityId: id,
      details: note.trim().slice(0, 120),
      userId: req.user.id,
    },
  });

  await notifyRole('manager', `Inspection #${id} has a new amendment: ${note.trim().slice(0, 100)}`);

  res.status(201).json(amendment);
});

module.exports = router;