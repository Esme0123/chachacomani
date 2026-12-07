/**
 * ============================================================================
 *  SERVICIO DE CONFIGURACIÓN DEL QR DE COBRO
 * ============================================================================
 *  Cliente de `backend/api/configuracion_qr.php`.
 *
 *  GET  /api/configuraciones   -> URL del QR vigente + datos de la cuenta.
 *  POST /api/configuraciones   -> sólo Administrador: sube la imagen del QR
 *                                  y/o actualiza los datos bancarios.
 * ============================================================================
 */
import { peticion } from './apiClient';

/** Datos de la cuenta cuando aún no se configuró nada. */
export const DATOS_CUENTA_VACIOS = {
  banco: '',
  numeroCuenta: '',
  titular: '',
  telefono: '',
  tipoCuenta: '',
};

/** Opciones de tipo de cuenta para transferencias bancarias. */
export const TIPOS_CUENTA = [
  { id: 'ahorro', etiqueta: 'Caja de Ahorro' },
  { id: 'corriente', etiqueta: 'Cuenta Corriente' },
];

/** Devuelve la etiqueta legible de un tipo de cuenta. */
export function etiquetaTipoCuenta(tipo) {
  return TIPOS_CUENTA.find((t) => t.id === tipo)?.etiqueta || '';
}

/**
 * Normaliza la respuesta del backend a un objeto estable para la UI.
 * @param {object} json
 */
export function normalizarConfiguracionQr(json) {
  const datos = json?.datosCuenta || {};
  return {
    qrCobroUrl: json?.qrCobroUrl || null,
    datosCuenta: {
      banco: String(datos.banco || ''),
      numeroCuenta: String(datos.numeroCuenta || datos.numero_cuenta || ''),
      titular: String(datos.titular || ''),
      telefono: String(datos.telefono || ''),
      tipoCuenta: String(datos.tipoCuenta || datos.tipo_cuenta || ''),
    },
  };
}

/**
 * Obtiene la configuración pública del QR.
 * @returns {Promise<{qrCobroUrl: string|null, datosCuenta: object}>}
 */
export async function obtenerConfiguracionQr() {
  const json = await peticion('configuraciones');
  return normalizarConfiguracionQr(json);
}

/**
 * Guarda la configuración. Sólo el Administrador puede invocarlo.
 * @param {{archivo?: File|null, banco?: string, numeroCuenta?: string,
 *          titular?: string, telefono?: string, tipoCuenta?: string}} datos
 * @returns {Promise<{qrCobroUrl: string|null, datosCuenta: object, mensaje?: string}>}
 */
export async function actualizarConfiguracionQr(datos = {}) {
  if (datos.archivo) {
    const formData = new FormData();
    if (datos.banco !== undefined) formData.append('banco', datos.banco);
    if (datos.numeroCuenta !== undefined) formData.append('numero_cuenta', datos.numeroCuenta);
    if (datos.titular !== undefined) formData.append('titular', datos.titular);
    if (datos.telefono !== undefined) formData.append('telefono', datos.telefono);
    if (datos.tipoCuenta !== undefined) formData.append('tipo_cuenta', datos.tipoCuenta);
    formData.append('qr', datos.archivo);
    const json = await peticion('configuraciones', { metodo: 'POST', formData });
    return { ...normalizarConfiguracionQr(json), mensaje: json?.mensaje };
  }

  const json = await peticion('configuraciones', {
    metodo: 'POST',
    cuerpo: {
      banco: datos.banco,
      numero_cuenta: datos.numeroCuenta,
      titular: datos.titular,
      telefono: datos.telefono,
      tipo_cuenta: datos.tipoCuenta,
    },
  });
  return { ...normalizarConfiguracionQr(json), mensaje: json?.mensaje };
}
