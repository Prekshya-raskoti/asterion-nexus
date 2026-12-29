const express = require('express');
const bcrypt = require('bcrypt');
const prisma = require('../lib/prisma');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

const ROLES = ['admin', 'engineer', 'steward', 'reviewer', 'manager', 'specialist', 'client'];

router.use(authenticate, authorize('admin'));

router.get('/', async (req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, createdAt: true },
    orderBy: { id: 'asc' },
  });
  res.json(users);
});

router.post('/', async (req, res) => {
  const { name, email, role, password, expertise } = req.body;

  if (!name || !email || !role || !password) {
    return res.status(400).json({ message: 'Name, email, role and password are required' });
  }
  if (!ROLES.includes(role)) {
    return res.status(400).json({ message: 'Invalid role' });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(400).json({ message: 'Enter a valid email address' });
  }
  if (password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters' });
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return res.status(409).json({ message: 'A user with this email already exists' });
  }

  const hash = await bcrypt.hash(password, 10);
  const user = await prisma.user.create({
    data: {
      name,
      email,
      role,
      password: hash,
      specialistProfile:
        role === 'specialist'
          ? { create: { name, expertise: (expertise || '').trim() || 'General' } }
          : undefined,
    },
    select: { id: true, name: true, email: true, role: true },
  });

  await prisma.auditLog.create({
    data: {
      action: 'USER_CREATED',
      entity: 'User',
      entityId: user.id,
      details: `Created ${email} with role ${role}`,
      userId: req.user.id,
    },
  });

  res.status(201).json(user);
});

router.patch('/:id/role', async (req, res) => {
  const id = Number(req.params.id);
  const { role } = req.body;

  if (!ROLES.includes(role)) {
    return res.status(400).json({ message: 'Invalid role' });
  }
  if (id === req.user.id) {
    return res.status(400).json({ message: 'You cannot change your own role' });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return res.status(404).json({ message: 'User not found' });
  }

  // Role specialist ma badalyo bhane profile banaune (chaina bhane)
  if (role === 'specialist') {
    const profile = await prisma.specialist.findUnique({ where: { userId: id } });
    if (!profile) {
      await prisma.specialist.create({
        data: { name: target.name, expertise: 'General', userId: id },
      });
    }
  }

  const user = await prisma.user.update({
    where: { id },
    data: { role },
    select: { id: true, name: true, email: true, role: true },
  });

  await prisma.auditLog.create({
    data: {
      action: 'USER_ROLE_CHANGED',
      entity: 'User',
      entityId: id,
      details: `Role changed from ${target.role} to ${role}`,
      userId: req.user.id,
    },
  });

  res.json(user);
});

router.patch('/:id/password', async (req, res) => {
  const id = Number(req.params.id);
  const { password } = req.body;

  if (!password || password.length < 8) {
    return res.status(400).json({ message: 'Password must be at least 8 characters' });
  }

  const target = await prisma.user.findUnique({ where: { id } });
  if (!target) {
    return res.status(404).json({ message: 'User not found' });
  }

  const hash = await bcrypt.hash(password, 10);
  await prisma.user.update({ where: { id }, data: { password: hash } });

  await prisma.auditLog.create({
    data: {
      action: 'USER_PASSWORD_RESET',
      entity: 'User',
      entityId: id,
      details: `Password reset for ${target.email}`,
      userId: req.user.id,
    },
  });

  res.json({ message: 'Password updated' });
});

module.exports = router;