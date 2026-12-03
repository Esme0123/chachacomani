/**
 * ============================================================================
 *  SERVICIO DE CONFIGURACIÓN DEL QR DE COBRO
 * ============================================================================
 *  Cliente de `backend/api/configuracion_qr.php`.
 *
 *  GET  /api/configuracion-qr   -> URL del QR vigente + datos de la cuenta.
 *  POST /api/configuracion-qr   -> sólo Administrador: sube la imagen del QR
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
};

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
    },
  };
}

/**
 * Obtiene la configuración pública del QR.
 * @returns {Promise<{qrCobroUrl: string|null, datosCuenta: object}>}
 */
export async function obtenerConfiguracionQr() {
  const json = await peticion('configuracion-qr');
  return normalizarConfiguracionQr(json);
}

/**
 * Guarda la configuración. Sólo el Administrador puede invocarlo.
 * @param {{archivo?: File|null, banco?: string, numeroCuenta?: string,
 *          titular?: string, telefono?: string}} datos
 * @returns {Promise<{qrCobroUrl: string|null, datosCuenta: object, mensaje?: string}>}
 */
export async function actualizarConfiguracionQr(datos = {}) {
  if (datos.archivo) {
    const formData = new FormData();
    if (datos.banco !== undefined) formData.append('banco', datos.banco);
    if (datos.numeroCuenta !== undefined) formData.append('numero_cuenta', datos.numeroCuenta);
    if (datos.titular !== undefined) formData.append('titular', datos.titular);
    if (datos.telefono !== undefined) formData.append('telefono', datos.telefono);
    formData.append('qr', datos.archivo);
    const json = await peticion('configuracion-qr', { metodo: 'POST', formData });
    return { ...normalizarConfiguracionQr(json), mensaje: json?.mensaje };
  }

  const json = await peticion('configuracion-qr', {
    metodo: 'POST',
    cuerpo: {
      banco: datos.banco,
      numero_cuenta: datos.numeroCuenta,
      titular: datos.titular,
      telefono: datos.telefono,
    },
  });
  return { ...normalizarConfiguracionQr(json), mensaje: json?.mensaje };
}
