/**
 * ============================================================================
 *  SERVICIO DE DEUDAS — Multas (Anexo I) y aportes (Anexo II)
 * ============================================================================
 *  Cliente de `backend/api/deudas.php` y `backend/api/notificar_pago.php`.
 *
 *  Ciclo de vida:
 *    pendiente -> en_revision (el socio reporta el pago)
 *              -> cancelado   (Tesorero / Caja Chica / Admin aprueba)
 *
 *  Rutas:
 *    GET|POST|PUT /api/deudas
 *    POST         /api/notificar-pago   (multipart/form-data)
 * ============================================================================
 */
import { peticion } from './apiClient';

export const TIPO_DEUDA_MULTA = 'multa_anexo_1';
export const TIPO_DEUDA_APORTE = 'aporte_anexo_2';

export const TIPOS_DEUDA = [
  { id: TIPO_DEUDA_MULTA, etiqueta: 'Multa (Anexo I)' },
  { id: TIPO_DEUDA_APORTE, etiqueta: 'Aporte (Anexo II)' },
];

export const ESTADOS_DEUDA = ['pendiente', 'en_revision', 'cancelado'];

export const ETIQUETA_ESTADO_DEUDA = {
  pendiente: 'Pendiente',
  en_revision: 'En revisión',
  cancelado: 'Cancelado',
};

export const ETIQUETA_TIPO_DEUDA = {
  [TIPO_DEUDA_MULTA]: 'Multa (Anexo I)',
  [TIPO_DEUDA_APORTE]: 'Aporte (Anexo II)',
};

export const METODOS_PAGO = [
  { id: 'efectivo', etiqueta: 'Efectivo' },
  { id: 'qr', etiqueta: 'Pago por QR' },
  { id: 'transferencia', etiqueta: 'Transferencia Bancaria' },
];

/**
 * Lista las deudas visibles para el solicitante.
 * El backend fuerza el socio cuando el rol es Lectura.
 *
 * @param {{estado?: string, tipo?: string, socioId?: number,
 *          propias?: boolean}} [filtros]
 * @returns {Promise<{deudas: object[], totales: object, puedeGestionar: boolean,
 *                    socios: object[]}>}
 */
export async function listarDeudas(filtros = {}) {
  return peticion('deudas', {
    params: {
      estado: filtros.estado,
      tipo: filtros.tipo,
      socio_id: filtros.socioId,
      propias: filtros.propias ? 1 : undefined,
    },
  });
}

/** Deudas del socio autenticado (perfil «Mis Deudas»), aunque sea staff. */
export async function misDeudas(filtros = {}) {
  return listarDeudas({ ...filtros, propias: true });
}

/** Multas (Anexo I) del socio autenticado para «Revisar mis Multas». */
export async function misMultasDeudas(filtros = {}) {
  return listarDeudas({ ...filtros, tipo: TIPO_DEUDA_MULTA, propias: true });
}

/**
 * Emite una deuda y notifica al socio.
 * @param {{socioId:number, concepto:string, monto:number, tipo:string,
 *          fechaEmision?:string}} datos
 */
export async function emitirDeuda(datos) {
  return peticion('deudas', {
    metodo: 'POST',
    cuerpo: {
      socio_id: datos.socioId,
      concepto: datos.concepto,
      monto: datos.monto,
      tipo: datos.tipo,
      fecha_emision: datos.fechaEmision || undefined,
    },
  });
}

/**
 * Emite un lote de deudas pendientes desde el carrito acumulable.
 * Acepta uno o varios socios: el backend replica cada ítem por socio.
 * @param {{socioId?:number, socioIds?:number[], items:Array<object>}} datos
 */
export async function emitirLoteDeudas(datos) {
  const socioIds = datos.socioIds?.length
    ? datos.socioIds.map(Number)
    : datos.socioId
    ? [Number(datos.socioId)]
    : [];

  return peticion('deudas', {
    metodo: 'POST',
    cuerpo: {
      socio_ids: socioIds,
      socio_id: socioIds[0],
      items: datos.items,
    },
  });
}

/**
 * Registra un abono o pago parcial a una deuda.
 * @param {{deudaId:number, montoAbono:number, metodoPago?:string,
 *          tipoCuenta?:string, nroComprobante?:string, observaciones?:string,
 *          archivo?:File|null}} datos
 */
export async function registrarAbono(datos) {
  if (datos.archivo) {
    const formData = new FormData();
    formData.append('accion', 'abonar');
    formData.append('deuda_id', String(datos.deudaId));
    formData.append('monto_abono', String(datos.montoAbono));
    formData.append('metodo_pago', datos.metodoPago || 'efectivo');
    if (datos.tipoCuenta) formData.append('tipo_cuenta', datos.tipoCuenta);
    if (datos.nroComprobante) formData.append('nro_comprobante', datos.nroComprobante);
    if (datos.observaciones) formData.append('observaciones', datos.observaciones);
    formData.append('comprobante', datos.archivo);
    return peticion('deudas', { metodo: 'POST', formData });
  }

  return peticion('deudas', {
    metodo: 'POST',
    cuerpo: {
      accion: 'abonar',
      deuda_id: datos.deudaId,
      monto_abono: datos.montoAbono,
      metodo_pago: datos.metodoPago || 'efectivo',
      tipo_cuenta: datos.tipoCuenta || undefined,
      nro_comprobante: datos.nroComprobante || undefined,
      observaciones: datos.observaciones || undefined,
    },
  });
}

/**
 * Aprueba (cancela) o reabre una deuda.
 * @param {number} id
 * @param {'cancelado'|'pendiente'|'en_revision'} estado
 */
export async function cambiarEstadoDeuda(id, estado) {
  return peticion('deudas', {
    metodo: 'PUT',
    cuerpo: { id, estado },
  });
}

/**
 * Actualiza el comprobante o el método de pago de una deuda sin cambiar su
 * estado ni duplicar el ingreso en Caja Chica.
 * @param {number} id
 * @param {{nroComprobante?:string, metodoPago?:string, tipoCuenta?:string,
 *          archivo?:File|null}} datos
 */
export async function actualizarComprobanteDeuda(id, datos) {
  if (datos.archivo) {
    const formData = new FormData();
    formData.append('id', String(id));
    if (datos.nroComprobante !== undefined) formData.append('nro_comprobante', datos.nroComprobante);
    if (datos.metodoPago !== undefined) formData.append('metodo_pago', datos.metodoPago);
    if (datos.tipoCuenta !== undefined) formData.append('tipo_cuenta', datos.tipoCuenta);
    formData.append('comprobante', datos.archivo);
    return peticion('deudas', { metodo: 'POST', formData });
  }

  return peticion('deudas', {
    metodo: 'PUT',
    cuerpo: {
      id,
      nro_comprobante: datos.nroComprobante ?? undefined,
      metodo_pago: datos.metodoPago ?? undefined,
      tipo_cuenta: datos.tipoCuenta ?? undefined,
    },
  });
}

/**
 * Reporta el pago de una deuda con comprobante opcional.
 * @param {{deudaId:number, metodoPago:string, tipoCuenta?:string,
 *          nroComprobante?:string, montoAbono?:number, archivo?:File|null}} datos
 */
export async function reportarPago(datos) {
  const formData = new FormData();
  formData.append('deuda_id', String(datos.deudaId));
  formData.append('metodo_pago', datos.metodoPago);
  if (datos.tipoCuenta) {
    formData.append('tipo_cuenta', datos.tipoCuenta);
  }
  if (datos.montoAbono) {
    formData.append('monto_abono', String(datos.montoAbono));
  }
  if (datos.nroComprobante) {
    formData.append('nro_comprobante', datos.nroComprobante);
  }
  if (datos.archivo) {
    formData.append('comprobante', datos.archivo);
  }

  return peticion('notificar-pago', { metodo: 'POST', formData });
}
