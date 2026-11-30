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

const posicionInvalida = {
  message: 'No pudimos guardar la posición de la estampa. Tocá «Centrar diseño» y volvé a agregarla al carrito.',
};

export class CreateDisenioDto {
  @IsString()
  @MinLength(1)
  imagenUrl: string;

  // Porcentaje dentro del mockup (0 = borde izquierdo/superior).
  @IsNumber({ maxDecimalPlaces: 2 }, posicionInvalida)
  @Min(0, posicionInvalida)
  @Max(100, posicionInvalida)
  posicionX: number;

  @IsNumber({ maxDecimalPlaces: 2 }, posicionInvalida)
  @Min(0, posicionInvalida)
  @Max(100, posicionInvalida)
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
