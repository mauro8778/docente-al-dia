import { randomUUID } from 'node:crypto';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import {
  REGLAS_POR_TIPO_LICENCIA,
  type ActualizarChecklistItemInput,
  type ActualizarEstadoLicenciaInput,
  type AdjuntarCertificadoInput,
  type CertificadoDetalle,
  type CertificadoMetadata,
  type ChecklistItem,
  type CrearLicenciaInput,
  type EditarLicenciaInput,
  type EstadoLicencia,
  type FiltrosLicencias,
  type Licencia,
  type LicenciaDetalle,
  type RespuestaPaginadaLicencias,
  type TipoLicencia,
} from '@docente-al-dia/shared';
import type Database from 'better-sqlite3';
import { DatabaseService } from '../database/database.service';

interface LicenciaFila {
  readonly id: string;
  readonly escuela: string;
  readonly tipo: TipoLicencia;
  readonly fecha_inicio: string;
  readonly fecha_fin: string;
  readonly estado: EstadoLicencia;
  readonly observaciones: string;
  readonly creada_en: string;
  readonly actualizada_en: string;
}

interface ChecklistFila {
  readonly id: string;
  readonly etiqueta: string;
  readonly completado: number;
}

interface CertificadoMetadataFila {
  readonly nombre_original: string;
  readonly nombre_optimizado: string;
  readonly peso_original_bytes: number;
  readonly peso_optimizado_bytes: number;
  readonly mime_type: 'image/jpeg' | 'image/webp' | 'application/pdf';
  readonly optimizado_en: string;
}

interface CertificadoDetalleFila extends CertificadoMetadataFila {
  readonly data_url: string;
}

@Injectable()
export class LicenciasService {
  constructor(
    @Inject(DatabaseService) private readonly databaseService: DatabaseService,
  ) {}

  listar(filtros: FiltrosLicencias): RespuestaPaginadaLicencias {
    const db = this.databaseService.obtenerConexion();
    const condiciones: string[] = [];
    const parametros: Array<string | number> = [];

    if (filtros.estado !== 'todos') {
      condiciones.push('estado = ?');
      parametros.push(filtros.estado);
    }

    if (filtros.q.length > 0) {
      condiciones.push(
        '(escuela LIKE ? OR observaciones LIKE ? OR tipo LIKE ?)',
      );
      const termino = `%${filtros.q}%`;
      parametros.push(termino, termino, termino);
    }

    const clausulaWhere =
      condiciones.length > 0 ? `WHERE ${condiciones.join(' AND ')}` : '';

    const conteo = db
      .prepare(`SELECT COUNT(*) AS total FROM licencias ${clausulaWhere}`)
      .get(...parametros) as { total: number } | undefined;

    const total = conteo?.total ?? 0;
    const totalPages = total === 0 ? 0 : Math.ceil(total / filtros.pageSize);
    const offset = (filtros.page - 1) * filtros.pageSize;

    const filas = db
      .prepare(
        `
        SELECT id, escuela, tipo, fecha_inicio, fecha_fin, estado, observaciones, creada_en, actualizada_en
        FROM licencias
        ${clausulaWhere}
        ORDER BY creada_en DESC, id ASC
        LIMIT ? OFFSET ?
      `,
      )
      .all(...parametros, filtros.pageSize, offset) as LicenciaFila[];

    const items: Licencia[] = filas.map((fila) => ({
      id: fila.id,
      escuela: fila.escuela,
      tipo: fila.tipo,
      fechaInicio: fila.fecha_inicio,
      fechaFin: fila.fecha_fin,
      estado: fila.estado,
      observaciones: fila.observaciones,
      checklist: this.obtenerChecklist(db, fila.id),
      certificado: this.obtenerCertificadoMetadata(db, fila.id),
      creadaEn: fila.creada_en,
      actualizadaEn: fila.actualizada_en,
    }));

    return {
      items,
      total,
      page: filtros.page,
      pageSize: filtros.pageSize,
      totalPages,
    };
  }

  obtenerPorId(id: string): LicenciaDetalle {
    const db = this.databaseService.obtenerConexion();
    const fila = this.buscarFilaOLanzar404(db, id);

    return {
      id: fila.id,
      escuela: fila.escuela,
      tipo: fila.tipo,
      fechaInicio: fila.fecha_inicio,
      fechaFin: fila.fecha_fin,
      estado: fila.estado,
      observaciones: fila.observaciones,
      checklist: this.obtenerChecklist(db, fila.id),
      certificado: this.obtenerCertificadoDetalle(db, fila.id),
      creadaEn: fila.creada_en,
      actualizadaEn: fila.actualizada_en,
    };
  }

  crear(entrada: CrearLicenciaInput): LicenciaDetalle {
    const db = this.databaseService.obtenerConexion();
    const id = randomUUID();
    const ahora = new Date().toISOString();
    const estadoInicial: EstadoLicencia = 'en_preparacion';
    const checklistBase = REGLAS_POR_TIPO_LICENCIA[entrada.tipo].checklistBase;

    const insertarLicencia = db.prepare(`
      INSERT INTO licencias (
        id, escuela, tipo, fecha_inicio, fecha_fin, estado, observaciones, creada_en, actualizada_en
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertarItem = db.prepare(`
      INSERT INTO checklist_items (id, licencia_id, orden, etiqueta, completado)
      VALUES (?, ?, ?, ?, 0)
    `);

    const transaccion = db.transaction(() => {
      insertarLicencia.run(
        id,
        entrada.escuela,
        entrada.tipo,
        entrada.fechaInicio,
        entrada.fechaFin,
        estadoInicial,
        entrada.observaciones,
        ahora,
        ahora,
      );

      checklistBase.forEach((etiqueta, orden) => {
        insertarItem.run(randomUUID(), id, orden, etiqueta);
      });
    });

    transaccion();
    return this.obtenerPorId(id);
  }

  editar(id: string, entrada: EditarLicenciaInput): LicenciaDetalle {
    const db = this.databaseService.obtenerConexion();
    const actual = this.buscarFilaOLanzar404(db, id);
    const ahora = new Date().toISOString();

    const actualizarLicencia = db.prepare(`
      UPDATE licencias
      SET escuela = ?, tipo = ?, fecha_inicio = ?, fecha_fin = ?, observaciones = ?, actualizada_en = ?
      WHERE id = ?
    `);

    const borrarChecklist = db.prepare(
      'DELETE FROM checklist_items WHERE licencia_id = ?',
    );

    const insertarItem = db.prepare(`
      INSERT INTO checklist_items (id, licencia_id, orden, etiqueta, completado)
      VALUES (?, ?, ?, ?, 0)
    `);

    const transaccion = db.transaction(() => {
      actualizarLicencia.run(
        entrada.escuela,
        entrada.tipo,
        entrada.fechaInicio,
        entrada.fechaFin,
        entrada.observaciones,
        ahora,
        id,
      );

      if (entrada.tipo !== actual.tipo) {
        borrarChecklist.run(id);
        const checklistNuevo =
          REGLAS_POR_TIPO_LICENCIA[entrada.tipo].checklistBase;
        checklistNuevo.forEach((etiqueta, orden) => {
          insertarItem.run(randomUUID(), id, orden, etiqueta);
        });
      }
    });

    transaccion();
    return this.obtenerPorId(id);
  }

  cambiarEstado(
    id: string,
    entrada: ActualizarEstadoLicenciaInput,
  ): LicenciaDetalle {
    const db = this.databaseService.obtenerConexion();
    this.buscarFilaOLanzar404(db, id);
    const ahora = new Date().toISOString();

    db.prepare(
      'UPDATE licencias SET estado = ?, actualizada_en = ? WHERE id = ?',
    ).run(entrada.estado, ahora, id);

    return this.obtenerPorId(id);
  }

  marcarItemChecklist(
    licenciaId: string,
    itemId: string,
    entrada: ActualizarChecklistItemInput,
  ): LicenciaDetalle {
    const db = this.databaseService.obtenerConexion();
    this.buscarFilaOLanzar404(db, licenciaId);
    const ahora = new Date().toISOString();

    const transaccion = db.transaction(() => {
      const resultado = db
        .prepare(
          'UPDATE checklist_items SET completado = ? WHERE id = ? AND licencia_id = ?',
        )
        .run(entrada.completado ? 1 : 0, itemId, licenciaId);

      if (resultado.changes === 0) {
        throw new NotFoundException(
          `No encontramos el requisito ${itemId} en la licencia ${licenciaId}`,
        );
      }

      db.prepare('UPDATE licencias SET actualizada_en = ? WHERE id = ?').run(
        ahora,
        licenciaId,
      );
    });

    transaccion();
    return this.obtenerPorId(licenciaId);
  }

  adjuntarCertificado(
    id: string,
    entrada: AdjuntarCertificadoInput,
  ): LicenciaDetalle {
    const db = this.databaseService.obtenerConexion();
    this.buscarFilaOLanzar404(db, id);
    const ahora = new Date().toISOString();

    const transaccion = db.transaction(() => {
      db.prepare(
        `
        INSERT INTO certificados (
          licencia_id, nombre_original, nombre_optimizado, peso_original_bytes,
          peso_optimizado_bytes, mime_type, data_url, optimizado_en
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(licencia_id) DO UPDATE SET
          nombre_original = excluded.nombre_original,
          nombre_optimizado = excluded.nombre_optimizado,
          peso_original_bytes = excluded.peso_original_bytes,
          peso_optimizado_bytes = excluded.peso_optimizado_bytes,
          mime_type = excluded.mime_type,
          data_url = excluded.data_url,
          optimizado_en = excluded.optimizado_en
      `,
      ).run(
        id,
        entrada.nombreOriginal,
        entrada.nombreOptimizado,
        entrada.pesoOriginalBytes,
        entrada.pesoOptimizadoBytes,
        entrada.mimeType,
        entrada.dataUrl,
        ahora,
      );

      db.prepare('UPDATE licencias SET actualizada_en = ? WHERE id = ?').run(
        ahora,
        id,
      );
    });

    transaccion();
    return this.obtenerPorId(id);
  }

  private buscarFilaOLanzar404(
    db: Database.Database,
    id: string,
  ): LicenciaFila {
    const fila = db
      .prepare(
        `
        SELECT id, escuela, tipo, fecha_inicio, fecha_fin, estado, observaciones, creada_en, actualizada_en
        FROM licencias
        WHERE id = ?
      `,
      )
      .get(id) as LicenciaFila | undefined;

    if (!fila) {
      throw new NotFoundException(`No encontramos la licencia ${id}`);
    }

    return fila;
  }

  private obtenerChecklist(
    db: Database.Database,
    licenciaId: string,
  ): ChecklistItem[] {
    const filas = db
      .prepare(
        `
        SELECT id, etiqueta, completado
        FROM checklist_items
        WHERE licencia_id = ?
        ORDER BY orden ASC
      `,
      )
      .all(licenciaId) as ChecklistFila[];

    return filas.map((fila) => ({
      id: fila.id,
      etiqueta: fila.etiqueta,
      completado: fila.completado === 1,
    }));
  }

  private obtenerCertificadoMetadata(
    db: Database.Database,
    licenciaId: string,
  ): CertificadoMetadata | null {
    const fila = db
      .prepare(
        `
        SELECT nombre_original, nombre_optimizado, peso_original_bytes,
               peso_optimizado_bytes, mime_type, optimizado_en
        FROM certificados
        WHERE licencia_id = ?
      `,
      )
      .get(licenciaId) as CertificadoMetadataFila | undefined;

    if (!fila) {
      return null;
    }

    return {
      nombreOriginal: fila.nombre_original,
      nombreOptimizado: fila.nombre_optimizado,
      pesoOriginalBytes: fila.peso_original_bytes,
      pesoOptimizadoBytes: fila.peso_optimizado_bytes,
      mimeType: fila.mime_type,
      optimizadoEn: fila.optimizado_en,
    };
  }

  private obtenerCertificadoDetalle(
    db: Database.Database,
    licenciaId: string,
  ): CertificadoDetalle | null {
    const fila = db
      .prepare(
        `
        SELECT nombre_original, nombre_optimizado, peso_original_bytes,
               peso_optimizado_bytes, mime_type, data_url, optimizado_en
        FROM certificados
        WHERE licencia_id = ?
      `,
      )
      .get(licenciaId) as CertificadoDetalleFila | undefined;

    if (!fila) {
      return null;
    }

    return {
      nombreOriginal: fila.nombre_original,
      nombreOptimizado: fila.nombre_optimizado,
      pesoOriginalBytes: fila.peso_original_bytes,
      pesoOptimizadoBytes: fila.peso_optimizado_bytes,
      mimeType: fila.mime_type,
      dataUrl: fila.data_url,
      optimizadoEn: fila.optimizado_en,
    };
  }
}
