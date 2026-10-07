//Handles the HTTP endpoint

import { Controller, Get, Post, Body, Patch, Param, Delete, Query, ParseUUIDPipe, ValidationPipe, UseGuards, Request } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { Priority } from '@prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@Controller('tasks')
@UseGuards(JwtAuthGuard)// must pass 
export class TasksController {
  constructor(private readonly services: TasksService) {}

  @Post()
  create(@Body() createTaskDto: CreateTaskDto, @Request() req: any) {
    return this.services.create(createTaskDto, req.user.userId);//jwtstrategy.validate -> payload.sub -> accessToken -> authservices.genTokens()
  }

  @Get()
  findAll(
    @Request() req: any,
    @Query('priority') priority?: Priority,
    @Query('completed') completed?: string, //params always arrives as strings
  ) {
    const completedBool = completed === undefined ? undefined : completed === 'true';
    return this.services.findAll(req.user.userId, priority, completedBool);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string, @Request() req: any) {
    return this.services.findOne(id, req.user.userId);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string, 
    @Body(ValidationPipe) updateTaskDto: UpdateTaskDto, 
    @Request() req: any) {
    return this.services.update(id, req.user.userId, updateTaskDto);
  }

  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string, @Request() req: any) {
    return this.services.remove(id, req.user.userId);
  }
}


//id always int, but params are always strings, so we need to use ParseIntPipe to convert it to int.