import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Loader2, Plus, Save, X } from 'lucide-react';

const FORM_VACIO = {
  capituloNumero: '',
  capituloTitulo: '',
  articuloNumero: '',
  titulo: '',
  contenido: '',
  orden: '',
};

function siguienteNumero(capitulo) {
  const numeros = (capitulo?.articulos || [])
    .map((articulo) => Number.parseInt(articulo.numero, 10))
    .filter((numero) => Number.isFinite(numero));
  return numeros.length > 0 ? String(Math.max(...numeros) + 1) : '';
}

function normalizarCapituloEntero(valor) {
  const numero = Number.parseInt(String(valor ?? ''), 10);
  return Number.isFinite(numero) && numero > 0 ? String(numero) : '';
}

export default function ModalArticuloReglamento({
  abierto,
  articulo,
  capituloInicial,
  guardando,
  error,
  onCerrar,
  onGuardar,
}) {
  const [form, setForm] = useState(FORM_VACIO);

  const esEdicion = Boolean(articulo?.id);

  const inicial = useMemo(() => {
    if (articulo) {
      return {
        capituloNumero: articulo.capituloNumero || articulo.capitulo_numero || '',
        capituloTitulo: articulo.capituloTitulo || capituloInicial?.titulo || '',
        articuloNumero: String(articulo.numero ?? ''),
        titulo: articulo.denominacion || '',
        contenido: articulo.contenido || '',
        orden: articulo.orden !== undefined ? String(articulo.orden) : '',
      };
    }

    return {
      ...FORM_VACIO,
      capituloNumero: capituloInicial?.numero || '',
      capituloTitulo: capituloInicial?.titulo || '',
      articuloNumero: siguienteNumero(capituloInicial),
    };
  }, [articulo, capituloInicial]);

  useEffect(() => {
    if (abierto) setForm(inicial);
  }, [abierto, inicial]);

  const cambiar = (campo, valor) => setForm((actual) => ({ ...actual, [campo]: valor }));

  const enviar = (evento) => {
    evento.preventDefault();
    if (guardando) return;

    const datos = {
      capitulo_numero: normalizarCapituloEntero(form.capituloNumero),
      capitulo_titulo: form.capituloTitulo.trim(),
      articulo_numero: form.articuloNumero.trim(),
      titulo: form.titulo.trim(),
      contenido: form.contenido.trim(),
    };

    if (!datos.capitulo_numero) return;

    if (form.orden !== '') {
      datos.orden = Number(form.orden);
    }

    onGuardar(datos);
  };

  const inputClass =
    'w-full rounded-xl border border-sand-300 bg-white px-3 py-2.5 font-mono text-sm text-ink focus:outline-none focus:ring-2 focus:ring-teal-500/40 dark:border-navy-700 dark:bg-navy-900 dark:text-slate-100';
  const labelClass =
    'mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-widest text-ink-muted dark:text-slate-400';

  return (
    <AnimatePresence>
      {abierto && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="titulo-editor-reglamento"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.98 }}
            className="my-8 w-full max-w-3xl rounded-3xl border border-sand-300 bg-white p-5 shadow-2xl dark:border-navy-700 dark:bg-navy-900 sm:p-7"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="titulo-editor-reglamento" className="font-display text-lg font-bold text-ink dark:text-white">
                  {esEdicion ? `Editar artículo ${articulo.numero}` : 'Nuevo artículo del Reglamento'}
                </h2>
                <p className="mt-1 font-mono text-[10px] text-ink-muted dark:text-slate-400">
                  Los cambios se reflejan de inmediato en el lector normativo.
                </p>
              </div>
              <button
                type="button"
                onClick={onCerrar}
                disabled={guardando}
                className="rounded-xl border border-sand-300 p-2 text-ink-muted transition-colors hover:bg-cream-100 disabled:opacity-50 dark:border-navy-700 dark:text-slate-400 dark:hover:bg-navy-800"
                aria-label="Cerrar editor"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={enviar} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="reg-cap-numero" className={labelClass}>N° de capítulo (entero)</label>
                  <input
                    id="reg-cap-numero"
                    type="number"
                    min={1}
                    step={1}
                    required
                    value={form.capituloNumero}
                    onChange={(evento) => cambiar('capituloNumero', evento.target.value)}
                    placeholder="Ej. 21"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="reg-cap-titulo" className={labelClass}>Título del capítulo</label>
                  <input
                    id="reg-cap-titulo"
                    type="text"
                    required
                    maxLength={255}
                    value={form.capituloTitulo}
                    onChange={(evento) => cambiar('capituloTitulo', evento.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="reg-art-numero" className={labelClass}>N° de artículo</label>
                  <input
                    id="reg-art-numero"
                    type="text"
                    required
                    maxLength={20}
                    value={form.articuloNumero}
                    onChange={(evento) => cambiar('articuloNumero', evento.target.value)}
                    placeholder="Ej. 106"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="reg-art-titulo" className={labelClass}>Título del artículo</label>
                  <input
                    id="reg-art-titulo"
                    type="text"
                    required
                    maxLength={255}
                    value={form.titulo}
                    onChange={(evento) => cambiar('titulo', evento.target.value)}
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="reg-art-contenido" className={labelClass}>Contenido</label>
                  <textarea
                    id="reg-art-contenido"
                    required
                    rows={10}
                    maxLength={60000}
                    value={form.contenido}
                    onChange={(evento) => cambiar('contenido', evento.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="reg-art-orden" className={labelClass}>Orden (opcional)</label>
                  <input
                    id="reg-art-orden"
                    type="number"
                    min={0}
                    value={form.orden}
                    onChange={(evento) => cambiar('orden', evento.target.value)}
                    placeholder="Automático"
                    className={inputClass}
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-rose-400/50 bg-rose-500/10 px-3 py-2 font-mono text-[11px] text-rose-700 dark:text-rose-300">
                  {error}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onCerrar}
                  disabled={guardando}
                  className="rounded-xl border border-sand-300 px-4 py-2.5 font-display text-sm font-bold text-ink-muted transition-colors hover:bg-cream-100 disabled:opacity-50 dark:border-navy-700 dark:text-slate-300 dark:hover:bg-navy-800"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 font-display text-sm font-bold text-white transition-colors hover:bg-teal-600 disabled:opacity-50"
                >
                  {guardando ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : esEdicion ? (
                    <Save className="h-4 w-4" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear artículo'}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
