import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, resetDb, seedCatalog } from './helpers';

describe('GET /categories (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });

  beforeEach(async () => {
    await resetDb(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it('возвращает категории по алфавиту', async () => {
    await seedCatalog(app);
    const res = await request(app.getHttpServer())
      .get('/categories')
      .expect(200);
    const body = res.body as { name: string; slug: string }[];
    expect(body).toHaveLength(2);
    expect(body[0]).toMatchObject({ name: 'Мыши', slug: 'mice' });
    expect(body[1]).toMatchObject({ name: 'Ноутбуки', slug: 'laptops' });
  });

  it('возвращает пустой массив без данных', async () => {
    const res = await request(app.getHttpServer())
      .get('/categories')
      .expect(200);
    expect(res.body).toEqual([]);
  });
});
