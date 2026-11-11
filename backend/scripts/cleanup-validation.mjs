#!/usr/bin/env node
/**
 * Limpieza de datos de validación.
 *
 * Borra únicamente usuarios de prueba con email:
 *   - valida-*@onlywear.local
 *   - escalada-*@onlywear.local
 *   - fase1-*@onlywear.local
 *
 * Con sus diseños, pedidos e ítems. Si un pedido está en estado PENDIENTE,
 * devuelve el stock de sus ítems de catálogo antes de borrarlo (los pedidos
 * PAGADO o posteriores no tocan stock; CANCELADO ya lo devolvió).
 *
 * Seguridad:
 *   - Se niega a correr con NODE_ENV=production.
 *   - Muestra el detalle y pide escribir BORRAR para confirmar.
 *   - `--dry-run` muestra el plan sin borrar nada.
 *
 * Uso:
 *   npm run cleanup:validation -- --dry-run
 *   npm run cleanup:validation
 */
import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');

const EMAIL_DOMAIN = '@onlywear.local';
const EMAIL_PREFIXES = ['valida-', 'escalada-', 'fase1-'];
const CONFIRMATION_WORD = 'BORRAR';

function refuse(message) {
  console.error(`\n✖ ${message}\n`);
  process.exit(1);
}

if (process.env.NODE_ENV === 'production') {
  refuse('Este script no puede ejecutarse con NODE_ENV=production.');
}

const dryRun = process.argv.includes('--dry-run');

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(
    'Uso: npm run cleanup:validation [-- --dry-run]\n' +
      `Borra usuarios ${EMAIL_PREFIXES.map((prefix) => `${prefix}*${EMAIL_DOMAIN}`).join(', ')}.`,
  );
  process.exit(0);
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  refuse('Falta DATABASE_URL. Revisá backend/.env.');
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

function isValidationEmail(email) {
  const normalized = email.trim().toLowerCase();
  return (
    normalized.endsWith(EMAIL_DOMAIN) &&
    EMAIL_PREFIXES.some((prefix) => normalized.startsWith(prefix))
  );
}

function formatMoney(value) {
  return Number(value).toLocaleString('es-AR', {
    style: 'currency',
    currency: 'ARS',
    maximumFractionDigits: 0,
  });
}

async function buildPlan() {
  const candidates = await prisma.usuario.findMany({
    select: { id: true, email: true },
    orderBy: { email: 'asc' },
  });
  const usuarios = candidates.filter((usuario) => isValidationEmail(usuario.email));

  if (usuarios.length === 0) {
    return { usuarios: [], pedidos: [], disenios: [], stockReturns: [] };
  }

  const usuarioIds = usuarios.map((usuario) => usuario.id);
  const pedidos = await prisma.pedido.findMany({
    where: { usuarioId: { in: usuarioIds } },
    include: { items: true },
    orderBy: { createdAt: 'asc' },
  });
  const disenios = await prisma.disenioPersonalizado.findMany({
    where: { usuarioId: { in: usuarioIds } },
    select: { id: true, usuarioId: true },
  });

  // Solo los pedidos PENDIENTE tienen stock reservado. Los CANCELADO ya lo
  // devolvieron y los pagados/en producción no deben modificarlo.
  const stockReturns = new Map();
  for (const pedido of pedidos) {
    if (pedido.estado !== 'PENDIENTE') continue;
    for (const item of pedido.items) {
      if (item.tipo !== 'CATALOGO' || !item.talleProductoId) continue;
      const current = stockReturns.get(item.talleProductoId) ?? 0;
      stockReturns.set(item.talleProductoId, current + item.cantidad);
    }
  }

  return {
    usuarios,
    pedidos,
    disenios,
    stockReturns: [...stockReturns.entries()].map(([talleProductoId, cantidad]) => ({
      talleProductoId,
      cantidad,
    })),
  };
}

function printPlan({ usuarios, pedidos, disenios, stockReturns }) {
  console.log('\nUsuarios de validación encontrados:\n');
  for (const usuario of usuarios) {
    const propios = pedidos.filter((pedido) => pedido.usuarioId === usuario.id);
    const designs = disenios.filter((disenio) => disenio.usuarioId === usuario.id);
    console.log(`- ${usuario.email} (${usuario.id})`);
    console.log(`  pedidos: ${propios.length}, diseños: ${designs.length}`);
    for (const pedido of propios) {
      console.log(
        `  · pedido ${pedido.id} · ${pedido.estado} · ${formatMoney(pedido.total)} · ${pedido.items.length} ítem(s)`,
      );
    }
  }

  console.log('\nResumen:');
  console.log(`  usuarios: ${usuarios.length}`);
  console.log(`  pedidos: ${pedidos.length}`);
  console.log(`  ítems de pedido: ${pedidos.reduce((sum, pedido) => sum + pedido.items.length, 0)}`);
  console.log(`  diseños: ${disenios.length}`);
  console.log(`  talles a reponer stock: ${stockReturns.length}`);
  for (const { talleProductoId, cantidad } of stockReturns) {
    console.log(`  · talle ${talleProductoId}: +${cantidad}`);
  }
}

async function applyPlan({ usuarios, pedidos, disenios, stockReturns }) {
  const usuarioIds = usuarios.map((usuario) => usuario.id);
  const pedidoIds = pedidos.map((pedido) => pedido.id);

  await prisma.$transaction(async (tx) => {
    for (const { talleProductoId, cantidad } of stockReturns) {
      await tx.talleProducto.update({
        where: { id: talleProductoId },
        data: { stock: { increment: cantidad } },
      });
    }

    if (pedidoIds.length > 0) {
      await tx.itemPedido.deleteMany({ where: { pedidoId: { in: pedidoIds } } });
      await tx.pedido.deleteMany({ where: { id: { in: pedidoIds } } });
    }

    if (disenios.length > 0) {
      await tx.disenioPersonalizado.deleteMany({
        where: { id: { in: disenios.map((disenio) => disenio.id) } },
      });
    }

    await tx.usuario.deleteMany({ where: { id: { in: usuarioIds } } });
  });
}

try {
  const plan = await buildPlan();

  if (plan.usuarios.length === 0) {
    console.log('No hay usuarios de validación para borrar.');
    process.exit(0);
  }

  printPlan(plan);

  if (dryRun) {
    console.log('\nDry run: no se borró nada.');
    process.exit(0);
  }

  const readline = createInterface({ input: process.stdin, output: process.stdout });
  const answer = await readline.question(
    `\nPara borrar todo esto escribí ${CONFIRMATION_WORD} (cualquier otra cosa cancela): `,
  );
  readline.close();

  if (answer.trim() !== CONFIRMATION_WORD) {
    console.log('Cancelado. No se borró nada.');
    process.exit(0);
  }

  await applyPlan(plan);
  console.log('\n✔ Limpieza completada.');
} catch (error) {
  console.error('\n✖ La limpieza falló; la transacción no dejó cambios a medias.');
  console.error(error);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
