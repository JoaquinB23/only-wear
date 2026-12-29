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
    update: { rol: 'ADMINISTRADOR', nombre, emailVerificadoAt: new Date() },
    create: {
      email,
      password: passwordHash,
      nombre,
      rol: 'ADMINISTRADOR',
      emailVerificadoAt: new Date(),
    },
  });

  console.log(`Administrador listo: ${usuario.email} (${usuario.id})`);
  console.log(
    'Si el usuario ya existía, se conservó su contraseña original. Si es nuevo, usá ADMIN_PASSWORD.',
  );

  // El administrador configura el precio de la remera lisa desde el panel.
} finally {
  await prisma.$disconnect();
}
