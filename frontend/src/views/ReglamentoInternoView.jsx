import { useCallback, useEffect, useMemo, useState } from 'react';
import NormativaReaderView from './NormativaReaderView';
import ModalArticuloReglamento from '../components/ModalArticuloReglamento';
import { CAPITULOS_DATA, ANEXOS_DATA, REGLAMENTO_METADATA } from '../data/reglamentoData';
import { temaReglamento } from '../theme/lecturaTemas';
import { useAuth } from '../context/AuthContext.jsx';
import { PERMISO_GESTIONAR_DRM } from '../services/permisosService.js';
import {
  actualizarArticuloReglamento,
  crearArticuloReglamento,
  eliminarArticuloReglamento,
  listarReglamento,
} from '../services/reglamentoService.js';

const contarArticulos = (capitulos) =>
  capitulos.reduce((total, capitulo) => total + (capitulo.articulos?.length || 0), 0);

export default function ReglamentoInternoView({ onVolver, onCobrarMulta }) {
  const { puede } = useAuth();
  const autorizado = puede(PERMISO_GESTIONAR_DRM);

  const [capitulos, setCapitulos] = useState(CAPITULOS_DATA);
  const [totalArticulos, setTotalArticulos] = useState(() => contarArticulos(CAPITULOS_DATA));
  const [cargado, setCargado] = useState(false);
  const [datosRemotos, setDatosRemotos] = useState(false);
  const [avisoError, setAvisoError] = useState(null);
  const [editor, setEditor] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [errorEditor, setErrorEditor] = useState(null);

  const cargar = useCallback(async () => {
    try {
      const { capitulos: remotos, totalArticulos: total } = await listarReglamento();
      if (remotos.length > 0) {
        setCapitulos(remotos);
        setTotalArticulos(total || contarArticulos(remotos));
      }
      setDatosRemotos(remotos.length > 0);
      setCargado(true);
      setAvisoError(null);
    } catch (error) {
      setAvisoError(error?.message || 'No se pudo cargar el Reglamento Interno desde el servidor.');
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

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

    try {
      await eliminarArticuloReglamento(articulo.id);
      await cargar();
    } catch (error) {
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
      capituloEtiqueta: (cap) => `CAPÍTULO ${cap.numero_romano}`,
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
  const puedeEditar = autorizado && cargado && datosRemotos;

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

      {avisoError && (
        <div
          role="alert"
          className="fixed bottom-4 right-4 z-[90] max-w-sm rounded-xl border border-rose-400/50 bg-white px-4 py-3 font-mono text-[11px] text-rose-700 shadow-2xl dark:bg-navy-900 dark:text-rose-300"
        >
          {avisoError}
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
