/**
 * ============================================================================
 *  SERVICIO DE GESTIÓN DE USUARIOS Y ROLES — Administrador y OSI
 * ============================================================================
 *  Cliente de `backend/api/usuarios.php`. Todas las rutas exigen el permiso
 *  `usuarios:gestionar`, que tienen los roles `admin` y `osi`.
 *
 *  Rutas: GET|POST|PUT /api/usuarios (y POST ?accion=importar_masivo)
 * ============================================================================
 */
import { peticion } from './apiClient';
import { ROLES_SISTEMA } from './permisosService';

/**
 * Lista los socios con búsqueda por nombre/correo y filtros de rol y estado.
 * @param {{q?:string, rol?:string, estado?:'activo'|'inactivo'|'all'}} [filtros]
 * @returns {Promise<{usuarios: object[], roles: object}>}
 */
export async function listarUsuarios(filtros = {}) {
  return peticion('usuarios', { params: filtros });
}

/**
 * Crea un socio con un rol concreto.
 * @param {{nombre:string, correo:string, contrasena:string, rol:string}} datos
 * @returns {Promise<{usuario: object, mensaje: string}>}
 */
export async function crearUsuario({ nombre, correo, contrasena, rol }) {
  return peticion('usuarios', {
    metodo: 'POST',
    cuerpo: { nombre, correo, contrasena, rol },
  });
}

/**
 * Actualiza nombre, correo, rol, contraseña y/o estado (activo/inactivo).
 * El backend impide degradar o dar de baja al último Administrador activo y
 * que un usuario se dé de baja a sí mismo.
 * @param {number} id
 * @param {{nombre?:string, correo?:string, rol?:string, contrasena?:string, activo?:boolean}} cambios
 * @returns {Promise<{usuario: object, mensaje: string}>}
 */
export async function actualizarUsuario(id, cambios) {
  return peticion('usuarios', {
    metodo: 'PUT',
    cuerpo: { id, ...cambios },
  });
}

/**
 * Carga masiva de socios ya procesados desde Excel/CSV.
 * @param {Array<{nombre:string, correo:string, contrasena:string, rol:string}>} filas
 * @returns {Promise<{insertados:number, omitidos:number, errores:object[]}>}
 */
export async function importarMasivo(filas) {
  return peticion('usuarios', {
    metodo: 'POST',
    params: { accion: 'importar_masivo' },
    cuerpo: { usuarios: filas },
  });
}

export { ROLES_SISTEMA };
