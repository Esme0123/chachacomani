import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  KeyRound,
  LogOut,
  Pencil,
  ShieldCheck,
  Upload,
  UserCheck,
  UserPlus,
  UserX,
  Users,
  X,
} from 'lucide-react'
import * as XLSX from 'xlsx'
import Header from './Header.jsx'
import Footer from './Footer.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import {
  NOMBRES_ROL,
  PERMISO_GESTIONAR_USUARIOS,
  ROL_OSI,
  ROLES_SISTEMA,
} from '../services/permisosService.js'
import * as usuariosService from '../services/usuariosService.js'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CLAVE_RE = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9]{8,72}$/

const ESTILO_ROL = {
  admin: 'bg-[#7B4BC9]/12 text-[#7B4BC9] dark:text-[#C4A0F0] border-[#7B4BC9]/30',
  osi: 'bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 border-indigo-500/30',
  tesorero: 'bg-[#48B3AF]/12 text-[#1B7F7C] dark:text-[#48B3AF] border-[#48B3AF]/30',
  caja_chica: 'bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-500/30',
  lectura: 'bg-slate-500/12 text-slate-600 dark:text-slate-300 border-slate-400/30',
}

const ETIQUETA_ROL = {
  admin: 'Administrador',
  osi: 'OSI',
  tesorero: 'Tesorero',
  caja_chica: 'Caja Chica',
  lectura: 'Socio (Lectura)',
}

const formVacio = { id: null, nombre: '', correo: '', contrasena: '', rol: 'lectura', activo: true }

const COLUMNAS_PLANTILLA = ['nombre', 'correo', 'contrasena', 'rol']

function obtenerCampo(fila, claves) {
  for (const clave of claves) {
    if (fila && Object.prototype.hasOwnProperty.call(fila, clave)) {
      return String(fila[clave] ?? '').trim()
    }
  }
  return ''
}

function validarFila(fila, numero) {
  const nombre = obtenerCampo(fila, ['nombre', 'Nombre', 'NOMBRE', 'socio'])
  const correo = obtenerCampo(fila, ['correo', 'Correo', 'CORREO', 'email', 'Email']).toLowerCase()
  const contrasena = obtenerCampo(fila, ['contrasena', 'contraseña', 'Contraseña', 'Contrasena', 'clave', 'password'])
  const rol = obtenerCampo(fila, ['rol', 'Rol', 'ROL']).toLowerCase()
  const errores = []

  if (nombre.length < 3) errores.push('Nombre vacío o menor a 3 caracteres.')
  if (!EMAIL_RE.test(correo)) errores.push('Correo inválido.')
  if (!CLAVE_RE.test(contrasena)) {
    errores.push('Contraseña inválida (mínimo 8, alfanumérica, con letra y número).')
  }
  if (!ROLES_SISTEMA.includes(rol)) errores.push('Rol incorrecto.')

  return {
    numero,
    nombre,
    correo,
    contrasena,
    rol,
    valido: errores.length === 0,
    errores,
  }
}

export default function GestionUsuarios({ dark, onNavigate, onToggleTheme }) {
  const { usuario, logout, puede } = useAuth()
  const autorizado = puede(PERMISO_GESTIONAR_USUARIOS)
  const esOsi = usuario?.rol === ROL_OSI

  const [usuarios, setUsuarios] = useState([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(null)

  const [busqueda, setBusqueda] = useState('')
  const [filtroRol, setFiltroRol] = useState('all')
  const [filtroEstado, setFiltroEstado] = useState('all')

  const [modalIndividual, setModalIndividual] = useState(false)
  const [form, setForm] = useState(formVacio)
  const [guardando, setGuardando] = useState(false)
  const [idEnProceso, setIdEnProceso] = useState(null)

  const [modalMasivo, setModalMasivo] = useState(false)
  const [filasPreview, setFilasPreview] = useState([])
  const [nombreArchivo, setNombreArchivo] = useState('')
  const [importando, setImportando] = useState(false)
  const [reporte, setReporte] = useState(null)

  const cargar = useCallback(async () => {
    setCargando(true)
    setError(null)
    try {
      const json = await usuariosService.listarUsuarios({
        q: busqueda.trim(),
        rol: filtroRol,
        estado: filtroEstado,
      })
      setUsuarios(json.usuarios || [])
    } catch (err) {
      setError(err?.message || 'No se pudo cargar el padrón de usuarios.')
    } finally {
      setCargando(false)
    }
  }, [busqueda, filtroRol, filtroEstado])

  useEffect(() => {
    if (!autorizado) {
      setCargando(false)
      return undefined
    }
    const temporizador = setTimeout(cargar, 300)
    return () => clearTimeout(temporizador)
  }, [autorizado, cargar])

  const filasValidas = useMemo(
    () => filasPreview.filter((f) => f.valido),
    [filasPreview]
  )
  const filasInvalidas = useMemo(
    () => filasPreview.filter((f) => !f.valido),
    [filasPreview]
  )

  const abrirCrear = () => {
    setForm(formVacio)
    setError(null)
    setExito(null)
    setModalIndividual(true)
  }

  const abrirEditar = (socio) => {
    setForm({
      id: socio.id,
      nombre: socio.nombre,
      correo: socio.correo,
      contrasena: '',
      rol: socio.rol,
      activo: socio.activo,
    })
    setError(null)
    setExito(null)
    setModalIndividual(true)
  }

  const abrirRestablecer = (socio) => {
    abrirEditar(socio)
    setExito(null)
  }

  const guardarIndividual = async (e) => {
    e.preventDefault()
    if (guardando) return
    setError(null)
    setExito(null)

    if (form.nombre.trim().length < 3) {
      setError('El nombre completo debe tener al menos 3 caracteres.')
      return
    }
    if (!EMAIL_RE.test(form.correo.trim())) {
      setError('Indique un correo electrónico válido.')
      return
    }
    if (!form.id && !CLAVE_RE.test(form.contrasena)) {
      setError('La contraseña debe tener al menos 8 caracteres alfanuméricos, con una letra y un número.')
      return
    }
    if (form.id && form.contrasena && !CLAVE_RE.test(form.contrasena)) {
      setError('La nueva contraseña debe tener al menos 8 caracteres alfanuméricos, con una letra y un número.')
      return
    }

    setGuardando(true)
    try {
      if (form.id) {
        const cambios = {
          nombre: form.nombre.trim(),
          correo: form.correo.trim(),
          rol: form.rol,
          activo: form.activo,
        }
        if (form.contrasena.trim()) cambios.contrasena = form.contrasena.trim()
        const json = await usuariosService.actualizarUsuario(form.id, cambios)
        setExito(json?.mensaje || 'Usuario actualizado correctamente.')
      } else {
        const json = await usuariosService.crearUsuario({
          nombre: form.nombre.trim(),
          correo: form.correo.trim(),
          contrasena: form.contrasena,
          rol: form.rol,
        })
        setExito(json?.mensaje || 'Usuario creado correctamente.')
      }
      setModalIndividual(false)
      setForm(formVacio)
      cargar()
    } catch (err) {
      setError(err?.message || 'No se pudo guardar el usuario.')
    } finally {
      setGuardando(false)
    }
  }

  const alternarActivo = async (socio) => {
    setIdEnProceso(socio.id)
    setExito(null)
    setError(null)
    try {
      const json = await usuariosService.actualizarUsuario(socio.id, { activo: !socio.activo })
      setExito(json?.mensaje || (socio.activo ? 'Cuenta dada de baja.' : 'Cuenta reactivada.'))
      cargar()
    } catch (err) {
      setError(err?.message || 'No se pudo cambiar el estado de la cuenta.')
    } finally {
      setIdEnProceso(null)
    }
  }

  const descargarPlantilla = () => {
    const hoja = XLSX.utils.aoa_to_sheet([
      COLUMNAS_PLANTILLA,
      ['Juan Pérez', 'juan.perez@chachacomani.com', 'Minera2026', 'lectura'],
      ['María Condori', 'maria.condori@chachacomani.com', 'Socio2026', 'caja_chica'],
    ])
    hoja['!cols'] = [{ wch: 26 }, { wch: 34 }, { wch: 16 }, { wch: 14 }]
    const libro = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(libro, hoja, 'socios')
    XLSX.writeFile(libro, 'plantilla_socios.xlsx')
  }

  const leerArchivo = async (evento) => {
    const archivo = evento.target.files?.[0]
    evento.target.value = ''
    if (!archivo) return
    setError(null)
    setExito(null)
    setReporte(null)
    setNombreArchivo(archivo.name)

    try {
      const buffer = await archivo.arrayBuffer()
      const libro = XLSX.read(new Uint8Array(buffer), { type: 'array' })
      const primeraHoja = libro.SheetNames[0]
      if (!primeraHoja) throw new Error('El archivo no contiene hojas de cálculo.')
      const filas = XLSX.utils.sheet_to_json(libro.Sheets[primeraHoja], { defval: '' })
      if (filas.length === 0) throw new Error('La hoja está vacía.')

      const vistos = {}
      const procesadas = filas.map((fila, indice) => {
        const validada = validarFila(fila, indice + 2)
        if (validada.valido && vistos[validada.correo]) {
          return {
            ...validada,
            valido: false,
            errores: [`Correo duplicado en el archivo (fila ${vistos[validada.correo]}).`],
          }
        }
        if (validada.valido) vistos[validada.correo] = validada.numero
        return validada
      })

      setFilasPreview(procesadas)
    } catch (err) {
      setFilasPreview([])
      setError(err?.message || 'No se pudo leer el archivo. Use .xlsx, .xls o .csv.')
    }
  }

  const confirmarMasivo = async () => {
    if (importando || filasValidas.length === 0) return
    setImportando(true)
    setError(null)
    try {
      const json = await usuariosService.importarMasivo(
        filasValidas.map(({ nombre, correo, contrasena, rol }) => ({ nombre, correo, contrasena, rol }))
      )
      setReporte({
        insertados: json.insertados ?? 0,
        omitidos: json.omitidos ?? 0,
        errores: json.errores || [],
      })
      setExito(json?.mensaje || 'Carga masiva completada.')
      setFilasPreview([])
      setNombreArchivo('')
      cargar()
    } catch (err) {
      setError(err?.message || 'No se pudo completar la carga masiva.')
    } finally {
      setImportando(false)
    }
  }

  const cerrarMasivo = () => {
    setModalMasivo(false)
    setFilasPreview([])
    setNombreArchivo('')
    setReporte(null)
  }

  const input =
    'w-full rounded-lg px-3 py-2.5 font-mono text-sm text-[#0D0B61] dark:text-white bg-slate-50 dark:bg-[#294669]/40 border border-[#294669]/25 dark:border-[#476EAE]/55 focus:outline-none focus:border-[#48B3AF]'
  const label =
    'font-display font-semibold text-[#294669] dark:text-[#48B3AF] text-[11px] tracking-widest block mb-1.5'

  if (!autorizado) {
    return (
      <div className="min-h-screen flex flex-col relative overflow-hidden transition-colors duration-300 bg-slate-50 dark:bg-[#0D0B61]">
        <Header dark={dark} onNavigate={onNavigate} onToggleTheme={onToggleTheme} />
        <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-16 space-y-4 text-center">
          <ShieldCheck className="w-12 h-12 mx-auto text-rose-500" />
          <h1 className="font-display font-bold text-xl text-[#0D0B61] dark:text-white">
            Acceso restringido
          </h1>
          <p className="font-mono text-xs text-[#294669]/80 dark:text-slate-400">
            La gestión de usuarios es exclusiva de los roles Administrador y OSI.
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
        style={{ background: 'radial-gradient(circle at 70% 10%, rgba(123,75,201,.14), transparent 55%)' }}
      />

      <div className="relative z-10 flex flex-col min-h-screen">
        <Header dark={dark} onNavigate={onNavigate} onToggleTheme={onToggleTheme} />

        <main className="flex-1 w-full max-w-6xl mx-auto px-6 py-10 space-y-6">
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

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="font-display font-bold text-xl md:text-2xl text-[#0D0B61] dark:text-white flex items-center gap-2">
                <Users className="w-6 h-6 text-[#7B4BC9]" />
                {esOsi ? 'Panel OSI / Usuarios' : 'Gestión de Usuarios'}
              </h1>
              <p className="font-mono text-[11px] text-[#294669]/70 dark:text-[#476EAE]">
                Altas individuales, edición, bajas lógicas y carga masiva desde Excel.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={abrirCrear}
                className="inline-flex items-center gap-2 font-display font-semibold text-sm px-4 py-2.5 rounded-lg text-white"
                style={{ background: 'linear-gradient(135deg,#7B4BC9,#48B3AF)' }}
              >
                <UserPlus className="w-4 h-4" /> Registrar Usuario
              </button>
              <button
                onClick={() => {
                  setReporte(null)
                  setError(null)
                  setExito(null)
                  setModalMasivo(true)
                }}
                className="inline-flex items-center gap-2 font-display font-semibold text-sm px-4 py-2.5 rounded-lg border border-[#48B3AF]/60 text-[#1B7F7C] dark:text-[#48B3AF] hover:bg-[#48B3AF]/10"
              >
                <FileSpreadsheet className="w-4 h-4" /> Carga Masiva Excel
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
              <p className="font-mono text-[11px] text-rose-600 dark:text-rose-400">{error}</p>
            </div>
          )}
          {exito && (
            <p role="status" className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 font-mono text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> {exito}
            </p>
          )}

          <section className="rounded-2xl border border-[#294669]/15 dark:border-[#294669]/40 bg-white/92 dark:bg-[#0D0B61]/85 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#294669]/15 dark:border-[#294669]/35 flex flex-wrap items-center gap-3">
              <h2 className="font-display font-bold text-sm text-[#0D0B61] dark:text-white">
                Usuarios registrados
                <span className="ml-2 font-mono text-[11px] font-normal text-[#294669]/60 dark:text-[#476EAE]">
                  ({usuarios.length})
                </span>
              </h2>
              <div className="flex-1" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar por nombre o correo…"
                aria-label="Buscar usuario"
                className="rounded-lg px-3 py-1.5 font-mono text-xs bg-slate-50 dark:bg-[#294669]/40 border border-[#294669]/25 dark:border-[#476EAE]/55 w-full sm:w-64"
              />
              <select
                value={filtroRol}
                onChange={(e) => setFiltroRol(e.target.value)}
                aria-label="Filtrar por rol"
                className="rounded-lg px-3 py-1.5 font-mono text-xs bg-slate-50 dark:bg-[#294669]/40 border border-[#294669]/25 dark:border-[#476EAE]/55"
              >
                <option value="all">Todos los roles</option>
                {ROLES_SISTEMA.map((r) => (
                  <option key={r} value={r}>{ETIQUETA_ROL[r] || NOMBRES_ROL[r] || r}</option>
                ))}
              </select>
              <select
                value={filtroEstado}
                onChange={(e) => setFiltroEstado(e.target.value)}
                aria-label="Filtrar por estado"
                className="rounded-lg px-3 py-1.5 font-mono text-xs bg-slate-50 dark:bg-[#294669]/40 border border-[#294669]/25 dark:border-[#476EAE]/55"
              >
                <option value="all">Todos los estados</option>
                <option value="activo">Activos</option>
                <option value="inactivo">Dados de baja</option>
              </select>
            </div>

            {cargando ? (
              <p className="px-5 py-10 text-center font-mono text-xs text-[#294669]/70 dark:text-[#476EAE]">
                Cargando usuarios…
              </p>
            ) : usuarios.length === 0 ? (
              <p className="px-5 py-10 text-center font-mono text-xs text-[#294669]/70 dark:text-[#476EAE]">
                No hay usuarios que coincidan con los filtros.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[#294669]/8 dark:bg-[#294669]/35 text-[#294669] dark:text-[#48B3AF] uppercase font-semibold text-[10px] tracking-wider">
                      <th className="p-3.5">Usuario</th>
                      <th className="p-3.5">Correo</th>
                      <th className="p-3.5">Rol</th>
                      <th className="p-3.5 text-center">Estado</th>
                      <th className="p-3.5 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#294669]/10 dark:divide-[#294669]/25">
                    {usuarios.map((u) => {
                      const procesando = idEnProceso === u.id
                      const esYo = usuario && u.id === usuario.id
                      return (
                        <tr key={u.id} className={`hover:bg-[#294669]/5 dark:hover:bg-[#294669]/20 ${!u.activo ? 'opacity-55' : ''}`}>
                          <td className="p-3.5">
                            <p className="font-semibold text-[#0D0B61] dark:text-slate-100">
                              {u.nombre}
                              {esYo && (
                                <span className="ml-1.5 font-mono text-[9px] uppercase text-[#48B3AF]">(usted)</span>
                              )}
                            </p>
                          </td>
                          <td className="p-3.5 font-mono text-[10px] text-[#294669]/70 dark:text-slate-400">
                            {u.correo}
                          </td>
                          <td className="p-3.5">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold border ${ESTILO_ROL[u.rol] || ESTILO_ROL.lectura}`}>
                              {ETIQUETA_ROL[u.rol] || u.nombreRol || u.rol}
                            </span>
                          </td>
                          <td className="p-3.5 text-center">
                            <span
                              className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase border ${
                                u.activo
                                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                                  : 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-400/25'
                              }`}
                            >
                              {u.activo ? 'Activo' : 'Dado de baja'}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <button
                                onClick={() => abrirEditar(u)}
                                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider font-semibold px-2 py-1.5 rounded-lg border border-[#294669]/25 dark:border-[#476EAE]/45 hover:bg-[#294669]/10"
                              >
                                <Pencil className="w-3 h-3" /> Editar
                              </button>
                              <button
                                onClick={() => abrirRestablecer(u)}
                                title="Restablecer contraseña"
                                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider font-semibold px-2 py-1.5 rounded-lg border border-[#7B4BC9]/35 text-[#7B4BC9] dark:text-[#C4A0F0] hover:bg-[#7B4BC9]/10"
                              >
                                <KeyRound className="w-3 h-3" /> Clave
                              </button>
                              <button
                                onClick={() => alternarActivo(u)}
                                disabled={procesando || esYo}
                                title={esYo ? 'No puede darse de baja a sí mismo' : undefined}
                                className={`inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider font-semibold px-2 py-1.5 rounded-lg border disabled:opacity-40 ${
                                  u.activo
                                    ? 'border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10'
                                    : 'border-emerald-500/30 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                                }`}
                              >
                                {u.activo ? <UserX className="w-3 h-3" /> : <UserCheck className="w-3 h-3" />}
                                {u.activo ? 'Dar de baja' : 'Reactivar'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>

        <Footer />
      </div>

      {modalIndividual && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-lg rounded-2xl border border-[#294669]/25 dark:border-[#476EAE]/50 bg-white dark:bg-[#0D0B61] shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-[#294669]/15 dark:border-[#476EAE]/35">
              <h2 className="font-display font-bold text-sm text-[#0D0B61] dark:text-white flex items-center gap-2">
                {form.id ? <Pencil className="w-4 h-4 text-[#7B4BC9]" /> : <UserPlus className="w-4 h-4 text-[#48B3AF]" />}
                {form.id ? 'Editar usuario' : 'Alta de usuario'}
              </h2>
              <button onClick={() => setModalIndividual(false)} aria-label="Cerrar" className="p-1 rounded-lg hover:bg-[#294669]/10">
                <X className="w-4 h-4 text-[#294669] dark:text-slate-300" />
              </button>
            </div>

            <form onSubmit={guardarIndividual} className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="g-nombre" className={label}>NOMBRE COMPLETO</label>
                <input
                  id="g-nombre"
                  type="text"
                  value={form.nombre}
                  onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                  className={input}
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="g-correo" className={label}>CORREO ELECTRÓNICO</label>
                <input
                  id="g-correo"
                  type="email"
                  value={form.correo}
                  onChange={(e) => setForm((f) => ({ ...f, correo: e.target.value }))}
                  className={input}
                  required
                />
              </div>
              <div>
                <label htmlFor="g-rol" className={label}>ROL</label>
                <select
                  id="g-rol"
                  value={form.rol}
                  onChange={(e) => setForm((f) => ({ ...f, rol: e.target.value }))}
                  className={input}
                >
                  {ROLES_SISTEMA.map((r) => (
                    <option key={r} value={r}>{ETIQUETA_ROL[r] || NOMBRES_ROL[r] || r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="g-clave" className={label}>
                  {form.id ? 'NUEVA CONTRASEÑA (OPCIONAL)' : 'CONTRASEÑA'}
                </label>
                <input
                  id="g-clave"
                  type="text"
                  value={form.contrasena}
                  onChange={(e) => setForm((f) => ({ ...f, contrasena: e.target.value }))}
                  placeholder="Mínimo 8, con letra y número"
                  className={input}
                  autoComplete="new-password"
                  required={!form.id}
                />
              </div>

              {form.id && (
                <label className="sm:col-span-2 inline-flex items-center gap-2 font-mono text-[11px] text-[#294669] dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={form.activo}
                    onChange={(e) => setForm((f) => ({ ...f, activo: e.target.checked }))}
                    className="accent-[#48B3AF]"
                  />
                  Cuenta activa (desmarque para dar de baja lógica)
                </label>
              )}

              <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalIndividual(false)}
                  className="font-display font-semibold text-sm px-4 py-2 rounded-lg border border-[#294669]/25 dark:border-[#476EAE]/45 text-[#294669] dark:text-slate-300"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="font-display font-semibold text-sm px-5 py-2 rounded-lg text-white disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg,#7B4BC9,#48B3AF)' }}
                >
                  {guardando ? 'Guardando…' : form.id ? 'Guardar cambios' : 'Crear usuario'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}

      {modalMasivo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-sm">
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-5xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#294669]/25 dark:border-[#476EAE]/50 bg-white dark:bg-[#0D0B61] shadow-2xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 border-b border-[#294669]/15 dark:border-[#476EAE]/35 bg-white dark:bg-[#0D0B61]">
              <h2 className="font-display font-bold text-sm text-[#0D0B61] dark:text-white flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-[#48B3AF]" /> Carga masiva de socios
              </h2>
              <button onClick={cerrarMasivo} aria-label="Cerrar" className="p-1 rounded-lg hover:bg-[#294669]/10">
                <X className="w-4 h-4 text-[#294669] dark:text-slate-300" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={descargarPlantilla}
                  className="inline-flex items-center gap-2 font-display font-semibold text-sm px-4 py-2 rounded-lg border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                >
                  <Download className="w-4 h-4" /> Descargar Plantilla Excel
                </button>

                <label className="inline-flex items-center gap-2 font-display font-semibold text-sm px-4 py-2 rounded-lg border border-[#7B4BC9]/40 text-[#7B4BC9] dark:text-[#C4A0F0] hover:bg-[#7B4BC9]/10 cursor-pointer">
                  <Upload className="w-4 h-4" /> Seleccionar archivo
                  <input
                    type="file"
                    accept=".xlsx, .xls, .csv"
                    onChange={leerArchivo}
                    className="hidden"
                  />
                </label>

                {nombreArchivo && (
                  <span className="font-mono text-[11px] text-[#294669]/70 dark:text-slate-400">
                    {nombreArchivo}
                  </span>
                )}
              </div>

              <p className="font-mono text-[11px] text-[#294669]/70 dark:text-[#476EAE]">
                Columnas esperadas: <strong>nombre</strong>, <strong>correo</strong>, <strong>contrasena</strong>, <strong>rol</strong>.
                Roles válidos: {ROLES_SISTEMA.join(', ')}.
              </p>

              {filasPreview.length > 0 && (
                <>
                  <div className="flex flex-wrap gap-3 font-mono text-[11px]">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                      Válidas: {filasValidas.length}
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/25">
                      Con errores: {filasInvalidas.length}
                    </span>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-[#294669]/15 dark:border-[#476EAE]/35">
                    <table className="w-full text-left text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-[#294669]/8 dark:bg-[#294669]/35 text-[#294669] dark:text-[#48B3AF] uppercase font-semibold text-[10px] tracking-wider">
                          <th className="p-2.5">Fila</th>
                          <th className="p-2.5">Nombre</th>
                          <th className="p-2.5">Correo</th>
                          <th className="p-2.5">Rol</th>
                          <th className="p-2.5">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#294669]/10 dark:divide-[#294669]/25">
                        {filasPreview.map((fila) => (
                          <tr key={fila.numero} className={fila.valido ? '' : 'bg-rose-500/5'}>
                            <td className="p-2.5 font-mono text-[#294669]/70 dark:text-slate-400">{fila.numero}</td>
                            <td className="p-2.5 text-[#0D0B61] dark:text-slate-100">{fila.nombre || '—'}</td>
                            <td className="p-2.5 font-mono text-[#294669]/80 dark:text-slate-300">{fila.correo || '—'}</td>
                            <td className="p-2.5 font-mono text-[#294669]/80 dark:text-slate-300">{fila.rol || '—'}</td>
                            <td className="p-2.5">
                              {fila.valido ? (
                                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Válida
                                </span>
                              ) : (
                                <span className="inline-flex items-start gap-1 text-rose-600 dark:text-rose-400">
                                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                  <span>{fila.errores.join(' ')}</span>
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}

              {reporte && (
                <div className="rounded-xl border border-[#294669]/20 dark:border-[#476EAE]/35 p-4 space-y-2">
                  <h3 className="font-display font-bold text-sm text-[#0D0B61] dark:text-white">Reporte final</h3>
                  <p className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                    Creados: {reporte.insertados} · Omitidos: {reporte.omitidos} · Errores: {reporte.errores.length}
                  </p>
                  {reporte.errores.length > 0 && (
                    <ul className="max-h-40 overflow-y-auto space-y-1">
                      {reporte.errores.map((err, i) => (
                        <li key={`${err.fila}-${i}`} className="font-mono text-[10px] text-rose-600 dark:text-rose-400">
                          Fila {err.fila}: {err.correo || err.nombre || '—'} — {err.motivo}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={cerrarMasivo}
                  className="font-display font-semibold text-sm px-4 py-2 rounded-lg border border-[#294669]/25 dark:border-[#476EAE]/45 text-[#294669] dark:text-slate-300"
                >
                  Cerrar
                </button>
                <button
                  type="button"
                  onClick={confirmarMasivo}
                  disabled={importando || filasValidas.length === 0}
                  className="font-display font-semibold text-sm px-5 py-2 rounded-lg text-white disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg,#7B4BC9,#48B3AF)' }}
                >
                  {importando ? 'Importando…' : `Confirmar Alta Masiva (${filasValidas.length})`}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  )
}
