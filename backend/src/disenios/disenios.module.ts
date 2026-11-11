import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { DiseniosController } from './disenios.controller';
import { DiseniosService } from './disenios.service';

@Module({
  imports: [PrismaModule],
  controllers: [DiseniosController],
  providers: [DiseniosService],
})
export class DiseniosModule {}
