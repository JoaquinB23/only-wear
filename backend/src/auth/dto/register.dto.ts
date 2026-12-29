import { IsOptional, IsString, MinLength } from 'class-validator';
import { Email } from './email.decorator';

export class RegisterDto {
  @Email()
  email: string;

  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  password: string;

  @IsOptional()
  @IsString()
  nombre?: string;
}
