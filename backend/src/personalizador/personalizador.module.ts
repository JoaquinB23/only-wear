import { Module } from '@nestjs/common';
import { RolesGuard } from '../auth/guards/roles.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { PersonalizadorController } from './personalizador.controller';
import { PersonalizadorService } from './personalizador.service';

@Module({
  imports: [PrismaModule],
  controllers: [PersonalizadorController],
  providers: [PersonalizadorService, RolesGuard],
})
export class PersonalizadorModule {}
