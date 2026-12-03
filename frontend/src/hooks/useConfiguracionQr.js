import { useCallback, useEffect, useState } from 'react';
import {
  obtenerConfiguracionQr,
  normalizarConfiguracionQr,
} from '../services/configuracionQrService.js';

/**
 * Caché compartida: los modales de pago y el panel Admin montan el hook en
 * distintos momentos, pero la configuración sólo se descarga una vez por
 * sesión. `recargar()` fuerza una nueva lectura (tras guardar en Admin).
 */
const cache = {
  datos: null,
  promesa: null,
};
const suscriptores = new Set();

function publicar(datos) {
  cache.datos = datos;
  cache.promesa = null;
  suscriptores.forEach((fn) => fn(datos));
}

function cargar(forzar = false) {
  if (!forzar && cache.datos) return Promise.resolve(cache.datos);
  if (!forzar && cache.promesa) return cache.promesa;

  cache.promesa = obtenerConfiguracionQr()
    .then((datos) => {
      publicar(datos);
      return datos;
    })
    .catch((error) => {
      cache.promesa = null;
      // Sin configuración en el servidor se usa el QR local como respaldo.
      const respaldo = normalizarConfiguracionQr({});
      cache.datos = respaldo;
      return respaldo;
    });

  return cache.promesa;
}

/**
 * Hook `useConfiguracionQr`
 * @returns {{configuracion: {qrCobroUrl: string|null, datosCuenta: object},
 *            cargando: boolean, recargar: () => void}}
 */
export function useConfiguracionQr() {
  const [configuracion, setConfiguracion] = useState(
    cache.datos || normalizarConfiguracionQr({})
  );
  const [cargando, setCargando] = useState(!cache.datos);

  useEffect(() => {
    let activo = true;
    const escuchar = (datos) => {
      if (activo) setConfiguracion(datos);
    };
    suscriptores.add(escuchar);

    if (cache.datos) {
      setConfiguracion(cache.datos);
      setCargando(false);
    } else {
      setCargando(true);
      cargar().then((datos) => {
        if (activo) {
          setConfiguracion(datos);
          setCargando(false);
        }
      });
    }

    return () => {
      activo = false;
      suscriptores.delete(escuchar);
    };
  }, []);

  const recargar = useCallback(async () => {
    setCargando(true);
    try {
      const datos = await cargar(true);
      setConfiguracion(datos);
      return datos;
    } finally {
      setCargando(false);
    }
  }, []);

  return { configuracion, cargando, recargar };
}
