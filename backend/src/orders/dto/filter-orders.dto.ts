import { IsEnum, IsOptional } from 'class-validator';
import { EstadoPedido } from '@prisma/client';

export class FilterOrdersDto {
  @IsOptional()
  @IsEnum(EstadoPedido)
  estado?: EstadoPedido;
}
