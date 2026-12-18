import { INestApplication } from '@nestjs/common';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './bootstrap-app';
import { authHeaders, provisionCommunity, uniqueEmail } from './test-helpers';

describe('Single HOA boundaries (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  function install() {
    return provisionCommunity(app, 'Test HOA', {
      firstName: 'Alpha',
      lastName: 'Owner',
      email: uniqueEmail('alpha'),
      password: 'Str0ng!Pass',
    });
  }

  it('excludes foreign events from lists, reads and writes', async () => {
    const { agent, accessToken } = await install();
    const headers = authHeaders(accessToken);
    const prisma = app.get(PrismaService);
    const foreign = await prisma.community.create({
      data: { code: 'OLD', slug: 'old', displayName: 'Legacy HOA' },
    });
    const event = await prisma.event.create({
      data: {
        communityId: foreign.id,
        title: 'Foreign event',
        startAt: new Date(),
      },
    });
    const url = `/api/events/${event.id}`;
    const list = await agent.get('/api/events').set(headers).expect(200);
    expect(list.body.data).not.toContainEqual(
      expect.objectContaining({ id: event.id }),
    );
    await agent.get(url).set(headers).expect(404);
    await agent.put(url).set(headers).send({ title: 'Changed' }).expect(404);
    await agent.delete(url).set(headers).expect(404);
    expect(await prisma.event.findUnique({ where: { id: event.id } })).toEqual(
      event,
    );
  });

  it('lets the president enable, disable and restore pets', async () => {
    const { agent, accessToken } = await install();
    const headers = authHeaders(accessToken);
    const options = await agent
      .get('/api/features/optional')
      .set(headers)
      .expect(200);
    const modules = options.body.data as { id: string; name: string }[];
    const pets = modules.find((item) => item.name.startsWith('Pet '));
    expect(pets).toBeDefined();
    for (const enabled of [true, false, true]) {
      await agent
        .patch(`/api/features/optional/${pets!.id}`)
        .set(headers)
        .send({ enabled })
        .expect(200);
      await agent
        .get('/api/pets')
        .set(headers)
        .expect(enabled ? 200 : 403);
    }
  });
});
