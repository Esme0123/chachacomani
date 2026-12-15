import NormativaReaderView from './NormativaReaderView';
import {
  LEY_356_CAPITULOS,
  LEY_COOPERATIVAS_METADATA,
} from '../data/leyCooperativasData';
import { temaLeyCooperativas } from '../theme/lecturaTemas';

const strings = {
  marca: 'Ley General de Cooperativas',
  badge: 'Ley 356',
  marcaSub: 'Ley N.º 356 de 11 de abril de 2013',
  buscarPlaceholder: 'Buscar por N.º de artículo, término, AFCOOP, certificado...',
  tabCapitulos: 'Artículos (1-112)',
  tabAnexos: null,
  sidebarCapitulos: '17 Secciones',
  sidebarAnexos: null,
  sidebarSubheader: 'Ley N.º 356 · IV Títulos (Arts. 1 - 112) + Disp.',
  sidebarFooterIzq: 'Gaceta Oficial Bolivia',
  sidebarFooterDer: 'Ley N.º 356',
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
    'Ley General de Cooperativas N.º 356 (11 de abril de 2013) • Estado Plurinacional de Bolivia',
  footerBadges: [
    '● IV Títulos',
    '● 112 Artículos',
    '● 3 Disp. Transitorias + 1 Abrogatoria',
    '● Sistema de Lectura Protegida DRM',
  ],
  splashSubtitle: 'Ley General de Cooperativas N.º 356',
};

export default function LeyCooperativasView({ onVolver }) {
  return (
    <NormativaReaderView
      onVolver={onVolver}
      documento={{
        tipo: 'ley-cooperativas',
        tema: temaLeyCooperativas,
        metadata: LEY_COOPERATIVAS_METADATA,
        capitulos: LEY_356_CAPITULOS,
        anexos: null,
        strings,
      }}
    />
  );
}
