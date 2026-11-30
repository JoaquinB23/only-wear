import { Talle } from '@prisma/client';
import {
  IsEnum,
  IsIn,
  IsOptional,
  IsNumber,
  IsString,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CreateDisenioDto {
  @IsString()
  @MinLength(1)
  imagenUrl: string;

  // Porcentaje dentro del mockup (0 = borde izquierdo/superior).
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  posicionX: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(100)
  posicionY: number;

  // Convención única: factor entre 0.5 (50 %) y 1.5 (150 %).
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.5)
  @Max(1.5)
  escala: number;

  @IsOptional()
  @IsIn(['Tiza', 'Gris humo', 'Negro'])
  color?: string;

  @IsEnum(Talle)
  talle: Talle;
}
