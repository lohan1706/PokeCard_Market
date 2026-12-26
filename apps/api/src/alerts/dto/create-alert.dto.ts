import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CreateAlertDto {
  @IsUUID('4')
  cardId!: string;

  @IsString()
  @MaxLength(32)
  variant!: string;

  @IsIn(['ABOVE', 'BELOW'])
  direction!: 'ABOVE' | 'BELOW';

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999)
  threshold!: number;
}
