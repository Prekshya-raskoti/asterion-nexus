const express = require('express');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

router.post('/', authenticate, authorize('manager', 'admin'), async (req, res) => {
  const { specialistId, projectId, startTime, endTime } = req.body;

  if (!specialistId || !projectId || !startTime || !endTime) {
    return res.status(400).json({ message: 'Specialist, project, start and end time are required' });
  }

  const start = new Date(startTime);
  const end = new Date(endTime);

  if (isNaN(start) || isNaN(end) || start >= end) {
    return res.status(400).json({ message: 'Invalid dates: start must be before end' });
  }

  try {
    const booking = await prisma.$transaction(async (tx) => {
      const specialist = await tx.specialist.findUnique({
        where: { id: Number(specialistId) },
        include: { qualifications: true },
      });
      if (!specialist) {
        const err = new Error('Specialist not found');
        err.status = 404;
        throw err;
      }

      const invalid = specialist.qualifications.filter(
        (q) => q.validFrom > start || q.validUntil < end
      );
      if (specialist.qualifications.length === 0 || invalid.length > 0) {
        const err = new Error(
          'Qualification expired or not valid for the whole booking period: ' +
            (invalid.map((q) => q.name).join(', ') || 'none on file')
        );
        err.status = 400;
        throw err;
      }

      const slot = await tx.availability.findFirst({
        where: {
          specialistId: Number(specialistId),
          startTime: { lte: start },
          endTime: { gte: end },
        },
      });
      if (!slot) {
        const err = new Error('The specialist has not marked this whole period as available');
        err.status = 400;
        throw err;
      }

      const conflict = await tx.booking.findFirst({
        where: {
          specialistId: Number(specialistId),
          status: 'confirmed',
          startTime: { lt: end },
          endTime: { gt: start },
        },
      });
      if (conflict) {
        const err = new Error('Specialist already booked for an overlapping period');
        err.status = 409;
        throw err;
      }

      const created = await tx.booking.create({
        data: {
          specialistId: Number(specialistId),
          projectId: Number(projectId),
          startTime: start,
          endTime: end,
          bookedById: req.user.id,
        },
      });

      await tx.auditLog.create({
        data: {
          action: 'SPECIALIST_BOOKED',
          entity: 'Booking',
          entityId: created.id,
          details: `Specialist ${specialistId} booked ${startTime} to ${endTime}`,
          userId: req.user.id,
        },
      });

      return created;
    });

    res.status(201).json(booking);
  } catch (err) {
    res.status(err.status || 500).json({ message: err.message });
  }
});

router.delete('/:id', authenticate, authorize('manager', 'admin'), async (req, res) => {
  const id = Number(req.params.id);
  const booking = await prisma.booking.findUnique({ where: { id } });
  if (!booking) {
    return res.status(404).json({ message: 'Booking not found' });
  }

  await prisma.$transaction([
    prisma.booking.update({ where: { id }, data: { status: 'cancelled' } }),
    prisma.auditLog.create({
      data: {
        action: 'BOOKING_CANCELLED',
        entity: 'Booking',
        entityId: id,
        userId: req.user.id,
      },
    }),
  ]);

  res.json({ message: 'Booking cancelled' });
});

module.exports = router;