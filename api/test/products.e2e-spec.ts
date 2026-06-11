import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, resetDb, seedCatalog } from './helpers';

interface ProductsPage {
  items: { slug: string; price: number; category: { slug: string } }[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

describe('Products (e2e)', () => {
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

  describe('GET /products', () => {
    it('возвращает страницу с метаданными и категорией товара', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products')
        .expect(200);
      const body = res.body as ProductsPage;
      expect(body.total).toBe(3);
      expect(body.page).toBe(1);
      expect(body.limit).toBe(12);
      expect(body.pages).toBe(1);
      expect(body.items).toHaveLength(3);
      expect(body.items[0].category.slug).toBe('laptops');
    });

    it('пагинирует через page и limit', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products?page=2&limit=2')
        .expect(200);
      const body = res.body as ProductsPage;
      expect(body.items).toHaveLength(1);
      expect(body.pages).toBe(2);
    });

    it('ищет по подстроке в названии', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products')
        .query({ search: 'Ноутбук 2' })
        .expect(200);
      const body = res.body as ProductsPage;
      expect(body.total).toBe(1);
      expect(body.items[0].slug).toBe('laptop-2');
    });

    it('фильтрует по slug категории', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products?category=mice')
        .expect(200);
      const body = res.body as ProductsPage;
      expect(body.total).toBe(0);
    });

    it('сортирует по цене по возрастанию', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products?sort=price_asc')
        .expect(200);
      const body = res.body as ProductsPage;
      const prices = body.items.map((p) => p.price);
      expect(prices).toEqual([100_000, 200_000, 300_000]);
    });

    it('отклоняет неизвестное значение sort', async () => {
      await request(app.getHttpServer()).get('/products?sort=hack').expect(400);
    });
  });

  describe('GET /products/:slug', () => {
    it('возвращает товар с категорией и рейтингом', async () => {
      await seedCatalog(app);
      const res = await request(app.getHttpServer())
        .get('/products/laptop-1')
        .expect(200);
      const body = res.body as {
        title: string;
        category: { slug: string };
        rating: { average: number; count: number };
      };
      expect(body.title).toBe('Ноутбук 1');
      expect(body.category.slug).toBe('laptops');
      expect(body.rating).toEqual({ average: 0, count: 0 });
    });

    it('404 для несуществующего slug', async () => {
      await request(app.getHttpServer()).get('/products/nope').expect(404);
    });
  });
});
