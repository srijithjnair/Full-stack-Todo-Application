import { Injectable, NotFoundException } from '@nestjs/common';
import { Priority } from '@prisma/client';
import { CreateTaskDto } from './dto/create-task.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { DatabaseService } from '../database/database.service';

@Injectable()
export class TasksService {
  constructor(private readonly db: DatabaseService) {}

  async create(createTaskDto: CreateTaskDto, userId: string) {
    return this.db.task.create({
      data : {
        ...createTaskDto, 
        user : { connect: { id: userId } },
      }});
  }

  async findAll(userId: string, priority?: Priority, completed?: boolean) {
      return this.db.task.findMany({ 
        where: {
          userId, 
          ...(priority && { priority }),//is there a value and if yes, what value
          ...(completed !== undefined && { completed }), //checking for undefined as no matter if its true or false, but not undefined
        }, 
      });
  }

  async findOne(id: string, userId: string) {
    const task = await this.db.task.findUnique({ 
      where: { id }
    });
    if(!task || task.userId !== userId) {
      throw new NotFoundException(`Task with ID ${id} not found`);
    }
    return task;
  }

  async update(id: string, userId: string, updateTaskDto: UpdateTaskDto) {
    await this.findOne(id, userId); // Check if the task exists before updating
    return this.db.task.update({  //mutation
      where: { id },
      data: updateTaskDto 
    });
  }

  async remove(id: string, userId: string) {
    await this.findOne(id, userId); // Check if the task exists before deleting
    return this.db.task.delete({ //mutation
      where: { id } 
    });
  }
}
