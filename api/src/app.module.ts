import { Module } from '@nestjs/common';
import { ConfigifyModule } from '@itgorillaz/configify';
import { AppController } from './app.controller';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [ConfigifyModule.forRootAsync(), PrismaModule],
  controllers: [AppController],
  providers: [],
})
export class AppModule {}
