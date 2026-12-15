import { useState, useMemo } from 'react'
import { CARDS } from '../data/landingData.js'
import PerfilMenu from './PerfilMenu.jsx'
import NotificacionesBell from './NotificacionesBell.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import {
  PERMISO_VER_CONTABILIDAD,
  PERMISO_GESTIONAR_CAJA_CHICA,
  PERMISO_GESTIONAR_MULTAS,
  PERMISO_GESTIONAR_USUARIOS,
  PERMISO_VER_AUDITORIA,
  ROL_ADMIN,
  ROL_OSI,
} from '../services/permisosService.js'

export default function Header({ dark, onNavigate, onToggleTheme, onIrAPerfil }) {
  const [bibliotecaAbierto, setBibliotecaAbierto] = useState(false)
  const [menuMovil, setMenuMovil] = useState(false)
  const [bibliotecaMovil, setBibliotecaMovil] = useState(false)
  const { estaAutenticado, puede, usuario } = useAuth()

  const cerrarTodo = (dest) => {
    setMenuMovil(false)
    setBibliotecaAbierto(false)
    setBibliotecaMovil(false)
    onNavigate(dest)
  }

  const irABiblioteca = (card) => {
    const destino = card.vista
      ? card.vista
      : card.title === 'Reglamento Interno'
        ? 'reglamento'
        : card.title === 'Estatuto Orgánico'
          ? 'estatuto'
          : 'en-desarrollo'
    cerrarTodo(destino)
  }

  const bibliotecaOrdenada = useMemo(
    () => [...CARDS].sort((a, b) => Number(Boolean(a.enDesarrollo)) - Number(Boolean(b.enDesarrollo))),
    []
  )

  /**
   * Paneles de gestión que le corresponden al socio según su rol. Se construyen
   * aquí, y no en App, para que el Header sólo ofrezca lo que el usuario puede
   * usar realmente (el backend vuelve a validarlo en cada petición).
   */
  const paneles = useMemo(() => {
    if (!estaAutenticado) return []
    const disponibles = []
    // Tesorero tiene su panel dedicado; Caja Chica y Admin usan el panel de Caja Chica.
    if (puede(PERMISO_GESTIONAR_MULTAS) && !puede(PERMISO_GESTIONAR_CAJA_CHICA)) {
      // Rol Tesorero puro: va a TesoreriaView
      disponibles.push({
        id: 'tesoreria',
        etiqueta: 'Tesorería',
        boton: 'Panel Tesorería',
        descripcion: 'Multas, aportes y deudas',
        icono: '🏦',
      })
    } else if (puede(PERMISO_VER_CONTABILIDAD) || puede(PERMISO_GESTIONAR_CAJA_CHICA)) {
      // Caja Chica / Admin: van a CajaChicaView (que ya incluye multas y aportes)
      disponibles.push({
        id: 'caja-chica',
        etiqueta: 'Caja Chica',
        boton: 'Panel Caja Chica',
        descripcion: 'Ingresos y egresos menores',
        icono: '💼',
      })
    }
    if (puede(PERMISO_GESTIONAR_USUARIOS)) {
      const esOsi = usuario?.rol === ROL_OSI
      disponibles.push({
        id: 'usuarios',
        etiqueta: esOsi ? 'Gestión de Usuarios' : 'Usuarios y Roles',
        boton: esOsi ? 'Gestión de Usuarios' : 'Usuarios y Roles',
        descripcion: esOsi ? 'Gestión de cuentas y altas masivas' : 'Socios, roles y cuentas',
        icono: '🛡️',
      })
    }
    // Auditoría del sistema: exclusiva del Oficial de Seguridad de la
    // Información (OSI). El backend vuelve a validar el rol en cada petición.
    if (puede(PERMISO_VER_AUDITORIA)) {
      disponibles.push({
        id: 'auditoria',
        etiqueta: 'Auditoría OSI',
        boton: 'Auditoría OSI',
        descripcion: 'Logs de seguridad y de aplicación (solo lectura)',
        icono: '📋',
      })
    }
    // El Administrador administra la imagen del QR y los datos bancarios.
    if (usuario?.rol === ROL_ADMIN) {
      disponibles.push({
        id: 'configuracion-qr',
        etiqueta: 'Configuración QR / Pagos',
        boton: 'Configuración QR / Pagos',
        descripcion: 'Imagen del QR, banco, cuenta y WhatsApp de Tesorería',
        icono: '⚙️',
      })
      // Catálogo editable de aportes del Anexo II.
      disponibles.push({
        id: 'tipos-aportes',
        etiqueta: 'Tipos de Aportes',
        boton: 'Tipos de Aportes',
        descripcion: 'Escala de aportes del Anexo II',
        icono: '🪙',
      })
    }
    return disponibles
  }, [estaAutenticado, puede, usuario])

  return (
    <header className={`sticky top-0 z-40 ${dark
      ? 'bg-[#0D0B61]/90 backdrop-blur-sm border-b border-[#294669]/60'
      : 'bg-white/96 backdrop-blur-sm border-b border-[#294669]/18'
      }`}>
      <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3 shrink-0">
          <div
            className="w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-[#0D0B61] text-sm shrink-0"
            style={{ background: 'linear-gradient(135deg,#E4D329,#48B3AF)' }}
          >
            C
          </div>
          <div>
            <div className={`font-display font-bold text-[13px] leading-tight tracking-wide ${dark ? 'text-white' : 'text-[#0D0B61]'}`}>
              COOPERATIVA MINERA AURÍFERA
            </div>
            <div className="font-display text-[#E4D329] text-[10px] tracking-[0.15em]">
              NEVADO CHACHACOMANI R.L.
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="hidden md:flex items-center gap-3">
          <button
            onClick={() => onNavigate('home')}
            className="font-display font-semibold text-sm tracking-wide px-3 py-1.5 rounded-md bg-[#E4D329] text-[#0D0B61] hover:bg-[#F6FF99] transition-colors"
          >
            Inicio
          </button>

          {/* Biblioteca dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setBibliotecaAbierto(true)}
            onMouseLeave={() => setBibliotecaAbierto(false)}
          >
            <button
              onClick={() => setBibliotecaAbierto(o => !o)}
              aria-expanded={bibliotecaAbierto}
              className={`flex items-center gap-1.5 font-display font-semibold text-sm tracking-wide px-3 py-1.5 rounded-md border transition-all ${dark
                  ? 'border-[#48B3AF]/70 text-[#48B3AF] hover:bg-[#48B3AF]/12'
                  : 'border-[#294669]/40 text-[#294669] hover:bg-[#294669]/6'
                }`}
            >
              Biblioteca
              <span className={`inline-block text-[10px] transition-transform duration-200 ${bibliotecaAbierto ? 'rotate-180' : ''}`}>
                ▾
              </span>
            </button>

            {bibliotecaAbierto && (
              <div
                className="absolute left-0 top-full mt-2 w-72 rounded-2xl border p-2 shadow-2xl z-50 backdrop-blur-md"
                style={{
                  background: dark ? 'rgba(13,11,97,0.97)' : 'rgba(255,255,255,0.97)',
                  borderColor: dark ? '#294669' : 'rgba(41,70,105,0.2)',
                  boxShadow: dark ? '0 24px 60px rgba(0,0,0,.55)' : '0 24px 60px rgba(13,11,97,.25)',
                }}
              >
                <div className="px-3 py-2 font-mono text-[10px] tracking-widest text-[#48B3AF]">
                  DOCUMENTOS NORMATIVOS
                </div>
                {bibliotecaOrdenada.map(card => (
                  <button
                    key={card.id}
                    onClick={() => irABiblioteca(card)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors hover:bg-[#294669]/15"
                  >
                    <span
                      className="w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-base"
                      style={{ background: `${card.color}1a`, border: `1px solid ${card.color}55` }}
                    >
                      {card.icon}
                    </span>
                    <span className={`flex-1 min-w-0 font-display font-semibold text-sm leading-tight ${dark ? 'text-white' : 'text-[#0D0B61]'}`}>
                      {card.navTitle || card.title}
                    </span>
                    <span
                      className={`font-mono text-[10px] shrink-0 ${
                        card.enDesarrollo === true
                          ? dark ? 'text-[#476EAE]' : 'text-[#294669]'
                          : 'px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold'
                      }`}
                    >
                      {card.enDesarrollo === true ? '🚧' : 'Activo'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Acceso directo a los paneles del rol, sin menús desplegables */}
          {paneles.map((panel) => (
            <button
              key={panel.id}
              onClick={() => cerrarTodo(panel.id)}
              title={panel.descripcion}
              className={`flex items-center gap-1.5 font-display font-semibold text-sm tracking-wide px-3 py-1.5 rounded-md border transition-all ${dark
                  ? 'border-[#7B4BC9]/70 text-[#C4A0F0] hover:bg-[#7B4BC9]/15'
                  : 'border-[#7B4BC9]/45 text-[#7B4BC9] hover:bg-[#7B4BC9]/8'
                }`}
            >
              <span aria-hidden="true">{panel.icono}</span>
              {panel.boton}
            </button>
          ))}

          {/* Theme toggle */}
          <button
            onClick={onToggleTheme}
            title={dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            aria-label="Cambiar modo claro/oscuro"
            className={`relative z-10 pointer-events-auto w-9 h-9 rounded-full border flex items-center justify-center text-sm transition-all ${dark
                ? 'border-[#48B3AF]/70 hover:bg-[#48B3AF]/12'
                : 'border-[#294669]/40 hover:bg-[#294669]/8'
              }`}
          >
            {dark ? '🌙' : '☀️'}
          </button>

          {/* Campana de avisos (sólo con sesión) */}
          {estaAutenticado && (
            <NotificacionesBell
              dark={dark}
              onNavigate={onNavigate}
              onIrAPerfil={onIrAPerfil}
            />
          )}

          {/* Con sesión iniciada: bienvenida + menú de perfil.
              Sin sesión: botón «Login». */}
          {estaAutenticado ? (
            <PerfilMenu dark={dark} onNavigate={onNavigate} onIrAPerfil={onIrAPerfil} />
          ) : (
            <button
              onClick={() => onNavigate('login')}
              className={`font-display font-semibold text-sm tracking-wide px-4 py-1.5 rounded-md border transition-all ${dark
                ? 'border-[#48B3AF] text-[#48B3AF] hover:bg-[#48B3AF]/12'
                : 'border-[#294669] text-[#294669] hover:bg-[#294669]/6'
                }`}
            >
              Login
            </button>
          )}
        </nav>

        {/* Campana en móvil */}
        {estaAutenticado && (
          <div className="md:hidden ml-auto">
            <NotificacionesBell
              dark={dark}
              onNavigate={onNavigate}
              onIrAPerfil={onIrAPerfil}
            />
          </div>
        )}

        {/* Burger (móvil) */}
        <button
          onClick={() => setMenuMovil(o => !o)}
          aria-label="Abrir menú de navegación"
          aria-expanded={menuMovil}
          className={`md:hidden w-9 h-9 rounded-full border flex items-center justify-center text-base transition-all ${menuMovil ? 'text-[#E4D329] border-[#E4D329]/70 bg-[#E4D329]/10' : (dark ? 'text-white border-[#48B3AF]/70' : 'text-[#0D0B61] border-[#294669]/40')}`}
        >
          {menuMovil ? '✕' : '🍔'}
        </button>
      </div>

      {/* Drawer móvil */}
      {menuMovil && (
        <div
          className="md:hidden absolute left-0 right-0 top-full z-50 border-b backdrop-blur-md"
          style={{
            background: dark ? 'rgba(13,11,97,0.98)' : 'rgba(255,255,255,0.98)',
            borderColor: dark ? '#294669' : 'rgba(41,70,105,0.18)',
            boxShadow: '0 28px 64px rgba(0,0,0,.4)',
          }}
        >
          <div className="max-w-7xl mx-auto px-6 py-4 space-y-1">
            <button
              onClick={() => cerrarTodo('home')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-display font-semibold text-sm transition-colors ${dark ? 'text-white hover:bg-[#294669]/50' : 'text-[#0D0B61] hover:bg-[#294669]/10'}`}
            >
              <span className="text-base">🏠</span> Inicio
            </button>

            {/* Biblioteca expandible */}
            <div>
              <button
                onClick={() => setBibliotecaMovil(o => !o)}
                aria-expanded={bibliotecaMovil}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-display font-semibold text-sm transition-colors ${dark ? 'text-white hover:bg-[#294669]/50' : 'text-[#0D0B61] hover:bg-[#294669]/10'}`}
              >
                <span className="flex items-center gap-3"><span className="text-base">📚</span> Biblioteca</span>
                <span className={`inline-block text-[10px] transition-transform duration-200 ${bibliotecaMovil ? 'rotate-180' : ''}`}>▾</span>
              </button>
              {bibliotecaMovil && (
                <div className="mt-1 space-y-1 pl-3">
                  {bibliotecaOrdenada.map(card => (
                    <button
                      key={card.id}
                      onClick={() => irABiblioteca(card)}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg font-display text-sm text-left transition-colors ${dark ? 'text-slate-200 hover:bg-[#294669]/50' : 'text-[#0D0B61] hover:bg-[#294669]/10'}`}
                    >
                      <span className="text-base" style={{ color: card.color }}>{card.icon}</span>
                      <span className="flex-1 min-w-0 leading-tight">{card.navTitle || card.title}</span>
                      <span
                        className={`font-mono text-[10px] shrink-0 ${
                          card.enDesarrollo === true
                            ? ''
                            : 'px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 font-semibold'
                        }`}
                      >
                        {card.enDesarrollo === true ? '🚧' : 'Activo'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={onToggleTheme}
              className={`relative z-10 pointer-events-auto w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-display font-semibold text-sm transition-colors ${dark ? 'text-white hover:bg-[#294669]/50' : 'text-[#0D0B61] hover:bg-[#294669]/10'}`}
            >
              <span className="text-base">{dark ? '🌙' : '☀️'}</span> Tema
            </button>

            {/* Paneles de gestión del rol (sólo si el socio tiene alguno) */}
            {paneles.length > 0 && (
              <div className="space-y-1 pl-3">
                {paneles.map(panel => (
                  <button
                    key={panel.id}
                    onClick={() => cerrarTodo(panel.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg font-display text-sm text-left transition-colors ${dark ? 'text-slate-200 hover:bg-[#294669]/50' : 'text-[#0D0B61] hover:bg-[#294669]/10'}`}
                  >
                    <span className="text-base">{panel.icono}</span>
                    <span className="flex-1 min-w-0 leading-tight">{panel.boton}</span>
                  </button>
                ))}
              </div>
            )}

            {estaAutenticado ? (
              <div className="space-y-1">
                <div
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl font-display font-semibold text-sm ${dark ? 'text-white' : 'text-[#0D0B61]'}`}
                >
                  <span className="text-base">👤</span> Bienvenido/a
                </div>
                <div className="pl-3 space-y-1">
                  {[
                    { etiqueta: 'Ver / Editar Datos de Perfil', destino: 'perfil' },
                    { etiqueta: 'Cambiar Contraseña', destino: 'password' },
                    { etiqueta: 'Mis Deudas y Aportes', destino: 'deudas' },
                  ].map(item => (
                    <button
                      key={item.destino}
                      onClick={() => {
                        setMenuMovil(false)
                        if (onIrAPerfil) onIrAPerfil(item.destino)
                        else onNavigate('perfil')
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg font-display text-sm text-left transition-colors ${dark ? 'text-slate-200 hover:bg-[#294669]/50' : 'text-[#0D0B61] hover:bg-[#294669]/10'}`}
                    >
                      <span className="text-base">›</span> {item.etiqueta}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <button
                onClick={() => cerrarTodo('login')}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl font-display font-semibold text-sm transition-colors ${dark ? 'text-white hover:bg-[#294669]/50' : 'text-[#0D0B61] hover:bg-[#294669]/10'}`}
              >
                <span className="text-base">🔐</span> Login
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  )
}