import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import { Rol } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { FilterOrdersDto } from './dto/filter-orders.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  @Roles(Rol.ADMINISTRADOR)
  findAll(@Query() filters: FilterOrdersDto) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.ordersService.findAll(filters.estado);
  }

  @Get(':id')
  @Roles(Rol.ADMINISTRADOR)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.ordersService.findOne(id);
  }

  @Patch(':id/status')
  @Roles(Rol.ADMINISTRADOR)
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
  ) {
    // TODO(auth): Apply the JWT roles guard when the auth module is ready.
    return this.ordersService.updateStatus(id, dto.estado);
  }
}
