import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, registerUser, resetDb, seedCatalog } from './helpers';

interface ReviewBody {
  id: string;
  rating: number;
  text: string;
  user?: { id: string; name: string };
}

describe('Reviews (e2e)', () => {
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

  it('GET /products/:slug/reviews — пустой список', async () => {
    await seedCatalog(app);
    const res = await request(app.getHttpServer())
      .get('/products/laptop-1/reviews')
      .expect(200);
    expect(res.body).toEqual([]);
  });

  it('GET /products/:slug/reviews — 404 для неизвестного товара', async () => {
    await request(app.getHttpServer())
      .get('/products/nope/reviews')
      .expect(404);
  });

  it('POST /products/:slug/reviews — 401 без токена', async () => {
    await seedCatalog(app);
    await request(app.getHttpServer())
      .post('/products/laptop-1/reviews')
      .send({ rating: 5, text: 'Отлично' })
      .expect(401);
  });

  it('POST + GET: создаёт отзыв и возвращает его с автором', async () => {
    await seedCatalog(app);
    const { accessToken } = await registerUser(app);

    const created = await request(app.getHttpServer())
      .post('/products/laptop-1/reviews')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rating: 5, text: 'Отличный ноутбук' })
      .expect(201);
    expect((created.body as ReviewBody).rating).toBe(5);
    // Ответ POST обязан совпадать по форме со списком (тип Review
    // с автором) — клиенту незачем делать повторный GET ради имени.
    expect((created.body as ReviewBody).user?.name).toBe('Тест');

    const list = await request(app.getHttpServer())
      .get('/products/laptop-1/reviews')
      .expect(200);
    const reviews = list.body as ReviewBody[];
    expect(reviews).toHaveLength(1);
    expect(reviews[0].text).toBe('Отличный ноутбук');
    expect(reviews[0].user?.name).toBe('Тест');

    const detail = await request(app.getHttpServer())
      .get('/products/laptop-1')
      .expect(200);
    const product = detail.body as {
      rating: { average: number; count: number };
    };
    expect(product.rating).toEqual({ average: 5, count: 1 });
  });

  it('POST — 400 при rating вне диапазона 1..5', async () => {
    await seedCatalog(app);
    const { accessToken } = await registerUser(app);
    await request(app.getHttpServer())
      .post('/products/laptop-1/reviews')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ rating: 6, text: 'x' })
      .expect(400);
  });
});
