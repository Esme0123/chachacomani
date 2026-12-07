import NormativaReaderView from './NormativaReaderView';
import { ESTATUTO_CAPITULOS, ESTATUTO_METADATA } from '../data/estatutoData';
import { temaEstatuto } from '../theme/lecturaTemas';

const strings = {
  marca: 'Estatuto Orgánico',
  badge: 'R.L.',
  marcaSub: 'Nevado Chachacomani',
  buscarPlaceholder: 'Buscar artículo, término, asamblea, régimen...',
  tabCapitulos: 'Artículos (1-99)',
  tabAnexos: null,
  sidebarCapitulos: '9 Secciones',
  sidebarAnexos: null,
  sidebarSubheader: 'Estructura Normativa (Arts. 1 - 99) + D.F.',
  sidebarFooterIzq: 'Aprobado en Asamblea General',
  sidebarFooterDer: 'AFCOOP',
  capituloEtiqueta: (cap) => (cap.numero_romano === 'D.F.' ? 'DISP. FINALES' : `CAPÍTULO ${cap.numero_romano}`),
  noResultsHint:
    "Intenta buscar con otros términos como 'asamblea', 'asociada', 'excedente', 'consejo' o 'Estatuto'.",
  heroEyebrow: 'CAPÍTULO',
  heroEyebrowDF: 'DISPOSICIONES FINALES',
  palabraArticulos: 'Artículos',
  capituloAnterior: 'Capítulo Anterior',
  siguienteCapitulo: 'Siguiente Capítulo',
  leerCapitulo: 'Leer capítulo',
  verAnexos: 'Ver Disposiciones Finales',
  finDelDocumento: 'Final del Documento',
  footerLinea:
    'Estatuto Orgánico Aprobado en Asamblea General • Marco Legal Ley N° 356 y D.S. N° 1995',
  footerBadges: [
    '● 8 Capítulos',
    '● 99 Artículos',
    '● 3 Disposiciones Finales',
    '● Sistema de Lectura Protegida DRM',
  ],
  splashSubtitle: 'Estatuto Orgánico',
};

export default function EstatutoOrganicoView({ onVolver }) {
  return (
    <NormativaReaderView
      onVolver={onVolver}
      documento={{
        tipo: 'estatuto',
        tema: temaEstatuto,
        metadata: ESTATUTO_METADATA,
        capitulos: ESTATUTO_CAPITULOS,
        anexos: null,
        strings,
      }}
    />
  );
}