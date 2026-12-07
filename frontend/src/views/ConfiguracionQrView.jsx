import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowLeft, CheckCircle2, Loader2, LogOut, QrCode, Save, ShieldCheck, Upload,
} from 'lucide-react'
import Header from '../components/Header.jsx'
import Footer from '../components/Footer.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { PERMISO_GESTIONAR_DRM } from '../services/permisosService.js'
import { useConfiguracionQr } from '../hooks/useConfiguracionQr.js'
import { actualizarConfiguracionQr, TIPOS_CUENTA } from '../services/configuracionQrService.js'

const FORMATOS_QR = ['image/jpeg', 'image/png', 'image/webp']
const TAMANO_MAXIMO_QR = 4 * 1024 * 1024

const FORM_VACIO = {
  banco: '',
  numeroCuenta: '',
  titular: '',
  telefono: '',
  tipoCuenta: '',
}

/**
 * Vista dedicada del Administrador para administrar el QR de cobro y los datos
 * bancarios que se muestran en los modales de pago (Tesorería, Caja Chica y
 * Mis Deudas). La imagen se guarda en `backend/uploads/qr/` y se sirve desde la
 * tabla `configuraciones`.
 */
export default function ConfiguracionQrView({ dark, onNavigate, onToggleTheme }) {
  const { usuario, logout, puede } = useAuth()
  const autorizado = puede(PERMISO_GESTIONAR_DRM)

  const { configuracion, recargar } = useConfiguracionQr()
  const [form, setForm] = useState(FORM_VACIO)
  const [archivo, setArchivo] = useState(null)
  const [vistaPrevia, setVistaPrevia] = useState(null)
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(null)

  useEffect(() => {
    setForm({
      banco: configuracion?.datosCuenta?.banco || '',
      numeroCuenta: configuracion?.datosCuenta?.numeroCuenta || '',
      titular: configuracion?.datosCuenta?.titular || '',
      telefono: configuracion?.datosCuenta?.telefono || '',
      tipoCuenta: configuracion?.datosCuenta?.tipoCuenta || '',
    })
  }, [configuracion])

  useEffect(() => () => {
    if (vistaPrevia) URL.revokeObjectURL(vistaPrevia)
  }, [vistaPrevia])

  const manejarArchivo = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!FORMATOS_QR.includes(file.type)) {
      setError('Formato no admitido. Suba una imagen JPG, PNG o WEBP.')
      setExito(null)
      return
    }
    if (file.size > TAMANO_MAXIMO_QR) {
      setError('La imagen del QR no debe superar los 4 MB.')
      setExito(null)
      return
    }
    if (vistaPrevia) URL.revokeObjectURL(vistaPrevia)
    setArchivo(file)
    setVistaPrevia(URL.createObjectURL(file))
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
      const json = await actualizarConfiguracionQr({ ...form, archivo })
      await recargar()
      setArchivo(null)
      if (vistaPrevia) URL.revokeObjectURL(vistaPrevia)
      setVistaPrevia(null)
      setExito(json?.mensaje || 'Configuración del QR actualizada.')
    } catch (err) {
      setError(err?.message || 'No se pudo guardar la configuración del QR.')
    } finally {
      setGuardando(false)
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
            La configuración del QR y los datos bancarios es exclusiva del Administrador del Sistema.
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

        <main className="flex-1 w-full max-w-4xl mx-auto px-6 py-10 space-y-6">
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
              <QrCode className="w-6 h-6 text-[#48B3AF]" />
              Configuración QR / Pagos
            </h1>
            <p className="font-mono text-[11px] text-[#294669]/70 dark:text-[#476EAE]">
              Administre la imagen del QR y los datos bancarios que verán los socios al pagar en
              Tesorería, Caja Chica y Mis Deudas.
            </p>
          </div>

          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="border-glow-card bg-white/92 dark:bg-[#0D0B61]/85 p-6 md:p-8"
            style={{ borderRadius: '20px' }}
          >
            <form onSubmit={guardar} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6">
                <div className="flex flex-col items-center gap-3">
                  <div className="flex items-center justify-center bg-white p-3 rounded-2xl w-56 h-56 border border-slate-200 shadow-sm">
                    {vistaPrevia || configuracion?.qrCobroUrl ? (
                      <img
                        src={vistaPrevia || configuracion.qrCobroUrl}
                        alt="QR de cobro vigente"
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <span className="px-3 text-center font-mono text-[10px] text-slate-500">
                        Sin imagen de QR configurada
                      </span>
                    )}
                  </div>
                  <label
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2 font-mono text-[11px] font-bold transition-colors ${
                      dark
                        ? 'border-[#294669] text-slate-200 hover:bg-[#294669]/40'
                        : 'border-[#294669]/25 text-[#294669] hover:bg-[#294669]/6'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {archivo ? 'Cambiar imagen' : 'Subir / reemplazar QR'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={manejarArchivo}
                      onClick={(e) => { e.target.value = '' }}
                      className="sr-only"
                    />
                  </label>
                  <span className="font-mono text-[9px] text-[#294669]/60 dark:text-slate-500">
                    JPG, PNG o WEBP · máximo 4 MB
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 content-start">
                  <div>
                    <label htmlFor="qr-banco" className={labelClass}>Banco</label>
                    <input
                      id="qr-banco"
                      type="text"
                      maxLength={60}
                      value={form.banco}
                      onChange={(e) => setForm((f) => ({ ...f, banco: e.target.value }))}
                      placeholder="Ej. Banco Unión"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-cuenta" className={labelClass}>Número de Cuenta</label>
                    <input
                      id="qr-cuenta"
                      type="text"
                      maxLength={40}
                      value={form.numeroCuenta}
                      onChange={(e) => setForm((f) => ({ ...f, numeroCuenta: e.target.value }))}
                      placeholder="Ej. 100000123456"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-titular" className={labelClass}>Titular</label>
                    <input
                      id="qr-titular"
                      type="text"
                      maxLength={80}
                      value={form.titular}
                      onChange={(e) => setForm((f) => ({ ...f, titular: e.target.value }))}
                      placeholder="Cooperativa Minera…"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-telefono" className={labelClass}>WhatsApp de Tesorería</label>
                    <input
                      id="qr-telefono"
                      type="text"
                      maxLength={30}
                      value={form.telefono}
                      onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                      placeholder="Ej. 70000000"
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="qr-tipo-cuenta" className={labelClass}>Tipo de Cuenta</label>
                    <select
                      id="qr-tipo-cuenta"
                      value={form.tipoCuenta}
                      onChange={(e) => setForm((f) => ({ ...f, tipoCuenta: e.target.value }))}
                      className={inputClass}
                    >
                      <option value="">Seleccione…</option>
                      {TIPOS_CUENTA.map((tipo) => (
                        <option key={tipo.id} value={tipo.id}>{tipo.etiqueta}</option>
                      ))}
                    </select>
                  </div>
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

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 font-display text-sm font-bold text-white transition-colors disabled:opacity-50 bg-emerald-700 hover:bg-emerald-600"
                >
                  {guardando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {guardando ? 'Guardando…' : 'Guardar configuración'}
                </button>
              </div>
            </form>
          </motion.section>

          <p className="font-mono text-[10px] text-[#294669]/60 dark:text-slate-500">
            Usuario: {usuario?.nombre} · La imagen se almacena en <code>uploads/qr/</code> y se
            actualiza al instante en los modales de pago.
          </p>
        </main>

        <Footer />
      </div>
    </div>
  )
}
