import { IsOptional, IsString, MaxLength, IsNotEmpty } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  @IsNotEmpty()
  displayName?: string;

   @IsOptional()
  @IsString()
  @MaxLength(300)
  bio?: string;
}