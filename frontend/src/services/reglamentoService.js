/**
 * Reglamento Interno editable.
 *
 * La lectura es pública y devuelve los artículos ya agrupados por capítulo con
 * la forma que consume `NormativaReaderView`. La escritura está reservada al
 * rol `admin` desde el lector normativo.
 */
import { peticion } from './apiClient';

/** Lista los capítulos y artículos del Reglamento Interno. */
export async function listarReglamento() {
  const json = await peticion('reglamento');
  return {
    capitulos: Array.isArray(json?.capitulos) ? json.capitulos : [],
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
