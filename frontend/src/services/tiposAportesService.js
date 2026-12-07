/**
 * Catálogo editable de aportes del Anexo II.
 *
 * El Administrador lo mantiene desde el panel «Tipos de Aportes»; los
 * carritos de Caja Chica y Tesorería lo consumen para cobrar siempre la
 * escala vigente. Si el endpoint no responde, esos paneles caen al catálogo
 * estático del Anexo II (`aportesService.catalogoAportes`).
 */
import { peticion } from './apiClient';

export const FRECUENCIAS_APORTE = [
  { valor: 'MENSUAL', etiqueta: 'Mensual' },
  { valor: 'SEMESTRAL', etiqueta: 'Semestral' },
  { valor: 'ANUAL', etiqueta: 'Anual' },
  { valor: 'EXTRAORDINARIO', etiqueta: 'Extraordinario' },
];

/** Lista los tipos de aporte activos. El Administrador puede pedir todos. */
export async function listarTiposAportes({ todos = false } = {}) {
  const json = await peticion('tipos-aportes', {
    params: todos ? { todos: 1 } : undefined,
  });
  return Array.isArray(json?.tiposAportes) ? json.tiposAportes : [];
}

/** Crea un tipo de aporte (sólo Administrador). */
export async function crearTipoAporte(datos) {
  const json = await peticion('tipos-aportes', {
    metodo: 'POST',
    cuerpo: datos,
  });
  return json?.tipoAporte ?? null;
}

/** Actualiza o reactiva un tipo de aporte (sólo Administrador). */
export async function actualizarTipoAporte(id, datos) {
  const json = await peticion('tipos-aportes', {
    metodo: 'PUT',
    cuerpo: { id, ...datos },
  });
  return json?.tipoAporte ?? null;
}

/** Baja lógica de un tipo de aporte (sólo Administrador). */
export async function desactivarTipoAporte(id) {
  const json = await peticion('tipos-aportes', {
    metodo: 'DELETE',
    params: { id },
  });
  return json?.tipoAporte ?? null;
}
