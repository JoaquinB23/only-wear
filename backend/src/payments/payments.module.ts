import { Module } from '@nestjs/common';
import { ConciliacionService } from './conciliacion.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  controllers: [PaymentsController],
  providers: [PaymentsService, ConciliacionService],
  exports: [PaymentsService],
})
export class PaymentsModule {}