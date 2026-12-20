import { Module } from '@nestjs/common';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health.controller';
import { LicenciasModule } from './licencias/licencias.module';

@Module({
  imports: [DatabaseModule, LicenciasModule],
  controllers: [HealthController],
  providers: [],
})
export class AppModule {}
