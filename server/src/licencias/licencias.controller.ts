import {
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  InternalServerErrorException,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import {
  actualizarChecklistItemSchema,
  actualizarEstadoLicenciaSchema,
  adjuntarCertificadoSchema,
  adjuntarComprobanteAbcSchema,
  analizarCertificadoSchema,
  crearLicenciaSchema,
  editarLicenciaSchema,
  filtrosLicenciasSchema,
  type ActualizarChecklistItemInput,
  type ActualizarEstadoLicenciaInput,
  type AdjuntarCertificadoInput,
  type AdjuntarComprobanteAbcInput,
  type AnalizarCertificadoInput,
  type CrearLicenciaInput,
  type EditarLicenciaInput,
  type FiltrosLicencias,
  type LicenciaDetalle,
  type RespuestaPaginadaLicencias,
  type SugerenciaCertificadoIa,
} from '@docente-al-dia/shared';
import { debeSimularError } from '../common/simular-error';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AnalisisCertificadoService } from './analisis-certificado.service';
import { LicenciasService } from './licencias.service';

@Controller('licencias')
export class LicenciasController {
  constructor(
    @Inject(LicenciasService) private readonly licenciasService: LicenciasService,
    @Inject(AnalisisCertificadoService)
    private readonly analisisCertificadoService: AnalisisCertificadoService,
  ) {}

  @Post('analizar-certificado')
  analizarCertificado(
    @Body(new ZodValidationPipe(analizarCertificadoSchema))
    body: AnalizarCertificadoInput,
  ): Promise<SugerenciaCertificadoIa> {
    return this.analisisCertificadoService.analizar(body);
  }

  @Get()
  listar(
    @Query(new ZodValidationPipe(filtrosLicenciasSchema))
    filtros: FiltrosLicencias,
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Query() queryCruda: Record<string, unknown>,
  ): RespuestaPaginadaLicencias {
    if (debeSimularError(headers, queryCruda)) {
      throw new InternalServerErrorException(
        'Fallo simulado del servidor al listar las licencias',
      );
    }
    return this.licenciasService.listar(filtros);
  }

  @Get(':id')
  obtenerPorId(@Param('id') id: string): LicenciaDetalle {
    return this.licenciasService.obtenerPorId(id);
  }

  @Post()
  crear(
    @Body(new ZodValidationPipe(crearLicenciaSchema)) body: CrearLicenciaInput,
  ): LicenciaDetalle {
    return this.licenciasService.crear(body);
  }

  @Patch(':id')
  editar(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(editarLicenciaSchema)) body: EditarLicenciaInput,
  ): LicenciaDetalle {
    return this.licenciasService.editar(id, body);
  }

  @Patch(':id/estado')
  cambiarEstado(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(actualizarEstadoLicenciaSchema))
    body: ActualizarEstadoLicenciaInput,
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Query() queryCruda: Record<string, unknown>,
  ): LicenciaDetalle {
    if (debeSimularError(headers, queryCruda)) {
      throw new InternalServerErrorException(
        'Fallo simulado del servidor para prueba de reversión optimista',
      );
    }
    return this.licenciasService.cambiarEstado(id, body);
  }

  @Patch(':id/checklist/:itemId')
  marcarItemChecklist(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body(new ZodValidationPipe(actualizarChecklistItemSchema))
    body: ActualizarChecklistItemInput,
    @Headers() headers: Record<string, string | string[] | undefined>,
    @Query() queryCruda: Record<string, unknown>,
  ): LicenciaDetalle {
    if (debeSimularError(headers, queryCruda)) {
      throw new InternalServerErrorException(
        'Fallo simulado del servidor para prueba de reversión optimista',
      );
    }
    return this.licenciasService.marcarItemChecklist(id, itemId, body);
  }

  @Put(':id/certificado')
  adjuntarCertificado(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adjuntarCertificadoSchema))
    body: AdjuntarCertificadoInput,
  ): LicenciaDetalle {
    return this.licenciasService.adjuntarCertificado(id, body);
  }

  @Put(':id/comprobante-abc')
  adjuntarComprobanteAbc(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(adjuntarComprobanteAbcSchema))
    body: AdjuntarComprobanteAbcInput,
  ): LicenciaDetalle {
    return this.licenciasService.adjuntarComprobanteAbc(id, body);
  }
}
