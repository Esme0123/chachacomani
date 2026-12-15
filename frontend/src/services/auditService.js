/**
 * ============================================================================
 *  SERVICIO DE AUDITORÍA — Cooperativa Minera Nevado Chachacomani R.L.
 * ============================================================================
 *  Cliente de `backend/api/auditoria.php` (lectura, exclusiva del rol OSI) y
 *  `backend/api/auditoria_evento.php` (ingesta de eventos de aplicación de
 *  cualquier usuario autenticado).
 *
 *  · El backend es la autoridad: resuelve el actor desde el token Bearer,
 *    valida el catálogo de acciones, calcula el timestamp -04:00 y aplica la
 *    sanitización definitiva. Aquí se replica `sanitizeAuditPayload` para no
 *    enviar datos sensibles ni siquiera en tránsito.
 *  · No existe ninguna función de actualización o borrado: el registro es
 *    append-only.
 * ============================================================================
 */
import { peticion, leerToken } from './apiClient';

/* -------------------------------------------------------------------------- */
/* Catálogos (espejo de backend/api/audit_lib.php)                             */
/* -------------------------------------------------------------------------- */

export const CATEGORIA_SEGURIDAD = 'security';
export const CATEGORIA_APLICACION = 'application';

export const ACCIONES_SEGURIDAD = [
  'user.login.success',
  'user.login.failed',
  'user.logout',
  'role.permission.granted',
  'role.permission.revoked',
  'drm.protection.toggled',
  'audit.access.denied',
  'audit.report.exported',
];

export const ACCIONES_APLICACION = [
  'document.viewed',
  'article.tts.played',
  'article.search.executed',
  'record.created',
  'record.updated',
  'record.deleted',
  'config.system.updated',
];

export const ESTADOS_AUDITORIA = ['success', 'failure', 'denied'];

/** Etiquetas legibles de las acciones para la tabla y las exportaciones. */
export const ETIQUETAS_ACCION = {
  'user.login.success': 'Inicio de sesión exitoso',
  'user.login.failed': 'Inicio de sesión fallido',
  'user.logout': 'Cierre de sesión',
  'role.permission.granted': 'Permiso / rol concedido',
  'role.permission.revoked': 'Permiso / rol revocado',
  'drm.protection.toggled': 'Protección DRM alternada',
  'audit.access.denied': 'Acceso a auditoría denegado',
  'audit.report.exported': 'Reporte de auditoría exportado',
  'document.viewed': 'Documento consultado',
  'article.tts.played': 'Lectura por voz reproducida',
  'article.search.executed': 'Búsqueda de artículos',
  'record.created': 'Registro creado',
  'record.updated': 'Registro actualizado',
  'record.deleted': 'Registro eliminado',
  'config.system.updated': 'Configuración del sistema actualizada',
};

export const ETIQUETAS_ESTADO = {
  success: 'Éxito',
  failure: 'Fallo',
  denied: 'Denegado',
};

const CLAVES_SENSIBLES = [
  'password',
  'contrasena',
  'token',
  'secret',
  'apikey',
  'authorization',
  'cookie',
  'tarjeta',
  'ci_documento_privado',
  'cvv',
  'pin',
];

const REDACTADO = '[REDACTED]';
const PROFUNDIDAD_MAXIMA = 8;

/* -------------------------------------------------------------------------- */
/* Sanitización                                                                */
/* -------------------------------------------------------------------------- */

function normalizarClave(clave) {
  return String(clave)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function claveSensible(clave) {
  const normalizada = normalizarClave(clave);
  if (!normalizada) return false;
  return CLAVES_SENSIBLES.some((sensible) => normalizada.includes(sensible));
}

/**
 * Elimina o enmascara como "[REDACTED]" cualquier campo sensible antes de
 * enviar un `changes` al servidor.
 * @param {*} valor
 * @param {number} [profundidad]
 * @returns {*}
 */
export function sanitizeAuditPayload(valor, profundidad = 0) {
  if (profundidad > PROFUNDIDAD_MAXIMA) return '[TRUNCATED]';

  if (Array.isArray(valor)) {
    return valor.slice(0, 100).map((item) => sanitizeAuditPayload(item, profundidad + 1));
  }

  if (valor && typeof valor === 'object') {
    const limpio = {};
    Object.keys(valor)
      .slice(0, 100)
      .forEach((clave) => {
        limpio[clave] = claveSensible(clave)
          ? REDACTADO
          : sanitizeAuditPayload(valor[clave], profundidad + 1);
      });
    return limpio;
  }

  if (typeof valor === 'string' && valor.length > 2000) {
    return valor.slice(0, 2000);
  }

  return valor;
}

/* -------------------------------------------------------------------------- */
/* Lectura (solo OSI)                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Consulta los logs de auditoría con filtros.
 * @param {{categoria?:string, estado?:string, desde?:string, hasta?:string,
 *          q?:string, limite?:number, offset?:number}} [filtros]
 */
export async function listarAuditoria(filtros = {}) {
  const json = await peticion('auditoria', {
    params: {
      categoria: filtros.categoria,
      estado: filtros.estado,
      desde: filtros.desde,
      hasta: filtros.hasta,
      q: filtros.q,
      limite: filtros.limite,
      offset: filtros.offset,
    },
  });

  return {
    logs: Array.isArray(json?.logs) ? json.logs : [],
    total: Number(json?.total ?? 0),
    limite: Number(json?.limite ?? 500),
    offset: Number(json?.offset ?? 0),
    totales: {
      total: Number(json?.totales?.total ?? 0),
      seguridad: Number(json?.totales?.seguridad ?? 0),
      aplicacion: Number(json?.totales?.aplicacion ?? 0),
      denegados: Number(json?.totales?.denegados ?? 0),
      fallidos: Number(json?.totales?.fallidos ?? 0),
    },
    integridad: {
      valida: Boolean(json?.integridad?.valida),
      revisados: Number(json?.integridad?.revisados ?? 0),
      sello: String(json?.integridad?.sello ?? ''),
    },
    catalogo: json?.catalogo || null,
  };
}

/* -------------------------------------------------------------------------- */
/* Ingesta de eventos                                                          */
/* -------------------------------------------------------------------------- */

/**
 * Registra un evento de auditoría. El actor lo resuelve el servidor.
 * @param {{category:string, action:string, status?:string, resource?:string,
 *          changes?:*}} evento
 */
export async function registrarEvento(evento) {
  const cuerpo = {
    category: evento.category,
    action: evento.action,
    status: evento.status || 'success',
    resource: evento.resource || '',
    changes: evento.changes === undefined || evento.changes === null
      ? null
      : sanitizeAuditPayload(evento.changes),
  };

  const json = await peticion('auditoria/evento', {
    metodo: 'POST',
    cuerpo,
  });

  return json?.log || null;
}

/**
 * Registra un evento de APLICACIÓN sin bloquear la interacción del usuario.
 * Si no hay sesión o el servidor no responde, se ignora silenciosamente.
 *
 * @param {string} action Acción del catálogo de aplicación.
 * @param {string} resource Entidad o módulo afectado.
 * @param {*} [changes] Diff `{ before, after }` cuando corresponda.
 */
export function registrarAplicacion(action, resource, changes = null) {
  if (!ACCIONES_APLICACION.includes(action) || !leerToken()) return;

  registrarEvento({
    category: CATEGORIA_APLICACION,
    action,
    status: 'success',
    resource,
    changes,
  }).catch(() => {
    /* La auditoría nunca debe romper el flujo principal. */
  });
}

/**
 * Solicita al backend el bloqueo de un acceso al módulo de auditoría. El
 * propio backend registra `audit.access.denied` con status `denied` y el rol
 * real del actor (el cliente no puede falsificarlo).
 *
 * @param {string} [resource]
 */
export function registrarAccesoDenegado(resource = 'Módulo de Auditoría OSI') {
  return peticion('auditoria', {
    params: { intento_denegado: resource },
  }).catch(() => {
    /* El 401/403 es la respuesta esperada: el evento ya quedó registrado. */
    return null;
  });
}

/**
 * Registra la exportación de un reporte de auditoría (solo OSI).
 * @param {'xlsx'|'pdf'} formato
 * @param {number} total
 * @param {object} [filtros]
 */
export async function registrarExportacion(formato, total, filtros = {}) {
  return registrarEvento({
    category: CATEGORIA_SEGURIDAD,
    action: 'audit.report.exported',
    status: 'success',
    resource: `Reporte de Auditoría (${formato.toUpperCase()})`,
    changes: {
      before: null,
      after: {
        formato,
        total,
        filtros: sanitizeAuditPayload(filtros),
      },
    },
  });
}

/* -------------------------------------------------------------------------- */
/* Utilidades de presentación                                                  */
/* -------------------------------------------------------------------------- */

/** Formatea un ISO 8601 en la zona de Bolivia (-04:00). */
export function formatearTimestamp(iso) {
  const texto = String(iso || '');
  if (!texto) return '—';
  const fecha = new Date(texto);
  if (Number.isNaN(fecha.getTime())) return texto;

  try {
    return new Intl.DateTimeFormat('es-BO', {
      timeZone: 'America/La_Paz',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(fecha).replace(',', '');
  } catch {
    return texto;
  }
}

/** Timestamp de emisión en ISO 8601 con offset -04:00. */
export function timestampBolivia(fecha = new Date()) {
  const desplazamiento = -4 * 60; // Bolivia no aplica horario de verano.
  const local = new Date(fecha.getTime() + desplazamiento * 60 * 1000);
  const iso = local.toISOString().slice(0, 23);
  return `${iso}-04:00`;
}

/** Etiqueta legible de una acción (o la propia acción si es desconocida). */
export function etiquetaAccion(accion) {
  return ETIQUETAS_ACCION[accion] || accion;
}
