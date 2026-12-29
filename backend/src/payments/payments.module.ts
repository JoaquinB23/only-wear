import { Module } from '@nestjs/common';
import { MailModule } from '../mail/mail.module';
import { ConciliacionService } from './conciliacion.service';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';

@Module({
  imports: [MailModule],
  controllers: [PaymentsController],
  providers: [PaymentsService, ConciliacionService],
  exports: [PaymentsService],
})
export class PaymentsModule {}