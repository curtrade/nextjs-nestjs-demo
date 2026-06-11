import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, registerUser, resetDb, seedCatalog } from './helpers';

interface OrderBody {
  id: string;
  total: number;
  status: string;
  items: { title: string; price: number; quantity: number }[];
}

interface CartBody {
  id: string;
}

describe('Orders (e2e)', () => {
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

  async function prepareCartWithItem(): Promise<string> {
    const { products } = await seedCatalog(app);
    const cart = await request(app.getHttpServer()).post('/carts').expect(201);
    const cartId = (cart.body as CartBody).id;
    await request(app.getHttpServer())
      .post(`/carts/${cartId}/items`)
      .send({ productId: products[0].id, quantity: 2 })
      .expect(201);
    return cartId;
  }

  it('POST /orders — 401 без токена', async () => {
    await request(app.getHttpServer())
      .post('/orders')
      .send({ cartId: 'x' })
      .expect(401);
  });

  it('POST /orders — создаёт заказ со снапшотом и удаляет корзину', async () => {
    const cartId = await prepareCartWithItem();
    const { accessToken } = await registerUser(app);

    const res = await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ cartId })
      .expect(201);

    const body = res.body as OrderBody;
    expect(body.total).toBe(200_000);
    expect(body.status).toBe('pending');
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({
      title: 'Ноутбук 1',
      price: 100_000,
      quantity: 2,
    });

    await request(app.getHttpServer()).get(`/carts/${cartId}`).expect(404);
  });

  it('POST /orders — 400 для пустой корзины', async () => {
    const cart = await request(app.getHttpServer()).post('/carts');
    const { accessToken } = await registerUser(app);
    await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ cartId: (cart.body as CartBody).id })
      .expect(400);
  });

  it('POST /orders — 404 для несуществующей корзины', async () => {
    const { accessToken } = await registerUser(app);
    await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ cartId: '00000000-0000-0000-0000-000000000000' })
      .expect(404);
  });

  it('GET /orders — возвращает только заказы текущего пользователя', async () => {
    const cartId = await prepareCartWithItem();
    const owner = await registerUser(app, 'owner@test.dev');
    const stranger = await registerUser(app, 'stranger@test.dev');

    await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ cartId })
      .expect(201);

    const ownerList = await request(app.getHttpServer())
      .get('/orders')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
    expect(ownerList.body as OrderBody[]).toHaveLength(1);

    const strangerList = await request(app.getHttpServer())
      .get('/orders')
      .set('Authorization', `Bearer ${stranger.accessToken}`)
      .expect(200);
    expect(strangerList.body).toEqual([]);
  });

  it('GET /orders/:id — 404 для чужого заказа', async () => {
    const cartId = await prepareCartWithItem();
    const owner = await registerUser(app, 'owner@test.dev');
    const stranger = await registerUser(app, 'stranger@test.dev');

    const order = await request(app.getHttpServer())
      .post('/orders')
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .send({ cartId });
    const orderId = (order.body as OrderBody).id;

    await request(app.getHttpServer())
      .get(`/orders/${orderId}`)
      .set('Authorization', `Bearer ${stranger.accessToken}`)
      .expect(404);

    await request(app.getHttpServer())
      .get(`/orders/${orderId}`)
      .set('Authorization', `Bearer ${owner.accessToken}`)
      .expect(200);
  });
});
