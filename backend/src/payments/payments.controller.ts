import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Post,
  Query,
  Req,
  Redirect,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { Limite } from '../common/limite';
import { CreatePreferenceDto } from './dto/create-preference.dto';
import { PaymentsService } from './payments.service';

interface MpWebhookBody {
  type?: string;
  data?: { id?: string | number };
}

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // Devuelve el link de Checkout Pro al que hay que redirigir al cliente
  @Post('preference')
  @Limite(20, 10)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  crearPreferencia(
    @Req() req: { user: { userId: string } },
    @Body() dto: CreatePreferenceDto,
  ) {
    return this.paymentsService.crearPreferencia(req.user.userId, dto.pedidoId);
  }

  @Get('retorno')
  @Redirect()
  retornar(@Query() query: Record<string, unknown>) {
    const destino = new URL('/checkout/resultado', process.env.FRONTEND_URL ?? 'http://localhost:3000');
    for (const key of ['pedido', 'payment_id', 'collection_id']) {
      if (typeof query[key] === 'string') destino.searchParams.set(key, query[key]);
    }
    return { url: destino.href, statusCode: 302 };
  }

  // Lo llama Mercado Pago (sin JWT). Acepta el formato del body y el de query string.
  // Responde 200 recién cuando el aviso quedó procesado. Si algo falla, el error
  // llega a Mercado Pago para que lo vuelva a enviar.
  @Post('webhook')
  @HttpCode(200)
  async webhook(
    @Body() body: MpWebhookBody,
    @Query() query: Record<string, string>,
    @Headers('x-signature') signature?: string,
    @Headers('x-request-id') requestId?: string,
  ) {
    const tipo = body?.type ?? query.type ?? query.topic;
    const paymentId = body?.data?.id ?? query['data.id'] ?? query.id;
    const id = paymentId !== undefined ? String(paymentId) : undefined;

    // Si hay MP_WEBHOOK_SECRET configurado, una firma inválida corta con 401.
    this.paymentsService.validarFirmaWebhook(signature, requestId, id);

    await this.paymentsService.procesarNotificacion(tipo, id);

    return { received: true };
  }

  // Alternativa al webhook: el frontend la llama al volver de Mercado Pago con el payment_id
  @Get('sync')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  sincronizar(@Req() req: { user: { userId: string } }, @Query('paymentId') paymentId: string) {
    return this.paymentsService.sincronizarPago(paymentId, req.user.userId);
  }
}