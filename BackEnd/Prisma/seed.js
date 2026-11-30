require('dotenv').config();
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const defaultStores = [
  {
    name: 'Elite Motors',
    banner: 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=1400&q=80',
    logo: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?auto=format&fit=crop&w=300&q=80',
    description: 'Especializada em veículos seminovos de alto padrão e importados com garantia total de procedência.',
    whatsapp: '(11) 98765-4321',
    address: 'São Paulo - SP',
    rating: 4.9,
    active: true
  },
  {
    name: 'AutoPrático Seminovos',
    banner: 'https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=1400&q=80',
    logo: 'https://images.unsplash.com/photo-1542282088-72c9c27ed0cd?auto=format&fit=crop&w=300&q=80',
    description: 'Carros populares, econômicos e perfeitos para o dia a dia com financiamento facilitado.',
    whatsapp: '(21) 99887-6543',
    address: 'Rio de Janeiro - RJ',
    rating: 4.8,
    active: true
  },
  {
    name: 'SUV & Cia',
    banner: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?auto=format&fit=crop&w=1400&q=80',
    logo: 'https://images.unsplash.com/photo-1519641471654-76ce0107ad1b?auto=format&fit=crop&w=300&q=80',
    description: 'A sua loja especializada em SUVs, Crossovers e Pick-ups de todas as marcas com tração 4x4.',
    whatsapp: '(31) 97654-3210',
    address: 'Belo Horizonte - MG',
    rating: 4.7,
    active: true
  },
  {
    name: 'Speed Garage',
    banner: 'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=1400&q=80',
    logo: 'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=300&q=80',
    description: 'Esportivos, clássicos modernos e veículos preparados com alta performance e exclusividade.',
    whatsapp: '(41) 98877-1122',
    address: 'Curitiba - PR',
    rating: 5.0,
    active: true
  },
  {
    name: 'EcoDrive Elétricos',
    banner: 'https://images.unsplash.com/photo-1563720223185-11003d516935?auto=format&fit=crop&w=1400&q=80',
    logo: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=300&q=80',
    description: 'Líder em veículos híbridos e 100% elétricos seminovos e zero km com garantia de bateria.',
    whatsapp: '(19) 99123-4567',
    address: 'Campinas - SP',
    rating: 4.9,
    active: true
  },
  {
    name: 'Rota Sul Multimarcas',
    banner: 'https://images.unsplash.com/photo-1549399542-7e3f8b79c341?auto=format&fit=crop&w=1400&q=80',
    logo: 'https://images.unsplash.com/photo-1541348263662-e082662d82da?auto=format&fit=crop&w=300&q=80',
    description: 'Tradição em ótimos negócios com estoque variado e as melhores taxas de aprovação da região.',
    whatsapp: '(51) 98111-2233',
    address: 'Porto Alegre - RS',
    rating: 4.6,
    active: true
  }
];

async function main() {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@autoshopping.com';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'admin123';

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 10);
    await prisma.user.create({
      data: {
        name: 'Administrador Master',
        email: adminEmail,
        password: passwordHash,
        role: 'super_admin',
        storeId: null
      }
    });
    console.log(`Super Admin criado: ${adminEmail}`);
  }

  const existingStoresCount = await prisma.store.count();
  if (existingStoresCount === 0) {
    await prisma.store.createMany({ data: defaultStores });
    console.log('6 lojas iniciais cadastradas.');
  }
}

main()
  .catch((err) => {
    console.error('Erro no seed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });