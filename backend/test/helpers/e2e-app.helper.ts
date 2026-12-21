import { INestApplication, ValidationPipe } from '@nestjs/common';
import { PrismaService } from '../../src/prisma.service.js';
import request from 'supertest';
import { Test, TestingModuleBuilder } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../../src/app.module.js';
import * as bcrypt from 'bcrypt';

export interface E2eContext {
  app: INestApplication;
  api: ReturnType<typeof request>;
  prisma: PrismaService;
}

export interface CreateE2eContextOptions {
  configureBuilder?: (builder: TestingModuleBuilder) => TestingModuleBuilder;
}

export interface CleanupTargets {
  userEmails?: Array<string | undefined>;
  companyIds?: Array<string | undefined>;
}

export function createTestTag(): string {
  return `${Date.now()}-${randomUUID().slice(0, 8)}`;
}

export async function createE2eContext(
  options?: CreateE2eContextOptions,
): Promise<E2eContext> {
  let builder = Test.createTestingModule({
    imports: [AppModule],
  });

  if (options?.configureBuilder) {
    builder = options.configureBuilder(builder);
  }

  const moduleFixture = await builder.compile();

  const app = moduleFixture.createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  const api = request(app.getHttpServer());

  const prisma = app.get(PrismaService);

  return {
    app,
    api,
    prisma,
  };
}

export function hashTestPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 4);
}

export async function loginAs(
  api: E2eContext['api'],
  email: string,
  password: string,
): Promise<string> {
  const res = await api
    .post('/auth/login')
    .send({ email, password })
    .expect(201);

  return res.body.token;
}

async function cleanupTestEntities(
  prisma: PrismaService,
  targets: CleanupTargets,
): Promise<void> {
  const userEmails = targets.userEmails?.filter((v): v is string => Boolean(v));

  if (userEmails?.length) {
    await prisma.user.deleteMany({
      where: {
        email: {
          in: userEmails,
        },
      },
    });
  }

  const companyIds = targets.companyIds?.filter((v): v is string => Boolean(v));

  if (companyIds?.length) {
    await prisma.company.deleteMany({
      where: {
        id: {
          in: companyIds,
        },
      },
    });
  }
}

export async function closeE2eContext(
  ctx?: E2eContext,
  cleanupTargets?: CleanupTargets,
): Promise<void> {
  try {
    if (cleanupTargets && ctx) {
      await cleanupTestEntities(ctx.prisma, cleanupTargets);
    }
  } finally {
    if (ctx?.app) await ctx.app.close();
  }
}
