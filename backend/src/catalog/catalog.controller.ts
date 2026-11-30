import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Rol } from '@prisma/client';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CatalogService } from './catalog.service';
import { CreateCatalogDto } from './dto/create-catalog.dto';
import { CreateTalleProductoDto } from './dto/create-talle-producto.dto';
import { SetProductVisibilityDto } from './dto/set-product-visibility.dto';
import { UpdateCatalogDto } from './dto/update-catalog.dto';
import { UpdateTalleProductoDto } from './dto/update-talle-producto.dto';

import { SugerirDescripcionDto } from './dto/sugerir-descripcion.dto';
import { sugerirDescripcion } from './sugerir-descripcion';

@Controller('catalog')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Post('admin/sugerir-descripcion')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  sugerir(@Body() dto: SugerirDescripcionDto) {
    return sugerirDescripcion(dto);
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  findAllForAdmin() {
    return this.catalogService.findAllForAdmin();
  }

  @Get('admin/:id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  findOneForAdmin(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalogService.findOneForAdmin(id);
  }

  @Get()
  findPublic() {
    return this.catalogService.findPublic();
  }

  @Get(':id')
  findOnePublic(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalogService.findOnePublic(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  create(@Body() createCatalogDto: CreateCatalogDto) {
    return this.catalogService.create(createCatalogDto);
  }

  @Post(':productId/talles')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  createSize(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Body() dto: CreateTalleProductoDto,
  ) {
    return this.catalogService.createSize(productId, dto);
  }

  @Patch(':id/visibility')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  setVisibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetProductVisibilityDto,
  ) {
    return this.catalogService.setVisibility(id, dto.visible);
  }

  @Patch(':productId/talles/:sizeId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  updateSize(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Param('sizeId', ParseUUIDPipe) sizeId: string,
    @Body() dto: UpdateTalleProductoDto,
  ) {
    return this.catalogService.updateSize(productId, sizeId, dto);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCatalogDto: UpdateCatalogDto,
  ) {
    return this.catalogService.update(id, updateCatalogDto);
  }

  @Delete(':productId/talles/:sizeId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  removeSize(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Param('sizeId', ParseUUIDPipe) sizeId: string,
  ) {
    return this.catalogService.removeSize(productId, sizeId);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Rol.ADMINISTRADOR)
  hide(@Param('id', ParseUUIDPipe) id: string) {
    return this.catalogService.hide(id);
  }
}
