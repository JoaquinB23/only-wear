import { MetodoPago, TipoEntrega, TipoItem } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';

export class ItemCheckoutDto {
  @IsEnum(TipoItem)
  tipo: TipoItem;

  // Solo se exige cuando el ítem viene del catálogo
  @ValidateIf((o: ItemCheckoutDto) => o.tipo === TipoItem.CATALOGO)
  @IsUUID()
  talleProductoId?: string;

  // Solo se exige cuando el ítem es un diseño del personalizador
  @ValidateIf((o: ItemCheckoutDto) => o.tipo === TipoItem.PERSONALIZADO)
  @IsUUID()
  disenioPersonalizadoId?: string;

  @IsInt()
  @Min(1)
  cantidad: number;
}

export class CreateCheckoutDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ItemCheckoutDto)
  items: ItemCheckoutDto[];

  @IsEnum(MetodoPago)
  metodoPago: MetodoPago;

  @IsEnum(TipoEntrega)
  tipoEntrega: TipoEntrega;

  @IsString()
  @MinLength(2)
  localidad: string;

  @IsOptional()
  @IsString()
  direccion?: string;

  // Obligatorio: la entrega se coordina por teléfono o WhatsApp.
  @Transform(({ value }) => typeof value === 'string' ? value.replace(/[\s().-]/g, '') : value)
  @Matches(/^\+?\d{10,15}$/, { message: 'Ingresá un teléfono de contacto con el código de área, por ejemplo 362 412-3456.' })
  telefonoContacto: string;
}
