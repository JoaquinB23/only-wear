import { IsUUID } from 'class-validator';

export class CreatePreferenceDto {
  @IsUUID()
  pedidoId: string;
}