import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './bootstrap-app';
import { uniqueEmail } from './test-helpers';

describe('one-time HOA installation', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  const endpoint = '/api/public/hoa';
  const setupKey = process.env.HOA_SETUP_KEY;
  const body = () => ({
    displayName: 'Birch HOA',
    email: uniqueEmail('birch'),
    address: '11 Birch Street, Test City',
    owner: {
      firstName: 'Pat',
      lastName: 'President',
      password: 'TestOwner123!',
    },
    setupKey,
    branding: {
      siteName: 'Birch Portal',
      siteDescription: 'Birch residents portal',
      primaryColor: '#145a74',
      faviconUrl: '/favicon.svg',
    },
    optionalModuleCodes: ['pet-registration'],
  });
  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  });
  afterAll(async () => {
    await app.close();
  });

  it('keeps secrets private and provisions nothing before valid final submission', async () => {
    const http = request(app.getHttpServer());
    expect((await http.get(endpoint + '/setup')).body.data).toEqual({
      state: 'ready',
    });
    expect((await http.get('/api/public/branding')).body.data).toBeNull();
    const invalid = { setupKey: 'wrong-key-'.repeat(4) };
    await http
      .post(endpoint + '/verify-key')
      .send(invalid)
      .expect(403);
    await http
      .post(endpoint + '/signup')
      .send({ ...body(), ...invalid })
      .expect(403);
    const verified = await http
      .post(endpoint + '/verify-key')
      .send({ setupKey })
      .expect(200);
    const codes = verified.body.data.modules.map(
      (x: { code: string }) => x.code,
    );
    expect(codes).toContain('pet-registration');
    expect(codes).not.toContain('documents');
    expect(await prisma.community.count()).toBe(0);
    const dto = body();
    await http
      .post(endpoint + '/signup')
      .send({ ...dto, optionalModuleCodes: ['not-a-module'] })
      .expect(400);
    expect(await prisma.community.count()).toBe(0);
    expect(await prisma.account.count({ where: { email: dto.email } })).toBe(0);
    await http
      .post(endpoint + '/signup')
      .send({ ...dto, branding: { primaryColor: 'blue' } })
      .expect(400);
    await http
      .post(endpoint + '/signup')
      .send({ ...dto, owner: { ...dto.owner, password: 'a' } })
      .expect(400);
  });

  it('creates a single President and selected modules atomically, then permanently closes both setup actions', async () => {
    const http = request(app.getHttpServer());
    const first = body(),
      second = body();
    const results = await Promise.all(
      [first, second].map((data) => http.post(endpoint + '/signup').send(data)),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect([403, 409]).toContain(results.find((r) => r.status !== 201)?.status);
    expect(await prisma.community.count()).toBe(1);
    const ok = results.find((r) => r.status === 201)!;
    const authorization = 'Bearer ' + ok.body.data.session.accessToken;
    expect((await http.get(endpoint + '/setup')).body.data).toEqual({
      state: 'installed',
    });
    await http
      .post(endpoint + '/verify-key')
      .send({ setupKey })
      .expect(403);
    await http
      .post(endpoint + '/signup')
      .send(body())
      .expect(403);
    const brand = (await http.get('/api/public/branding')).body.data;
    expect(brand).toMatchObject({
      displayName: 'Birch HOA',
      siteName: 'Birch Portal',
      primaryColor: '#145a74',
    });
    expect(Object.keys(brand).sort()).toEqual(
      [
        'displayName',
        'siteName',
        'siteDescription',
        'primaryColor',
        'accentColor',
        'sidebarColor',
        'faviconUrl',
        'logoUrl',
      ].sort(),
    );
    const features = (
      await http
        .get('/api/features')
        .set('Authorization', authorization)
        .expect(200)
    ).body.data;
    expect(features.map((f: { code: string }) => f.code)).toEqual(
      expect.arrayContaining(['documents', 'pet-registration']),
    );
    expect(features.map((f: { code: string }) => f.code)).not.toContain(
      'vehicle-stickers',
    );
    expect(
      features.find((f: { code: string }) => f.code === 'pet-registration')
        .config.verificationMode,
    ).toBe('auto');
    await http
      .patch('/api/communities/me/branding')
      .send({ siteName: 'Other' })
      .expect(401);
    await http
      .patch('/api/communities/me/branding')
      .set('Authorization', authorization)
      .send({
        siteName: 'Cedar Portal',
        faviconUrl: '',
        logoUrl: '/api/uploads/private-image',
      })
      .expect(200);
    expect((await http.get('/api/public/branding')).body.data).toMatchObject({
      siteName: 'Cedar Portal',
      faviconUrl: null,
      logoUrl: null,
    });
    const editor = await http
      .get('/api/communities/me/branding')
      .set('Authorization', authorization)
      .expect(200);
    expect(editor.body.data.logoUrl).toBe('/api/uploads/private-image');
    await prisma.community.update({
      where: { id: ok.body.data.community.id },
      data: { deletedAt: new Date() },
    });
    expect((await http.get(endpoint + '/setup')).body.data).toEqual({
      state: 'installed',
    });
    expect((await http.get('/api/public/branding')).body.data).toBeNull();
    await http
      .post(endpoint + '/signup')
      .send(body())
      .expect(403);
  });

  it('does not allow setup without a server key', async () => {
    const original = process.env.HOA_SETUP_KEY;
    try {
      delete process.env.HOA_SETUP_KEY;
      const http = request(app.getHttpServer());
      expect((await http.get(endpoint + '/setup')).body.data).toEqual({
        state: 'disabled',
      });
      await http
        .post(endpoint + '/verify-key')
        .send({ setupKey })
        .expect(403);
    } finally {
      process.env.HOA_SETUP_KEY = original;
    }
  });
});
