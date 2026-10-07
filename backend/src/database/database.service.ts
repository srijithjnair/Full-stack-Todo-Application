import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class DatabaseService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    // Initialization logic here
    await this.$connect();
  }

  async onModuleDestroy(){
    await this.$disconnect();
  }
}
