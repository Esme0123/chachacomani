import { useCallback, useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft, CheckCircle2, Coins, Loader2, LogOut, Pencil, Plus, Power, RotateCcw, Save, ShieldCheck,
} from 'lucide-react'
import Header from '../components/Header.jsx'
import Footer from '../components/Footer.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { PERMISO_GESTIONAR_DRM } from '../services/permisosService.js'
import {
  FRECUENCIAS_APORTE,
  actualizarTipoAporte,
  crearTipoAporte,
  desactivarTipoAporte,
  listarTiposAportes,
} from '../services/tiposAportesService.js'

const FORM_VACIO = {
  concepto: '',
  descripcion: '',
  frecuencia: 'MENSUAL',
  monto: '',
}

const formatearMonto = (valor) =>
  Number(valor || 0).toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })

/**
 * Panel del Administrador para mantener el catálogo de aportes del Anexo II.
 * Los carritos de Caja Chica y Tesorería leen este catálogo en vivo; las bajas
 * son lógicas (`activo = 0`) y pueden revertirse.
 */
export default function TiposAportesAdmin({ dark, onNavigate, onToggleTheme }) {
  const { usuario, logout, puede } = useAuth()
  const autorizado = puede(PERMISO_GESTIONAR_DRM)

  const [tipos, setTipos] = useState([])
  const [cargando, setCargando] = useState(true)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(null)
  const [editandoId, setEditandoId] = useState(null)
  const [form, setForm] = useState(FORM_VACIO)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const lista = await listarTiposAportes({ todos: true })
      setTipos(lista)
    } catch (err) {
      setError(err?.message || 'No se pudo cargar el catálogo de aportes.')
    } finally {
      setCargando(false)
    }
  }, [])

  useEffect(() => {
    if (autorizado) cargar()
  }, [autorizado, cargar])

  const limpiarFormulario = () => {
    setEditandoId(null)
    setForm(FORM_VACIO)
  }

  const editar = (tipo) => {
    setEditandoId(tipo.id)
    setForm({
      concepto: tipo.concepto || '',
      descripcion: tipo.descripcion || '',
      frecuencia: tipo.frecuencia || 'MENSUAL',
      monto: String(tipo.monto ?? ''),
    })
    setError(null)
    setExito(null)
  }

  const guardar = async (e) => {
    e.preventDefault()
    if (guardando) return
    setGuardando(true)
    setError(null)
    setExito(null)
    try {
      const datos = {
        concepto: form.concepto.trim(),
        descripcion: form.descripcion.trim(),
        frecuencia: form.frecuencia,
        monto: Number(String(form.monto).replace(',', '.')),
      }
      if (editandoId === null) {
        await crearTipoAporte(datos)
        setExito('Tipo de aporte creado correctamente.')
      } else {
        await actualizarTipoAporte(editandoId, datos)
        setExito('Tipo de aporte actualizado correctamente.')
      }
      limpiarFormulario()
      await cargar()
    } catch (err) {
      setError(err?.message || 'No se pudo guardar el tipo de aporte.')
    } finally {
      setGuardando(false)
    }
  }

  const cambiarActivo = async (tipo) => {
    setError(null)
    setExito(null)
    try {
      if (tipo.activo) {
        await desactivarTipoAporte(tipo.id)
        setExito('Tipo de aporte desactivado: ya no aparece en los carritos.')
      } else {
        await actualizarTipoAporte(tipo.id, { activo: 1 })
        setExito('Tipo de aporte reactivado.')
      }
      if (editandoId === tipo.id) limpiarFormulario()
      await cargar()
    } catch (err) {
      setError(err?.message || 'No se pudo cambiar el estado del tipo de aporte.')
    }
  }

  const inputClass = 'w-full rounded-xl border px-3 py-2.5 font-mono text-sm focus:outline-none focus:ring-2 transition-all ' + (
    dark
      ? 'bg-[#0D0B61] border-[#294669] text-white focus:ring-[#48B3AF]/40'
      : 'bg-white border-[#294669]/25 text-[#0D0B61] focus:ring-[#48B3AF]/40'
  )
  const labelClass = 'mb-1.5 block font-mono text-[10px] font-semibold uppercase tracking-widest text-[#294669] dark:text-[#48B3AF]'

  if (!autorizado) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0D0B61]">
        <Header dark={dark} onNavigate={onNavigate} onToggleTheme={onToggleTheme} />
        <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-16 space-y-4 text-center">
          <ShieldCheck className="w-12 h-12 mx-auto text-rose-500" />
          <h1 className="font-display font-bold text-xl text-[#0D0B61] dark:text-white">
            403 · Acceso Denegado
          </h1>
          <p className="font-mono text-xs text-[#294669]/80 dark:text-slate-400">
            El catálogo de tipos de aporte es exclusivo del Administrador del Sistema.
          </p>
          <button
            onClick={() => onNavigate('home')}
            className="mt-4 inline-flex items-center gap-1.5 font-display font-semibold text-sm text-[#294669] dark:text-[#48B3AF] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Volver al Inicio
          </button>
        </main>
        <Footer />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden transition-colors duration-300 bg-slate-50 dark:bg-[#0D0B61]">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'radial-gradient(circle at 70% 10%, rgba(72,179,175,.14), transparent 55%)' }}
      />

      <div className="relative z-10 flex flex-col min-h-screen">
        <Header dark={dark} onNavigate={onNavigate} onToggleTheme={onToggleTheme} />

        <main className="flex-1 w-full max-w-5xl mx-auto px-6 py-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-1.5 font-display font-semibold text-sm text-[#294669] dark:text-[#48B3AF] hover:underline"
            >
              <ArrowLeft className="w-4 h-4" /> Volver al Inicio
            </button>
            <button
              onClick={async () => {
                await logout()
                onNavigate('home')
              }}
              className="inline-flex items-center gap-1.5 font-display font-semibold text-sm text-[#C0392B] dark:text-[#F27C7C] hover:underline"
            >
              <LogOut className="w-4 h-4" /> Cerrar Sesión
            </button>
          </div>

          <div>
            <h1 className="font-display font-bold text-xl md:text-2xl text-[#0D0B61] dark:text-white flex items-center gap-2">
              <Coins className="w-6 h-6 text-[#48B3AF]" />
              Tipos de Aporte (Anexo II)
            </h1>
            <p className="font-mono text-[11px] text-[#294669]/70 dark:text-[#476EAE]">
              Mantenga la escala de aportes vigente. Los carritos de Caja Chica y Tesorería usan
              este catálogo para calcular los cobros.
            </p>
          </div>

          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="border-glow-card bg-white/92 dark:bg-[#0D0B61]/85 p-6 md:p-8"
            style={{ borderRadius: '20px' }}
          >
            <h2 className="mb-4 font-display font-bold text-sm text-[#0D0B61] dark:text-white">
              {editandoId === null ? 'Agregar tipo de aporte' : `Editar tipo de aporte #${editandoId}`}
            </h2>
            <form onSubmit={guardar} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label htmlFor="ta-concepto" className={labelClass}>Concepto</label>
                  <input
                    id="ta-concepto"
                    type="text"
                    required
                    minLength={3}
                    maxLength={255}
                    value={form.concepto}
                    onChange={(e) => setForm((f) => ({ ...f, concepto: e.target.value }))}
                    placeholder="Ej. Aporte Ordinario al Fondo de Accidentes"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="ta-frecuencia" className={labelClass}>Frecuencia</label>
                  <select
                    id="ta-frecuencia"
                    value={form.frecuencia}
                    onChange={(e) => setForm((f) => ({ ...f, frecuencia: e.target.value }))}
                    className={inputClass}
                  >
                    {FRECUENCIAS_APORTE.map((opcion) => (
                      <option key={opcion.valor} value={opcion.valor}>{opcion.etiqueta}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="ta-monto" className={labelClass}>Monto (Bs.)</label>
                  <input
                    id="ta-monto"
                    type="number"
                    required
                    min="0.01"
                    max="1000000"
                    step="0.01"
                    value={form.monto}
                    onChange={(e) => setForm((f) => ({ ...f, monto: e.target.value }))}
                    placeholder="0.00"
                    className={inputClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label htmlFor="ta-descripcion" className={labelClass}>Descripción (opcional)</label>
                  <textarea
                    id="ta-descripcion"
                    rows={2}
                    maxLength={2000}
                    value={form.descripcion}
                    onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
                    placeholder="Detalle que verá el socio en el carrito de cobro."
                    className={inputClass}
                  />
                </div>
              </div>

              {error && (
                <p role="alert" className="rounded-xl border border-rose-400/50 bg-rose-500/10 px-3 py-2 font-mono text-[11px] text-rose-700 dark:text-rose-300">
                  {error}
                </p>
              )}
              {exito && (
                <p role="status" className="flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/10 px-3 py-2 font-mono text-[11px] text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {exito}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                {editandoId !== null && (
                  <button
                    type="button"
                    onClick={limpiarFormulario}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#294669]/30 px-4 py-2.5 font-display text-sm font-bold text-[#294669] transition-colors hover:bg-[#294669]/6 dark:border-[#294669] dark:text-slate-200 dark:hover:bg-[#294669]/40"
                  >
                    Cancelar edición
                  </button>
                )}
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-display text-sm font-bold text-white transition-colors disabled:opacity-50 bg-emerald-700 hover:bg-emerald-600"
                >
                  {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : (editandoId === null ? <Plus className="w-4 h-4" /> : <Save className="w-4 h-4" />)}
                  {guardando ? 'Guardando…' : (editandoId === null ? 'Agregar' : 'Guardar cambios')}
                </button>
              </div>
            </form>
          </motion.section>

          <section className="border-glow-card bg-white/92 dark:bg-[#0D0B61]/85 p-6 md:p-8" style={{ borderRadius: '20px' }}>
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="font-display font-bold text-sm text-[#0D0B61] dark:text-white">
                Catálogo ({tipos.length})
              </h2>
              <button
                type="button"
                onClick={cargar}
                disabled={cargando}
                className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#294669] hover:underline disabled:opacity-50 dark:text-[#48B3AF]"
              >
                {cargando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                Recargar
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left font-mono text-[11px]">
                <thead>
                  <tr className="border-b border-[#294669]/15 text-[10px] uppercase tracking-widest text-[#294669]/70 dark:border-[#294669]/50 dark:text-slate-400">
                    <th className="py-2 pr-3">Concepto</th>
                    <th className="py-2 pr-3">Frecuencia</th>
                    <th className="py-2 pr-3 text-right">Monto</th>
                    <th className="py-2 pr-3">Estado</th>
                    <th className="py-2 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {cargando && tipos.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#294669]/60 dark:text-slate-500">
                        Cargando catálogo…
                      </td>
                    </tr>
                  )}
                  {!cargando && tipos.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#294669]/60 dark:text-slate-500">
                        No hay tipos de aporte registrados.
                      </td>
                    </tr>
                  )}
                  {tipos.map((tipo) => (
                    <tr key={tipo.id} className="border-b border-[#294669]/10 last:border-0 dark:border-[#294669]/30">
                      <td className="py-3 pr-3">
                        <span className="block font-display font-bold text-[#0D0B61] dark:text-white">{tipo.concepto}</span>
                        {tipo.descripcion && (
                          <span className="mt-0.5 block text-[10px] text-[#294669]/60 dark:text-slate-400">{tipo.descripcion}</span>
                        )}
                      </td>
                      <td className="py-3 pr-3">{tipo.frecuencia}</td>
                      <td className="py-3 pr-3 text-right tabular-nums">Bs. {formatearMonto(tipo.monto)}</td>
                      <td className="py-3 pr-3">
                        <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${tipo.activo
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-slate-500/15 text-slate-600 dark:text-slate-300'}`}>
                          {tipo.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="py-3">
                        <div className="flex justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => editar(tipo)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#294669]/25 px-2 py-1 font-bold text-[#294669] transition-colors hover:bg-[#294669]/6 dark:border-[#294669] dark:text-slate-200 dark:hover:bg-[#294669]/40"
                          >
                            <Pencil className="w-3 h-3" /> Editar
                          </button>
                          <button
                            type="button"
                            onClick={() => cambiarActivo(tipo)}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-bold transition-colors ${tipo.activo
                              ? 'border-rose-400/50 text-rose-700 hover:bg-rose-500/10 dark:text-rose-300'
                              : 'border-emerald-400/50 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-300'}`}
                          >
                            <Power className="w-3 h-3" />
                            {tipo.activo ? 'Desactivar' : 'Reactivar'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <p className="font-mono text-[10px] text-[#294669]/60 dark:text-slate-500">
            Usuario: {usuario?.nombre} · Los cambios se reflejan de inmediato en los carritos de cobro.
          </p>
        </main>

        <Footer />
      </div>
    </div>
  )
}
