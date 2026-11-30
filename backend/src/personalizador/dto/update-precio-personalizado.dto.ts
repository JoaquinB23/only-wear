import { IsNumber, Max, Min } from 'class-validator';

export class UpdatePrecioPersonalizadoDto {
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(9_999_999.99)
  precio: number;
}
