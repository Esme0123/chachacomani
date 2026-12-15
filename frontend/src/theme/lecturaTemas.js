/**
 * Temas visuales del "Lector de Normativa".
 *
 * Cada documento (Reglamento Interno / Estatuto Orgánico) carga un objeto de
 * tema con los fragmentos de clases Tailwind (o valores arbitrarios) que se
 * interpolan en el lector genérico (NormativaReaderView) y en los componentes
 * compartidos (Navbar, Sidebar, ArticleCard, ProgressBar, CasquitoWidget,
 * ModalFormulario, AdminDashboard, SplashScreen).
 *
 * Son FRAGMENTOS de classname completos, por lo que Tailwind los detecta en el
 * escaneo de contenido y los genera en el CSS final.
 */

/* ============================================================================
 * Tema por defecto: Reglamento Interno (Oro & Carbón / Slate & Gold)
 * Mantiene EXACTAMENTE las clases que usaba el lector original para no alterar
 * el aspecto actual del Reglamento.
 * ========================================================================== */
export const temaReglamento = {
  rootClass: 'theme-reglamento',

  /* --- Franja superior "Volver al Inicio" --- */
  barraVolver: 'border-[#294669] bg-[#0D0B61]',
  botonVolver:
    'text-[#E4D329] hover:text-[#F6FF99] hover:bg-[#294669]/80 bg-[#294669] border-[#478B8D]',

  /* --- Barra de progreso de lectura --- */
  barraProgreso:
    'bg-gradient-to-r from-gold-600 via-gold-400 to-gold-300 shadow-[0_0_12px_rgba(245,158,11,0.8)]',

  /* --- Navbar: logo y marca --- */
  logoDisco: 'bg-gradient-to-tr from-gold-600 via-gold-500 to-gold-300 shadow-gold-glow',
  logoIconoFondo: 'bg-ivory dark:bg-navy-900',
  logoIconoTexto: 'text-gold-600 dark:text-gold-400',
  marcaTexto: 'text-gold-600 dark:text-gold-400',
  marcaBadge: 'bg-gold-500/10 text-gold-600 dark:text-gold-400 border-gold-500/30',
  busquedaFocus: 'focus:ring-gold-500/50',

  /* --- Navbar: pestañas de vista --- */
  tabActiva: 'bg-[#f59e0b] text-navy-950 font-bold shadow-sm',
  tabHover: 'hover:text-gold-600 dark:hover:text-gold-400',

  /* --- Sidebar --- */
  indiceIcono: 'text-gold-600 dark:text-gold-400',
  iconoCapitulo: 'text-gold-500',
  selectorActivo: 'bg-gold-500 text-navy-950 shadow-md font-bold',
  botonEstadisticas:
    'border-gold-500/40 bg-gold-500/10 text-gold-700 dark:text-gold-400 hover:bg-gold-500/20',
  capituloSeleccionado:
    'bg-gold-500/15 dark:bg-gold-500/20 border-gold-500/50 text-amber-600 dark:text-gold-300',
  capituloTituloSel: 'text-amber-600 dark:text-gold-300',
  footerAcento: 'text-gold-600 dark:text-gold-400',

  /* --- Tarjeta de Artículo --- */
  resaltadoBusqueda: 'bg-gold-300 dark:bg-gold-500/40 text-ink dark:text-gold-200',
  tarjetaFondo: 'bg-ivory dark:bg-navy-800',
  tarjetaHoverBorde: 'hover:border-gold-600/80 dark:hover:border-gold-600/80',
  lectAutoActiva: 'border-2 border-amber-500 shadow-lg shadow-amber-500/20',
  fileteH: 'via-gold-400/60',
  fileteV: 'via-gold-500/40',
  etiquetaLeyendo:
    'bg-amber-500 text-white shadow-lg shadow-amber-500/30',
  numeroChip:
    'bg-amber-100 dark:bg-gold-500/15 border-2 border-amber-300 dark:border-gold-500/40 text-amber-900 dark:text-gold-400',
  etiquetaArticulo: 'text-gold-600 dark:text-gold-400',
  btnEscuchar:
    'border-gold-600/40 bg-gold-500/5 text-gold-700 dark:text-gold-400 hover:bg-gold-500/15',
  capBadgeIcono: 'text-gold-500',
  lineaSubitem: 'border-l-2 border-gold-400/50 dark:border-gold-500/50',
  bookmarkIcono: 'text-gold-600 dark:text-gold-500',
  puntoEstado: 'bg-gold-500',
  votoInsignia:
    'bg-gold-500/10 border-gold-500/40 text-gold-700 dark:text-gold-300',

  /* --- Vista: héroe del capítulo --- */
  heroCardOscuro:
    'bg-gradient-to-br from-navy-800 via-navy-800 to-navy-700 border-gold-500/30 text-slate-100 shadow-gold-glow',
  heroCardClaro:
    'bg-gradient-to-br from-gold-100 via-cream-100 to-gold-200/70 border-gold-400/40 text-ink shadow-cream-panel',
  heroIcono: 'text-gold-400',
  heroIconoClaro: 'text-gold-600',
  heroEyebrow: 'text-gold-600 dark:text-gold-400',
  heroPunto: 'bg-gold-400',
  heroPuntoClaro: 'bg-gold-600',
  heroLineaBorde: 'border-gold-400/30',

  /* --- Resultados de búsqueda --- */
  bannerBusqueda: 'bg-gold-500/10 border-gold-500/30',
  bannerBusquedaTexto: 'text-gold-800 dark:text-gold-300',
  bannerBusquedaIcono: 'text-gold-500',
  btnLimpiarBusqueda: 'text-gold-700 dark:text-gold-400',

  /* --- Paginación entre capítulos --- */
  botonNeutro:
    'bg-cream-100 dark:bg-navy-800 text-ink dark:text-slate-200 border-sand-300 dark:border-navy-700',
  botonNeutroHover: 'hover:bg-gold-500 hover:text-navy-950',
  botonLeerCapitulo:
    'border-gold-500/40 text-gold-700 dark:text-gold-400 hover:bg-gold-500/10',
  botonPrincipal:
    'bg-[#f59e0b] text-navy-950 hover:bg-gold-500',
  botonPrincipalGradiente:
    'from-[#f59e0b] to-[#fbbf24] text-navy-950 hover:from-[#f59e0b] hover:to-[#fcd34d]',

  /* --- CTA Formulario (final de lectura) --- */
  ctaCardOscuro:
    'bg-gradient-to-br from-navy-800 via-navy-900 to-navy-950 border-gold-500/30 shadow-gold-glow',
  ctaCardClaro:
    'bg-gradient-to-br from-gold-100 via-cream-100 to-gold-200/70 border-gold-400/40 shadow-cream-panel',
  ctaIcono: 'text-gold-400',
  ctaIconoClaro: 'text-gold-600',
  ctaEyebrow: 'text-gold-600 dark:text-gold-400',
  ctaPunto: 'bg-gold-400',
  ctaPuntoClaro: 'bg-gold-600',
  ctaBoton:
    'from-gold-600 to-gold-400 text-navy-950 shadow-gold-glow-lg hover:from-gold-500 hover:to-gold-300',

  /* --- Botones flotantes --- */
  fabSubir: 'bg-gold-500 hover:bg-gold-400 text-navy-950 shadow-gold-glow-lg',
  fabFormulario: cta => cta,

  /* --- Footer --- */
  footerBadgeAcento: 'text-gold-500 dark:text-gold-500',

  /* --- Modal Formulario --- */
  modalIcono: 'bg-gradient-to-tr from-gold-600 to-gold-400 text-navy-950 shadow-gold-glow',
  modalHeaderClaro: 'bg-gradient-to-br from-gold-100 to-cream-100 border-sand-300',
  modalEyebrow: 'text-gold-600 dark:text-gold-400',
  modalStrong: 'text-gold-700 dark:text-gold-300',
  modalCta:
    'from-gold-600 to-gold-400 text-navy-950 shadow-gold-glow-lg hover:from-gold-500 hover:to-gold-300',
  modalCheck: 'text-gold-600 dark:text-gold-400',

  /* --- Dashboard de Administración --- */
  adminIcono: 'bg-gradient-to-tr from-gold-600 to-gold-400 text-navy-950 shadow-gold-glow',
  adminEyebrow: 'text-gold-600 dark:text-gold-400',
  adminHeaderClaro: 'bg-gradient-to-br from-gold-100 to-cream-100 border-sand-300',
  adminSpinner: 'border-gold-500/30 border-t-gold-500',
  adminProgreso: 'from-gold-600 via-gold-500 to-emerald-500',
  adminFocus: 'focus:ring-gold-500/50',
  adminCeldaNum: 'text-gold-600 dark:text-gold-400',
  adminBarraOK: 'from-gold-500 to-emerald-500',
  adminBarraNO: 'from-rose-500 to-gold-500',
  adminCheck: 'text-gold-600 dark:text-gold-400',
  adminSelect: 'text-gold-600 dark:text-gold-400',

  /* --- CasquitoWidget (TTS) --- */
  cascPanel:
    'bg-white dark:bg-navy-900/95 border-sand-300 dark:border-gold-600/40 shadow-cream-panel dark:shadow-gold-glow-lg',
  cascTitulo: 'text-ink dark:text-gold-300',
  cascProgreso: 'from-gold-600 to-gold-400',
  cascPlay:
    'from-gold-600 to-gold-500 text-navy-950 shadow-gold-glow hover:from-gold-500 hover:to-gold-400',
  cascRestablecer:
    'border-gold-500/40 text-gold-700 dark:text-gold-400 hover:bg-gold-500/15',
  cascVelActivo: 'bg-gold-500 text-navy-950 font-bold',
  cascVelIcono: 'text-gold-600 dark:text-gold-400',
  cascFondo: 'border-sand-300 dark:border-gold-600/50 shadow-cream-panel dark:shadow-gold-glow-lg',

  /* --- SplashScreen --- */
  splashFondo: 'bg-gold-fume dark:bg-navy-900',
  splashAura1: 'bg-gold-400/10',
  splashAura2: 'bg-gold-600/10',
  splashAnillo: 'text-gold-200 dark:text-slate-800',
  splashGlow: 'bg-gold-500/40',
  splashGradStop1: '#f59e0b',
  splashGradStop2: '#fbbf24',
};

/* ============================================================================
 * Tema del Estatuto Orgánico — Paleta Corporativa Exclusiva
 *   · Primario Oscuro  #092328  (encabezados / badges principales)
 *   · Secundario       #12544F  (bordes / botones activos)
 *   · Acento           #2A835F  (destacados / hover)
 *   · Suave            #8BBB92  (fondos de tarjetas / badges secundarios)
 * ========================================================================== */
export const temaEstatuto = {
  rootClass: 'theme-estatuto',

  barraVolver: 'border-[#12544F]/60 bg-[#092328]',
  botonVolver: 'text-[#8BBB92] hover:text-white hover:bg-[#12544F]/80 bg-[#12544F] border-[#2A835F]',

  barraProgreso:
    'bg-gradient-to-r from-[#12544F] via-[#2A835F] to-[#8BBB92] shadow-[0_0_12px_rgba(42,131,95,0.8)]',

  logoDisco: 'bg-gradient-to-tr from-[#12544F] via-[#2A835F] to-[#8BBB92] shadow-[0_0_20px_-5px_rgba(42,131,95,0.5)]',
  logoIconoFondo: 'bg-white dark:bg-[#092328]',
  logoIconoTexto: 'text-[#2A835F] dark:text-[#8BBB92]',
  marcaTexto: 'text-[#2A835F] dark:text-[#8BBB92]',
  marcaBadge: 'bg-[#2A835F]/10 text-[#2A835F] dark:text-[#8BBB92] border-[#2A835F]/40',
  busquedaFocus: 'focus:ring-[#2A835F]/60',

  tabActiva: 'bg-[#12544F] text-white font-bold shadow-md',
  tabHover: 'hover:text-[#2A835F] dark:hover:text-[#8BBB92]',

  indiceIcono: 'text-[#2A835F] dark:text-[#8BBB92]',
  iconoCapitulo: 'text-[#2A835F]',
  selectorActivo: 'bg-[#12544F] text-white shadow-md font-bold',
  botonEstadisticas:
    'border-[#2A835F]/40 bg-[#2A835F]/10 text-[#12544F] dark:text-[#8BBB92] hover:bg-[#2A835F]/20',
  capituloSeleccionado:
    'bg-[#8BBB92]/25 dark:bg-[#2A835F]/25 border-[#2A835F]/60 text-[#092328] dark:text-[#8BBB92]',
  capituloTituloSel: 'text-[#12544F] dark:text-[#8BBB92]',
  footerAcento: 'text-[#2A835F] dark:text-[#8BBB92]',

  resaltadoBusqueda: 'bg-[#8BBB92] dark:bg-[#2A835F]/50 text-[#092328] dark:text-[#e6f3e8]',
  tarjetaFondo: 'bg-[#8BBB92] dark:bg-[#0e2f33]',
  tarjetaHoverBorde: 'hover:border-[#2A835F]/80 dark:hover:border-[#8BBB92]/70',
  lectAutoActiva: 'border-2 border-[#2A835F] shadow-lg shadow-[#2A835F]/25',
  fileteH: 'via-[#8BBB92]',
  fileteV: 'via-[#2A835F]/60',
  etiquetaLeyendo: 'bg-[#2A835F] text-white shadow-lg shadow-[#2A835F]/30',
  numeroChip:
    'bg-[#dcece0] dark:bg-[#2A835F]/20 border-2 border-[#2A835F]/50 text-[#092328] dark:text-[#8BBB92]',
  etiquetaArticulo: 'text-[#12544F] dark:text-[#8BBB92]',
  btnEscuchar:
    'border-[#2A835F]/50 bg-[#2A835F]/8 text-[#12544F] dark:text-[#8BBB92] hover:bg-[#2A835F]/20',
  capBadgeIcono: 'text-[#2A835F]',
  lineaSubitem: 'border-l-2 border-[#2A835F]/60 dark:border-[#8BBB92]/60',
  bookmarkIcono: 'text-[#2A835F] dark:text-[#8BBB92]',
  puntoEstado: 'bg-[#2A835F]',
  votoInsignia:
    'bg-[#2A835F]/12 border-[#2A835F]/50 text-[#12544F] dark:text-[#8BBB92]',

  heroCardOscuro:
    'bg-gradient-to-br from-[#0b2f33] via-[#0a2a2e] to-[#12544F]/70 border-[#2A835F]/40 text-slate-100 shadow-[0_0_20px_-5px_rgba(42,131,95,0.45)]',
  heroCardClaro:
    'bg-gradient-to-br from-[#8BBB92]/80 via-[#e4f0e7] to-[#8BBB92]/50 border-[#2A835F]/45 text-[#092328] shadow-[0_10px_40px_-18px_rgba(18,84,79,0.35)]',
  heroIcono: 'text-[#8BBB92]',
  heroIconoClaro: 'text-[#2A835F]',
  heroEyebrow: 'text-[#2A835F] dark:text-[#8BBB92]',
  heroPunto: 'bg-[#8BBB92]',
  heroPuntoClaro: 'bg-[#2A835F]',
  heroLineaBorde: 'border-[#2A835F]/40',

  bannerBusqueda: 'bg-[#2A835F]/10 border-[#2A835F]/35',
  bannerBusquedaTexto: 'text-[#0b4a40] dark:text-[#8BBB92]',
  bannerBusquedaIcono: 'text-[#2A835F]',
  btnLimpiarBusqueda: 'text-[#12544F] dark:text-[#8BBB92]',

  botonNeutro:
    'bg-white dark:bg-[#0a2a2e] text-[#092328] dark:text-slate-200 border-[#8BBB92]/80 dark:border-[#12544F]',
  botonNeutroHover: 'hover:bg-[#2A835F] hover:text-white',
  botonLeerCapitulo:
    'border-[#2A835F]/50 text-[#12544F] dark:text-[#8BBB92] hover:bg-[#2A835F]/10',
  botonPrincipal: 'bg-[#12544F] text-white hover:bg-[#2A835F]',
  botonPrincipalGradiente:
    'from-[#12544F] to-[#2A835F] text-white hover:from-[#0e453f] hover:to-[#2A835F]',

  ctaCardOscuro:
    'bg-gradient-to-br from-[#0b2f33] via-[#092328] to-[#061a1d] border-[#2A835F]/40 shadow-[0_0_20px_-5px_rgba(42,131,95,0.45)]',
  ctaCardClaro:
    'bg-gradient-to-br from-[#8BBB92]/70 via-[#e8f3ea] to-[#8BBB92]/45 border-[#2A835F]/45 shadow-[0_10px_40px_-18px_rgba(18,84,79,0.3)]',
  ctaIcono: 'text-[#8BBB92]',
  ctaIconoClaro: 'text-[#2A835F]',
  ctaEyebrow: 'text-[#2A835F] dark:text-[#8BBB92]',
  ctaPunto: 'bg-[#8BBB92]',
  ctaPuntoClaro: 'bg-[#2A835F]',
  ctaBoton:
    'from-[#12544F] to-[#2A835F] text-white shadow-[0_0_35px_-5px_rgba(42,131,95,0.55)] hover:from-[#0e453f] hover:to-[#2A835F]',

  fabSubir:
    'bg-[#2A835F] hover:bg-[#12544F] text-white shadow-[0_0_35px_-5px_rgba(42,131,95,0.5)]',
  fabFormulario: cta => cta,

  footerBadgeAcento: 'text-[#2A835F] dark:text-[#8BBB92]',

  modalIcono:
    'bg-gradient-to-tr from-[#12544F] to-[#2A835F] text-white shadow-[0_0_20px_-5px_rgba(42,131,95,0.5)]',
  modalHeaderClaro: 'bg-gradient-to-br from-[#8BBB92]/50 to-[#e8f3ea] border-[#8BBB92]/50',
  modalEyebrow: 'text-[#2A835F] dark:text-[#8BBB92]',
  modalStrong: 'text-[#12544F] dark:text-[#8BBB92]',
  modalCta:
    'from-[#12544F] to-[#2A835F] text-white shadow-[0_0_35px_-5px_rgba(42,131,95,0.55)] hover:from-[#0e453f] hover:to-[#2A835F]',
  modalCheck: 'text-[#2A835F] dark:text-[#8BBB92]',

  adminIcono:
    'bg-gradient-to-tr from-[#12544F] to-[#2A835F] text-white shadow-[0_0_20px_-5px_rgba(42,131,95,0.5)]',
  adminEyebrow: 'text-[#2A835F] dark:text-[#8BBB92]',
  adminHeaderClaro: 'bg-gradient-to-br from-[#8BBB92]/50 to-[#e8f3ea] border-sand-300',
  adminSpinner: 'border-[#2A835F]/30 border-t-[#2A835F]',
  adminProgreso: 'from-[#12544F] via-[#2A835F] to-[#2A835F]',
  adminFocus: 'focus:ring-[#2A835F]/60',
  adminCeldaNum: 'text-[#12544F] dark:text-[#8BBB92]',
  adminBarraOK: 'from-[#2A835F] to-[#2A835F]',
  adminBarraNO: 'from-rose-500 to-[#2A835F]',
  adminCheck: 'text-[#2A835F] dark:text-[#8BBB92]',
  adminSelect: 'text-[#2A835F] dark:text-[#8BBB92]',

  cascPanel:
    'bg-white dark:bg-[#092328]/95 border-sand-300 dark:border-[#2A835F]/60 shadow-cream-panel dark:shadow-[0_0_35px_-5px_rgba(42,131,95,0.5)]',
  cascTitulo: 'text-ink dark:text-[#8BBB92]',
  cascProgreso: 'from-[#12544F] to-[#2A835F]',
  cascPlay:
    'from-[#12544F] to-[#2A835F] text-white shadow-[0_0_35px_-5px_rgba(42,131,95,0.55)] hover:from-[#0e453f] hover:to-[#2A835F]',
  cascRestablecer:
    'border-[#2A835F]/50 text-[#12544F] dark:text-[#8BBB92] hover:bg-[#2A835F]/15',
  cascVelActivo: 'bg-[#12544F] text-white font-bold',
  cascVelIcono: 'text-[#2A835F] dark:text-[#8BBB92]',
  cascFondo:
    'border-sand-300 dark:border-[#2A835F]/60 shadow-cream-panel dark:shadow-[0_0_35px_-5px_rgba(42,131,95,0.5)]',

  splashFondo: 'bg-[#e8f3ea] dark:bg-[#092328]',
  splashAura1: 'bg-[#2A835F]/15',
  splashAura2: 'bg-[#12544F]/20',
  splashAnillo: 'text-[#8BBB92] dark:text-[#0e2f33]',
  splashGlow: 'bg-[#2A835F]/50',
  splashGradStop1: '#8BBB92',
  splashGradStop2: '#2A835F',
};

/* ============================================================================
 * Tema de la Ley General de Cooperativas (Ley N.º 356 y D.S. N.º 1995)
 * Paleta Institucional Exclusiva:
 *   · Azul profundo principal       #324e90
 *   · Azul celeste secundario       #53a2c7
 *   · Verde lima / acento destacado #cfd610
 *   · Crema claro / fondos suaves   #f8fdd8
 * ========================================================================== */
export const temaLeyCooperativas = {
  rootClass: 'theme-ley-cooperativas',
  lectorFondo: 'bg-[#f3f7fa] dark:bg-[#0b1426]',

  barraVolver: 'border-[#53a2c7]/50 bg-[#324e90]',
  botonVolver:
    'text-[#f8fdd8] hover:text-[#cfd610] hover:bg-[#263d73] bg-[#24396b] border-[#53a2c7]/70',

  barraProgreso:
    'bg-gradient-to-r from-[#324e90] via-[#53a2c7] to-[#cfd610] shadow-[0_0_12px_rgba(83,162,199,0.8)]',

  logoDisco:
    'bg-gradient-to-tr from-[#324e90] via-[#53a2c7] to-[#cfd610] shadow-[0_0_20px_-5px_rgba(83,162,199,0.55)]',
  logoIconoFondo: 'bg-[#f8fdd8] dark:bg-[#111e38]',
  logoIconoTexto: 'text-[#324e90] dark:text-[#53a2c7]',
  marcaTexto: 'text-[#324e90] dark:text-[#53a2c7]',
  marcaBadge:
    'bg-[#324e90]/10 text-[#324e90] dark:bg-[#53a2c7]/15 dark:text-[#cfd610] border-[#53a2c7]/50',
  busquedaFocus: 'focus:ring-[#53a2c7]/60',

  tabActiva: 'bg-[#324e90] text-[#f8fdd8] font-bold shadow-sm border border-[#53a2c7]/40',
  tabHover: 'hover:text-[#324e90] dark:hover:text-[#53a2c7]',

  indiceIcono: 'text-[#324e90] dark:text-[#53a2c7]',
  iconoCapitulo: 'text-[#324e90] dark:text-[#53a2c7]',
  selectorActivo: 'bg-[#324e90] text-[#f8fdd8] shadow-md font-bold',
  botonEstadisticas:
    'border-[#53a2c7]/50 bg-[#53a2c7]/10 text-[#324e90] dark:text-[#f8fdd8] hover:bg-[#53a2c7]/20',
  capituloSeleccionado:
    'bg-[#324e90]/12 dark:bg-[#324e90]/45 border border-[#53a2c7]/70 text-[#324e90] dark:text-[#f8fdd8]',
  capituloTituloSel: 'text-[#324e90] dark:text-[#f8fdd8]',
  footerAcento: 'text-[#324e90] dark:text-[#53a2c7]',

  resaltadoBusqueda:
    'bg-[#cfd610] dark:bg-[#cfd610] text-[#142244] dark:text-[#142244]',
  tarjetaFondo: 'bg-[#f8fdd8] dark:bg-[#111e38]',
  tarjetaHoverBorde: 'hover:border-[#324e90]/60 dark:hover:border-[#53a2c7]/80',
  lectAutoActiva: 'border-2 border-[#cfd610] shadow-lg shadow-[#53a2c7]/30',
  fileteH: 'via-[#53a2c7]',
  fileteV: 'via-[#cfd610]/80',
  etiquetaLeyendo: 'bg-[#cfd610] text-[#142244] shadow-lg shadow-[#cfd610]/30',
  numeroChip:
    'bg-[#324e90] dark:bg-[#324e90] border-2 border-[#53a2c7] text-[#f8fdd8] dark:text-[#f8fdd8]',
  etiquetaArticulo: 'text-[#324e90] dark:text-[#53a2c7]',
  btnEscuchar:
    'border-[#324e90]/45 bg-[#324e90]/10 text-[#324e90] dark:border-[#53a2c7]/50 dark:bg-[#53a2c7]/15 dark:text-[#f8fdd8] hover:bg-[#324e90] hover:text-[#f8fdd8] dark:hover:bg-[#53a2c7]/30',
  capBadgeIcono: 'text-[#324e90] dark:text-[#53a2c7]',
  lineaSubitem: 'border-l-2 border-[#53a2c7] dark:border-[#cfd610]/70',
  bookmarkIcono: 'text-[#324e90] dark:text-[#53a2c7]',
  puntoEstado: 'bg-[#cfd610]',
  votoInsignia:
    'bg-[#53a2c7]/15 border-[#53a2c7]/50 text-[#324e90] dark:text-[#f8fdd8]',

  heroCardOscuro:
    'bg-gradient-to-br from-[#132244] via-[#1c3264] to-[#324e90] border-[#53a2c7]/50 text-[#f8fdd8] shadow-[0_0_24px_-5px_rgba(83,162,199,0.45)]',
  heroCardClaro:
    'bg-gradient-to-br from-[#f8fdd8] via-[#eef6fa] to-[#53a2c7]/25 border-[#53a2c7]/60 text-[#132042] shadow-[0_10px_40px_-18px_rgba(50,78,144,0.3)]',
  heroIcono: 'text-[#53a2c7]',
  heroIconoClaro: 'text-[#324e90]',
  heroEyebrow: 'text-[#324e90] dark:text-[#cfd610]',
  heroPunto: 'bg-[#cfd610]',
  heroPuntoClaro: 'bg-[#53a2c7]',
  heroLineaBorde: 'border-[#53a2c7]/45',

  bannerBusqueda: 'bg-[#53a2c7]/15 border border-[#53a2c7]/50',
  bannerBusquedaTexto: 'text-[#1e356b] dark:text-[#f8fdd8]',
  bannerBusquedaIcono: 'text-[#324e90] dark:text-[#53a2c7]',
  btnLimpiarBusqueda: 'text-[#324e90] dark:text-[#cfd610]',

  botonNeutro:
    'bg-[#f8fdd8] dark:bg-[#111e38] text-[#132042] dark:text-[#f8fdd8] border-[#53a2c7]/60 dark:border-[#324e90]',
  botonNeutroHover: 'hover:bg-[#324e90] hover:text-[#f8fdd8]',
  botonLeerCapitulo:
    'border-[#324e90]/50 text-[#324e90] dark:border-[#53a2c7]/60 dark:text-[#f8fdd8] hover:bg-[#53a2c7]/15',
  botonPrincipal:
    'bg-[#324e90] text-[#f8fdd8] hover:bg-[#53a2c7] hover:text-[#0f172a]',
  botonPrincipalGradiente:
    'from-[#324e90] to-[#53a2c7] text-[#f8fdd8] hover:from-[#263d73] hover:to-[#324e90]',

  ctaCardOscuro:
    'bg-gradient-to-br from-[#132244] via-[#101c38] to-[#0b1426] border-[#53a2c7]/45 shadow-[0_0_24px_-5px_rgba(83,162,199,0.4)]',
  ctaCardClaro:
    'bg-gradient-to-br from-[#f8fdd8] via-[#eef6fa] to-[#53a2c7]/20 border-[#53a2c7]/50 shadow-[0_10px_40px_-18px_rgba(50,78,144,0.28)]',
  ctaIcono: 'text-[#53a2c7]',
  ctaIconoClaro: 'text-[#324e90]',
  ctaEyebrow: 'text-[#324e90] dark:text-[#cfd610]',
  ctaPunto: 'bg-[#cfd610]',
  ctaPuntoClaro: 'bg-[#53a2c7]',
  ctaBoton:
    'from-[#324e90] to-[#53a2c7] text-[#f8fdd8] shadow-[0_0_28px_-5px_rgba(83,162,199,0.5)] hover:from-[#263d73] hover:to-[#4591b5]',

  fabSubir:
    'bg-[#324e90] hover:bg-[#53a2c7] text-[#f8fdd8] hover:text-[#0f172a] shadow-[0_0_28px_-5px_rgba(83,162,199,0.55)]',
  fabFormulario: (cta) => cta,

  footerBadgeAcento: 'text-[#324e90] dark:text-[#53a2c7]',

  modalIcono:
    'bg-gradient-to-tr from-[#324e90] to-[#53a2c7] text-[#f8fdd8] shadow-[0_0_20px_-5px_rgba(83,162,199,0.5)]',
  modalHeaderClaro: 'bg-gradient-to-br from-[#f8fdd8] to-[#eef6fa] border-[#53a2c7]/50',
  modalEyebrow: 'text-[#324e90] dark:text-[#53a2c7]',
  modalStrong: 'text-[#324e90] dark:text-[#f8fdd8]',
  modalCta:
    'from-[#324e90] to-[#53a2c7] text-[#f8fdd8] shadow-[0_0_28px_-5px_rgba(83,162,199,0.5)]',
  modalCheck: 'text-[#324e90] dark:text-[#53a2c7]',

  adminIcono:
    'bg-gradient-to-tr from-[#324e90] to-[#53a2c7] text-[#f8fdd8] shadow-[0_0_20px_-5px_rgba(83,162,199,0.5)]',
  adminEyebrow: 'text-[#324e90] dark:text-[#53a2c7]',
  adminHeaderClaro: 'bg-gradient-to-br from-[#f8fdd8] to-[#eef6fa] border-sand-300',
  adminSpinner: 'border-[#53a2c7]/30 border-t-[#324e90]',
  adminProgreso: 'from-[#324e90] via-[#53a2c7] to-[#cfd610]',
  adminFocus: 'focus:ring-[#53a2c7]/60',
  adminCeldaNum: 'text-[#324e90] dark:text-[#53a2c7]',
  adminBarraOK: 'from-[#324e90] to-[#53a2c7]',
  adminBarraNO: 'from-rose-500 to-[#324e90]',
  adminCheck: 'text-[#324e90] dark:text-[#53a2c7]',
  adminSelect: 'text-[#324e90] dark:text-[#53a2c7]',

  cascPanel:
    'bg-[#f8fdd8] dark:bg-[#111e38]/95 border-[#53a2c7]/60 dark:border-[#53a2c7]/60 shadow-cream-panel dark:shadow-[0_0_30px_-5px_rgba(83,162,199,0.45)]',
  cascTitulo: 'text-[#324e90] dark:text-[#f8fdd8]',
  cascProgreso: 'from-[#324e90] via-[#53a2c7] to-[#cfd610]',
  cascPlay:
    'from-[#324e90] to-[#53a2c7] text-[#f8fdd8] shadow-[0_0_20px_-5px_rgba(83,162,199,0.5)] hover:from-[#263d73] hover:to-[#4591b5]',
  cascRestablecer:
    'border-[#324e90]/40 text-[#324e90] dark:border-[#53a2c7]/50 dark:text-[#f8fdd8] hover:bg-[#53a2c7]/15',
  cascVelActivo: 'bg-[#324e90] text-[#f8fdd8] font-bold',
  cascVelIcono: 'text-[#324e90] dark:text-[#53a2c7]',
  cascFondo:
    'bg-[#f8fdd8] dark:bg-[#111e38] border-[#53a2c7]/70 shadow-cream-panel dark:shadow-[0_0_30px_-5px_rgba(83,162,199,0.5)]',

  splashFondo: 'bg-[#f8fdd8] dark:bg-[#0e1933]',
  splashTitulo: 'text-[#324e90] dark:text-[#f8fdd8]',
  splashAura1: 'bg-[#53a2c7]/20',
  splashAura2: 'bg-[#324e90]/20',
  splashAnillo: 'text-[#53a2c7]/40 dark:text-[#1b2e59]',
  splashGlow: 'bg-[#53a2c7]/45',
  splashGradStop1: '#324e90',
  splashGradStop2: '#cfd610',
};

/* ============================================================================
 * Tema del Decreto Supremo N.º 1995 (Reglamento de la Ley N.º 356)
 * Paleta Institucional Exclusiva:
 *   · Verde salvia / esmeralda suave principal   #76ba99
 *   · Verde menta pastel secundario              #adcf9f
 *   · Verde oliva claro / bordes y superficies   #ced89e
 *   · Durazno / crema cálido para acentos        #ffdcae
 *   · Tonos oscuros derivados (Modo Oscuro)      #16241d / #1f3329
 *   · Texto oscuro legible (Modo Claro)          #1a2e24
 * ========================================================================== */
export const temaDecreto1995 = {
  rootClass: 'theme-decreto-1995',
  lectorFondo: 'bg-[#f4f7f2] dark:bg-[#16241d]',

  barraVolver: 'border-[#76ba99]/50 bg-[#1a2e24]',
  botonVolver:
    'text-[#ffdcae] hover:text-[#1a2e24] hover:bg-[#adcf9f] bg-[#243d30] border-[#76ba99]/70',

  barraProgreso:
    'bg-gradient-to-r from-[#76ba99] via-[#adcf9f] to-[#ffdcae] shadow-[0_0_12px_rgba(118,186,153,0.75)]',

  logoDisco:
    'bg-gradient-to-tr from-[#76ba99] via-[#adcf9f] to-[#ffdcae] shadow-[0_0_20px_-5px_rgba(118,186,153,0.5)]',
  logoIconoFondo: 'bg-[#ffdcae]/40 dark:bg-[#1f3329]',
  logoIconoTexto: 'text-[#1a2e24] dark:text-[#adcf9f]',
  marcaTexto: 'text-[#1a2e24] dark:text-[#76ba99]',
  marcaBadge:
    'bg-[#76ba99]/25 text-[#1a2e24] dark:bg-[#76ba99]/20 dark:text-[#ffdcae] border-[#76ba99]/60',
  busquedaFocus: 'focus:ring-[#76ba99]/60',

  tabActiva: 'bg-[#76ba99] text-[#1a2e24] font-bold shadow-sm border border-[#adcf9f]',
  tabHover: 'hover:text-[#1a2e24] dark:hover:text-[#adcf9f]',

  indiceIcono: 'text-[#1a2e24] dark:text-[#76ba99]',
  iconoCapitulo: 'text-[#244233] dark:text-[#76ba99]',
  selectorActivo: 'bg-[#76ba99] text-[#1a2e24] shadow-md font-bold',
  botonEstadisticas:
    'border-[#76ba99]/60 bg-[#adcf9f]/25 text-[#1a2e24] dark:text-[#adcf9f] hover:bg-[#76ba99]/30',
  capituloSeleccionado:
    'bg-[#adcf9f]/35 dark:bg-[#76ba99]/20 border border-[#76ba99] text-[#1a2e24] dark:text-[#ffdcae]',
  capituloTituloSel: 'text-[#1a2e24] dark:text-[#ffdcae]',
  footerAcento: 'text-[#1a2e24] dark:text-[#76ba99]',

  resaltadoBusqueda:
    'bg-[#ffdcae] dark:bg-[#ffdcae] text-[#1a2e24] dark:text-[#1a2e24]',
  tarjetaFondo: 'bg-[#fffaf2] dark:bg-[#1f3329]',
  tarjetaHoverBorde: 'hover:border-[#76ba99] dark:hover:border-[#adcf9f]/80',
  lectAutoActiva: 'border-2 border-[#76ba99] shadow-lg shadow-[#76ba99]/30',
  fileteH: 'via-[#76ba99]',
  fileteV: 'via-[#adcf9f]',
  etiquetaLeyendo: 'bg-[#ffdcae] text-[#1a2e24] font-bold shadow-lg shadow-[#ffdcae]/30',
  numeroChip:
    'bg-[#76ba99] dark:bg-[#243d30] border-2 border-[#ced89e] dark:border-[#76ba99] text-[#1a2e24] dark:text-[#ffdcae]',
  etiquetaArticulo: 'text-[#234735] dark:text-[#adcf9f]',
  btnEscuchar:
    'border-[#76ba99] bg-[#adcf9f]/25 text-[#1a2e24] dark:border-[#76ba99]/60 dark:bg-[#76ba99]/15 dark:text-[#ffdcae] hover:bg-[#76ba99] hover:text-[#1a2e24] dark:hover:bg-[#76ba99]/30',
  capBadgeIcono: 'text-[#234735] dark:text-[#76ba99]',
  lineaSubitem: 'border-l-2 border-[#76ba99] dark:border-[#ffdcae]/70',
  bookmarkIcono: 'text-[#234735] dark:text-[#76ba99]',
  puntoEstado: 'bg-[#76ba99]',
  votoInsignia:
    'bg-[#ced89e]/35 border-[#76ba99] text-[#1a2e24] dark:text-[#ffdcae]',

  heroCardOscuro:
    'bg-gradient-to-br from-[#16241d] via-[#1f3329] to-[#294436] border-[#76ba99]/45 text-[#ffdcae] shadow-[0_0_24px_-5px_rgba(118,186,153,0.4)]',
  heroCardClaro:
    'bg-gradient-to-br from-[#ffdcae]/55 via-[#f4f7ee] to-[#adcf9f]/45 border-[#76ba99]/65 text-[#1a2e24] shadow-[0_10px_40px_-18px_rgba(26,46,36,0.25)]',
  heroIcono: 'text-[#adcf9f]',
  heroIconoClaro: 'text-[#76ba99]',
  heroEyebrow: 'text-[#1a2e24] dark:text-[#ffdcae]',
  heroPunto: 'bg-[#ffdcae]',
  heroPuntoClaro: 'bg-[#76ba99]',
  heroLineaBorde: 'border-[#76ba99]/45',

  bannerBusqueda: 'bg-[#adcf9f]/25 border border-[#76ba99]/60',
  bannerBusquedaTexto: 'text-[#1a2e24] dark:text-[#ffdcae]',
  bannerBusquedaIcono: 'text-[#234735] dark:text-[#76ba99]',
  btnLimpiarBusqueda: 'text-[#1a2e24] dark:text-[#ffdcae]',

  botonNeutro:
    'bg-[#fffaf2] dark:bg-[#1f3329] text-[#1a2e24] dark:text-[#ffdcae] border-[#ced89e] dark:border-[#76ba99]/45',
  botonNeutroHover: 'hover:bg-[#adcf9f] hover:text-[#1a2e24]',
  botonLeerCapitulo:
    'border-[#76ba99] text-[#1a2e24] dark:border-[#76ba99]/60 dark:text-[#ffdcae] hover:bg-[#adcf9f]/25',
  botonPrincipal:
    'bg-[#76ba99] text-[#1a2e24] hover:bg-[#ffdcae] hover:text-[#1a2e24]',
  botonPrincipalGradiente:
    'from-[#76ba99] to-[#adcf9f] text-[#1a2e24] hover:from-[#adcf9f] hover:to-[#ffdcae]',

  ctaCardOscuro:
    'bg-gradient-to-br from-[#1f3329] via-[#16241d] to-[#111c16] border-[#76ba99]/45 shadow-[0_0_24px_-5px_rgba(118,186,153,0.4)]',
  ctaCardClaro:
    'bg-gradient-to-br from-[#ffdcae]/50 via-[#f4f7ee] to-[#ced89e]/50 border-[#76ba99]/60 shadow-[0_10px_40px_-18px_rgba(26,46,36,0.22)]',
  ctaIcono: 'text-[#adcf9f]',
  ctaIconoClaro: 'text-[#76ba99]',
  ctaEyebrow: 'text-[#1a2e24] dark:text-[#ffdcae]',
  ctaPunto: 'bg-[#ffdcae]',
  ctaPuntoClaro: 'bg-[#76ba99]',
  ctaBoton:
    'from-[#76ba99] to-[#adcf9f] text-[#1a2e24] shadow-[0_0_28px_-5px_rgba(118,186,153,0.5)] hover:from-[#adcf9f] hover:to-[#ffdcae]',

  fabSubir:
    'bg-[#76ba99] hover:bg-[#ffdcae] text-[#1a2e24] shadow-[0_0_28px_-5px_rgba(118,186,153,0.55)]',
  fabFormulario: (cta) => cta,

  footerBadgeAcento: 'text-[#1a2e24] dark:text-[#76ba99]',

  modalIcono:
    'bg-gradient-to-tr from-[#76ba99] to-[#adcf9f] text-[#1a2e24] shadow-[0_0_20px_-5px_rgba(118,186,153,0.5)]',
  modalHeaderClaro: 'bg-gradient-to-br from-[#ffdcae]/40 to-[#ced89e]/30 border-[#76ba99]/50',
  modalEyebrow: 'text-[#1a2e24] dark:text-[#adcf9f]',
  modalStrong: 'text-[#1a2e24] dark:text-[#ffdcae]',
  modalCta:
    'from-[#76ba99] to-[#adcf9f] text-[#1a2e24] shadow-[0_0_28px_-5px_rgba(118,186,153,0.5)]',
  modalCheck: 'text-[#234735] dark:text-[#76ba99]',

  adminIcono:
    'bg-gradient-to-tr from-[#76ba99] to-[#adcf9f] text-[#1a2e24] shadow-[0_0_20px_-5px_rgba(118,186,153,0.5)]',
  adminEyebrow: 'text-[#1a2e24] dark:text-[#adcf9f]',
  adminHeaderClaro: 'bg-gradient-to-br from-[#ffdcae]/40 to-[#ced89e]/30 border-sand-300',
  adminSpinner: 'border-[#adcf9f]/40 border-t-[#76ba99]',
  adminProgreso: 'from-[#76ba99] via-[#adcf9f] to-[#ffdcae]',
  adminFocus: 'focus:ring-[#76ba99]/60',
  adminCeldaNum: 'text-[#1a2e24] dark:text-[#adcf9f]',
  adminBarraOK: 'from-[#76ba99] to-[#adcf9f]',
  adminBarraNO: 'from-rose-500 to-[#76ba99]',
  adminCheck: 'text-[#234735] dark:text-[#76ba99]',
  adminSelect: 'text-[#1a2e24] dark:text-[#adcf9f]',

  cascPanel:
    'bg-[#fffaf2] dark:bg-[#1f3329]/95 border-[#ced89e] dark:border-[#76ba99]/60 shadow-cream-panel dark:shadow-[0_0_30px_-5px_rgba(118,186,153,0.45)]',
  cascTitulo: 'text-[#1a2e24] dark:text-[#ffdcae]',
  cascProgreso: 'from-[#76ba99] via-[#adcf9f] to-[#ffdcae]',
  cascPlay:
    'from-[#76ba99] to-[#adcf9f] text-[#1a2e24] shadow-[0_0_20px_-5px_rgba(118,186,153,0.5)] hover:from-[#adcf9f] hover:to-[#ffdcae]',
  cascRestablecer:
    'border-[#76ba99] text-[#1a2e24] dark:border-[#76ba99]/60 dark:text-[#ffdcae] hover:bg-[#adcf9f]/25',
  cascVelActivo: 'bg-[#76ba99] text-[#1a2e24] font-bold',
  cascVelIcono: 'text-[#234735] dark:text-[#adcf9f]',
  cascFondo:
    'bg-[#fffaf2] dark:bg-[#1f3329] border-[#76ba99]/80 shadow-cream-panel dark:shadow-[0_0_30px_-5px_rgba(118,186,153,0.5)]',

  splashFondo: 'bg-[#f4f7ee] dark:bg-[#16241d]',
  splashTitulo: 'text-[#1a2e24] dark:text-[#ffdcae]',
  splashAura1: 'bg-[#adcf9f]/35',
  splashAura2: 'bg-[#ffdcae]/35',
  splashAnillo: 'text-[#ced89e] dark:text-[#1f3329]',
  splashGlow: 'bg-[#76ba99]/45',
  splashGradStop1: '#76ba99',
  splashGradStop2: '#ffdcae',
};

/**
 * Devuelve el objeto de tema activo según el tipo de documento.
 * @param {'reglamento'|'estatuto'|'ley-cooperativas'|'decreto-1995'} tipo
 */
export function obtenerTema(tipo) {
  if (tipo === 'estatuto') return temaEstatuto;
  if (tipo === 'ley-cooperativas') return temaLeyCooperativas;
  if (tipo === 'decreto-1995') return temaDecreto1995;
  return temaReglamento;
}