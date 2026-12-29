import { Controller, INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { Limite } from './limite';

@Controller()
class PruebaController {
  @Post('ingresar')
  @Limite(2, 1)
  ingresar() {
    return {};
  }
}

describe('Limite', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const modulo = await Test.createTestingModule({
      controllers: [PruebaController],
    }).compile();
    app = modulo.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    delete process.env.RAILWAY_PROJECT_ID;
    await app.close();
  });

  const ingresar = (email: string, ip = '1.1.1.1') =>
    request(app.getHttpServer()).post('/ingresar').set('X-Real-IP', ip).send({ email });

  it('corta los intentos sobre una cuenta sin afectar a otra de la misma IP', async () => {
    await ingresar('ana@example.com').expect(201);
    await ingresar('ANA@example.com').expect(201);
    const cortado = await ingresar('ana@example.com').expect(429);
    expect((cortado.body as { message: string }).message).toContain('demasiados intentos');
    await ingresar('beto@example.com').expect(201);
  });

  it('solo cree en X-Real-IP cuando corre en Railway', async () => {
    for (const ip of ['2.0.0.1', '2.0.0.2']) await ingresar('caro@example.com', ip).expect(201);
    await ingresar('caro@example.com', '2.0.0.3').expect(429);

    process.env.RAILWAY_PROJECT_ID = 'proyecto';
    await ingresar('caro@example.com', '2.0.0.4').expect(201);
  });
});
