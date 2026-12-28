import {
  BadGatewayException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { armarMailPedido, PEDIDO_MAIL_INCLUDE } from './plantilla-pedido';

const RESEND_URL = 'https://api.resend.com/emails';

/** Mails al cliente por la API HTTPS de Resend (Railway limita SMTP según el plan). */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Aviso automático. Nunca lanza: un mail que falla no frena la venta. */
  async notificarPedido(pedidoId: string): Promise<void> {
    try {
      await this.enviarMailPedido(pedidoId);
    } catch (error) {
      this.logger.warn(`Pedido ${pedidoId} sin mail: ${(error as Error).message}`);
    }
  }

  /** Envía el mail del estado actual y registra cuál fue el último que salió. */
  async enviarMailPedido(pedidoId: string): Promise<void> {
    const pedido = await this.prisma.pedido.findUnique({
      where: { id: pedidoId },
      include: PEDIDO_MAIL_INCLUDE,
    });
    if (!pedido) throw new NotFoundException(`No se encontró el pedido ${pedidoId}.`);

    const mail = armarMailPedido(pedido, process.env.FRONTEND_URL ?? 'http://localhost:3002');
    if (!mail) throw new ConflictException('Los pedidos cancelados no tienen un mail para enviar.');

    await this.enviar(pedido.usuario.email, mail);

    await this.prisma.pedido.updateMany({
      where: { id: pedidoId, estado: pedido.estado },
      data: { ultimoMailEstado: pedido.estado },
    });
  }

  private async enviar(
    destinatario: string,
    mail: { asunto: string; html: string; texto: string },
  ): Promise<void> {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const remitente = process.env.MAIL_FROM?.trim();
    if (!apiKey || !remitente) {
      throw new ServiceUnavailableException('El envío de mails todavía no está configurado.');
    }
    const responderA = process.env.MAIL_REPLY_TO?.trim();

    let motivo: string;
    try {
      const respuesta = await fetch(RESEND_URL, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          from: remitente,
          to: [destinatario],
          subject: mail.asunto,
          html: mail.html,
          text: mail.texto,
          ...(responderA && { reply_to: responderA }),
        }),
      });
      if (respuesta.ok) return;
      motivo = `Resend respondió ${respuesta.status}: ${(await respuesta.text()).slice(0, 300)}`;
    } catch (error) {
      motivo = (error as Error).message;
    }
    this.logger.error(`No se pudo enviar un mail: ${motivo}`);
    throw new BadGatewayException('No se pudo enviar el mail. Intentá de nuevo en unos minutos.');
  }
}
