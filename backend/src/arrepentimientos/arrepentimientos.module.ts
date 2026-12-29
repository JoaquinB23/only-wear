import { Module } from '@nestjs/common';
import { RolesGuard } from '../auth/guards/roles.guard';
import { MailModule } from '../mail/mail.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ArrepentimientosController } from './arrepentimientos.controller';
import { ArrepentimientosService } from './arrepentimientos.service';

@Module({
  imports: [PrismaModule, MailModule],
  controllers: [ArrepentimientosController],
  providers: [ArrepentimientosService, RolesGuard],
})
export class ArrepentimientosModule {}
