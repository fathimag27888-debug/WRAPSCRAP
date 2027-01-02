import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { env } from './config/env';
import { Client } from 'pg';
import { startLocalDatabase } from './database/database-recovery';

async function ensureDatabaseBeforeStart() {
  const client = new Client({ connectionString: env.databaseUrl, connectionTimeoutMillis: 3000 });
  try {
    await client.connect();
    await client.query('SELECT 1');
    await client.end();
  } catch {
    await client.end().catch(() => undefined);
    console.warn('[Database] Not reachable at startup. Trying to start local PostgreSQL...');
    const started = await startLocalDatabase(env.databaseUrl);
    if (started) {
      console.log('[Database] Started PostgreSQL container. Waiting for it...');
      for (let i = 0; i < 20; i += 1) {
        await new Promise((r) => setTimeout(r, 1500));
        const probe = new Client({ connectionString: env.databaseUrl, connectionTimeoutMillis: 2000 });
        try {
          await probe.connect();
          await probe.query('SELECT 1');
          await probe.end();
          console.log('[Database] PostgreSQL is ready.');
          return;
        } catch {
          await probe.end().catch(() => undefined);
        }
      }
    }
    console.warn('[Database] Still not reachable. The database monitor will keep retrying.');
  }
}

async function bootstrap() {
  await ensureDatabaseBeforeStart();
  const app = await NestFactory.create(AppModule);
  app.enableShutdownHooks();
  app.use(helmet());
  app.enableCors({
    origin: [env.webOrigin, 'http://localhost:3000'],
    credentials: true,
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('WRAPSCRAP Enterprise API')
    .setDescription('Waste Collection, Scrap Trading, Recycling & Logistics Management Ecosystem')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(env.port);
  console.log(`WRAPSCRAP NestJS API listening on http://localhost:${env.port} (Docs: /api/docs)`);
}

bootstrap();
