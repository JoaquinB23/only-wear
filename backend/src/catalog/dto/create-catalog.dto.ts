import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsNotEmpty,
  IsOptional,
  Matches,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { CreateTalleProductoDto } from './create-talle-producto.dto';

export class CreateCatalogDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(160)
  nombre!: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2_500_000)
  @Matches(
    /^(?:https?:\/\/[^\s]+|data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2})$/i,
    { message: 'imagenUrl debe ser una URL o una imagen JPEG válida.' },
  )
  imagenUrl?: string;

  @IsOptional()
  @IsBoolean()
  visible?: boolean;

  @IsOptional()
  @IsBoolean()
  destacado?: boolean;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => CreateTalleProductoDto)
  talles?: CreateTalleProductoDto[];
}
