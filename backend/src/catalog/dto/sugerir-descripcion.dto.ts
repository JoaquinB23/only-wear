import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class SugerirDescripcionDto {
  @IsString()
  @Matches(/\S/, { message: 'Ingresá el nombre de la remera.' })
  @MaxLength(160)
  nombre!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1200)
  notas?: string;
}
