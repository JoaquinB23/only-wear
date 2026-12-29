import { IsString, MinLength } from 'class-validator';
import { Email } from './email.decorator';

export class VerificarDto {
  @IsString()
  token: string;
}

export class RecuperarDto {
  @Email()
  email: string;
}

export class RestablecerDto {
  @IsString()
  token: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  password: string;
}
