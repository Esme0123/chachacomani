import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Loader2 } from 'lucide-react';
import NormativaReaderView from './NormativaReaderView';
import ModalArticuloReglamento from '../components/ModalArticuloReglamento';
import { ANEXOS_DATA, REGLAMENTO_METADATA } from '../data/reglamentoData';
import { temaReglamento } from '../theme/lecturaTemas';
import { useAuth } from '../context/AuthContext.jsx';
import { PERMISO_GESTIONAR_DRM } from '../services/permisosService.js';
import {
  actualizarArticuloReglamento,
  crearArticuloReglamento,
  eliminarArticuloReglamento,
  listarReglamento,
} from '../services/reglamentoService.js';

const MAPA_ROMANOS = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

function enteroARomano(valor) {
  let numero = Number.parseInt(valor, 10);
  if (!Number.isFinite(numero) || numero <= 0) return String(valor ?? '');
  let resultado = '';
  for (const [unidad, romano] of MAPA_ROMANOS) {
    while (numero >= unidad) {
      resultado += romano;
      numero -= unidad;
    }
  }
  return resultado;
}

const numeroCapitulo = (articulo) =>
  String(articulo?.capitulo_numero ?? articulo?.capituloNumero ?? '').trim();

export default function ReglamentoInternoView({ onVolver, onCobrarMulta }) {
  const { puede } = useAuth();
  const autorizado = puede(PERMISO_GESTIONAR_DRM);

  const [articulos, setArticulos] = useState([]);
  const [totalArticulos, setTotalArticulos] = useState(0);
  const [cargado, setCargado] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(null);
  const [avisoError, setAvisoError] = useState(null);
  const [editor, setEditor] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [errorEditor, setErrorEditor] = useState(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const { articulos: filas, totalArticulos: total } = await listarReglamento();
      setArticulos(filas);
      setTotalArticulos(Number(total) || filas.length);
      setCargado(true);
      setErrorCarga(null);
      setAvisoError(null);
    } catch (error) {
      setErrorCarga(error?.message || 'No se pudo cargar el Reglamento Interno desde el servidor.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const capitulos = useMemo(() => {
    const porNumero = new Map();

    for (const articulo of articulos) {
      const numero = numeroCapitulo(articulo);
      if (!numero) continue;

      if (!porNumero.has(numero)) {
        porNumero.set(numero, {
          numero,
          numero_romano: enteroARomano(numero),
          titulo: articulo.capituloTitulo || '',
          descripcion: '',
          articulos: [],
        });
      }
    }

    return Array.from(porNumero.values())
      .sort((a, b) => Number(a.numero) - Number(b.numero))
      .map((capitulo, indice) => ({
        ...capitulo,
        id: indice + 1,
        articulos: articulos.filter(
          (articulo) => String(numeroCapitulo(articulo)) === String(capitulo.numero)
        ),
      }));
  }, [articulos]);

  const abrirNuevo = (capitulo) => {
    setErrorEditor(null);
    setEditor({ articulo: null, capitulo });
  };

  const abrirEditar = (articulo) => {
    setErrorEditor(null);
    setEditor({ articulo, capitulo: null });
  };

  const cerrarEditor = () => {
    if (guardando) return;
    setEditor(null);
    setErrorEditor(null);
  };

  const guardar = async (datos) => {
    if (!editor || guardando) return;
    setGuardando(true);
    setErrorEditor(null);
    try {
      if (editor.articulo?.id) {
        await actualizarArticuloReglamento(editor.articulo.id, datos);
      } else {
        await crearArticuloReglamento(datos);
      }
      await cargar();
      setEditor(null);
    } catch (error) {
      setErrorEditor(error?.message || 'No se pudo guardar el artículo.');
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (articulo) => {
    if (!articulo?.id) return;
    const confirmado = window.confirm(
      `¿Eliminar el artículo ${articulo.numero} — ${articulo.denominacion}? Esta acción no se puede deshacer.`
    );
    if (!confirmado) return;

    const idEliminado = Number(articulo.id);
    setArticulos((actuales) => actuales.filter((fila) => Number(fila.id) !== idEliminado));
    setTotalArticulos((total) => Math.max(0, total - 1));

    try {
      await eliminarArticuloReglamento(articulo.id);
      await cargar();
    } catch (error) {
      await cargar();
      setAvisoError(error?.message || 'No se pudo eliminar el artículo.');
    }
  };

  const strings = useMemo(
    () => ({
      marca: 'Reglamento Interno',
      badge: 'R.L.',
      marcaSub: 'Nevado Chachacomani',
      buscarPlaceholder: 'Buscar artículo, término, multa (Ej. EPP, falta)...',
      tabCapitulos: `Artículos (${totalArticulos})`,
      tabAnexos: 'Anexos I & II',
      sidebarCapitulos: `${capitulos.length} Capítulos`,
      sidebarAnexos: 'Anexos I y II',
      sidebarSubheader: `Estructura Normativa (${totalArticulos} artículos)`,
      sidebarFooterIzq: 'Aprobación 2026',
      sidebarFooterDer: 'AFCOOP / FECOMAN',
      capituloEtiqueta: (cap) => `CAPÍTULO ${cap.numero_romano || cap.numero}`,
      noResultsHint: "Intenta buscar con otros términos como 'EPP', 'falta', 'asamblea', 'multa' o 'excedentes'.",
      heroEyebrow: 'CAPÍTULO',
      heroEyebrowDF: 'DISPOSICIONES FINALES',
      palabraArticulos: 'Artículos',
      capituloAnterior: 'Capítulo Anterior',
      siguienteCapitulo: 'Siguiente Capítulo',
      leerCapitulo: 'Leer capítulo',
      verAnexos: 'Ver Anexos I y II',
      finDelDocumento: 'Final del Documento',
      footerLinea:
        'Reglamento Interno Aprobado en Asamblea General Extraordinaria • Marco Legal Ley N° 356 y D.S. N° 1995',
      footerBadges: [
        `● ${capitulos.length} Capítulos`,
        `● ${totalArticulos} Artículos`,
        '● Anexos I y II',
        '● Sistema de Lectura Protegida DRM',
      ],
      splashSubtitle: 'Reglamento Interno',
    }),
    [capitulos.length, totalArticulos]
  );

  const puedeCrear = autorizado && cargado;
  const puedeEditar = autorizado && cargado && articulos.length > 0;

  if (cargando && !cargado) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-cream-100 px-6 text-center dark:bg-navy-950">
        <Loader2 className="h-8 w-8 animate-spin text-teal-700 dark:text-gold-400" />
        <p className="font-mono text-xs uppercase tracking-widest text-ink-muted dark:text-slate-400">
          Cargando Reglamento Interno desde el servidor…
        </p>
      </div>
    );
  }

  if (errorCarga && !cargado) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-cream-100 px-6 text-center dark:bg-navy-950">
        <AlertTriangle className="h-9 w-9 text-rose-600 dark:text-rose-400" />
        <div>
          <p className="font-display text-lg font-bold text-ink dark:text-white">
            No se pudo cargar el Reglamento Interno
          </p>
          <p className="mt-1 max-w-md font-mono text-[11px] text-ink-muted dark:text-slate-400">
            {errorCarga}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={cargar}
            className="rounded-xl bg-teal-700 px-5 py-2.5 font-display text-sm font-bold text-white transition-colors hover:bg-teal-600"
          >
            Reintentar
          </button>
          <button
            type="button"
            onClick={onVolver}
            className="rounded-xl border border-sand-300 px-5 py-2.5 font-display text-sm font-bold text-ink-muted transition-colors hover:bg-cream-200 dark:border-navy-700 dark:text-slate-300 dark:hover:bg-navy-800"
          >
            Volver
          </button>
        </div>
      </div>
    );
  }

  if (cargado && capitulos.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-cream-100 px-6 text-center dark:bg-navy-950">
        <AlertTriangle className="h-9 w-9 text-amber-600 dark:text-gold-400" />
        <div>
          <p className="font-display text-lg font-bold text-ink dark:text-white">
            El Reglamento Interno no tiene artículos
          </p>
          <p className="mt-1 max-w-md font-mono text-[11px] text-ink-muted dark:text-slate-400">
            La base de datos respondió sin registros. Reintenta la carga para ejecutar la importación inicial.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={cargar}
            className="rounded-xl bg-teal-700 px-5 py-2.5 font-display text-sm font-bold text-white transition-colors hover:bg-teal-600"
          >
            Reintentar
          </button>
          <button
            type="button"
            onClick={onVolver}
            className="rounded-xl border border-sand-300 px-5 py-2.5 font-display text-sm font-bold text-ink-muted transition-colors hover:bg-cream-200 dark:border-navy-700 dark:text-slate-300 dark:hover:bg-navy-800"
          >
            Volver
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <NormativaReaderView
        onVolver={onVolver}
        onCobrarMulta={onCobrarMulta}
        onNuevoArticulo={puedeCrear ? abrirNuevo : undefined}
        onEditarArticulo={puedeEditar ? abrirEditar : undefined}
        onEliminarArticulo={puedeEditar ? eliminar : undefined}
        documento={{
          tipo: 'reglamento',
          tema: temaReglamento,
          metadata: REGLAMENTO_METADATA,
          capitulos,
          anexos: ANEXOS_DATA,
          strings,
        }}
      />

      {(avisoError || (cargado && errorCarga)) && (
        <div
          role="alert"
          className="fixed bottom-4 right-4 z-[90] max-w-sm rounded-xl border border-rose-400/50 bg-white px-4 py-3 font-mono text-[11px] text-rose-700 shadow-2xl dark:bg-navy-900 dark:text-rose-300"
        >
          {avisoError || errorCarga}
        </div>
      )}

      <ModalArticuloReglamento
        abierto={Boolean(editor)}
        articulo={editor?.articulo}
        capituloInicial={editor?.capitulo}
        guardando={guardando}
        error={errorEditor}
        onCerrar={cerrarEditor}
        onGuardar={guardar}
      />
    </>
  );
}
