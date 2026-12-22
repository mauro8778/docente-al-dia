import 'reflect-metadata';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

function cargarEnvLocal(): void {
  const rutaEnv = path.resolve(__dirname, '..', '.env');
  if (!fs.existsSync(rutaEnv)) {
    return;
  }
  const lineas = fs.readFileSync(rutaEnv, 'utf8').split(/\r?\n/);
  for (const linea of lineas) {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith('#')) {
      continue;
    }
    const separador = limpia.indexOf('=');
    if (separador <= 0) {
      continue;
    }
    const clave = limpia.slice(0, separador).trim();
    const valor = limpia
      .slice(separador + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
    if (clave && process.env[clave] === undefined) {
      process.env[clave] = valor;
    }
  }
}

async function bootstrap(): Promise<void> {
  cargarEnvLocal();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  app.useBodyParser('json', { limit: '5mb' });
  app.setGlobalPrefix('api');
  app.enableCors({
    origin: true,
    credentials: true,
  });

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
}

void bootstrap();
