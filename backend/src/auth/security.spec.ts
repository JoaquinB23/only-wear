import { INestApplication, ValidationPipe } from '@nestjs/common';
import { jest } from '@jest/globals';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { Rol } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { App } from 'supertest/types';
import { CatalogController } from '../catalog/catalog.controller';
import { CatalogService } from '../catalog/catalog.service';
import { OrdersController } from '../orders/orders.controller';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { RolesGuard } from './guards/roles.guard';
import { JwtStrategy } from './strategies/jwt.strategy';

const JWT_SECRET = 'test-secret';

describe('Seguridad de endpoints (roles)', () => {
  let app: INestApplication<App>;
  let jwt: JwtService;
  let clientToken: string;
  let adminToken: string;

  const catalogService = {
    findAllForAdmin: jest.fn(),
    create: jest.fn(),
  };
  const ordersService = {
    findAll: jest.fn(),
    findMine: jest.fn(),
    updateStatus: jest.fn(),
    cancelar: jest.fn(),
  };

  // La sesión consulta la cuenta: el rol sale de la base, no del token.
  const cuentas = new Map<string, { id: string; email: string; rol: Rol; sesionesDesde: Date | null }>();
  const prisma = {
    usuario: { findUnique: async ({ where }: { where: { id: string } }) => cuentas.get(where.id) ?? null },
  };
  function crearToken(rol: Rol, email: string) {
    const id = randomUUID();
    cuentas.set(id, { id, email, rol, sesionesDesde: null });
    return { id, token: jwt.sign({ sub: id, email, rol }) };
  }

  beforeAll(async () => {
    process.env.JWT_SECRET = JWT_SECRET;
    jwt = new JwtService({ secret: JWT_SECRET });
    clientToken = crearToken(Rol.CLIENTE, 'cliente@onlywear.local').token;
    adminToken = crearToken(Rol.ADMINISTRADOR, 'admin@onlywear.local').token;

    const moduleRef = await Test.createTestingModule({
      controllers: [CatalogController, OrdersController],
      providers: [
        { provide: CatalogService, useValue: catalogService },
        { provide: OrdersService, useValue: ordersService },
        { provide: PrismaService, useValue: prisma },
        JwtStrategy,
        RolesGuard,
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.init();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    catalogService.findAllForAdmin.mockResolvedValue([]);
    catalogService.create.mockResolvedValue({ id: randomUUID(), nombre: 'Test' });
    ordersService.findAll.mockResolvedValue([]);
    ordersService.findMine.mockResolvedValue([]);
    ordersService.cancelar.mockResolvedValue({ id: randomUUID(), estado: 'CANCELADO' });
  });

  describe('Sugerencia de descripción', () => {
    const ruta = '/catalog/admin/sugerir-descripcion';
    const producto = { nombre: 'Remera Verde', notas: 'Estampa blanca' };
    const originalKey = process.env.GEMINI_API_KEY;

    afterEach(() => {
      jest.restoreAllMocks();
      if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
      else process.env.GEMINI_API_KEY = originalKey;
    });

    it('exige sesión de administrador', async () => {
      const proveedor = jest.spyOn(globalThis, 'fetch');
      await request(app.getHttpServer()).post(ruta).send(producto).expect(401);
      await request(app.getHttpServer()).post(ruta).set('Authorization', 'Bearer ' + clientToken).send(producto).expect(403);
      expect(proveedor).not.toHaveBeenCalled();
    });

    it('devuelve un borrador generado a partir de nombre y notas', async () => {
      process.env.GEMINI_API_KEY = 'solo-para-test';
      const descripcion = 'Remera verde con estampa blanca.';
      const proveedor = jest.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({
        candidates: [{ finishReason: 'STOP', content: { parts: [{ text: descripcion }] } }],
      }));
      await request(app.getHttpServer()).post(ruta).set('Authorization', 'Bearer ' + adminToken)
        .send(producto).expect(201, { descripcion });
      const body = JSON.parse(String(proveedor.mock.calls[0][1]?.body));
      expect(JSON.parse(body.contents[0].parts[0].text)).toEqual(producto);
    });

    it('permite informar falta de clave o error del proveedor sin guardar el producto', async () => {
      delete process.env.GEMINI_API_KEY;
      const sugerir = () => request(app.getHttpServer()).post(ruta).set('Authorization', 'Bearer ' + adminToken).send(producto);
      await sugerir().expect(503);
      process.env.GEMINI_API_KEY = 'solo-para-test';
      jest.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(null, { status: 429 }));
      await sugerir().expect(502);
      expect(catalogService.create).not.toHaveBeenCalled();
    });
  });
  afterAll(async () => {
    await app.close();
  });

  function get(path: string, token?: string) {
    const req = request(app.getHttpServer()).get(path);
    return token ? req.set('Authorization', `Bearer ${token}`) : req;
  }

  it('sin token devuelve 401 en /catalog/admin', async () => {
    await get('/catalog/admin').expect(401);
  });

  it('un cliente recibe 403 en /catalog/admin', async () => {
    await get('/catalog/admin', clientToken).expect(403);
  });

  it('un administrador recibe 200 en /catalog/admin', async () => {
    await get('/catalog/admin', adminToken).expect(200);
    expect(catalogService.findAllForAdmin).toHaveBeenCalled();
  });

  it('un administrador degradado pierde el acceso aunque su token diga lo contrario', async () => {
    const { id, token } = crearToken(Rol.ADMINISTRADOR, 'ex@onlywear.local');
    cuentas.get(id)!.rol = Rol.CLIENTE;
    await get('/catalog/admin', token).expect(403);
  });

  it('rechaza sesiones anteriores al cambio de contraseña y cuentas borradas', async () => {
    const { id, token } = crearToken(Rol.CLIENTE, 'otro@onlywear.local');
    await get('/orders/mine', token).expect(200);
    cuentas.get(id)!.sesionesDesde = new Date(Date.now() + 5000);
    await get('/orders/mine', token).expect(401);
    cuentas.delete(id);
    await get('/orders/mine', token).expect(401);
  });

  it('un cliente no puede crear productos', async () => {
    await request(app.getHttpServer())
      .post('/catalog')
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ nombre: 'Producto de prueba' })
      .expect(403);
    expect(catalogService.create).not.toHaveBeenCalled();
  });

  it('un cliente no puede listar todos los pedidos', async () => {
    await get('/orders', clientToken).expect(403);
    expect(ordersService.findAll).not.toHaveBeenCalled();
  });

  it('un administrador puede listar todos los pedidos', async () => {
    await get('/orders', adminToken).expect(200);
    expect(ordersService.findAll).toHaveBeenCalled();
  });

  it('sin token devuelve 401 en /orders/mine', async () => {
    await get('/orders/mine').expect(401);
  });

  it('un cliente puede ver sus propios pedidos', async () => {
    await get('/orders/mine', clientToken).expect(200);
    expect(ordersService.findMine).toHaveBeenCalled();
  });

  it('un cliente no puede cambiar el estado de un pedido', async () => {
    await request(app.getHttpServer())
      .patch(`/orders/${randomUUID()}/status`)
      .set('Authorization', `Bearer ${clientToken}`)
      .send({ estado: 'PAGADO' })
      .expect(403);
    expect(ordersService.updateStatus).not.toHaveBeenCalled();
  });

  it('sin token devuelve 401 al cancelar un pedido', async () => {
    await request(app.getHttpServer())
      .post(`/orders/${randomUUID()}/cancel`)
      .expect(401);
    expect(ordersService.cancelar).not.toHaveBeenCalled();
  });

  it('un cliente puede pedir la cancelación de su propio pedido', async () => {
    await request(app.getHttpServer())
      .post(`/orders/${randomUUID()}/cancel`)
      .set('Authorization', `Bearer ${clientToken}`)
      .expect(200);
    expect(ordersService.cancelar).toHaveBeenCalled();
  });
});
