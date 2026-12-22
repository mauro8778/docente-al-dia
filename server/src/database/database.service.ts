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
  readonly numeroTramiteAbc: string | null;
  readonly motivoEstado: string | null;
  readonly itemsCompletados: number;
  readonly conCertificado: boolean;
  readonly conComprobanteAbc: boolean;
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
    numeroTramiteAbc: null,
    motivoEstado: null,
    itemsCompletados: 2,
    conCertificado: false,
    conComprobanteAbc: false,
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
    numeroTramiteAbc: null,
    motivoEstado: null,
    itemsCompletados: 4,
    conCertificado: true,
    conComprobanteAbc: false,
  },
  {
    id: 'lic-003',
    escuela: 'E.E.T. N° 2 - Avellaneda',
    tipo: 'examen_estudio',
    diasDesdeInicio: -5,
    duracionDias: 1,
    estado: 'observada',
    observaciones:
      'Constancia de mesa de examen enviada desde el portal ABC.',
    numeroTramiteAbc: 'ABC-2026-44710',
    motivoEstado: 'Falta firma o validación digital en la constancia de mesa.',
    itemsCompletados: 3,
    conCertificado: true,
    conComprobanteAbc: true,
  },
  {
    id: 'lic-004',
    escuela: 'Jardín N° 905 - Morón',
    tipo: 'administrativa',
    diasDesdeInicio: -4,
    duracionDias: 0,
    estado: 'cargada_en_abc',
    observaciones:
      'Día por asunto particular registrado en secretaría.',
    numeroTramiteAbc: 'ABC-2026-44819',
    motivoEstado: null,
    itemsCompletados: 3,
    conCertificado: false,
    conComprobanteAbc: true,
  },
  {
    id: 'lic-005',
    escuela: 'E.P. N° 23 - Lomas de Zamora',
    tipo: 'medica_propia',
    diasDesdeInicio: -10,
    duracionDias: 4,
    estado: 'aprobada',
    observaciones: 'Licencia aprobada sin observaciones en el portal ABC.',
    numeroTramiteAbc: 'ABC-2026-43902',
    motivoEstado: null,
    itemsCompletados: 4,
    conCertificado: true,
    conComprobanteAbc: true,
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
    numeroTramiteAbc: null,
    motivoEstado: null,
    itemsCompletados: 1,
    conCertificado: false,
    conComprobanteAbc: false,
  },
  {
    id: 'lic-007',
    escuela: 'C.E.N.S. N° 451 - Bahía Blanca',
    tipo: 'examen_estudio',
    diasDesdeInicio: -15,
    duracionDias: 1,
    estado: 'rechazada',
    observaciones:
      'Preparar descargo ante Secretaría de Asuntos Docentes.',
    numeroTramiteAbc: 'ABC-2026-41205',
    motivoEstado: 'Carga fuera de término respecto de la ventana legal de 72 hs.',
    itemsCompletados: 2,
    conCertificado: false,
    conComprobanteAbc: false,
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
        numero_tramite_abc TEXT,
        motivo_estado TEXT,
        fecha_carga_abc TEXT,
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

      CREATE TABLE IF NOT EXISTS comprobantes_abc (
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

      CREATE TABLE IF NOT EXISTS licencia_eventos (
        id TEXT PRIMARY KEY,
        licencia_id TEXT NOT NULL,
        tipo TEXT NOT NULL,
        descripcion TEXT NOT NULL,
        nota TEXT NOT NULL DEFAULT '',
        creado_en TEXT NOT NULL,
        FOREIGN KEY (licencia_id) REFERENCES licencias(id) ON DELETE CASCADE
      );
    `);

    this.asegurarColumnasSeguimiento(conexion);

    this.db = conexion;
    this.cargarSeedInicialSiVacia(conexion);
  }

  private asegurarColumnasSeguimiento(conexion: Database.Database): void {
    const columnas = conexion
      .prepare('PRAGMA table_info(licencias)')
      .all() as Array<{ name: string }>;
    const nombres = new Set(columnas.map((columna) => columna.name));

    if (!nombres.has('numero_tramite_abc')) {
      conexion.exec('ALTER TABLE licencias ADD COLUMN numero_tramite_abc TEXT');
    }
    if (!nombres.has('motivo_estado')) {
      conexion.exec('ALTER TABLE licencias ADD COLUMN motivo_estado TEXT');
    }
    if (!nombres.has('fecha_carga_abc')) {
      conexion.exec('ALTER TABLE licencias ADD COLUMN fecha_carga_abc TEXT');
    }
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
        id, escuela, tipo, fecha_inicio, fecha_fin, estado, observaciones,
        numero_tramite_abc, motivo_estado, fecha_carga_abc, creada_en, actualizada_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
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

    const insertarComprobante = conexion.prepare(`
      INSERT INTO comprobantes_abc (
        licencia_id, nombre_original, nombre_optimizado, peso_original_bytes,
        peso_optimizado_bytes, mime_type, data_url, optimizado_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertarEvento = conexion.prepare(`
      INSERT INTO licencia_eventos (id, licencia_id, tipo, descripcion, nota, creado_en)
      VALUES (?, ?, ?, ?, ?, ?)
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
        const fechaCargaAbc = seed.numeroTramiteAbc ? marcaTemporal : null;

        insertarLicencia.run(
          seed.id,
          seed.escuela,
          seed.tipo,
          fechaInicio,
          fechaFin,
          seed.estado,
          seed.observaciones,
          seed.numeroTramiteAbc,
          seed.motivoEstado,
          fechaCargaAbc,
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

        insertarEvento.run(
          `${seed.id}-ev-1`,
          seed.id,
          'creada',
          'Licencia registrada en DocenteAlDía',
          seed.escuela,
          marcaTemporal,
        );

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
          insertarEvento.run(
            `${seed.id}-ev-2`,
            seed.id,
            'certificado',
            'Certificado médico optimizado y adjunto (< 2 MB)',
            `certificado_${seed.id}_abc.jpg`,
            marcaTemporal,
          );
        }

        if (seed.conComprobanteAbc) {
          insertarComprobante.run(
            seed.id,
            `comprobante_${seed.id}_abc.jpg`,
            `comprobante_${seed.id}_abc.jpg`,
            180_000,
            95_000,
            'image/jpeg',
            CERTIFICADO_DEMO_DATA_URL,
            marcaTemporal,
          );
          insertarEvento.run(
            `${seed.id}-ev-3`,
            seed.id,
            'comprobante',
            'Comprobante de carga en portal ABC guardado',
            seed.numeroTramiteAbc ? `Trámite ${seed.numeroTramiteAbc}` : '',
            marcaTemporal,
          );
        }

        if (seed.motivoEstado) {
          insertarEvento.run(
            `${seed.id}-ev-4`,
            seed.id,
            'estado',
            `Estado actualizado a ${seed.estado === 'observada' ? 'Observada' : 'Rechazada'}`,
            seed.motivoEstado,
            marcaTemporal,
          );
        }
      });
    });

    ejecutarSeed();
  }
}
