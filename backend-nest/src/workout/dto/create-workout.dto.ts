import {
  IsNotEmpty,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateWorkoutDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;
}