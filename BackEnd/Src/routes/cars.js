require('dotenv').config();
const express = require('express');
const multer = require('multer');
const cloudinary = require('cloudinary').v2;
const { PrismaClient } = require('@prisma/client');
const { authMiddleware } = require('../middlewares/auth');

const router = express.Router();
const prisma = new PrismaClient();
const upload = multer({ storage: multer.memoryStorage() });

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Rota pública: listar todos os carros de lojas ativas
router.get('/', async (req, res) => {
  try {
    const cars = await prisma.car.findMany({
      where: { store: { active: true } },
      include: { store: { select: { id: true, name: true, whatsapp: true } } },
      orderBy: { createdAt: 'desc' }
    });
    res.json(cars);
  } catch (err) {
    console.error('Erro ao listar carros:', err);
    res.status(500).json({ error: 'Erro ao buscar veículos.' });
  }
});

// Rota privada: cadastrar veículo com até 6 fotos
router.post('/', authMiddleware, upload.array('photos', 6), async (req, res) => {
  try {
    const { title, brand, price, year, km, desc, storeId, imageUrls } = req.body;

    // Garante que o lojista só cadastre na própria loja
    const targetStoreId = req.user.role === 'super_admin' ? storeId : req.user.storeId;
    if (!targetStoreId) {
      return res.status(400).json({ error: 'Loja não vinculada.' });
    }

    let finalImages = [];

    // 1. Sobe arquivos enviados do aparelho para o Cloudinary
    if (req.files && req.files.length > 0) {
      if (
        !process.env.CLOUDINARY_CLOUD_NAME ||
        !process.env.CLOUDINARY_API_KEY ||
        !process.env.CLOUDINARY_API_SECRET
      ) {
        return res.status(500).json({
          error: 'Credenciais do Cloudinary não configuradas no .env.'
        });
      }

      for (const file of req.files) {
        const result = await new Promise((resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            { folder: `autoshopping/store_${targetStoreId}` },
            (err, uploadResult) => {
              if (err) {
                return reject(new Error(err.message || JSON.stringify(err)));
              }
              resolve(uploadResult);
            }
          );
          stream.end(file.buffer);
        });
        finalImages.push(result.secure_url);
      }
    }

    // 2. Adiciona URLs externas caso tenham sido informadas
    if (imageUrls) {
      const parsedUrls = imageUrls.split(',').map(u => u.trim()).filter(Boolean);
      finalImages = [...finalImages, ...parsedUrls];
    }

    // Limite rígido de 6 fotos
    finalImages = finalImages.slice(0, 6);

    const car = await prisma.car.create({
      data: {
        title,
        brand,
        price: parseFloat(price),
        year: parseInt(year, 10),
        km: parseInt(km, 10),
        desc,
        images: finalImages,
        storeId: targetStoreId
      }
    });

    return res.status(201).json(car);
  } catch (err) {
    console.error('Erro ao cadastrar veículo:', err);
    return res.status(500).json({
      error: err.message || 'Erro interno ao cadastrar veículo.'
    });
  }
});

// Rota privada: excluir carro (valida dono da loja)
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const car = await prisma.car.findUnique({ where: { id: req.params.id } });
    if (!car) return res.status(404).json({ error: 'Veículo não encontrado.' });

    if (req.user.role !== 'super_admin' && car.storeId !== req.user.storeId) {
      return res.status(403).json({ error: 'Sem permissão para excluir veículo de outra loja.' });
    }

    await prisma.car.delete({ where: { id: req.params.id } });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Erro ao excluir veículo:', err);
    return res.status(500).json({ error: 'Erro ao excluir veículo.' });
  }
});

module.exports = router;