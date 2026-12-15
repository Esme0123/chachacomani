import { useState, useEffect, useCallback, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  ShieldCheck,
  ShieldAlert,
  ScrollText,
  RefreshCw,
  Search,
  FileSpreadsheet,
  FileText,
  X,
  ChevronLeft,
  ChevronRight,
  Clock,
  User as UserIcon,
  Lock,
  Filter,
  Database,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Eye,
  Hash,
  ArrowLeft,
  Loader2,
} from 'lucide-react'
import Header from '../components/Header.jsx'
import Footer from '../components/Footer.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { PERMISO_VER_AUDITORIA, ROL_OSI } from '../services/permisosService.js'
import * as auditService from '../services/auditService.js'

/* -------------------------------------------------------------------------- */
/* Estilos institucionales                                                     */
/* -------------------------------------------------------------------------- */

const ESTILO_ESTADO = {
  success: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/35',
  failure: 'bg-amber-500/14 text-amber-700 dark:text-amber-300 border-amber-500/40',
  denied: 'bg-rose-600/12 text-rose-700 dark:text-rose-300 border-rose-600/40',
}

const ESTILO_CATEGORIA = {
  security: 'bg-[#48B3AF]/12 text-[#1B7F7C] dark:text-[#48B3AF] border-[#48B3AF]/35',
  application: 'bg-[#7B4BC9]/12 text-[#6B3FB0] dark:text-[#C4A0F0] border-[#7B4BC9]/35',
}

const ETIQUETA_CATEGORIA = {
  security: 'Seguridad',
  application: 'Aplicación',
}

const FILTROS_INICIALES = {
  categoria: 'all',
  estado: 'all',
  desde: '',
  hasta: '',
  q: '',
}

/* -------------------------------------------------------------------------- */
/* Utilidades                                                                  */
/* -------------------------------------------------------------------------- */

function descargarBlob(blob, nombre) {
  const url = URL.createObjectURL(blob)
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  document.body.removeChild(enlace)
  URL.revokeObjectURL(url)
}

function sufijoArchivo() {
  return auditService.timestampBolivia().slice(0, 19).replace(/[:T]/g, '-')
}

function resumenActor(actor) {
  if (!actor) return '—'
  const id = actor.id ? `ID ${actor.id}` : 'Sistema'
  return `${actor.name || '—'} · ${id} · ${actor.role || '—'} · ${actor.ip || '—'}`
}

function EstiloEstado({ estado }) {
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold uppercase tracking-wide ${ESTILO_ESTADO[estado] || ESTILO_ESTADO.failure}`}>
      {estado === 'success' && <CheckCircle2 className="w-3 h-3" />}
      {estado === 'failure' && <AlertTriangle className="w-3 h-3" />}
      {estado === 'denied' && <XCircle className="w-3 h-3" />}
      {auditService.ETIQUETAS_ESTADO[estado] || estado}
    </span>
  )
}

function BloqueJson({ titulo, valor, tono }) {
  return (
    <div className={`rounded-xl border overflow-hidden ${tono === 'before'
      ? 'border-rose-500/25 bg-rose-500/[0.04]'
      : 'border-emerald-500/25 bg-emerald-500/[0.04]'}`}>
      <div className={`px-3 py-2 font-display font-bold text-xs uppercase tracking-wider ${tono === 'before' ? 'text-rose-600 dark:text-rose-300' : 'text-emerald-700 dark:text-emerald-300'}`}>
        {titulo}
      </div>
      <pre className="p-3 text-[11px] leading-relaxed font-mono overflow-auto max-h-72 text-[#294669] dark:text-slate-300 whitespace-pre-wrap break-words">
        {valor === null || valor === undefined ? 'null' : JSON.stringify(valor, null, 2)}
      </pre>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Vista                                                                       */
/* -------------------------------------------------------------------------- */

export default function AuditoriaOSIView({ dark, onNavigate, onToggleTheme }) {
  const { usuario, puede } = useAuth()
  const autorizado = usuario?.rol === ROL_OSI && puede(PERMISO_VER_AUDITORIA)

  const [logs, setLogs] = useState([])
  const [total, setTotal] = useState(0)
  const [totales, setTotales] = useState({ total: 0, seguridad: 0, aplicacion: 0, denegados: 0, fallidos: 0 })
  const [integridad, setIntegridad] = useState({ valida: false, revisados: 0, sello: '' })
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(null)
  const [exito, setExito] = useState(null)
  const [exportando, setExportando] = useState(null)

  const [pestana, setPestana] = useState('all')
  const [estadoFiltro, setEstadoFiltro] = useState('all')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [busqueda, setBusqueda] = useState('')
  const [busquedaAplicada, setBusquedaAplicada] = useState('')
  const [offset, setOffset] = useState(0)
  const limite = 500

  const [seleccionado, setSeleccionado] = useState(null)

  /* Debounce de la búsqueda libre. */
  useEffect(() => {
    const temporizador = setTimeout(() => {
      setBusquedaAplicada(busqueda.trim())
      setOffset(0)
    }, 450)
    return () => clearTimeout(temporizador)
  }, [busqueda])

  const cargar = useCallback(async () => {
    if (!autorizado) return
    setCargando(true)
    setError(null)
    try {
      const data = await auditService.listarAuditoria({
        categoria: pestana,
        estado: estadoFiltro,
        desde,
        hasta,
        q: busquedaAplicada,
        limite,
        offset,
      })
      setLogs(data.logs)
      setTotal(data.total)
      setTotales(data.totales)
      setIntegridad(data.integridad)
    } catch (err) {
      setError(err?.message || 'No se pudo consultar el registro de auditoría.')
    } finally {
      setCargando(false)
    }
  }, [autorizado, pestana, estadoFiltro, desde, hasta, busquedaAplicada, offset])

  useEffect(() => {
    cargar()
  }, [cargar])

  useEffect(() => {
    if (!exito) return undefined
    const temporizador = setTimeout(() => setExito(null), 6000)
    return () => clearTimeout(temporizador)
  }, [exito])

  const filtrosActivos = useMemo(
    () => ({
      categoria: pestana,
      estado: estadoFiltro,
      desde,
      hasta,
      q: busquedaAplicada,
    }),
    [pestana, estadoFiltro, desde, hasta, busquedaAplicada]
  )

  const cambiarPestana = (valor) => {
    setPestana(valor)
    setOffset(0)
  }

  const cambiarEstado = (valor) => {
    setEstadoFiltro(valor)
    setOffset(0)
  }

  const cambiarDesde = (valor) => {
    setDesde(valor)
    setOffset(0)
  }

  const cambiarHasta = (valor) => {
    setHasta(valor)
    setOffset(0)
  }

  const limpiarFiltros = () => {
    setPestana(FILTROS_INICIALES.categoria)
    setEstadoFiltro(FILTROS_INICIALES.estado)
    setDesde(FILTROS_INICIALES.desde)
    setHasta(FILTROS_INICIALES.hasta)
    setBusqueda('')
    setBusquedaAplicada('')
    setOffset(0)
  }

  /* ------------------------------------------------------------------ */
  /* Exportación a Excel (.xlsx)                                        */
  /* ------------------------------------------------------------------ */

  const exportarExcel = async () => {
    if (exportando) return
    setExportando('xlsx')
    setError(null)
    try {
      const modulo = await import('exceljs')
      const ExcelJS = modulo.default || modulo

      const libro = new ExcelJS.Workbook()
      libro.creator = 'Cooperativa Minera Nevado Chachacomani R.L.'
      libro.created = new Date()
      libro.title = 'Registro de Auditoría y Seguridad de la Información'

      const hojas = [
        { nombre: 'Logs de Seguridad', categoria: 'security' },
        { nombre: 'Logs de Aplicación', categoria: 'application' },
      ]

      const cabeceras = [
        'ID',
        'Timestamp (-04:00)',
        'Categoría',
        'Actor (Nombre · ID · Rol · IP)',
        'Acción',
        'Recurso',
        'Estado',
        'Integridad (SHA-256)',
      ]
      const anchos = [10, 25, 14, 42, 44, 38, 12, 24]

      hojas.forEach(({ nombre, categoria }) => {
        const hoja = libro.addWorksheet(nombre, { views: [{ state: 'frozen', ySplit: 2 }] })
        const registros = logs.filter((log) => log.category === categoria)

        hoja.mergeCells('A1:H1')
        const titulo = hoja.getCell('A1')
        titulo.value = 'REGISTRO DE AUDITORÍA INMUTABLE (APPEND-ONLY) — COOPERATIVA MINERA NEVADO CHACHACOMANI R.L.'
        titulo.font = { name: 'Calibri', size: 13, bold: true, color: { argb: 'FFFFFFFF' } }
        titulo.alignment = { vertical: 'middle', horizontal: 'center' }
        titulo.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0D0B61' } }
        hoja.getRow(1).height = 28

        const filaCabecera = hoja.getRow(2)
        cabeceras.forEach((texto, indice) => {
          const celda = filaCabecera.getCell(indice + 1)
          celda.value = texto
          celda.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }
          celda.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF294669' } }
          celda.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }
          celda.border = {
            top: { style: 'thin', color: { argb: 'FFD7DEE8' } },
            left: { style: 'thin', color: { argb: 'FFD7DEE8' } },
            bottom: { style: 'thin', color: { argb: 'FFD7DEE8' } },
            right: { style: 'thin', color: { argb: 'FFD7DEE8' } },
          }
        })
        filaCabecera.height = 30

        if (registros.length === 0) {
          const filaVacia = hoja.getRow(3)
          filaVacia.getCell(1).value = 'Sin registros para el filtro activo en esta categoría.'
          hoja.mergeCells('A3:H3')
          filaVacia.getCell(1).font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF64748B' } }
          filaVacia.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
          hoja.getRow(3).height = 22
        } else {
          registros.forEach((log, indice) => {
            const fila = hoja.getRow(indice + 3)
            fila.values = [
              log.id,
              auditService.formatearTimestamp(log.timestamp),
              ETIQUETA_CATEGORIA[log.category] || log.category,
              resumenActor(log.actor),
              `${auditService.etiquetaAccion(log.action)} [${log.action}]`,
              log.resource || '—',
              auditService.ETIQUETAS_ESTADO[log.status] || log.status,
              (log.integrityHash || '').slice(0, 16) || '—',
            ]
            fila.height = 22

            for (let columna = 1; columna <= cabeceras.length; columna++) {
              const celda = fila.getCell(columna)
              celda.font = { name: 'Calibri', size: 9, color: { argb: 'FF1F2937' } }
              celda.alignment = { vertical: 'middle', wrapText: columna >= 4 && columna <= 6 }
              celda.fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: indice % 2 === 0 ? 'FFF8FAFC' : 'FFFFFFFF' },
              }
              celda.border = {
                top: { style: 'thin', color: { argb: 'FFD7DEE8' } },
                left: { style: 'thin', color: { argb: 'FFD7DEE8' } },
                bottom: { style: 'thin', color: { argb: 'FFD7DEE8' } },
                right: { style: 'thin', color: { argb: 'FFD7DEE8' } },
              }
            }

            const celdaEstado = fila.getCell(7)
            celdaEstado.alignment = { vertical: 'middle', horizontal: 'center' }
            celdaEstado.font = {
              name: 'Calibri',
              size: 9,
              bold: true,
              color: {
                argb: log.status === 'success'
                  ? 'FF047857'
                  : log.status === 'failure'
                    ? 'FFB45309'
                    : 'FFBE123C',
              },
            }
            celdaEstado.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: {
                argb: log.status === 'success'
                  ? 'FFD1FAE5'
                  : log.status === 'failure'
                    ? 'FFFEF3C7'
                    : 'FFFEE2E2',
              },
            }

            const celdaHash = fila.getCell(8)
            celdaHash.font = { name: 'Consolas', size: 8, color: { argb: 'FF64748B' } }
          })
        }

        anchos.forEach((ancho, indice) => {
          hoja.getColumn(indice + 1).width = ancho
        })
        hoja.autoFilter = { from: 'A2', to: `H${Math.max(2, registros.length + 2)}` }
      })

      const buffer = await libro.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      descargarBlob(blob, `auditoria_chachacomani_${sufijoArchivo()}.xlsx`)

      try {
        await auditService.registrarExportacion('xlsx', logs.length, filtrosActivos)
        setExito('Reporte Excel generado y exportación registrada en el log de seguridad.')
      } catch {
        setExito('Reporte Excel generado. No se pudo registrar la exportación en el log de seguridad.')
      }
      cargar()
    } catch (err) {
      setError(err?.message || 'No se pudo generar el reporte Excel.')
    } finally {
      setExportando(null)
    }
  }

  /* ------------------------------------------------------------------ */
  /* Exportación a PDF (.pdf)                                           */
  /* ------------------------------------------------------------------ */

  const exportarPdf = async () => {
    if (exportando) return
    setExportando('pdf')
    setError(null)
    try {
      const { jsPDF } = await import('jspdf')
      const moduloAutoTable = await import('jspdf-autotable')
      const autoTable = moduloAutoTable.default || moduloAutoTable.autoTable || moduloAutoTable

      const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
      const ancho = doc.internal.pageSize.getWidth()

      // Cabecera institucional
      doc.setFillColor(13, 11, 97)
      doc.rect(0, 0, ancho, 34, 'F')
      doc.setFillColor(72, 179, 175)
      doc.rect(0, 34, ancho, 2, 'F')
      doc.setFillColor(228, 211, 41)
      doc.rect(0, 36, ancho, 1.2, 'F')

      doc.setTextColor(255, 255, 255)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(14)
      doc.text('REPORTE OFICIAL DE AUDITORÍA Y SEGURIDAD DE LA INFORMACIÓN', 14, 15)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.text('Cooperativa Minera Aurífera "Nevado Chachacomani" R.L.', 14, 22)
      doc.text(`Emitido: ${auditService.formatearTimestamp(auditService.timestampBolivia())} (UTC-04:00)`, 14, 28)

      doc.setFontSize(9)
      doc.text(`OSI: ${usuario?.nombre || '—'}`, ancho - 14, 15, { align: 'right' })
      doc.text(`ID: ${usuario?.id || '—'}`, ancho - 14, 21, { align: 'right' })
      doc.text(`Registros exportados: ${logs.length}`, ancho - 14, 27, { align: 'right' })

      // Resumen de totales
      const resumen = [
        { etiqueta: 'TOTAL EVENTOS', valor: totales.total, color: [13, 11, 97] },
        { etiqueta: 'SEGURIDAD', valor: totales.seguridad, color: [27, 127, 124] },
        { etiqueta: 'APLICACIÓN', valor: totales.aplicacion, color: [123, 75, 201] },
        { etiqueta: 'DENEGADOS / FALLIDOS', valor: `${totales.denegados} / ${totales.fallidos}`, color: [190, 18, 60] },
      ]
      const anchoCaja = (ancho - 28 - 18) / 4
      resumen.forEach((item, indice) => {
        const x = 14 + indice * (anchoCaja + 6)
        doc.setFillColor(...item.color)
        doc.roundedRect(x, 43, anchoCaja, 15, 2, 2, 'F')
        doc.setTextColor(255, 255, 255)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.text(item.etiqueta, x + 3, 49)
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(13)
        doc.text(String(item.valor), x + 3, 55)
      })

      const filas = logs.map((log) => [
        auditService.formatearTimestamp(log.timestamp),
        ETIQUETA_CATEGORIA[log.category] || log.category,
        resumenActor(log.actor),
        `${auditService.etiquetaAccion(log.action)}\n${log.action}`,
        log.resource || '—',
        auditService.ETIQUETAS_ESTADO[log.status] || log.status,
      ])

      autoTable(doc, {
        startY: 63,
        head: [[
          'Timestamp (-04:00)',
          'Categoría',
          'Actor (Nombre · ID · Rol · IP)',
          'Acción',
          'Recurso',
          'Estado',
        ]],
        body: filas.length ? filas : [['—', '—', 'Sin registros para el filtro activo', '—', '—', '—']],
        margin: { left: 14, right: 14 },
        styles: {
          font: 'helvetica',
          fontSize: 7,
          cellPadding: 2,
          overflow: 'linebreak',
          textColor: [31, 41, 55],
          lineColor: [215, 222, 232],
          lineWidth: 0.15,
        },
        headStyles: {
          fillColor: [13, 11, 97],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          fontSize: 7.5,
          halign: 'center',
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: 30 },
          1: { cellWidth: 20, halign: 'center' },
          2: { cellWidth: 55 },
          3: { cellWidth: 55 },
          4: { cellWidth: 55 },
          5: { cellWidth: 20, halign: 'center', fontStyle: 'bold' },
        },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 5) {
            const estado = String(data.cell.raw || '').toLowerCase()
            if (estado.includes('denegado')) data.cell.styles.textColor = [190, 18, 60]
            else if (estado.includes('fallo')) data.cell.styles.textColor = [180, 83, 9]
            else if (estado.includes('éxito')) data.cell.styles.textColor = [4, 120, 87]
          }
        },
      })

      // Pie de página con numeración y sello de integridad
      const paginas = doc.getNumberOfPages()
      for (let pagina = 1; pagina <= paginas; pagina++) {
        doc.setPage(pagina)
        const alto = doc.internal.pageSize.getHeight()
        doc.setDrawColor(215, 222, 232)
        doc.setLineWidth(0.2)
        doc.line(14, alto - 12, ancho - 14, alto - 12)
        doc.setTextColor(100, 116, 139)
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(7)
        doc.text('Registro inmutable (Append-Only) — Solo lectura para el Oficial de Seguridad de la Información (OSI)', 14, alto - 7)
        doc.text(`Sello de integridad: ${(integridad.sello || '—').slice(0, 24)}`, 14, alto - 3.5)
        doc.text(`Página ${pagina} de ${paginas}`, ancho - 14, alto - 7, { align: 'right' })
      }

      doc.save(`auditoria_chachacomani_${sufijoArchivo()}.pdf`)

      try {
        await auditService.registrarExportacion('pdf', logs.length, filtrosActivos)
        setExito('Reporte PDF generado y exportación registrada en el log de seguridad.')
      } catch {
        setExito('Reporte PDF generado. No se pudo registrar la exportación en el log de seguridad.')
      }
      cargar()
    } catch (err) {
      setError(err?.message || 'No se pudo generar el reporte PDF.')
    } finally {
      setExportando(null)
    }
  }

  /* ------------------------------------------------------------------ */
  /* Render                                                             */
  /* ------------------------------------------------------------------ */

  if (!autorizado) {
    return (
      <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0D0B61]">
        <Header dark={dark} onNavigate={onNavigate} onToggleTheme={onToggleTheme} />
        <main className="flex-1 w-full max-w-3xl mx-auto px-6 py-16 space-y-4 text-center">
          <ShieldAlert className="w-14 h-14 mx-auto text-rose-500" />
          <h1 className="font-display font-bold text-2xl text-[#0D0B61] dark:text-white">Acceso Denegado</h1>
          <p className="font-mono text-xs text-[#294669]/80 dark:text-slate-400">
            El módulo de Auditoría es exclusivo del Oficial de Seguridad de la Información (OSI).
            El intento quedó registrado como <strong>audit.access.denied</strong>.
          </p>
          <button
            onClick={() => onNavigate('home')}
            className="mt-4 inline-flex items-center gap-1.5 font-display font-semibold text-sm text-[#294669] dark:text-[#48B3AF] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" /> Volver al Inicio
          </button>
        </main>
        <Footer dark={dark} />
      </div>
    )
  }

  const panel = dark ? 'bg-[#0D0B61]/80 border-[#294669]' : 'bg-white border-[#294669]/18'
  const textoPrincipal = dark ? 'text-white' : 'text-[#0D0B61]'
  const textoSecundario = dark ? 'text-slate-400' : 'text-[#294669]/70'
  const inputClase = `w-full rounded-lg border px-3 py-2 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-[#48B3AF]/40 ${dark
    ? 'bg-[#0D0B61] border-[#294669] text-white placeholder:text-slate-500'
    : 'bg-white border-[#294669]/25 text-[#0D0B61] placeholder:text-[#294669]/50'}`

  const kpis = [
    { etiqueta: 'Total de eventos', valor: totales.total, icono: Database, color: 'border-[#294669]/25 text-[#294669] dark:text-slate-200', fondo: 'from-[#294669]/12' },
    { etiqueta: 'Eventos de seguridad', valor: totales.seguridad, icono: ShieldCheck, color: 'border-[#48B3AF]/35 text-[#1B7F7C] dark:text-[#48B3AF]', fondo: 'from-[#48B3AF]/14' },
    { etiqueta: 'Eventos de aplicación', valor: totales.aplicacion, icono: ScrollText, color: 'border-[#7B4BC9]/35 text-[#6B3FB0] dark:text-[#C4A0F0]', fondo: 'from-[#7B4BC9]/14' },
    { etiqueta: 'Denegados / fallidos', valor: `${totales.denegados} / ${totales.fallidos}`, icono: ShieldAlert, color: 'border-rose-600/35 text-rose-700 dark:text-rose-300', fondo: 'from-rose-600/12' },
  ]

  const paginas = Math.max(1, Math.ceil(total / limite))
  const paginaActual = Math.floor(offset / limite) + 1

  return (
    <div className={`min-h-screen flex flex-col transition-colors duration-300 ${dark ? 'bg-[#0D0B61]' : 'bg-slate-50'}`}>
      <Header dark={dark} onNavigate={onNavigate} onToggleTheme={onToggleTheme} />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        {/* Encabezado */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#48B3AF]/15 border border-[#48B3AF]/40 text-[#1B7F7C] dark:text-[#48B3AF]">
                <ShieldCheck className="w-5 h-5" />
              </span>
              <div>
                <h1 className={`font-display font-bold text-xl sm:text-2xl ${textoPrincipal}`}>
                  Auditoría OSI
                </h1>
                <p className={`font-mono text-[11px] ${textoSecundario}`}>
                  Logs de Seguridad y de Aplicación · Zona horaria Bolivia (UTC-04:00)
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={cargar}
              disabled={cargando}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border font-display font-semibold text-xs transition-colors disabled:opacity-50 ${dark
                ? 'border-[#48B3AF]/50 text-[#48B3AF] hover:bg-[#48B3AF]/12'
                : 'border-[#294669]/35 text-[#294669] hover:bg-[#294669]/6'}`}
            >
              {cargando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              Actualizar
            </button>
            <button
              onClick={exportarExcel}
              disabled={Boolean(exportando)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-display font-semibold text-xs text-white bg-[#1B7F7C] hover:bg-[#166A68] transition-colors disabled:opacity-60"
            >
              {exportando === 'xlsx' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileSpreadsheet className="w-3.5 h-3.5" />}
              Exportar Excel
            </button>
            <button
              onClick={exportarPdf}
              disabled={Boolean(exportando)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg font-display font-semibold text-xs text-white bg-[#7B4BC9] hover:bg-[#6840ad] transition-colors disabled:opacity-60"
            >
              {exportando === 'pdf' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
              Exportar PDF
            </button>
          </div>
        </div>

        {/* Banner de inmutabilidad */}
        <div className={`rounded-2xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${dark ? 'border-[#E4D329]/35 bg-[#E4D329]/8' : 'border-[#E4D329]/60 bg-[#E4D329]/12'}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <Lock className="w-4 h-4 shrink-0 text-[#B99500] dark:text-[#E4D329]" />
            <p className={`font-display text-xs sm:text-[13px] font-semibold ${dark ? 'text-[#E4D329]' : 'text-[#6B5600]'}`}>
              Registro de Auditoría Inmutable (Append-Only) — Solo lectura para Oficial de Seguridad de la Información (OSI)
            </p>
          </div>
          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border font-mono text-[10px] font-bold uppercase tracking-wide ${integridad.valida
            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'}`}>
            <Hash className="w-3 h-3" />
            {integridad.valida ? 'Cadena íntegra' : 'Verificar integridad'}
            {integridad.sello ? ` · ${integridad.sello.slice(0, 10)}…` : ''}
          </span>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {kpis.map(({ etiqueta, valor, icono: Icono, color, fondo }) => (
            <motion.div
              key={etiqueta}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`rounded-2xl border p-4 bg-gradient-to-br ${fondo} to-transparent ${color} ${panel}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-widest opacity-80">{etiqueta}</span>
                <Icono className="w-4 h-4 opacity-70" />
              </div>
              <p className="font-display font-bold text-2xl mt-1">{valor}</p>
            </motion.div>
          ))}
        </div>

        {/* Pestañas y filtros */}
        <div className={`rounded-2xl border p-4 space-y-3 ${panel}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border overflow-hidden border-[#294669]/25 dark:border-[#294669]">
              {[
                { id: 'all', etiqueta: 'Todos', icono: Filter },
                { id: 'security', etiqueta: 'Logs de Seguridad', icono: ShieldCheck },
                { id: 'application', etiqueta: 'Logs de Aplicación', icono: ScrollText },
              ].map(({ id, etiqueta, icono: Icono }) => (
                <button
                  key={id}
                  onClick={() => cambiarPestana(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 font-display font-semibold text-xs transition-colors ${pestana === id
                    ? 'bg-[#0D0B61] text-white dark:bg-[#48B3AF] dark:text-[#0D0B61]'
                    : dark ? 'text-slate-300 hover:bg-[#294669]/50' : 'text-[#294669] hover:bg-[#294669]/8'}`}
                >
                  <Icono className="w-3.5 h-3.5" />
                  {etiqueta}
                </button>
              ))}
            </div>

            <button
              onClick={limpiarFiltros}
              className={`font-display font-semibold text-xs hover:underline ${textoSecundario}`}
            >
              Limpiar filtros
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-2.5">
            <label className="xl:col-span-2 block">
              <span className={`font-mono text-[10px] uppercase tracking-widest ${textoSecundario}`}>Buscar actor, acción o recurso</span>
              <div className="relative mt-1">
                <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${textoSecundario}`} />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Ej. assoc_104, user.login, Ley N.º 356…"
                  className={`${inputClase} pl-8`}
                />
              </div>
            </label>

            <label className="block">
              <span className={`font-mono text-[10px] uppercase tracking-widest ${textoSecundario}`}>Estado</span>
              <select
                value={estadoFiltro}
                onChange={(e) => cambiarEstado(e.target.value)}
                className={`${inputClase} mt-1`}
              >
                <option value="all">Todos</option>
                <option value="success">Éxito</option>
                <option value="failure">Fallo</option>
                <option value="denied">Denegado</option>
              </select>
            </label>

            <label className="block">
              <span className={`font-mono text-[10px] uppercase tracking-widest ${textoSecundario}`}>Desde</span>
              <input
                type="date"
                value={desde}
                onChange={(e) => cambiarDesde(e.target.value)}
                className={`${inputClase} mt-1`}
              />
            </label>

            <label className="block">
              <span className={`font-mono text-[10px] uppercase tracking-widest ${textoSecundario}`}>Hasta</span>
              <input
                type="date"
                value={hasta}
                onChange={(e) => cambiarHasta(e.target.value)}
                className={`${inputClase} mt-1`}
              />
            </label>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 font-mono text-xs text-rose-700 dark:text-rose-300">
            {error}
          </div>
        )}
        {exito && (
          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 font-mono text-xs text-emerald-700 dark:text-emerald-300">
            {exito}
          </div>
        )}

        {/* Tabla */}
        <div className={`rounded-2xl border overflow-hidden ${panel}`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] text-left">
              <thead>
                <tr className="bg-[#0D0B61] text-white">
                  {['Timestamp (-04:00)', 'Categoría', 'Actor (ID · Rol · IP)', 'Acción', 'Recurso', 'Estado', 'Integridad', ''].map((titulo) => (
                    <th key={titulo} className="px-3 py-2.5 font-display font-semibold text-[11px] uppercase tracking-wider whitespace-nowrap">
                      {titulo}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cargando ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center">
                      <Loader2 className="w-6 h-6 mx-auto animate-spin text-[#48B3AF]" />
                      <p className={`font-mono text-xs mt-2 ${textoSecundario}`}>Consultando el registro inmutable…</p>
                    </td>
                  </tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center">
                      <ScrollText className={`w-8 h-8 mx-auto mb-2 ${textoSecundario}`} />
                      <p className={`font-display font-semibold text-sm ${textoPrincipal}`}>No hay eventos para los filtros seleccionados</p>
                      <p className={`font-mono text-[11px] mt-1 ${textoSecundario}`}>Los nuevos eventos aparecerán aquí en cuanto ocurran.</p>
                    </td>
                  </tr>
                ) : (
                  logs.map((log, indice) => (
                    <tr
                      key={log.id}
                      className={`border-t border-[#294669]/12 dark:border-[#294669]/60 ${indice % 2 === 0
                        ? dark ? 'bg-[#0D0B61]/40' : 'bg-slate-50/60'
                        : dark ? 'bg-transparent' : 'bg-white'} hover:bg-[#48B3AF]/6 transition-colors`}
                    >
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className={`font-mono text-[11px] ${textoPrincipal}`}>{auditService.formatearTimestamp(log.timestamp)}</span>
                        <span className={`block font-mono text-[9px] ${textoSecundario}`}>{log.timestamp}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-mono text-[10px] font-bold uppercase ${ESTILO_CATEGORIA[log.category] || ''}`}>
                          {log.category === 'security' ? <ShieldCheck className="w-3 h-3" /> : <ScrollText className="w-3 h-3" />}
                          {ETIQUETA_CATEGORIA[log.category] || log.category}
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-start gap-2 min-w-0">
                          <UserIcon className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${textoSecundario}`} />
                          <div className="min-w-0">
                            <p className={`font-display font-semibold text-[12px] truncate ${textoPrincipal}`}>{log.actor?.name || '—'}</p>
                            <p className={`font-mono text-[10px] ${textoSecundario}`}>
                              ID {log.actor?.id || '—'} · {log.actor?.role || '—'} · {log.actor?.ip || '—'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className={`font-display font-semibold text-[12px] ${textoPrincipal}`}>{auditService.etiquetaAccion(log.action)}</p>
                        <code className={`font-mono text-[10px] ${textoSecundario}`}>{log.action}</code>
                      </td>
                      <td className="px-3 py-2.5">
                        <p className={`font-mono text-[11px] max-w-[260px] truncate ${textoPrincipal}`} title={log.resource}>
                          {log.resource || '—'}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <EstiloEstado estado={log.status} />
                      </td>
                      <td className="px-3 py-2.5">
                        <code className={`font-mono text-[9px] ${textoSecundario}`} title={log.integrityHash}>
                          {(log.integrityHash || '—').slice(0, 12)}…
                        </code>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          onClick={() => setSeleccionado(log)}
                          disabled={!log.changes}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border font-display font-semibold text-[10px] transition-colors ${log.changes
                            ? dark
                              ? 'border-[#48B3AF]/50 text-[#48B3AF] hover:bg-[#48B3AF]/12'
                              : 'border-[#48B3AF]/50 text-[#1B7F7C] hover:bg-[#48B3AF]/10'
                            : 'border-[#294669]/20 text-[#294669]/35 dark:text-slate-600 cursor-not-allowed'}`}
                          title={log.changes ? 'Inspeccionar Before / After' : 'Este evento no tiene cambios'}
                        >
                          <Eye className="w-3 h-3" /> Ver Diff
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Paginación */}
          <div className={`flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 border-t ${dark ? 'border-[#294669]' : 'border-[#294669]/15'}`}>
            <p className={`font-mono text-[10px] ${textoSecundario}`}>
              Mostrando {total === 0 ? 0 : offset + 1}–{Math.min(offset + logs.length, total)} de {total} registro(s)
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setOffset(Math.max(0, offset - limite))}
                disabled={offset === 0 || cargando}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-display font-semibold text-[11px] disabled:opacity-40 ${dark
                  ? 'border-[#294669] text-slate-300 hover:bg-[#294669]/50'
                  : 'border-[#294669]/25 text-[#294669] hover:bg-[#294669]/6'}`}
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Anterior
              </button>
              <span className={`font-mono text-[10px] ${textoSecundario}`}>Página {paginaActual} de {paginas}</span>
              <button
                onClick={() => setOffset(offset + limite)}
                disabled={offset + limite >= total || cargando}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border font-display font-semibold text-[11px] disabled:opacity-40 ${dark
                  ? 'border-[#294669] text-slate-300 hover:bg-[#294669]/50'
                  : 'border-[#294669]/25 text-[#294669] hover:bg-[#294669]/6'}`}
              >
                Siguiente <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <p className={`font-mono text-[10px] text-center ${textoSecundario}`}>
          El registro es inmutable: no existen acciones de edición ni eliminación, ni siquiera para el rol OSI.
        </p>
      </main>

      {/* Drawer / Modal de inspección Before / After */}
      <AnimatePresence>
        {seleccionado && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            onClick={() => setSeleccionado(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.98 }}
              transition={{ duration: 0.18 }}
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-4xl max-h-[88vh] overflow-y-auto rounded-2xl border shadow-2xl ${dark ? 'bg-[#0D0B61] border-[#294669]' : 'bg-white border-[#294669]/20'}`}
            >
              <div className="sticky top-0 z-10 flex items-start justify-between gap-3 px-5 py-4 border-b border-[#294669]/25 bg-[#0D0B61] text-white">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] uppercase tracking-widest text-[#48B3AF]">Inspección de evento</p>
                  <h3 className="font-display font-bold text-base truncate">{auditService.etiquetaAccion(seleccionado.action)}</h3>
                  <p className="font-mono text-[10px] text-slate-300">
                    ID {seleccionado.id} · {seleccionado.timestamp}
                  </p>
                </div>
                <button
                  onClick={() => setSeleccionado(null)}
                  className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/20 hover:bg-white/10"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className={`rounded-xl border p-3 ${dark ? 'border-[#294669] bg-[#0D0B61]/60' : 'border-[#294669]/18 bg-slate-50'}`}>
                    <p className={`font-mono text-[10px] uppercase tracking-widest ${textoSecundario}`}>Actor</p>
                    <p className={`font-display font-semibold text-sm mt-1 ${textoPrincipal}`}>{seleccionado.actor?.name || '—'}</p>
                    <p className={`font-mono text-[11px] ${textoSecundario}`}>
                      ID {seleccionado.actor?.id || '—'} · Rol {seleccionado.actor?.role || '—'} · IP {seleccionado.actor?.ip || '—'}
                    </p>
                  </div>
                  <div className={`rounded-xl border p-3 ${dark ? 'border-[#294669] bg-[#0D0B61]/60' : 'border-[#294669]/18 bg-slate-50'}`}>
                    <p className={`font-mono text-[10px] uppercase tracking-widest ${textoSecundario}`}>Recurso / Estado</p>
                    <p className={`font-display font-semibold text-sm mt-1 ${textoPrincipal}`}>{seleccionado.resource || '—'}</p>
                    <div className="mt-1"><EstiloEstado estado={seleccionado.status} /></div>
                  </div>
                </div>

                <div className={`rounded-xl border p-3 ${dark ? 'border-[#294669] bg-[#0D0B61]/60' : 'border-[#294669]/18 bg-slate-50'}`}>
                  <p className={`font-mono text-[10px] uppercase tracking-widest ${textoSecundario}`}>Sello de integridad (SHA-256)</p>
                  <code className={`block mt-1 font-mono text-[11px] break-all ${textoPrincipal}`}>{seleccionado.integrityHash || '—'}</code>
                </div>

                {seleccionado.changes ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <BloqueJson titulo="Before (antes)" valor={seleccionado.changes.before} tono="before" />
                    <BloqueJson titulo="After (después)" valor={seleccionado.changes.after} tono="after" />
                  </div>
                ) : (
                  <div className={`rounded-xl border px-4 py-6 text-center ${dark ? 'border-[#294669] bg-[#0D0B61]/60' : 'border-[#294669]/18 bg-slate-50'}`}>
                    <Clock className={`w-5 h-5 mx-auto mb-1 ${textoSecundario}`} />
                    <p className={`font-mono text-xs ${textoSecundario}`}>Este evento no modifica datos: no existe un diff Before / After.</p>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Footer dark={dark} />
    </div>
  )
}
