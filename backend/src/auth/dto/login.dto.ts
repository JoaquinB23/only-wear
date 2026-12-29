import { IsString } from 'class-validator';
import { Email } from './email.decorator';

export class LoginDto {
  @Email()
  email: string;

  @IsString()
  password: string;
}
