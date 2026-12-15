import NormativaReaderView from './NormativaReaderView';
import {
  DECRETO_1995_METADATA,
  DS_1995_CAPITULOS,
} from '../data/decreto1995Data';
import { temaDecreto1995 } from '../theme/lecturaTemas';

const strings = {
  marca: 'Reglamento Ley 356',
  badge: 'D.S. 1995',
  marcaSub: 'Decreto Supremo N.º 1995 (13/05/2014)',
  buscarPlaceholder: 'Buscar por N.º de artículo, término, homologación, AFCOOP...',
  tabCapitulos: 'Artículos (1-101)',
  tabAnexos: null,
  sidebarCapitulos: '24 Secciones',
  sidebarAnexos: null,
  sidebarSubheader: 'D.S. N.º 1995 · VIII Títulos (Arts. 1 - 101) + Disp.',
  sidebarFooterIzq: 'Gaceta Oficial Bolivia',
  sidebarFooterDer: 'D.S. N.º 1995',
  capituloEtiqueta: (cap) => cap.etiquetaSidebar || cap.numero_romano,
  noResultsHint:
    "Intenta buscar con otros términos como 'homologación', 'AFCOOP', 'personalidad', 'certificado', '59' o 'sanciones'.",
  heroEyebrow: 'SECCIÓN',
  heroEyebrowDF: 'DISPOSICIONES',
  palabraArticulos: 'Artículos / Disp.',
  capituloAnterior: 'Sección Anterior',
  siguienteCapitulo: 'Siguiente Sección',
  leerCapitulo: 'Leer sección',
  verAnexos: null,
  finDelDocumento: 'Final del Documento',
  footerLinea:
    'Decreto Supremo N.º 1995 — Reglamento de la Ley N.º 356 (13 de mayo de 2014) • Gaceta Oficial de Bolivia',
  footerBadges: [
    '● VIII Títulos',
    '● 100 Artículos (Arts. 1-98, 100-101)',
    '● 5 Disp. Adicionales + 4 Transitorias',
    '● Sistema de Lectura Protegida DRM',
  ],
  splashSubtitle: 'Reglamento Ley N.º 356 — D.S. N.º 1995',
};

export default function Decreto1995View({ onVolver }) {
  return (
    <NormativaReaderView
      onVolver={onVolver}
      documento={{
        tipo: 'decreto-1995',
        tema: temaDecreto1995,
        metadata: DECRETO_1995_METADATA,
        capitulos: DS_1995_CAPITULOS,
        anexos: null,
        strings,
      }}
    />
  );
}
