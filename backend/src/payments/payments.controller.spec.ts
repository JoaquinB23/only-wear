import { UnauthorizedException } from '@nestjs/common';
import { jest } from '@jest/globals';
import { Test, TestingModule } from '@nestjs/testing';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

describe('PaymentsController', () => {
  const payments = {
    validarFirmaWebhook: jest.fn(),
    procesarNotificacion: jest.fn(async () => undefined),
    sincronizarPago: jest.fn(),
    crearPreferencia: jest.fn(),
  };
  let controller: PaymentsController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PaymentsController],
      providers: [{ provide: PaymentsService, useValue: payments }],
    }).compile();

    controller = module.get<PaymentsController>(PaymentsController);
  });

  it('acknowledges the webhook immediately and processes it in the background', () => {
    const result = controller.webhook(
      { type: 'payment', data: { id: 123 } },
      {},
    );

    expect(result).toEqual({ received: true });
    expect(payments.validarFirmaWebhook).toHaveBeenCalledWith(
      undefined,
      undefined,
      '123',
    );
    expect(payments.procesarNotificacion).toHaveBeenCalledWith(
      'payment',
      '123',
    );
  });

  it('rejects an invalid signature before processing', () => {
    payments.validarFirmaWebhook.mockImplementationOnce(() => {
      throw new UnauthorizedException('Firma del webhook inválida');
    });

    expect(() =>
      controller.webhook(
        { type: 'payment', data: { id: 123 } },
        {},
        'ts=1,v1=deadbeef',
        'req-1',
      ),
    ).toThrow(UnauthorizedException);
    expect(payments.procesarNotificacion).not.toHaveBeenCalled();
  });

  it('accepts the query string format used by Mercado Pago', () => {
    controller.webhook({}, { topic: 'payment', id: '456' });

    expect(payments.procesarNotificacion).toHaveBeenCalledWith(
      'payment',
      '456',
    );
  });

  it('ignores notifications without a payment id', () => {
    const result = controller.webhook({ type: 'payment' }, {});

    expect(result).toEqual({ received: true });
    expect(payments.procesarNotificacion).toHaveBeenCalledWith(
      'payment',
      undefined,
    );
  });
});
