import { IsBoolean } from 'class-validator';

export class SetProductVisibilityDto {
  @IsBoolean()
  visible!: boolean;
}
