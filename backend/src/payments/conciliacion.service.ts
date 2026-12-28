import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnApplicationShutdown,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';

const INTERVALO_MS = 15 * 60_000;

/** Repasa los pedidos sin pagar al arrancar la API y después cada 15 minutos. */
@Injectable()
export class ConciliacionService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(ConciliacionService.name);
  private timer?: NodeJS.Timeout;
  private enCurso = false;

  constructor(private readonly payments: PaymentsService) {}

  onApplicationBootstrap() {
    void this.ejecutar();
    this.timer = setInterval(() => void this.ejecutar(), INTERVALO_MS);
    this.timer.unref();
  }

  onApplicationShutdown() {
    clearInterval(this.timer);
  }

  async ejecutar(): Promise<void> {
    if (this.enCurso) return;
    this.enCurso = true;
    try {
      await this.payments.conciliarPendientes();
    } catch (error) {
      this.logger.error(`Falló la conciliación de pedidos: ${(error as Error).message}`);
    } finally {
      this.enCurso = false;
    }
  }
}
