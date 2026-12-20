import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  Inject,
  Injectable,
  Optional,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import Database from 'better-sqlite3';
import {
  REGLAS_POR_TIPO_LICENCIA,
  type EstadoLicencia,
  type TipoLicencia,
} from '@docente-al-dia/shared';

export const SQLITE_PATH_TOKEN = 'SQLITE_PATH_TOKEN';

interface LicenciaSeed {
  readonly id: string;
  readonly escuela: string;
  readonly tipo: TipoLicencia;
  readonly diasDesdeInicio: number;
  readonly duracionDias: number;
  readonly estado: EstadoLicencia;
  readonly observaciones: string;
  readonly itemsCompletados: number;
  readonly conCertificado: boolean;
}

const CERTIFICADO_DEMO_DATA_URL =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

const LICENCIAS_SEED: readonly LicenciaSeed[] = [
  {
    id: 'lic-001',
    escuela: 'E.E.S. N° 14 - La Plata',
    tipo: 'medica_propia',
    diasDesdeInicio: -1,
    duracionDias: 3,
    estado: 'en_preparacion',
    observaciones:
      'Reposo por cuadro gripal febril. Pendiente validar sello legible del profesional.',
    itemsCompletados: 2,
    conCertificado: false,
  },
  {
    id: 'lic-002',
    escuela: 'E.P. N° 8 - Quilmes',
    tipo: 'atencion_familiar',
    diasDesdeInicio: 0,
    duracionDias: 2,
    estado: 'lista_para_subir',
    observaciones:
      'Cuidado de hija menor. Certificado pediátrico comprimido y listo para cargar en ABC.',
    itemsCompletados: 4,
    conCertificado: true,
  },
  {
    id: 'lic-003',
    escuela: 'E.E.T. N° 2 - Avellaneda',
    tipo: 'examen_estudio',
    diasDesdeInicio: -5,
    duracionDias: 1,
    estado: 'observada',
    observaciones:
      'Observada en portal ABC: falta firma o validación digital en constancia de mesa.',
    itemsCompletados: 3,
    conCertificado: true,
  },
  {
    id: 'lic-004',
    escuela: 'Jardín N° 905 - Morón',
    tipo: 'administrativa',
    diasDesdeInicio: -4,
    duracionDias: 0,
    estado: 'cargada_en_abc',
    observaciones:
      'Día por asunto particular registrado en secretaría con comprobante N° 44819.',
    itemsCompletados: 3,
    conCertificado: false,
  },
  {
    id: 'lic-005',
    escuela: 'E.P. N° 23 - Lomas de Zamora',
    tipo: 'medica_propia',
    diasDesdeInicio: -10,
    duracionDias: 4,
    estado: 'aprobada',
    observaciones: 'Licencia aprobada sin observaciones en el portal ABC.',
    itemsCompletados: 4,
    conCertificado: true,
  },
  {
    id: 'lic-006',
    escuela: 'E.E.S. N° 7 - Tigre',
    tipo: 'atencion_familiar',
    diasDesdeInicio: -4,
    duracionDias: 2,
    estado: 'en_preparacion',
    observaciones:
      'Pendiente actualizar declaración de vínculo familiar en legajo ABC.',
    itemsCompletados: 1,
    conCertificado: false,
  },
  {
    id: 'lic-007',
    escuela: 'C.E.N.S. N° 451 - Bahía Blanca',
    tipo: 'examen_estudio',
    diasDesdeInicio: -15,
    duracionDias: 1,
    estado: 'rechazada',
    observaciones:
      'Rechazada por carga fuera de término; preparar descargo ante Secretaría de Asuntos Docentes.',
    itemsCompletados: 2,
    conCertificado: false,
  },
];

function fechaIsoConDesplazamiento(dias: number): string {
  const fecha = new Date();
  fecha.setUTCHours(12, 0, 0, 0);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private db: Database.Database | null = null;
  private readonly rutaBase: string;

  constructor(
    @Optional() @Inject(SQLITE_PATH_TOKEN) rutaPersonalizada?: string,
  ) {
    this.rutaBase =
      rutaPersonalizada ??
      process.env.SQLITE_PATH ??
      path.resolve(__dirname, '..', '..', 'data', 'docente-al-dia.sqlite');
  }

  onModuleInit(): void {
    this.inicializar();
  }

  onModuleDestroy(): void {
    this.cerrar();
  }

  obtenerConexion(): Database.Database {
    if (!this.db) {
      this.inicializar();
    }
    if (!this.db) {
      throw new Error('No se pudo inicializar la conexión SQLite');
    }
    return this.db;
  }

  cerrar(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
    }
  }

  private inicializar(): void {
    if (this.db) {
      return;
    }

    if (this.rutaBase !== ':memory:') {
      fs.mkdirSync(path.dirname(this.rutaBase), { recursive: true });
    }

    const conexion = new Database(this.rutaBase);
    if (this.rutaBase !== ':memory:') {
      conexion.pragma('journal_mode = WAL');
    }
    conexion.pragma('foreign_keys = ON');

    conexion.exec(`
      CREATE TABLE IF NOT EXISTS licencias (
        id TEXT PRIMARY KEY,
        escuela TEXT NOT NULL,
        tipo TEXT NOT NULL,
        fecha_inicio TEXT NOT NULL,
        fecha_fin TEXT NOT NULL,
        estado TEXT NOT NULL,
        observaciones TEXT NOT NULL DEFAULT '',
        creada_en TEXT NOT NULL,
        actualizada_en TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS checklist_items (
        id TEXT PRIMARY KEY,
        licencia_id TEXT NOT NULL,
        orden INTEGER NOT NULL,
        etiqueta TEXT NOT NULL,
        completado INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (licencia_id) REFERENCES licencias(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS certificados (
        licencia_id TEXT PRIMARY KEY,
        nombre_original TEXT NOT NULL,
        nombre_optimizado TEXT NOT NULL,
        peso_original_bytes INTEGER NOT NULL,
        peso_optimizado_bytes INTEGER NOT NULL,
        mime_type TEXT NOT NULL,
        data_url TEXT NOT NULL,
        optimizado_en TEXT NOT NULL,
        FOREIGN KEY (licencia_id) REFERENCES licencias(id) ON DELETE CASCADE
      );
    `);

    this.db = conexion;
    this.cargarSeedInicialSiVacia(conexion);
  }

  private cargarSeedInicialSiVacia(conexion: Database.Database): void {
    const conteo = conexion
      .prepare('SELECT COUNT(*) AS total FROM licencias')
      .get() as { total: number } | undefined;

    if (!conteo || conteo.total > 0) {
      return;
    }

    const insertarLicencia = conexion.prepare(`
      INSERT INTO licencias (
        id, escuela, tipo, fecha_inicio, fecha_fin, estado, observaciones, creada_en, actualizada_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertarChecklist = conexion.prepare(`
      INSERT INTO checklist_items (id, licencia_id, orden, etiqueta, completado)
      VALUES (?, ?, ?, ?, ?)
    `);

    const insertarCertificado = conexion.prepare(`
      INSERT INTO certificados (
        licencia_id, nombre_original, nombre_optimizado, peso_original_bytes,
        peso_optimizado_bytes, mime_type, data_url, optimizado_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const ejecutarSeed = conexion.transaction(() => {
      const baseTiempo = Date.now();

      LICENCIAS_SEED.forEach((seed, indice) => {
        const fechaInicio = fechaIsoConDesplazamiento(seed.diasDesdeInicio);
        const fechaFin = fechaIsoConDesplazamiento(
          seed.diasDesdeInicio + seed.duracionDias,
        );
        const marcaTemporal = new Date(
          baseTiempo - indice * 60 * 60 * 1000,
        ).toISOString();

        insertarLicencia.run(
          seed.id,
          seed.escuela,
          seed.tipo,
          fechaInicio,
          fechaFin,
          seed.estado,
          seed.observaciones,
          marcaTemporal,
          marcaTemporal,
        );

        const checklistBase = REGLAS_POR_TIPO_LICENCIA[seed.tipo].checklistBase;
        checklistBase.forEach((etiqueta, orden) => {
          const completado = orden < seed.itemsCompletados ? 1 : 0;
          insertarChecklist.run(
            `${seed.id}-item-${orden + 1}`,
            seed.id,
            orden,
            etiqueta,
            completado,
          );
        });

        if (seed.conCertificado) {
          insertarCertificado.run(
            seed.id,
            `certificado_${seed.id}_original.jpg`,
            `certificado_${seed.id}_abc.jpg`,
            3_450_000,
            420_000,
            'image/jpeg',
            CERTIFICADO_DEMO_DATA_URL,
            marcaTemporal,
          );
        }
      });
    });

    ejecutarSeed();
  }
}
