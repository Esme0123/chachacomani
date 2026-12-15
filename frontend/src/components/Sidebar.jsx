import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookMarked,
  ShieldAlert,
  Coins,
  FileText,
  Scale,
  X,
  Layers,
  Flame,
  Gem,
  ShieldCheck,
  ShieldOff
} from 'lucide-react';
import { temaReglamento } from '../theme/lecturaTemas';

export default function Sidebar({
  capitulos,
  selectedCapituloId,
  onSelectCapitulo,
  selectedTab,
  setSelectedTab,
  isMobileOpen,
  onCloseMobile,
  drmEnabled,
  onToggleDRM,
  puedeGestionarDrm = false,
  cambiandoDrm = false,
  tema = temaReglamento,
  strings,
  tieneAnexos = true,
  partes = null,
  activeParteId = null,
  onSelectParte = null,
  sidebarSubheader = null,
}) {
  const getChapterIcon = (num) => {
    if (num <= 3) return <Scale className={`w-4 h-4 ${tema.iconoCapitulo}`} />;
    if (num === 4) return <Flame className="w-4 h-4 text-rose-400" />;
    if (num <= 6) return <ShieldAlert className="w-4 h-4 text-red-400" />;
    if (num <= 8) return <Layers className="w-4 h-4 text-blue-400" />;
    if (num <= 10) return <Coins className="w-4 h-4 text-gold-400" />;
    if (num <= 12) return <Scale className="w-4 h-4 text-purple-400" />;
    return <FileText className="w-4 h-4 text-emerald-400" />;
  };

  const etiquetaCapitulo = (cap) => {
    if (cap.etiquetaSidebar) return cap.etiquetaSidebar;
    if (strings?.capituloEtiqueta) return strings.capituloEtiqueta(cap);
    return cap.numero_romano === 'D.F.' ? 'DISP. FINALES' : `CAPÍTULO ${cap.numero_romano}`;
  };

  const tienePartes = Array.isArray(partes) && partes.length > 0;

  const sidebarContent = (
    <div className="h-full flex flex-col bg-cream-50 dark:bg-navy-800 border-r border-sand-300 dark:border-slate-700/60 w-80 select-none">

      {/* Header del Sidebar */}
      <div className="p-4 border-b border-sand-300 dark:border-slate-800/80 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BookMarked className={`w-5 h-5 ${tema.indiceIcono}`} />
          <h2 className="text-sm font-bold tracking-tight text-ink dark:text-white font-display">
            Índice General
          </h2>
        </div>
        <button
          onClick={onCloseMobile}
          className="lg:hidden p-1.5 text-ink-muted hover:text-ink hover:bg-cream-200 dark:text-slate-400 dark:hover:text-white dark:hover:bg-navy-800 rounded-lg"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Selector de Sección Principal */}
      <div className="p-3 border-b border-sand-300 dark:border-slate-800/60 bg-cream-100 dark:bg-navy-950/60">
        <div className={`grid p-1 bg-cream-300/70 dark:bg-navy-800/80 rounded-xl ${tienePartes || tieneAnexos ? 'grid-cols-2' : 'grid-cols-1'} gap-1.5`}>
          {tienePartes ? (
            partes.map((parte) => (
              <button
                key={parte.id}
                onClick={() => {
                  onSelectParte?.(parte.id);
                  onCloseMobile();
                }}
                className={`py-1.5 px-2 text-xs font-semibold rounded-lg transition-all truncate ${
                  activeParteId === parte.id
                    ? tema.selectorActivo
                    : 'text-ink-muted dark:text-slate-400 hover:text-ink dark:hover:text-white'
                }`}
              >
                {parte.sidebarTabLabel || parte.tabLabel}
              </button>
            ))
          ) : (
            <>
              <button
                onClick={() => {
                  setSelectedTab('capitulos');
                  onCloseMobile();
                }}
                className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  selectedTab === 'capitulos'
                    ? tema.selectorActivo
                    : 'text-ink-muted dark:text-slate-400 hover:text-ink dark:hover:text-white'
                }`}
              >
                {strings?.sidebarCapitulos || '21 Capítulos'}
              </button>
              {tieneAnexos && strings?.sidebarAnexos && (
                <button
                  onClick={() => {
                    setSelectedTab('anexos');
                    onCloseMobile();
                  }}
                  className={`py-1.5 text-xs font-semibold rounded-lg transition-all ${
                    selectedTab === 'anexos'
                      ? tema.selectorActivo
                      : 'text-ink-muted dark:text-slate-400 hover:text-ink dark:hover:text-white'
                  }`}
                >
                  {strings.sidebarAnexos}
                </button>
              )}
            </>
          )}
        </div>

        {/* Seguridad DRM (visible en móvil).
            Interruptor sólo para el Administrador; etiqueta para el resto. */}
        {puedeGestionarDrm ? (
          <button
            onClick={onToggleDRM}
            disabled={cambiandoDrm}
            role="switch"
            aria-checked={drmEnabled}
            className={`mt-2 w-full inline-flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-xl border transition-colors disabled:opacity-60 ${
              drmEnabled
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/15'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/15'
            }`}
            title={drmEnabled ? 'Desactivar Seguridad DRM' : 'Activar Seguridad DRM'}
          >
            {drmEnabled ? <ShieldCheck className="w-4 h-4" /> : <ShieldOff className="w-4 h-4" />}
            {cambiandoDrm ? 'Actualizando DRM…' : drmEnabled ? 'Seguridad DRM: Activa' : 'Seguridad DRM: Desactivada'}
          </button>
        ) : (
          <div
            className={`mt-2 w-full inline-flex items-center justify-center gap-2 py-2 text-xs font-semibold rounded-xl border cursor-default select-none ${
              drmEnabled
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
            }`}
            title="Estado de la protección de contenido. Sólo el Administrador del sistema puede cambiarla."
          >
            {drmEnabled ? <ShieldCheck className="w-4 h-4" /> : <ShieldOff className="w-4 h-4" />}
            {drmEnabled ? 'DRM: Activa' : 'DRM: Inactiva'} · sólo Admin
          </div>
        )}
      </div>

      {/* Lista de Capítulos */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {selectedTab === 'capitulos' || !tieneAnexos ? (
          <>
            <div className="px-2 py-1 text-[11px] font-semibold text-ink-muted dark:text-slate-400 uppercase tracking-wider">
              {sidebarSubheader || strings?.sidebarSubheader || 'Estructura Normativa (Arts. 1 - 105)'}
            </div>
            {capitulos.map((cap) => {
              const isSelected = selectedCapituloId === cap.id;
              return (
                <motion.button
                  key={cap.id}
                  whileHover={{ scale: 1.015 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    onSelectCapitulo(cap.id);
                    onCloseMobile();
                  }}
                  className={`w-full text-left p-2.5 rounded-xl transition-all flex items-start gap-2.5 ${
                    isSelected
                      ? `${tema.capituloSeleccionado} font-semibold shadow-sm`
                      : 'hover:bg-cream-100 dark:hover:bg-navy-800/60 text-slate-600 dark:text-slate-300 border border-transparent'
                  }`}
                >
                  <div className="mt-0.5 shrink-0 p-1 bg-cream-100 dark:bg-navy-800 rounded-lg border border-sand-300/70 dark:border-navy-700">
                    {getChapterIcon(cap.numero)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between text-[11px] text-ink-muted dark:text-slate-400 font-mono">
                      <span>{etiquetaCapitulo(cap)}</span>
                      <span className="text-[10px] bg-cream-200 dark:bg-navy-800 px-1.5 py-0.5 rounded text-ink-muted dark:text-slate-400 shrink-0 ml-1">
                        {cap.rangoLabel
                          ? cap.rangoLabel
                          : cap.articulos && cap.articulos.length > 1
                            ? `Arts. ${cap.articulos[0].numero} - ${cap.articulos[cap.articulos.length - 1].numero} (${cap.articulos.length})`
                            : cap.articulos && cap.articulos.length === 1
                              ? `Art. ${cap.articulos[0].numero} (1)`
                              : null}
                      </span>
                    </div>
                    <p className={`text-xs line-clamp-2 mt-0.5 ${isSelected ? tema.capituloTituloSel : 'text-slate-600 dark:text-slate-200'}`}>
                      {cap.titulo}
                    </p>
                  </div>
                </motion.button>
              );
            })}
          </>
        ) : (
          <div className="space-y-2">
            <div className="px-2 py-1 text-[11px] font-semibold text-ink-muted dark:text-slate-400 uppercase tracking-wider">
              Anexos Normativos Vinculantes
            </div>
            <motion.button
              whileHover={{ scale: 1.02 }}
              onClick={() => {
                onCloseMobile();
                const el = document.getElementById('anexo-I');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="w-full text-left p-3 rounded-xl bg-gold-500/10 border border-gold-500/40 text-gold-900 dark:text-gold-300"
            >
              <div className="flex items-center gap-2 font-bold text-xs">
                <ShieldAlert className="w-4 h-4 text-gold-500" />
                <span>ANEXO I: Escala de Multas</span>
              </div>
              <p className="text-[11px] text-ink-soft dark:text-slate-400 mt-1">
                Cuadros N° 1 y N° 2 (Faltas leves, graves, muy graves y aranceles en Bs).
              </p>
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.02 }}
              onClick={() => {
                onCloseMobile();
                const el = document.getElementById('anexo-II');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              className="w-full text-left p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-800 dark:text-emerald-300"
            >
              <div className="flex items-center gap-2 font-bold text-xs">
                <Coins className="w-4 h-4 text-emerald-500" />
                <span>ANEXO II: Fondo de Accidentes</span>
              </div>
              <p className="text-[11px] text-ink-soft dark:text-slate-400 mt-1">
                Escala de aportes ordinarios, extraordinarios y auxilio inmediato.
              </p>
            </motion.button>

            <div className="p-3 mt-4 rounded-xl bg-cream-100 dark:bg-navy-800/50 border border-sand-300 dark:border-slate-700/50 text-[11px] text-ink-muted dark:text-slate-500">
              <span className="font-semibold text-ink dark:text-slate-300">Nota de Delimitación:</span> Anexo III y formularios de actas no integrados según alcance estricto (Pág. 63).
            </div>
          </div>
        )}
      </div>

      {/* Footer del Sidebar */}
      <div className="p-3 border-t border-sand-300 dark:border-slate-800/80 text-[11px] text-ink-muted dark:text-slate-400 bg-cream-100 dark:bg-navy-950">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1"><Gem className={`w-3 h-3 ${tema.puntoEstado}`} /> {strings?.sidebarFooterIzq || 'Aprobación 2026'}</span>
          <span className={`font-semibold ${tema.footerAcento}`}>{strings?.sidebarFooterDer || 'AFCOOP / FECOMAN'}</span>
        </div>
      </div>

    </div>
  );

  return (
    <>
      {/* Sidebar Desktop fijo */}
      <aside className="hidden lg:block shrink-0 sticky top-16 h-[calc(100vh-4rem)] z-30">
        {sidebarContent}
      </aside>

      {/* Sidebar Mobile con AnimatePresence => Drawer deslizable */}
      <AnimatePresence>
        {isMobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            {/* Backdrop con Blur oscuro */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-navy-950/70 backdrop-blur-sm"
            />
            {/* Drawer */}
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 250 }}
              className="relative z-10 h-full shadow-2xl"
            >
              {sidebarContent}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}