import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { AppConfiguration } from './app.configuration';
import { setupApp } from './setup-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  setupApp(app);
  const config = app.get(AppConfiguration);
  app.enableCors({ origin: config.corsOrigin, credentials: true });
  await app.listen(config.port);
}
void bootstrap();
