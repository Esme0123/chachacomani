import NormativaReaderView from './NormativaReaderView';
import { CAPITULOS_DATA, ANEXOS_DATA, REGLAMENTO_METADATA } from '../data/reglamentoData';
import { temaReglamento } from '../theme/lecturaTemas';

const strings = {
  marca: 'Reglamento Interno',
  badge: 'R.L.',
  marcaSub: 'Nevado Chachacomani',
  buscarPlaceholder: 'Buscar artículo, término, multa (Ej. EPP, falta)...',
  tabCapitulos: 'Artículos (1-105)',
  tabAnexos: 'Anexos I & II',
  sidebarCapitulos: '21 Capítulos',
  sidebarAnexos: 'Anexos I y II',
  sidebarSubheader: 'Estructura Normativa (Arts. 1 - 105)',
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
    '● 21 Capítulos',
    '● 105 Artículos',
    '● Anexos I y II',
    '● Sistema de Lectura Protegida DRM',
  ],
  splashSubtitle: 'Reglamento Interno',
};

export default function ReglamentoInternoView({ onVolver, onCobrarMulta }) {
  return (
    <NormativaReaderView
      onVolver={onVolver}
      onCobrarMulta={onCobrarMulta}
      documento={{
        tipo: 'reglamento',
        tema: temaReglamento,
        metadata: REGLAMENTO_METADATA,
        capitulos: CAPITULOS_DATA,
        anexos: ANEXOS_DATA,
        strings,
      }}
    />
  );
}