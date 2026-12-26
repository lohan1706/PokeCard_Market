import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsString, IsUUID, Max, MaxLength, Min, ValidateIf } from 'class-validator';

export class CreateAlertDto {
  @ValidateIf((dto: CreateAlertDto) => !dto.sealedProductId)
  @IsUUID('4')
  cardId?: string;

  @ValidateIf((dto: CreateAlertDto) => !dto.sealedProductId)
  @IsString()
  @MaxLength(32)
  variant?: string;

  @ValidateIf((dto: CreateAlertDto) => !dto.cardId)
  @IsUUID('4')
  sealedProductId?: string;

  @IsIn(['ABOVE', 'BELOW'])
  direction!: 'ABOVE' | 'BELOW';

  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999999)
  threshold!: number;
}
