import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, resetDb, seedCatalog } from './helpers';

interface CartBody {
  id: string;
  items: {
    id: string;
    quantity: number;
    product: { slug: string; price: number };
  }[];
  totalQuantity: number;
  totalPrice: number;
}

describe('Carts (e2e)', () => {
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

  async function createCart(): Promise<string> {
    const res = await request(app.getHttpServer()).post('/carts').expect(201);
    return (res.body as CartBody).id;
  }

  it('POST /carts — создаёт пустую корзину', async () => {
    const res = await request(app.getHttpServer()).post('/carts').expect(201);
    const body = res.body as CartBody;
    expect(typeof body.id).toBe('string');
    expect(body.items).toEqual([]);
    expect(body.totalQuantity).toBe(0);
    expect(body.totalPrice).toBe(0);
  });

  it('GET /carts/:id — 404 для несуществующей', async () => {
    await request(app.getHttpServer())
      .get('/carts/00000000-0000-0000-0000-000000000000')
      .expect(404);
  });

  it('POST items — добавляет товар и считает итоги', async () => {
    const { products } = await seedCatalog(app);
    const cartId = await createCart();

    const res = await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 2 })
      .expect(201);

    const body = res.body as CartBody;
    expect(body.items).toHaveLength(1);
    expect(body.items[0].product.slug).toBe('laptop-1');
    expect(body.totalQuantity).toBe(2);
    expect(body.totalPrice).toBe(200_000);
  });

  it('POST items — повторное добавление инкрементит количество', async () => {
    const { products } = await seedCatalog(app);
    const cartId = await createCart();
    await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 1 });
    const res = await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 2 })
      .expect(201);
    const body = res.body as CartBody;
    expect(body.items).toHaveLength(1);
    expect(body.items[0].quantity).toBe(3);
  });

  it('POST items — 404 для неизвестного товара', async () => {
    const cartId = await createCart();
    await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: '00000000-0000-0000-0000-000000000000', quantity: 1 })
      .expect(404);
  });

  it('PATCH items/:itemId — меняет количество', async () => {
    const { products } = await seedCatalog(app);
    const cartId = await createCart();
    const added = await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 1 });
    const itemId = (added.body as CartBody).items[0].id;

    const res = await request(app.getHttpServer())
      .patch(`/carts/${cartId}/items/${itemId}`)
      .send({ quantity: 5 })
      .expect(200);
    expect((res.body as CartBody).items[0].quantity).toBe(5);
  });

  it('PATCH — 404 для item из другой корзины', async () => {
    const { products } = await seedCatalog(app);
    const cartA = await createCart();
    const cartB = await createCart();
    const added = await request(app.getHttpServer())
      .post(`/carts/${cartA}/items`)
      .send({ productId: products[0].id, quantity: 1 });
    const itemId = (added.body as CartBody).items[0].id;

    await request(app.getHttpServer())
      .patch(`/carts/${cartB}/items/${itemId}`)
      .send({ quantity: 5 })
      .expect(404);
  });

  it('DELETE items/:itemId — удаляет позицию', async () => {
    const { products } = await seedCatalog(app);
    const cartId = await createCart();
    const added = await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 1 });
    const itemId = (added.body as CartBody).items[0].id;

    const res = await request(app.getHttpServer())
      .delete(`/carts/${cartId}/items/${itemId}`)
      .expect(200);
    const body = res.body as CartBody;
    expect(body.items).toEqual([]);
    expect(body.totalPrice).toBe(0);
  });
});
