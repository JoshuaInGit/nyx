import {
  IsString,
  IsNotEmpty,
  MaxLength,
  IsNumber,
  Min,
  Max,
  IsIn,
} from 'class-validator';

export class CreatePrDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  exerciseName!: string;

  @IsNumber()
  @Min(0.1)
  @Max(2000)
  weight!: number;

  @IsIn(['kg', 'lb'])
  unit!: string;

  @IsNumber()
  @Min(1)
  @Max(200)
  reps!: number;
}
