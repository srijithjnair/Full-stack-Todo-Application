// src/tasks/dto/create-task.dto.ts
import { IsString, IsNotEmpty, IsDateString, IsEnum } from 'class-validator';
import { Priority } from '@prisma/client';

export class CreateTaskDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsDateString()
  date!: string;

  @IsEnum(Priority, { message: 'priority must be one of: Low, Normal, High' })
  priority!: Priority;
}