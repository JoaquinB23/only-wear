import { Transform } from 'class-transformer';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { Email } from '../../auth/dto/email.decorator';

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || undefined : value;

export class CreateArrepentimientoDto {
  @Email()
  email: string;

  // Opcionales: no se puede frenar el pedido porque falte un dato.
  @IsOptional()
  @Transform(recortar)
  @IsString()
  @MaxLength(40, { message: 'El número de pedido es demasiado largo' })
  numeroPedido?: string;

  @IsOptional()
  @Transform(recortar)
  @IsString()
  @MaxLength(1000, { message: 'El comentario puede tener hasta 1000 caracteres' })
  comentario?: string;
}
