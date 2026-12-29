import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { AuthenticatedRequest } from '../auth/interfaces/authenticated-request.interface';
import { Limite } from '../common/limite';
import { CreateDisenioDto } from './dto/create-disenio.dto';
import { DiseniosService } from './disenios.service';

@Controller('disenios')
@UseGuards(JwtAuthGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class DiseniosController {
  constructor(private readonly diseniosService: DiseniosService) {}

  @Post()
  @Limite(30, 10)
  create(
    @Req() req: AuthenticatedRequest,
    @Body() dto: CreateDisenioDto,
  ) {
    return this.diseniosService.create(req.user.userId, dto);
  }

  @Get(':id')
  findOne(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.diseniosService.findOneForUser(id, req.user);
  }
}
