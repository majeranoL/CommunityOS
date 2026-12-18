import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import cookieParser from 'cookie-parser';

import { PrismaService } from '../src/prisma/prisma.service';
import { TEST_DATABASE_NAME } from './test-db';
import { AppModule } from '../src/app.module';
import { PrismaExceptionFilter } from '../src/common/filters/prisma-exception.filter';

let testDb: PrismaService;

beforeEach(async () => {
  const [db] = await testDb.$queryRaw<{ name: string }[]>`
    SELECT current_database() AS name
  `;
  if (process.env.NODE_ENV !== 'test' || db.name !== TEST_DATABASE_NAME) {
    throw new Error('Expected the isolated E2E database.');
  }
  await testDb.$executeRaw`TRUNCATE TABLE "Community" CASCADE`;
});

export async function createTestApp(): Promise<INestApplication> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideGuard(ThrottlerGuard)
    .useValue({ canActivate: () => true })
    .compile();

  const app = moduleFixture.createNestApplication();

  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalFilters(new PrismaExceptionFilter());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );

  await app.init();
  testDb = app.get(PrismaService);
  return app;
}
