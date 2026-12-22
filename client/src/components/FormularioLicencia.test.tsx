import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { obtenerFechaHoyIsoArgentina } from '@docente-al-dia/shared';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http';
import { FormularioLicencia } from './FormularioLicencia';

function desplazarFechaIso(dias: number): string {
  const fecha = new Date(`${obtenerFechaHoyIsoArgentina()}T12:00:00.000Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

function renderFormulario(
  onGuardar = vi.fn(async () => undefined),
): ReturnType<typeof render> {
  return render(
    <MemoryRouter>
      <FormularioLicencia modo="crear" rutaCancelar="/" onGuardar={onGuardar} />
    </MemoryRouter>,
  );
}

describe('FormularioLicencia', () => {
  it('valida con el esquema compartido, asocia errores accesibles y enfoca el primer campo inválido', async () => {
    const user = userEvent.setup();
    const onGuardar = vi.fn(async () => undefined);
    renderFormulario(onGuardar);

    const inputEscuela = screen.getByLabelText(/escuela/i);
    await user.type(inputEscuela, 'AB');
    await user.type(screen.getByLabelText(/fecha de inicio/i), '2026-12-20');
    await user.type(screen.getByLabelText(/fecha de fin/i), '2026-12-18');

    await user.click(screen.getByRole('button', { name: 'Guardar licencia' }));

    expect(onGuardar).not.toHaveBeenCalled();

    expect(
      screen.getByText('La escuela debe tener al menos 3 caracteres'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'La fecha de fin no puede ser anterior a la fecha de inicio',
      ),
    ).toBeInTheDocument();

    expect(inputEscuela).toHaveAttribute('aria-invalid', 'true');
    expect(inputEscuela).toHaveAttribute('aria-describedby', 'error-escuela');
    expect(inputEscuela).toHaveFocus();
  });

  it('muestra fieldErrors devueltos por ApiError y bloquea doble envío mientras guarda', async () => {
    const user = userEvent.setup();
    let resolverEnvio!: () => void;
    const promesaPendiente = new Promise<void>((resolve) => {
      resolverEnvio = resolve;
    });

    const onGuardar = vi
      .fn()
      .mockImplementationOnce(() => promesaPendiente)
      .mockRejectedValueOnce(
        new ApiError(400, 'Error de validación', {
          fechaFin: 'La fecha de fin no puede ser anterior a la fecha de inicio',
        }),
      );

    renderFormulario(onGuardar);

    const hoy = desplazarFechaIso(0);
    const pasadoManana = desplazarFechaIso(2);

    await user.type(
      screen.getByLabelText(/escuela/i),
      'E.E.S. N° 14 - La Plata',
    );
    await user.type(screen.getByLabelText(/fecha de inicio/i), hoy);
    await user.type(screen.getByLabelText(/fecha de fin/i), pasadoManana);

    const boton = screen.getByRole('button', { name: 'Guardar licencia' });
    await user.click(boton);

    expect(boton).toBeDisabled();
    expect(boton).toHaveTextContent('Guardando...');
    expect(onGuardar).toHaveBeenCalledTimes(1);

    await user.click(boton);
    expect(onGuardar).toHaveBeenCalledTimes(1);

    resolverEnvio();
    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Guardar licencia' }),
      ).toBeEnabled();
    });

    // Segundo envío que recibe fieldErrors de la API
    await user.click(screen.getByRole('button', { name: 'Guardar licencia' }));

    const errorApi = await screen.findByText(
      'La fecha de fin no puede ser anterior a la fecha de inicio',
    );
    expect(errorApi).toBeInTheDocument();
    expect(screen.getByLabelText(/fecha de fin/i)).toHaveFocus();
  });

  it('envía los datos validados cuando el formulario es válido', async () => {
    const user = userEvent.setup();
    const onGuardar = vi.fn(async () => undefined);
    renderFormulario(onGuardar);

    const inicio = desplazarFechaIso(1);
    const fin = desplazarFechaIso(2);

    await user.type(
      screen.getByLabelText(/escuela/i),
      '  E.P. N° 5 - Berisso  ',
    );
    await user.selectOptions(
      screen.getByLabelText(/tipo de licencia/i),
      'examen_estudio',
    );
    await user.type(screen.getByLabelText(/fecha de inicio/i), inicio);
    await user.type(screen.getByLabelText(/fecha de fin/i), fin);
    await user.type(
      screen.getByLabelText(/observaciones/i),
      'Final de Didáctica',
    );

    await user.click(screen.getByRole('button', { name: 'Guardar licencia' }));

    await waitFor(() => {
      expect(onGuardar).toHaveBeenCalledWith(
        {
          escuela: 'E.P. N° 5 - Berisso',
          tipo: 'examen_estudio',
          fechaInicio: inicio,
          fechaFin: fin,
          observaciones: 'Final de Didáctica',
        },
        null,
      );
    });
  });
});
