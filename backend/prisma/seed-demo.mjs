import 'dotenv/config';
import { createRequire } from 'node:module';

if (process.env.NODE_ENV === 'production') {
  console.error('El seed de demostración no se puede ejecutar en producción.');
  process.exit(1);
}

console.warn(
  'ATENCIÓN: se cargarán datos de catálogo DEMO; nombres, descripción, imágenes, precios y stock son ficticios.',
);

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.error('Falta DATABASE_URL en el entorno. Revisá backend/.env.');
  process.exit(1);
}

// Datos DEMO: sirven para probar el catálogo y no representan el negocio real.
const DEMO_PRODUCTS = [
  {
    nombre: 'Remera Vintage',
    descripcion:
      'Producto de demostración. Reemplazar por el catálogo real desde el panel de administración.',
    imagenUrl: '/img/catalog-vintage.png',
    talles: [
      { talle: 'S', precio: 12000, stock: 10 },
      { talle: 'M', precio: 12000, stock: 10 },
      { talle: 'L', precio: 12500, stock: 10 },
      { talle: 'XL', precio: 13000, stock: 10 },
      { talle: 'XXL', precio: 13000, stock: 10 },
    ],
  },
  {
    nombre: 'Remera Verde',
    descripcion:
      'Producto de demostración. Reemplazar por el catálogo real desde el panel de administración.',
    imagenUrl: '/img/catalog-green.png',
    talles: [
      { talle: 'S', precio: 12000, stock: 10 },
      { talle: 'M', precio: 12000, stock: 10 },
      { talle: 'L', precio: 12500, stock: 10 },
      { talle: 'XL', precio: 13000, stock: 10 },
      { talle: 'XXL', precio: 13000, stock: 10 },
    ],
  },
  {
    nombre: 'Remera Negra',
    descripcion:
      'Producto de demostración. Reemplazar por el catálogo real desde el panel de administración.',
    imagenUrl: '/img/catalog-black.png',
    talles: [
      { talle: 'S', precio: 12000, stock: 10 },
      { talle: 'M', precio: 12000, stock: 10 },
      { talle: 'L', precio: 12500, stock: 10 },
      { talle: 'XL', precio: 13000, stock: 10 },
      { talle: 'XXL', precio: 13000, stock: 0 },
    ],
  },
];

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

try {
  for (const product of DEMO_PRODUCTS) {
    const existing = await prisma.producto.findFirst({
      where: { nombre: product.nombre },
      select: { id: true },
    });

    if (existing) {
      console.log(`Se conserva el producto existente: ${product.nombre}`);
      continue;
    }

    await prisma.producto.create({
      data: {
        nombre: product.nombre,
        descripcion: product.descripcion,
        imagenUrl: product.imagenUrl,
        talles: { create: product.talles },
      },
    });
    console.log(`Producto DEMO creado: ${product.nombre}`);
  }
} finally {
  await prisma.$disconnect();
}
