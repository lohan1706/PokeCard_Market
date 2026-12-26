import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class AddCardDto {
  @IsUUID('4')
  cardId!: string;

  @IsString()
  @MaxLength(32)
  variant!: string;

  @IsString()
  @MaxLength(32)
  condition!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(9999)
  quantity?: number;
}
