import { IsBoolean } from 'class-validator';

export class UpdateAlertDto {
  @IsBoolean()
  isActive!: boolean;
}
