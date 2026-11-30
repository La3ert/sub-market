import { PrismaClient } from '@prisma/client';

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error(
    'DATABASE_URL is not set. Run this script via "npm run db:test:create".',
  );
  process.exit(1);
}

const targetUrl = new URL(databaseUrl);
const databaseName = decodeURIComponent(targetUrl.pathname.replace(/^\//, ''));

if (!databaseName) {
  console.error('DATABASE_URL does not contain a database name.');
  process.exit(1);
}

if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(databaseName)) {
  console.error(
    `Database name "${databaseName}" contains unsupported characters.`,
  );
  process.exit(1);
}

const adminUrl = new URL(targetUrl);
adminUrl.pathname = '/postgres';

const prisma = new PrismaClient({
  datasources: {
    db: {
      url: adminUrl.toString(),
    },
  },
});

try {
  const existing = await prisma.$queryRaw`
    SELECT 1
    FROM pg_database
    WHERE datname = ${databaseName}
  `;

  if (existing.length > 0) {
    console.log(`Test database "${databaseName}" already exists.`);
  } else {
    await prisma.$executeRawUnsafe(`CREATE DATABASE "${databaseName}"`);
    console.log(`Created test database "${databaseName}".`);
  }
} finally {
  await prisma.$disconnect();
}
