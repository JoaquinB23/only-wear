import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { Limite } from '../common/limite';
import { ArrepentimientosService } from './arrepentimientos.service';
import { CreateArrepentimientoDto } from './dto/create-arrepentimiento.dto';

@ApiTags('arrepentimientos')
@Controller('arrepentimientos')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class ArrepentimientosController {
  constructor(private readonly service: ArrepentimientosService) {}

  // Sin sesión a propósito: no se puede exigir registro para arrepentirse.
  @Post()
  @Limite(5, 10)
  crear(@Body() dto: CreateArrepentimientoDto) {
    return this.service.crear(dto);
  }

  @Get()
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  findAll() {
    return this.service.findAll();
  }

  @Post(':id/resolver')
  @HttpCode(200)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  resolver(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.resolver(id);
  }
}
