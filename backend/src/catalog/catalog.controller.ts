import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Rol } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { CatalogService } from './catalog.service';
import { CreateCatalogDto } from './dto/create-catalog.dto';
import { CreateTalleProductoDto } from './dto/create-talle-producto.dto';
import { SetProductVisibilityDto } from './dto/set-product-visibility.dto';
import { UpdateCatalogDto } from './dto/update-catalog.dto';
import { UpdateTalleProductoDto } from './dto/update-talle-producto.dto';

@Controller('catalog')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class CatalogController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get('admin')
  @Roles(Rol.ADMINISTRADOR)
  findAllForAdmin() {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.catalogService.findAllForAdmin();
  }

  @Get('admin/:id')
  @Roles(Rol.ADMINISTRADOR)
  findOneForAdmin(@Param('id', ParseUUIDPipe) id: string) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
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
  @Roles(Rol.ADMINISTRADOR)
  create(@Body() createCatalogDto: CreateCatalogDto) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.catalogService.create(createCatalogDto);
  }

  @Post(':productId/talles')
  @Roles(Rol.ADMINISTRADOR)
  createSize(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Body() dto: CreateTalleProductoDto,
  ) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.catalogService.createSize(productId, dto);
  }

  @Patch(':id/visibility')
  @Roles(Rol.ADMINISTRADOR)
  setVisibility(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetProductVisibilityDto,
  ) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.catalogService.setVisibility(id, dto.visible);
  }

  @Patch(':productId/talles/:sizeId')
  @Roles(Rol.ADMINISTRADOR)
  updateSize(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Param('sizeId', ParseUUIDPipe) sizeId: string,
    @Body() dto: UpdateTalleProductoDto,
  ) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.catalogService.updateSize(productId, sizeId, dto);
  }

  @Patch(':id')
  @Roles(Rol.ADMINISTRADOR)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateCatalogDto: UpdateCatalogDto,
  ) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.catalogService.update(id, updateCatalogDto);
  }

  @Delete(':productId/talles/:sizeId')
  @Roles(Rol.ADMINISTRADOR)
  removeSize(
    @Param('productId', ParseUUIDPipe) productId: string,
    @Param('sizeId', ParseUUIDPipe) sizeId: string,
  ) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.catalogService.removeSize(productId, sizeId);
  }

  @Delete(':id')
  @Roles(Rol.ADMINISTRADOR)
  hide(@Param('id', ParseUUIDPipe) id: string) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.catalogService.hide(id);
  }
}
