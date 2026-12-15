import React, { useState, useEffect, useMemo, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    BookOpen,
    Search,
    Pickaxe,
    AlertTriangle,
    ArrowUp,
    Sparkles
} from 'lucide-react';

import { useDRM } from '../hooks/useDRM';
import { useDRMEstado } from '../context/DRMContext.jsx';
import { useTTS } from '../hooks/useTTS';
import { registrarAplicacion } from '../services/auditService.js';

import Navbar from '../components/Navbar';
import Sidebar from '../components/Sidebar';
import ArticleCard from '../components/ArticleCard';
import AnexosView from '../components/AnexosView';
import DRMToast from '../components/DRMToast';
import ProgressBar from '../components/ProgressBar';
import SplashScreen from '../components/SplashScreen';
import CasquitoWidget from '../components/CasquitoWidget';
import SelectionTooltip from '../components/SelectionTooltip';

/**
 * Lector de Normativa GENÉRICO: sirve tanto al Reglamento Interno como al
 * Estatuto Orgánico. Todo lo particular del documento se inyecta mediante la
 * prop `documento`:
 *
 *   documento = {
 *     tipo: 'reglamento' | 'estatuto',
 *     tema: temaReglamento | temaEstatuto,
 *     metadata, capitulos, anexos (o null),
 *     strings: { ...todas las cadenas visibles del documento }
 *   }
 */
export default function NormativaReaderView({
    documento,
    onVolver,
    onCobrarMulta,
    onNuevoArticulo,
    onEditarArticulo,
    onEliminarArticulo,
}) {
    const {
        tipo,
        tema,
        metadata,
        capitulos: capitulosProp,
        partes,
        anexos,
        strings,
    } = documento;

    const tienePartes = Array.isArray(partes) && partes.length > 0;
    const tieneAnexos = Array.isArray(anexos) && anexos.length > 0;

    // 1. DRM: el estado Activo/Inactivo vive en el servidor (DRMContext) y sólo
    //    el Administrador puede alternarlo. El hook sólo aporta los
    //    interceptores de contenido y el toast de aviso.
    const {
        drmEnabled,
        toggleDRM,
        cargando: cargandoDrm,
        cambiando: cambiandoDrm,
        toastMessage,
        toastVisible,
        hideToast,
        triggerDRMAlert
    } = useDRM();

    // El estado real y la capacidad de gestionarlo vienen del contexto global.
    const { puedeGestionar: puedeGestionarDrm } = useDRMEstado();

    // 2. Estados de Interfaz
    const [showSplash, setShowSplash] = useState(true);
    const [isDark, setIsDark] = useState(() => {
        const saved = localStorage.getItem('theme');
        return saved ? saved === 'dark' : true;
    });

    const [fontSize, setFontSize] = useState(16);
    const [activeParteId, setActiveParteId] = useState(() => (tienePartes ? partes[0].id : null));
    const [selectedCapituloId, setSelectedCapituloId] = useState(1);
    const [selectedTab, setSelectedTab] = useState('capitulos'); // 'capitulos' | 'anexos'
    const [searchTerm, setSearchTerm] = useState('');
    const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
    const [showScrollTop, setShowScrollTop] = useState(false);

    const activeParte = useMemo(
        () => (tienePartes ? (partes.find((p) => p.id === activeParteId) || partes[0]) : null),
        [tienePartes, partes, activeParteId]
    );
    const activeParteIndex = useMemo(
        () => (tienePartes && activeParte ? partes.findIndex((p) => p.id === activeParte.id) : -1),
        [tienePartes, partes, activeParte]
    );
    const capitulos = useMemo(
        () => (tienePartes && activeParte ? activeParte.capitulos : capitulosProp) || [],
        [tienePartes, activeParte, capitulosProp]
    );

    // 3. TTS Hook (El Casquito Minero)
    const tts = useTTS();

    // Ref para recordar si había reproducción activa antes de cambiar de vista.
    const ttsActiveRef = useRef(false);

    // Actualiza la ref con el estado de reproducción vigente.
    useEffect(() => {
        ttsActiveRef.current = tts.isSpeaking && !tts.isPaused;
    }, [tts.isSpeaking, tts.isPaused]);

    // Al cambiar de capítulo (o de tab): cancela el audio anterior de forma
    // limpia (colas, intervalos e índice de lectura) y, si había reproducción
    // activa, inicia la lectura del capítulo recién seleccionado.
    useEffect(() => {
        const wasActive = ttsActiveRef.current;
        tts.stop();
        if (wasActive && selectedTab === 'capitulos') speakChapter();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCapituloId, selectedTab, activeParteId]);

    // 4. Dark Mode / Warm Cream en <html>
    useEffect(() => {
        const root = document.documentElement;
        root.setAttribute('data-lector', tipo);
        if (isDark) {
            root.classList.add('dark');
            localStorage.setItem('theme', 'dark');
        } else {
            root.classList.remove('dark');
            localStorage.setItem('theme', 'light');
        }
        return () => root.removeAttribute('data-lector');
    }, [isDark, tipo]);

    // 5. Botón Volver Arriba
    useEffect(() => {
        const handleScroll = () => setShowScrollTop(window.scrollY > 400);
        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    // Título dinámico de la pestaña según el documento leído.
    useEffect(() => {
        const baseTitle = 'Coop. Minera Aurífera Nevado Chachacomani R.L.';
        document.title = metadata?.tipo ? `${metadata.tipo} | ${baseTitle}` : baseTitle;
        return () => { document.title = baseTitle; };
    }, [metadata?.tipo]);

    /* ------------------------------------------------------------------ */
    /* Auditoría de aplicación                                             */
    /* ------------------------------------------------------------------ */
    // 1. Cada apertura del lector registra `document.viewed`. Es el punto
    //    único por el que pasan el Reglamento, el Estatuto, la Ley 356 y el
    //    Decreto 1995, por lo que ningún documento queda sin auditar.
    useEffect(() => {
        registrarAplicacion(
            'document.viewed',
            `Normativa: ${metadata?.tipo || metadata?.nombre || tipo}`,
            {
                before: null,
                after: {
                    documento: tipo,
                    titulo: metadata?.tipo || metadata?.nombre || null,
                    capitulos: Array.isArray(capitulosProp) ? capitulosProp.length : null,
                },
            }
        );
        // Se registra una sola vez por documento abierto.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [tipo]);

    // 2. Búsquedas: se registra la consulta efectiva (no cada pulsación) y el
    //    número de artículos encontrados.
    useEffect(() => {
        const consulta = searchTerm.trim();
        if (consulta.length < 3) return undefined;

        const temporizador = setTimeout(() => {
            registrarAplicacion(
                'article.search.executed',
                `Búsqueda en ${metadata?.tipo || metadata?.nombre || tipo}`,
                {
                    before: null,
                    after: {
                        consulta,
                        resultados: filteredArticulos.length,
                        documento: tipo,
                    },
                }
            );
        }, 900);

        return () => clearTimeout(temporizador);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchTerm, tipo]);

    const toggleTheme = () => setIsDark(!isDark);
    const increaseFontSize = () => setFontSize((prev) => Math.min(prev + 1, 22));
    const decreaseFontSize = () => setFontSize((prev) => Math.max(prev - 1, 13));

    const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });

    const handleSelectParte = (parteId) => {
        if (parteId === activeParteId) {
            scrollToTop();
            return;
        }
        setActiveParteId(parteId);
        setSelectedCapituloId(1);
        setSelectedTab('capitulos');
        setSearchTerm('');
        scrollToTop();
    };

    const currentCapitulo = useMemo(
        () => capitulos.find((c) => c.id === selectedCapituloId) || capitulos[0],
        [capitulos, selectedCapituloId]
    );

    const normalizeText = (value) =>
        String(value || '')
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '');

    const filteredArticulos = useMemo(() => {
        if (!searchTerm.trim()) return currentCapitulo?.articulos || [];
        const queryRaw = searchTerm.trim().toLowerCase();
        const queryNorm = normalizeText(queryRaw);
        const grupos = tienePartes
            ? partes.flatMap((p) =>
                  p.capitulos.map((cap) => ({ cap, partePrefix: `${p.id}-` }))
              )
            : capitulos.map((cap) => ({ cap, partePrefix: '' }));

        const matched = [];
        grupos.forEach(({ cap, partePrefix }) => {
            cap.articulos.forEach((art) => {
                const numNorm = normalizeText(art.numero);
                const denomNorm = normalizeText(art.denominacion);
                const contNorm = normalizeText(art.contenido);
                const etiqNumNorm = normalizeText(art.etiquetaNumero);
                const etiqUbNorm = normalizeText(art.etiquetaUbicacion);

                if (
                    denomNorm.includes(queryNorm) ||
                    contNorm.includes(queryNorm) ||
                    etiqNumNorm.includes(queryNorm) ||
                    etiqUbNorm.includes(queryNorm) ||
                    numNorm === queryNorm ||
                    `articulo ${numNorm}`.includes(queryNorm) ||
                    `art ${numNorm}`.includes(queryNorm) ||
                    `art. ${numNorm}`.includes(queryNorm)
                ) {
                    matched.push({
                        ...art,
                        capituloRomano: cap.numero_romano,
                        capituloTitulo: cap.titulo,
                        capituloId: cap.id,
                        partePrefix,
                    });
                }
            });
        });
        return matched;
    }, [searchTerm, currentCapitulo, capitulos, tienePartes, partes]);

    const formatArticleSpeech = (a) =>
        [a.etiquetaNumero || `Artículo ${a.numero}`, a.denominacion, a.contenido]
            .filter(Boolean)
            .join('. ');

    const speakChapter = () => {
        if (!currentCapitulo) return;
        const prefix = activeParte ? `${activeParte.id}-` : '';
        const segments = [
            {
                text: `${currentCapitulo.tituloPadre ? `${currentCapitulo.tituloPadre}. ` : ''}${currentCapitulo.etiquetaSidebar || `Capítulo ${currentCapitulo.numero_romano}`}. ${currentCapitulo.titulo}. ${currentCapitulo.descripcion || ''}`,
                id: `cap-${prefix}${currentCapitulo.id}`
            },
            ...currentCapitulo.articulos.map((a) => ({
                text: formatArticleSpeech(a),
                id: `art-${prefix}${currentCapitulo.id}-${a.numero}`
            }))
        ];
        tts.speakSegments(segments);

        registrarAplicacion(
            'article.tts.played',
            `Lectura por voz: ${metadata?.tipo || metadata?.nombre || tipo}`,
            {
                before: null,
                after: {
                    alcance: 'capitulo',
                    documento: tipo,
                    capitulo: `${currentCapitulo.numero_romano || currentCapitulo.id}`,
                    titulo: currentCapitulo.titulo || null,
                    articulos: currentCapitulo.articulos.length,
                },
            }
        );
    };

    // Escuchar un Artículo individual (detiene cualquier lectura previa)
    const listenArticle = (art, chapterId, customReadId) => {
        const prefix = art.partePrefix ?? (activeParte ? `${activeParte.id}-` : '');
        const readId = customReadId || `art-${prefix}${chapterId}-${art.numero}`;
        tts.speak(formatArticleSpeech(art), readId);

        registrarAplicacion(
            'article.tts.played',
            `Lectura por voz: ${metadata?.tipo || metadata?.nombre || tipo}`,
            {
                before: null,
                after: {
                    alcance: 'articulo',
                    documento: tipo,
                    articulo: art.numero || null,
                    denominacion: art.denominacion || null,
                },
            }
        );
    };

    // Seguidor de lectura: desplaza automáticamente hacia el elemento en lectura
    useEffect(() => {
        if (!tts.currentlyReadingId) return;
        const el = document.querySelector(`[data-read-id="${tts.currentlyReadingId}"]`);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, [tts.currentlyReadingId]);

    const esUltimoCapitulo = selectedCapituloId >= capitulos.length;
    const siguienteParte =
        tienePartes && activeParteIndex >= 0 && activeParteIndex < partes.length - 1
            ? partes[activeParteIndex + 1]
            : null;

    return (
        <>
            {/* Pantalla de Carga Temática */}
            <AnimatePresence>
                {showSplash && <SplashScreen tema={tema} subtitulo={strings.splashSubtitle} onComplete={() => setShowSplash(false)} />}
            </AnimatePresence>

            <div className={`${tema.rootClass} min-h-screen flex flex-col ${tema.lectorFondo || 'bg-[#f8f9fa] dark:bg-navy-900'} text-ink dark:text-slate-100 transition-colors duration-500`}>
                {/* Barra de Progreso de Lectura */}
                <ProgressBar tema={tema} />

                {/* Alerta Toast de Protección DRM */}
                <DRMToast
                    message={toastMessage}
                    isVisible={toastVisible}
                    onClose={hideToast}
                    variant={isDark ? 'dark' : 'cream'}
                />

                {/* Botón Volver al Inicio */}
                <div className={`w-full border-b ${tema.barraVolver}`}>
                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-4">
                        <button
                            onClick={onVolver}
                            className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg border transition-all ${tema.botonVolver}`}
                        >
                            ← Volver al Inicio
                        </button>
                    </div>
                </div>

                {/* Barra de Navegación Superior */}
                <Navbar
                    isDark={isDark}
                    toggleTheme={toggleTheme}
                    fontSize={fontSize}
                    increaseFontSize={increaseFontSize}
                    decreaseFontSize={decreaseFontSize}
                    searchTerm={searchTerm}
                    setSearchTerm={setSearchTerm}
                    onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
                    selectedTab={selectedTab}
                    setSelectedTab={setSelectedTab}
                    drmEnabled={drmEnabled}
                    onToggleDRM={toggleDRM}
                    puedeGestionarDrm={puedeGestionarDrm}
                    cambiandoDrm={cambiandoDrm}
                    tema={tema}
                    strings={strings}
                    tieneAnexos={tieneAnexos}
                    partes={partes}
                    activeParteId={activeParte?.id}
                    onSelectParte={handleSelectParte}
                />

                {/* Layout Principal */}
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full flex-1 flex gap-8">
                    <Sidebar
                        capitulos={capitulos}
                        selectedCapituloId={selectedCapituloId}
                        onSelectCapitulo={(id) => {
                            setSelectedCapituloId(id);
                            setSearchTerm('');
                            scrollToTop();
                        }}
                        selectedTab={selectedTab}
                        setSelectedTab={setSelectedTab}
                        isMobileOpen={isMobileMenuOpen}
                        onCloseMobile={() => setIsMobileMenuOpen(false)}
                        drmEnabled={drmEnabled}
                        onToggleDRM={toggleDRM}
                        puedeGestionarDrm={puedeGestionarDrm}
                        cambiandoDrm={cambiandoDrm}
                        tema={tema}
                        strings={strings}
                        tieneAnexos={tieneAnexos}
                        partes={partes}
                        activeParteId={activeParte?.id}
                        onSelectParte={handleSelectParte}
                        sidebarSubheader={activeParte?.sidebarSubheader}
                    />

                    <main className="flex-1 min-w-0 py-8">
                        {selectedTab === 'capitulos' || !tieneAnexos ? (
                            <div className="space-y-6">
                                {onNuevoArticulo && (
                                    <div className="flex justify-end">
                                        <button
                                            onClick={() => onNuevoArticulo(currentCapitulo)}
                                            className="inline-flex items-center gap-2 rounded-xl border border-teal-500/40 bg-teal-500/10 px-4 py-2 text-xs font-bold text-teal-700 transition-colors hover:bg-teal-500/20 dark:text-teal-300"
                                        >
                                            + Nuevo artículo
                                        </button>
                                    </div>
                                )}
                                {!searchTerm ? (
                                    <motion.div
                                        key={currentCapitulo.id}
                                        initial={{ opacity: 0, y: -10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        data-read-id={`cap-${currentCapitulo.id}`}
                                        className={`relative overflow-hidden rounded-3xl border p-6 md:p-8 ${isDark
                                            ? tema.heroCardOscuro
                                            : tema.heroCardClaro
                                            }`}
                                    >
                                        {/* Motivo ornamental del pico */}
                                        <div className={`absolute top-0 right-0 p-8 opacity-15 pointer-events-none ${isDark ? tema.heroIcono : tema.heroIconoClaro}`}>
                                            <Pickaxe className="w-48 h-48" />
                                        </div>

                                        <div className="relative z-10 space-y-2">
                                            <div className={`flex flex-wrap items-center gap-2 text-xs font-mono font-bold uppercase tracking-widest ${isDark ? tema.heroEyebrow : tema.heroEyebrow}`}>
                                                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                                <span>
                                                    {currentCapitulo.tituloPadre
                                                        ? `${currentCapitulo.tituloPadre} · ${currentCapitulo.etiquetaSidebar || currentCapitulo.numero_romano}`
                                                        : currentCapitulo.numero_romano === 'D.F.'
                                                            ? strings.heroEyebrowDF
                                                            : `${strings.heroEyebrow} ${currentCapitulo.numero_romano}`}
                                                </span>
                                                <span className={`w-1.5 h-1.5 rounded-full ${isDark ? tema.heroPunto : tema.heroPuntoClaro}`} />
                                                <span>{currentCapitulo.articulos.length} {strings.palabraArticulos}</span>
                                            </div>

                                            <h2 className="font-serif text-xl md:text-2xl lg:text-3xl font-semibold leading-tight text-ink dark:text-slate-100">
                                                {currentCapitulo.titulo}
                                            </h2>

                                            {currentCapitulo.descripcion && (
                                                <p className={`text-xs md:text-sm max-w-3xl pt-2 border-t leading-relaxed ${isDark ? 'text-slate-300 border-slate-700/60' : `text-ink-soft ${tema.heroLineaBorde}`}`}>
                                                    {currentCapitulo.descripcion}
                                                </p>
                                            )}
                                        </div>
                                    </motion.div>
                                ) : (
                                    <div className={`p-4 rounded-2xl flex items-center justify-between ${tema.bannerBusqueda}`}>
                                        <div className={`flex items-center gap-2 text-xs ${tema.bannerBusquedaTexto}`}>
                                            <Search className={`w-4 h-4 ${tema.bannerBusquedaIcono}`} />
                                            <span>
                                                Resultados para: <strong>"{searchTerm}"</strong> — ({filteredArticulos.length} coincidencias encontradas)
                                            </span>
                                        </div>
                                        <button
                                            onClick={() => setSearchTerm('')}
                                            className={`text-xs font-semibold hover:underline ${tema.btnLimpiarBusqueda}`}
                                        >
                                            Limpiar Búsqueda
                                        </button>
                                    </div>
                                )}

                                {/* Lista de Artículos */}
                                <div className="space-y-6">
                                    <AnimatePresence mode="popLayout">
                                        {filteredArticulos.length > 0 ? (
                                            filteredArticulos.map((art, idx) => {
                                                const chapterId = art.capituloId || currentCapitulo.id;
                                                const prefix = art.partePrefix ?? (activeParte ? `${activeParte.id}-` : '');
                                                const readId = `art-${prefix}${chapterId}-${art.numero}`;
                                                return (
                                                    <ArticleCard
                                                        key={art.id ?? `${prefix}${chapterId}-${idx}`}
                                                        article={art}
                                                        chapterRoman={art.capituloRomano || currentCapitulo.numero_romano}
                                                        chapterTitle={art.capituloTitulo || currentCapitulo.titulo}
                                                        searchTerm={searchTerm}
                                                        fontSize={fontSize}
                                                        index={idx}
                                                        chapterId={chapterId}
                                                        readId={readId}
                                                        isReading={tts.currentlyReadingId === readId}
                                                        onListenArticle={(a, cId) => listenArticle(a, cId, readId)}
                                                        onEditar={onEditarArticulo}
                                                        onEliminar={onEliminarArticulo}
                                                        tema={tema}
                                                    />
                                                );
                                            })
                                        ) : (
                                            <motion.div
                                                initial={{ opacity: 0 }}
                                                animate={{ opacity: 1 }}
                                                className={`text-center py-16 px-4 rounded-2xl border ${isDark ? 'bg-navy-900 border-slate-800' : 'bg-ivory border-sand-300'}`}
                                            >
                                                <AlertTriangle className={`w-12 h-12 mx-auto mb-3 ${tema.bannerBusquedaIcono}`} />
                                                <h3 className="text-base font-bold text-ink dark:text-slate-200">
                                                    No se encontraron coincidencias
                                                </h3>
                                                <p className="text-xs text-ink-muted mt-1 max-w-sm mx-auto">
                                                    {strings.noResultsHint}
                                                </p>
                                            </motion.div>
                                        )}
                                    </AnimatePresence>
                                </div>

                                {/* Paginación entre Capítulos */}
                                {!searchTerm && (
                                    <div className={`flex items-center justify-between pt-6 border-t ${isDark ? 'border-slate-800' : 'border-sand-300'}`}>
                                        <button
                                            onClick={() => {
                                                if (selectedCapituloId > 1) {
                                                    setSelectedCapituloId(selectedCapituloId - 1);
                                                    scrollToTop();
                                                }
                                            }}
                                            disabled={selectedCapituloId === 1}
                                            className={`px-4 py-2 text-xs font-bold rounded-xl border disabled:opacity-30 disabled:pointer-events-none transition-all ${tema.botonNeutro} ${tema.botonNeutroHover}`}
                                        >
                                            ← {strings.capituloAnterior}
                                        </button>

                                        <div className="flex items-center gap-3">
                                            <button
                                                onClick={speakChapter}
                                                className={`hidden sm:flex items-center gap-1.5 px-3 py-2 text-[11px] rounded-xl border transition-colors ${tema.botonLeerCapitulo}`}
                                            >
                                                <BookOpen className="w-3.5 h-3.5" />
                                                {strings.leerCapitulo}
                                            </button>
                                            <span className="text-xs font-mono text-ink-muted">
                                                {selectedCapituloId} de {capitulos.length}
                                            </span>
                                        </div>

                                        <button
                                            onClick={() => {
                                                if (!esUltimoCapitulo) {
                                                    setSelectedCapituloId(selectedCapituloId + 1);
                                                    scrollToTop();
                                                } else if (siguienteParte) {
                                                    handleSelectParte(siguienteParte.id);
                                                } else if (tieneAnexos) {
                                                    setSelectedTab('anexos');
                                                    scrollToTop();
                                                }
                                            }}
                                            disabled={esUltimoCapitulo && !siguienteParte && !tieneAnexos}
                                            className={`px-4 py-2 text-xs font-bold rounded-xl shadow-sm transition-all flex items-center gap-1 disabled:opacity-30 disabled:pointer-events-none ${tema.botonPrincipal}`}
                                        >
                                            {!esUltimoCapitulo
                                                ? `${strings.siguienteCapitulo} →`
                                                : siguienteParte
                                                    ? `Ir a ${siguienteParte.tabLabel} →`
                                                    : tieneAnexos
                                                        ? `${strings.verAnexos} →`
                                                        : strings.finDelDocumento}
                                        </button>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <AnexosView anexos={anexos} searchTerm={searchTerm} fontSize={fontSize} onCobrarMulta={onCobrarMulta} />
                        )}

                    </main>
                </div>

                {/* Widget TTS: Casquito Minero flotante */}
                <CasquitoWidget tts={tts} onSpeakChapter={speakChapter} tema={tema} />

                {/* Tooltip de Selección Contextual */}
                <SelectionTooltip onListen={tts.speak} showToast={triggerDRMAlert} />

                {/* Botón Flotante Volver Arriba */}
                <AnimatePresence>
                    {showScrollTop && (
                        <motion.button
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.8 }}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                            onClick={scrollToTop}
                            className={`fixed bottom-6 left-6 z-40 p-3 rounded-2xl shadow-2xl ${tema.fabSubir}`}
                            title="Subir al inicio"
                        >
                            <ArrowUp className="w-5 h-5" />
                        </motion.button>
                    )}
                </AnimatePresence>

                {/* Footer Institucional */}
                <footer className={`border-t py-8 text-xs transition-colors ${isDark ? 'border-slate-800/80 bg-navy-950 text-slate-500' : 'border-sand-300 bg-white text-ink-muted'}`}>
                    <div className="max-w-7xl mx-auto px-4 text-center space-y-2">
                        <p className={`font-semibold ${isDark ? 'text-slate-300' : 'text-ink'}`}>
                            {metadata.nombre}
                        </p>
                        <p className="text-[11px]">
                            {strings.footerLinea}
                        </p>
                        <div className={`pt-2 flex items-center justify-center gap-2 text-[10px] font-mono ${isDark ? 'text-slate-500' : 'text-ink-muted'}`}>
                            {strings.footerBadges.map((badge) => (
                                <span key={badge}>{badge}</span>
                            ))}
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}