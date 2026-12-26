import { Transform } from 'class-transformer';
import { IsEmail, MaxLength } from 'class-validator';

export class ForgotPasswordDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail({ require_tld: false }, { message: 'Adresse e-mail invalide' })
  @MaxLength(254, { message: 'Adresse e-mail trop longue' })
  email!: string;
}
