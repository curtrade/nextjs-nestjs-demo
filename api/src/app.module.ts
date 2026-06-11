import { Module } from '@nestjs/common';
import { ConfigifyModule } from '@itgorillaz/configify';

@Module({
  imports: [ConfigifyModule.forRootAsync()],
  controllers: [],
  providers: [],
})
export class AppModule {}
