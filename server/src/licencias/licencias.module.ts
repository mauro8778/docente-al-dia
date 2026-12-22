import { Module } from '@nestjs/common';
import { AnalisisCertificadoService } from './analisis-certificado.service';
import { LicenciasController } from './licencias.controller';
import { LicenciasService } from './licencias.service';

@Module({
  controllers: [LicenciasController],
  providers: [LicenciasService, AnalisisCertificadoService],
  exports: [LicenciasService],
})
export class LicenciasModule {}
