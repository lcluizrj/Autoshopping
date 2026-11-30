const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { PrismaClient } = require('@prisma/client');
const { authMiddleware, requireSuperAdmin } = require('../middlewares/auth');

const router = express.Router();
const prisma = new PrismaClient();

// Login público (retorna token JWT e dados seguros do usuário)
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ error: 'E-mail ou senha incorretos.' });
  }

  const token = jwt.sign(
    { id: user.id, role: user.role, storeId: user.storeId },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );

  return res.json({
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role, storeId: user.storeId }
  });
});

// Listar usuários (apenas Super Admin)
router.get('/users', authMiddleware, requireSuperAdmin, async (req, res) => {
  const users = await prisma.user.findMany({
    select: { id: true, name: true, email: true, role: true, storeId: true }
  });
  res.json(users);
});

// Criar novo usuário para lojista/vendedor (apenas Super Admin)
router.post('/users', authMiddleware, requireSuperAdmin, async (req, res) => {
  const { name, email, password, role, storeId } = req.body;
  const hashedPassword = await bcrypt.hash(password, 10);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      password: hashedPassword,
      role,
      storeId: role === 'super_admin' ? null : storeId
    },
    select: { id: true, name: true, email: true, role: true, storeId: true }
  });

  res.status(201).json(user);
});

module.exports = router;