import { IsEnum } from 'class-validator';
import { EstadoPedido } from '@prisma/client';

export class UpdateOrderStatusDto {
  @IsEnum(EstadoPedido)
  estado!: EstadoPedido;
}
