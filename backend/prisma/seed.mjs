import 'dotenv/config';
import { createRequire } from 'node:module';

// El proyecto usa Prisma 7 con el adaptador pg. Este script corre con Node
// directamente (sin ts-node) para que `npm run db:seed` funcione en Windows.
const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const bcrypt = require('bcrypt');

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Falta DATABASE_URL en el entorno. Revisá backend/.env.');
  process.exit(1);
}

const email = (process.env.ADMIN_EMAIL ?? 'admin@onlywear.local').trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? '';
const nombre = process.env.ADMIN_NOMBRE ?? 'Administrador Only Wear';

if (
  password.length < 12 ||
  password.toUpperCase().startsWith('CAMBIAR_') ||
  password === 'admin12345'
) {
  console.error(
    'ADMIN_PASSWORD debe ser un valor propio de al menos 12 caracteres, no el placeholder del ejemplo.',
  );
  process.exit(1);
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

try {
  const passwordHash = await bcrypt.hash(password, 10);
  const usuario = await prisma.usuario.upsert({
    where: { email },
    // Si el usuario ya existe solo se promueve a administrador: no se pisa su contraseña.
    update: { rol: 'ADMINISTRADOR', nombre },
    create: {
      email,
      password: passwordHash,
      nombre,
      rol: 'ADMINISTRADOR',
    },
  });

  console.log(`Administrador listo: ${usuario.email} (${usuario.id})`);
  console.log(
    'Si el usuario ya existía, se conservó su contraseña original. Si es nuevo, usá ADMIN_PASSWORD.',
  );

  // Precios por defecto para remeras personalizadas (RN-01). El seed no pisa
  // valores que el administrador ya haya cambiado desde el panel.
  const preciosPersonalizados = [
    { talle: 'S', precio: 24900 },
    { talle: 'M', precio: 24900 },
    { talle: 'L', precio: 25900 },
    { talle: 'XL', precio: 27900 },
    { talle: 'XXL', precio: 29900 },
  ];

  for (const { talle, precio } of preciosPersonalizados) {
    await prisma.precioPersonalizado.upsert({
      where: { talle },
      update: {},
      create: { talle, precio },
    });
  }

  console.log('Precios de personalización listos (S, M, L, XL, XXL).');
} finally {
  await prisma.$disconnect();
}
