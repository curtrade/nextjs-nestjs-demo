import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { createTestApp, resetDb } from './helpers';

const VALID = { email: 'user@test.dev', password: 'Password123', name: 'Тест' };

interface AuthBody {
  accessToken: string;
  user: { id: string; email: string; name: string };
}

describe('Auth (e2e)', () => {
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

  it('POST /auth/register — 201, токен и user без пароля', async () => {
    const res = await request(app.getHttpServer())
      .post('/auth/register')
      .send(VALID)
      .expect(201);
    const body = res.body as AuthBody;
    expect(typeof body.accessToken).toBe('string');
    expect(typeof body.user.id).toBe('string');
    expect(body.user.email).toBe(VALID.email);
    expect(body.user.name).toBe(VALID.name);
    expect(body.user).not.toHaveProperty('password');
  });

  it('POST /auth/register — 409 при повторном email', async () => {
    await request(app.getHttpServer()).post('/auth/register').send(VALID);
    await request(app.getHttpServer())
      .post('/auth/register')
      .send(VALID)
      .expect(409);
  });

  it('POST /auth/register — 400 при коротком пароле', async () => {
    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ ...VALID, password: '123' })
      .expect(400);
  });

  it('POST /auth/login — 200 при верных данных', async () => {
    await request(app.getHttpServer()).post('/auth/register').send(VALID);
    const res = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: VALID.email, password: VALID.password })
      .expect(200);
    const body = res.body as AuthBody;
    expect(body.accessToken).toEqual(expect.any(String));
  });

  it('POST /auth/login — 401 при неверном пароле', async () => {
    await request(app.getHttpServer()).post('/auth/register').send(VALID);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: VALID.email, password: 'wrong-pass' })
      .expect(401);
  });

  it('GET /auth/me — 200 с токеном, 401 без', async () => {
    const reg = await request(app.getHttpServer())
      .post('/auth/register')
      .send(VALID);
    const { accessToken } = reg.body as AuthBody;

    const me = await request(app.getHttpServer())
      .get('/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);
    expect((me.body as AuthBody['user']).email).toBe(VALID.email);

    await request(app.getHttpServer()).get('/auth/me').expect(401);
  });
});
