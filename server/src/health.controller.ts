import { Controller, Get } from '@nestjs/common';
import {
  ESTADOS_LICENCIA,
  TIPOS_LICENCIA,
  type EstadoLicencia,
  type TipoLicencia,
} from '@docente-al-dia/shared';

export interface RespuestaSaludApi {
  readonly status: 'ok';
  readonly servicio: string;
  readonly tiposSoportados: readonly TipoLicencia[];
  readonly estadosSoportados: readonly EstadoLicencia[];
}

@Controller('health')
export class HealthController {
  @Get()
  verificarEstado(): RespuestaSaludApi {
    return {
      status: 'ok',
      servicio: 'docente-al-dia-api',
      tiposSoportados: TIPOS_LICENCIA,
      estadosSoportados: ESTADOS_LICENCIA,
    };
  }
}
