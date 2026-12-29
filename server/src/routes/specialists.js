const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

function profileInclude() {
  const now = new Date();
  return {
    qualifications: { orderBy: { validUntil: 'asc' } },
    availabilities: { where: { endTime: { gte: now } }, orderBy: { startTime: 'asc' } },
    bookings: {
      where: { status: 'confirmed', endTime: { gte: now } },
      select: { id: true, startTime: true, endTime: true },
      orderBy: { startTime: 'asc' },
    },
  };
}

router.get('/', authenticate, async (req, res) => {
  const { skill } = req.query;
  const specialists = await prisma.specialist.findMany({
    where: skill ? { expertise: { contains: skill, mode: 'insensitive' } } : {},
    include: profileInclude(),
    orderBy: { id: 'asc' },
  });
  res.json(specialists);
});

async function myProfile(req, res) {
  const profile = await prisma.specialist.findUnique({
    where: { userId: req.user.id },
    include: profileInclude(),
  });
  if (!profile) {
    res.status(404).json({ message: 'No specialist profile is linked to your account' });
    return null;
  }
  return profile;
}

router.get('/me', authenticate, authorize('specialist'), async (req, res) => {
  const profile = await myProfile(req, res);
  if (profile) res.json(profile);
});

// Naya qualification thapne
router.post('/me/qualifications', authenticate, authorize('specialist'), async (req, res) => {
  const profile = await myProfile(req, res);
  if (!profile) return;

  const { name, validFrom, validUntil } = req.body;
  if (!name || !validFrom || !validUntil) {
    return res.status(400).json({ message: 'Name, valid from and valid until are required' });
  }
  if (new Date(validUntil) <= new Date(validFrom)) {
    return res.status(400).json({ message: 'Valid until must be after valid from' });
  }

  const q = await prisma.qualification.create({
    data: {
      name,
      validFrom: new Date(validFrom),
      validUntil: new Date(validUntil),
      specialistId: profile.id,
    },
  });

  await prisma.auditLog.create({
    data: {
      action: 'QUALIFICATION_ADDED',
      entity: 'Qualification',
      entityId: q.id,
      details: `${name} valid until ${validUntil}`,
      userId: req.user.id,
    },
  });

  res.status(201).json(q);
});


router.patch('/me/qualifications/:id', authenticate, authorize('specialist'), async (req, res) => {
  const profile = await myProfile(req, res);
  if (!profile) return;

  const id = Number(req.params.id);
  const q = await prisma.qualification.findUnique({ where: { id } });
  if (!q || q.specialistId !== profile.id) {
    return res.status(404).json({ message: 'Qualification not found' });
  }

  const { validUntil } = req.body;
  if (!validUntil || new Date(validUntil) <= q.validFrom) {
    return res.status(400).json({ message: 'Valid until must be after valid from' });
  }

  const updated = await prisma.qualification.update({
    where: { id },
    data: { validUntil: new Date(validUntil) },
  });

  await prisma.auditLog.create({
    data: {
      action: 'QUALIFICATION_RENEWED',
      entity: 'Qualification',
      entityId: id,
      details: `${q.name} now valid until ${validUntil}`,
      userId: req.user.id,
    },
  });

  res.json(updated);
});

router.post('/me/availability', authenticate, authorize('specialist'), async (req, res) => {
  const profile = await myProfile(req, res);
  if (!profile) return;

  const { startTime, endTime } = req.body;
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (isNaN(start) || isNaN(end) || start >= end) {
    return res.status(400).json({ message: 'End must be after start' });
  }

  const slot = await prisma.availability.create({
    data: { startTime: start, endTime: end, specialistId: profile.id },
  });

  await prisma.auditLog.create({
    data: {
      action: 'AVAILABILITY_ADDED',
      entity: 'Availability',
      entityId: slot.id,
      details: `${startTime} to ${endTime}`,
      userId: req.user.id,
    },
  });

  res.status(201).json(slot);
});

router.delete('/me/availability/:id', authenticate, authorize('specialist'), async (req, res) => {
  const profile = await myProfile(req, res);
  if (!profile) return;

  const id = Number(req.params.id);
  const slot = await prisma.availability.findUnique({ where: { id } });
  if (!slot || slot.specialistId !== profile.id) {
    return res.status(404).json({ message: 'Availability not found' });
  }

  await prisma.availability.delete({ where: { id } });
  res.json({ message: 'Availability removed' });
});

module.exports = router;