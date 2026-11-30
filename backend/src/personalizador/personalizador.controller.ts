import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  Patch,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Rol, Talle } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { UpdatePrecioPersonalizadoDto } from './dto/update-precio-personalizado.dto';
import { PersonalizadorService } from './personalizador.service';

@Controller('personalizador')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class PersonalizadorController {
  constructor(private readonly personalizadorService: PersonalizadorService) {}

  // Público: el personalizador muestra el precio vigente antes de iniciar sesión.
  @Get('precios')
  findPrecios() {
    return this.personalizadorService.findPrecios();
  }

  @Patch('precio')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  updatePrecioFijo(@Body() dto: UpdatePrecioPersonalizadoDto) {
    return this.personalizadorService.updatePrecio(dto.precio);
  }

  @Patch('precios/:talle')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  async updatePrecio(
    @Param('talle', new ParseEnumPipe(Talle)) talle: Talle,
    @Body() dto: UpdatePrecioPersonalizadoDto,
  ) {
    const tarifa = await this.personalizadorService.updatePrecio(dto.precio);
    return { talle, precio: tarifa.precio, updatedAt: tarifa.updatedAt };
  }
}
