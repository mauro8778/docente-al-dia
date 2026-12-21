import { useState } from 'react';
import type { ChecklistItem } from '@docente-al-dia/shared';
import { marcarItemChecklist } from '../api/licencias.api';

interface PropsChecklistLicencia {
  readonly licenciaId: string;
  readonly itemsIniciales: readonly ChecklistItem[];
  readonly simularError: boolean;
}

export function ChecklistLicencia({
  licenciaId,
  itemsIniciales,
  simularError,
}: PropsChecklistLicencia): JSX.Element {
  const [items, setItems] = useState<readonly ChecklistItem[]>(itemsIniciales);
  const [avisoError, setAvisoError] = useState<string | null>(null);

  const completados = items.filter((item) => item.completado).length;

  async function alternarItem(
    itemId: string,
    completado: boolean,
  ): Promise<void> {
    const valorAnterior = !completado;
    setAvisoError(null);

    setItems((actuales) =>
      actuales.map((item) =>
        item.id === itemId ? { ...item, completado } : item,
      ),
    );

    try {
      await marcarItemChecklist(licenciaId, itemId, completado, {
        simularError,
      });
    } catch {
      setItems((actuales) =>
        actuales.map((item) =>
          item.id === itemId ? { ...item, completado: valorAnterior } : item,
        ),
      );
      setAvisoError(
        'No pudimos guardar el cambio en el requisito. Volvimos al estado anterior.',
      );
    }
  }

  return (
    <section className="tarjeta-detalle" aria-labelledby="checklist-heading">
      <div className="encabezado-tarjeta">
        <h3 id="checklist-heading">Checklist previo para portal ABC</h3>
        <span className="celda-meta">
          {completados} de {items.length} completos
        </span>
      </div>

      {avisoError ? (
        <p role="alert" className="texto-error aviso-alerta">
          {avisoError}
        </p>
      ) : null}

      <ul className="lista-checklist">
        {items.map((item) => {
          const inputId = `checklist-${item.id}`;
          return (
            <li key={item.id} className="item-checklist">
              <input
                id={inputId}
                type="checkbox"
                checked={item.completado}
                onChange={(evento) =>
                  void alternarItem(item.id, evento.target.checked)
                }
              />
              <label htmlFor={inputId}>{item.etiqueta}</label>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
