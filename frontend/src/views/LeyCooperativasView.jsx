import NormativaReaderView from './NormativaReaderView';
import {
  DS_1995_CAPITULOS,
  LEY_356_CAPITULOS,
  LEY_COOPERATIVAS_METADATA,
} from '../data/leyCooperativasData';
import { temaLeyCooperativas } from '../theme/lecturaTemas';

const strings = {
  marca: 'Ley General de Cooperativas',
  badge: 'Ley 356',
  marcaSub: 'Ley N.º 356 y D.S. N.º 1995',
  buscarPlaceholder: 'Buscar por N.º de artículo, término, AFCOOP, certificado...',
  tabCapitulos: 'Ley N.º 356',
  tabAnexos: null,
  sidebarCapitulos: 'Ley N.º 356',
  sidebarAnexos: null,
  sidebarSubheader: 'Estructura Normativa (Ley 356 y D.S. 1995)',
  sidebarFooterIzq: 'Gaceta Oficial Bolivia',
  sidebarFooterDer: 'Ley 356 · D.S. 1995',
  capituloEtiqueta: (cap) => cap.etiquetaSidebar || cap.numero_romano,
  noResultsHint:
    "Intenta buscar con otros términos como 'AFCOOP', 'asamblea', 'certificado', '24', '108' o 'intervención'.",
  heroEyebrow: 'SECCIÓN',
  heroEyebrowDF: 'DISPOSICIONES',
  palabraArticulos: 'Artículos / Disp.',
  capituloAnterior: 'Sección Anterior',
  siguienteCapitulo: 'Siguiente Sección',
  leerCapitulo: 'Leer sección',
  verAnexos: null,
  finDelDocumento: 'Final del Documento',
  footerLinea:
    'Ley General de Cooperativas N.º 356 (11/04/2013) y Reglamento D.S. N.º 1995 (13/05/2014) • Texto Oficial',
  footerBadges: [
    '● Ley N.º 356 (Arts. 1-112 + Disp.)',
    '● D.S. N.º 1995 (Arts. 1-101 + Disp.)',
    '● CPE Arts. 125-127',
    '● Sistema de Lectura Protegida DRM',
  ],
  splashSubtitle: 'Ley N.º 356 y D.S. N.º 1995',
};

const partes = [
  {
    id: 'ley356',
    tabLabel: 'Ley N.º 356',
    sidebarTabLabel: 'Ley N.º 356',
    sidebarSubheader: 'Ley N.º 356 · 4 Títulos (Arts. 1 - 112) + Disp.',
    capitulos: LEY_356_CAPITULOS,
  },
  {
    id: 'ds1995',
    tabLabel: 'D.S. N.º 1995',
    sidebarTabLabel: 'D.S. N.º 1995',
    sidebarSubheader: 'D.S. N.º 1995 · 8 Títulos (Arts. 1 - 101) + CPE',
    capitulos: DS_1995_CAPITULOS,
  },
];

export default function LeyCooperativasView({ onVolver }) {
  return (
    <NormativaReaderView
      onVolver={onVolver}
      documento={{
        tipo: 'ley-cooperativas',
        tema: temaLeyCooperativas,
        metadata: LEY_COOPERATIVAS_METADATA,
        capitulos: LEY_356_CAPITULOS,
        partes,
        anexos: null,
        strings,
      }}
    />
  );
}
