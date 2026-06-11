import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Product } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { setupApp } from '../src/setup-app';

export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication<INestApplication<App>>();
  setupApp(app);
  await app.init();
  return app;
}

export async function resetDb(app: INestApplication<App>): Promise<void> {
  const prisma = app.get(PrismaService);
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.review.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
}

export async function seedCatalog(app: INestApplication<App>) {
  const prisma = app.get(PrismaService);
  const category = await prisma.category.create({
    data: { name: 'Ноутбуки', slug: 'laptops' },
  });
  const other = await prisma.category.create({
    data: { name: 'Мыши', slug: 'mice' },
  });
  const products: Product[] = [];
  for (const n of [1, 2, 3]) {
    products.push(
      await prisma.product.create({
        data: {
          slug: `laptop-${n}`,
          title: `Ноутбук ${n}`,
          description: `Описание ноутбука ${n}`,
          price: n * 100_000,
          imageUrl: `https://picsum.photos/seed/laptop-${n}/800/600`,
          stock: 5,
          categoryId: category.id,
        },
      }),
    );
  }
  return { category, other, products };
}

export interface TestAuthSession {
  accessToken: string;
  user: { id: string; email: string; name: string };
}

export async function registerUser(
  app: INestApplication<App>,
  email = 'user@test.dev',
): Promise<TestAuthSession> {
  const res = await request(app.getHttpServer())
    .post('/auth/register')
    .send({ email, password: 'Password123', name: 'Тест' })
    .expect(201);
  return res.body as TestAuthSession;
}
