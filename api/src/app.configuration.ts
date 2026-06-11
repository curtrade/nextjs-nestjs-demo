import { Configuration, Value } from '@itgorillaz/configify';
import { IsInt, IsNotEmpty, Min } from 'class-validator';

@Configuration()
export class AppConfiguration {
  @IsInt()
  @Min(1)
  @Value('PORT', { parse: parseInt, default: 3001 })
  port: number;

  @IsNotEmpty()
  @Value('JWT_SECRET')
  jwtSecret: string;

  @IsNotEmpty()
  @Value('CORS_ORIGIN', { default: 'http://localhost:3000' })
  corsOrigin: string;

  @IsInt()
  @Min(0)
  @Value('REVIEWS_DELAY_MS', { parse: parseInt, default: 0 })
  reviewsDelayMs: number;
}
