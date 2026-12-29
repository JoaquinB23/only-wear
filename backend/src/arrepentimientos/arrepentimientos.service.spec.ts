import { ConflictException, NotFoundException } from '@nestjs/common';
import { jest } from '@jest/globals';
import type { MailService } from '../mail/mail.service';
import type { PrismaService } from '../prisma/prisma.service';
import { ArrepentimientosService } from './arrepentimientos.service';

describe('ArrepentimientosService', () => {
  const prisma = {
    arrepentimiento: { create: jest.fn(), updateMany: jest.fn(), findUnique: jest.fn() },
    pedido: { findMany: jest.fn() },
  };
  const mail = { configurado: true, enviarMailArrepentimiento: jest.fn() };
  let service: ArrepentimientosService;

  beforeEach(() => {
    jest.resetAllMocks();
    mail.configurado = true;
    mail.enviarMailArrepentimiento.mockResolvedValue(undefined);
    prisma.arrepentimiento.create.mockImplementation(async (args) => ({
      ...(args as { data: object }).data,
      createdAt: new Date(),
    }));
    service = new ArrepentimientosService(
      prisma as unknown as PrismaService,
      mail as unknown as MailService,
    );
  });

  const guardado = () =>
    (prisma.arrepentimiento.create.mock.calls[0][0] as { data: { pedidoId?: string } }).data;

  it('devuelve un código y vincula el pedido solo si es del mismo correo', async () => {
    prisma.pedido.findMany.mockResolvedValue([{ id: '1234abcd-x' }]);
    const result = await service.crear({ email: 'ana@example.com', numeroPedido: '#1234ABCD' });

    expect(result.codigo).toMatch(/^AR-[2-9A-HJKMNP-Z]{8}$/);
    expect(Object.keys(result)).toEqual(['codigo', 'createdAt']);
    expect(prisma.pedido.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { startsWith: '1234abcd' }, usuario: { email: 'ana@example.com' } },
      }),
    );
    expect(guardado().pedidoId).toBe('1234abcd-x');
    expect(mail.enviarMailArrepentimiento).toHaveBeenCalledWith('ana@example.com', result.codigo);
  });

  it('registra la solicitud aunque falte el número, no coincida o falle el mail', async () => {
    mail.enviarMailArrepentimiento.mockRejectedValue(new Error('sin servicio'));
    await expect(service.crear({ email: 'ana@example.com' })).resolves.toHaveProperty('codigo');
    await service.crear({ email: 'ana@example.com', numeroPedido: 'no me acuerdo' });
    expect(prisma.pedido.findMany).not.toHaveBeenCalled();
    expect(guardado().pedidoId).toBeUndefined();
  });

  it('se resuelve una sola vez', async () => {
    prisma.arrepentimiento.updateMany.mockResolvedValue({ count: 0 });
    prisma.arrepentimiento.findUnique.mockResolvedValueOnce({ id: 'x' }).mockResolvedValueOnce(null);
    await expect(service.resolver('x')).rejects.toThrow(ConflictException);
    await expect(service.resolver('y')).rejects.toThrow(NotFoundException);
  });
});
