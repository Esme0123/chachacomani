/**
 * Reglamento Interno editable.
 *
 * La lectura es pública y devuelve las filas de MySQL; la vista las agrupa por
 * capítulo. La escritura está reservada al rol `admin`.
 */
import { peticion } from './apiClient';

/** Lista los artículos del Reglamento Interno como filas planas. */
export async function listarReglamento() {
  const json = await peticion('reglamento');
  return {
    articulos: Array.isArray(json?.articulos) ? json.articulos : [],
    totalArticulos: Number(json?.totalArticulos ?? 0),
  };
}

/** Crea un artículo (sólo Administrador). */
export async function crearArticuloReglamento(datos) {
  const json = await peticion('reglamento', {
    metodo: 'POST',
    cuerpo: datos,
  });
  return json?.articulo ?? null;
}

/** Actualiza un artículo (sólo Administrador). */
export async function actualizarArticuloReglamento(id, datos) {
  const json = await peticion('reglamento', {
    metodo: 'PUT',
    cuerpo: { id, ...datos },
  });
  return json?.articulo ?? null;
}

/** Elimina un artículo (sólo Administrador). */
export async function eliminarArticuloReglamento(id) {
  const json = await peticion('reglamento', {
    metodo: 'DELETE',
    params: { id },
  });
  return json?.articulo ?? null;
}
