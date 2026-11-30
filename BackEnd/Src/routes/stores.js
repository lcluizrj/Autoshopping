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

function uploadBufferToCloudinary(fileBuffer, folder) {
  return new Promise((resolve, reject) => {
    if (
      !process.env.CLOUDINARY_CLOUD_NAME ||
      !process.env.CLOUDINARY_API_KEY ||
      !process.env.CLOUDINARY_API_SECRET
    ) {
      return reject(new Error('Credenciais do Cloudinary não configuradas no .env.'));
    }

    const stream = cloudinary.uploader.upload_stream(
      { folder },
      (err, result) => (err ? reject(new Error(err.message || JSON.stringify(err))) : resolve(result))
    );
    stream.end(fileBuffer);
  });
}

// Listar lojas (pública lista só ativas; ?all=true lista todas para o Super Admin)
router.get('/', async (req, res) => {
  try {
    const showAll = req.query.all === 'true';
    const stores = await prisma.store.findMany({
      where: showAll ? {} : { active: true },
      orderBy: { createdAt: 'desc' }
    });
    return res.json(stores);
  } catch (err) {
    console.error('Erro ao listar lojas:', err);
    return res.status(500).json({ error: 'Erro ao buscar lojas.' });
  }
});

// Cadastrar loja com upload de Banner e Logotipo (ou URL)
router.post(
  '/',
  authMiddleware,
  upload.fields([
    { name: 'bannerFile', maxCount: 1 },
    { name: 'logoFile', maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      if (req.user.role !== 'super_admin') {
        return res.status(403).json({ error: 'Apenas o Super Admin pode cadastrar lojas.' });
      }

      const { name, whatsapp, address, banner, logo, description, rating } = req.body;

      let finalBanner = banner ? String(banner).trim() : '';
      let finalLogo = logo ? String(logo).trim() : '';

      if (req.files?.bannerFile?.[0]) {
        const upBanner = await uploadBufferToCloudinary(
          req.files.bannerFile[0].buffer,
          'autoshopping/stores/banners'
        );
        finalBanner = upBanner.secure_url;
      }

      if (req.files?.logoFile?.[0]) {
        const upLogo = await uploadBufferToCloudinary(
          req.files.logoFile[0].buffer,
          'autoshopping/stores/logos'
        );
        finalLogo = upLogo.secure_url;
      }

      if (!finalBanner || !finalLogo) {
        return res.status(400).json({ error: 'Banner e Logotipo são obrigatórios (envie arquivo ou URL).' });
      }

      const store = await prisma.store.create({
        data: {
          name: String(name || '').trim(),
          whatsapp: String(whatsapp || '').trim(),
          address: String(address || '').trim(),
          banner: finalBanner,
          logo: finalLogo,
          description: String(description || '').trim(),
          rating: rating !== undefined && rating !== '' ? parseFloat(rating) : 5.0
        }
      });

      return res.status(201).json(store);
    } catch (err) {
      console.error('Erro ao cadastrar loja:', err);
      return res.status(500).json({ error: err.message || 'Erro interno ao cadastrar loja.' });
    }
  }
);

// Atualizar loja (Modal do Master ou Painel do Lojista)
router.put(
  '/:id',
  authMiddleware,
  upload.fields([
    { name: 'bannerFile', maxCount: 1 },
    { name: 'logoFile', maxCount: 1 }
  ]),
  async (req, res) => {
    try {
      const existing = await prisma.store.findUnique({ where: { id: req.params.id } });
      if (!existing) return res.status(404).json({ error: 'Loja não encontrada.' });

      if (
        req.user.role !== 'super_admin' &&
        !(req.user.role === 'store_admin' && String(req.user.storeId) === String(existing.id))
      ) {
        return res.status(403).json({ error: 'Sem permissão para editar esta loja.' });
      }

      const { name, whatsapp, address, banner, logo, description, rating, active } = req.body;

      let finalBanner = banner !== undefined && String(banner).trim() !== '' ? String(banner).trim() : existing.banner;
      let finalLogo = logo !== undefined && String(logo).trim() !== '' ? String(logo).trim() : existing.logo;

      if (req.files?.bannerFile?.[0]) {
        const upBanner = await uploadBufferToCloudinary(
          req.files.bannerFile[0].buffer,
          'autoshopping/stores/banners'
        );
        finalBanner = upBanner.secure_url;
      }

      if (req.files?.logoFile?.[0]) {
        const upLogo = await uploadBufferToCloudinary(
          req.files.logoFile[0].buffer,
          'autoshopping/stores/logos'
        );
        finalLogo = upLogo.secure_url;
      }

      const updated = await prisma.store.update({
        where: { id: req.params.id },
        data: {
          name: name !== undefined ? String(name).trim() : existing.name,
          whatsapp: whatsapp !== undefined ? String(whatsapp).trim() : existing.whatsapp,
          address: address !== undefined ? String(address).trim() : existing.address,
          banner: finalBanner,
          logo: finalLogo,
          description: description !== undefined ? String(description).trim() : existing.description,
          rating: rating !== undefined && rating !== '' ? parseFloat(rating) : existing.rating,
          active: active !== undefined ? active === true || active === 'true' : existing.active
        }
      });

      return res.json(updated);
    } catch (err) {
      console.error('Erro ao atualizar loja:', err);
      return res.status(500).json({ error: err.message || 'Erro interno ao atualizar loja.' });
    }
  }
);

// Excluir loja (apenas Super Admin)
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    if (req.user.role !== 'super_admin') {
      return res.status(403).json({ error: 'Apenas o Super Admin pode excluir lojas.' });
    }
    await prisma.store.delete({ where: { id: req.params.id } });
    return res.json({ ok: true });
  } catch (err) {
    console.error('Erro ao excluir loja:', err);
    return res.status(500).json({ error: 'Erro interno ao excluir loja.' });
  }
});

module.exports = router;