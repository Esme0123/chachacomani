import { useLayoutEffect, useState, useCallback, useEffect } from 'react'
import HomePanel from './views/HomePanel.jsx'
import LoginPanel from './views/LoginPanel.jsx'
import RegisterPanel from './views/RegisterPanel.jsx'
import ReglamentoInternoView from './views/ReglamentoInternoView.jsx'
import EstatutoOrganicoView from './views/EstatutoOrganicoView.jsx'
import LeyCooperativasView from './views/LeyCooperativasView.jsx'
import Decreto1995View from './views/Decreto1995View.jsx'
import EnDesarrolloView from './views/EnDesarrolloView.jsx'
import ProfileView from './views/ProfileView.jsx'
import CajaChicaView from './views/CajaChicaView.jsx'
import TesoreriaView from './views/TesoreriaView.jsx'
import GestionUsuarios from './components/GestionUsuarios.jsx'
import ConfiguracionQrView from './views/ConfiguracionQrView.jsx'
import TiposAportesAdmin from './views/TiposAportesAdmin.jsx'
import AuditoriaOSIView from './views/AuditoriaOSIView.jsx'
import { CursorRippleOverlay } from './components/Effects.jsx'
import { AuthProvider, useAuth } from './context/AuthContext.jsx'
import { NotificacionesProvider } from './context/NotificacionesContext.jsx'
import { DRMProvider } from './context/DRMContext.jsx'
import {
  PERMISO_GESTIONAR_CAJA_CHICA,
  PERMISO_GESTIONAR_DRM,
  PERMISO_VER_CONTABILIDAD,
  PERMISO_GESTIONAR_USUARIOS,
  PERMISO_GESTIONAR_MULTAS,
  PERMISO_VER_AUDITORIA,
} from './services/permisosService.js'
import { registrarAccesoDenegado } from './services/auditService.js'

/**
 * Envoltura de la aplicación: monta los proveedores de sesión y DRM y decide
 * qué vista se muestra. La navegación es por estado (no hay router).
 */
export default function App() {
  return (
    <AuthProvider>
      <NotificacionesProvider>
        <DRMProvider>
          <AppShell />
        </DRMProvider>
      </NotificacionesProvider>
    </AuthProvider>
  )
}

function AppShell() {
  const [vista, setVista] = useState('home')
  const [dark, setDark] = useState(false)
  const [seccionPerfil, setSeccionPerfil] = useState('perfil')
  const toggleTheme = () => setDark(d => !d)

  /**
   * Cobro de multa que viaja del Anexo I a Caja Chica («Ir a Caja Chica / Cobrar
   * Multa»). Guarda los datos preseleccionados y salta al panel de caja, que
   * los consume una sola vez y los limpia.
   */
  const [cobroPendiente, setCobroPendiente] = useState(null)
  const irACobrarMulta = useCallback((cobro = null) => {
    setCobroPendiente(cobro)
    setVista('caja-chica')
  }, [])
  const cerrarCobroPendiente = useCallback(() => setCobroPendiente(null), [])

  const { usuario, cargando, puede } = useAuth()

  /**
   * Permiso mínimo para entrar a cada vista restringida. Es una barrera de
   * navegación (evita pantallas inútiles); la validación real la hace el
   * backend, que responde 403 ante cualquier intento no autorizado.
   */
  const ACCESO_VISTA = {
    'caja-chica': [PERMISO_VER_CONTABILIDAD, PERMISO_GESTIONAR_CAJA_CHICA],
    tesoreria: [PERMISO_GESTIONAR_MULTAS],
    usuarios: [PERMISO_GESTIONAR_USUARIOS],
    'configuracion-qr': [PERMISO_GESTIONAR_DRM],
    'tipos-aportes': [PERMISO_GESTIONAR_DRM],
    auditoria: [PERMISO_VER_AUDITORIA],
  }
  const accesoPermitido = !ACCESO_VISTA[vista]
    || ACCESO_VISTA[vista].some((permiso) => puede(permiso))
  const accesoDenegado = Boolean(ACCESO_VISTA[vista])
    && !accesoPermitido
    && (Boolean(usuario) || vista === 'auditoria')

  /**
   * Un intento de abrir la Auditoría OSI sin el rol correspondiente se
   * bloquea en la navegación y, además, el backend registra el evento
   * `audit.access.denied` (status `denied`) con el rol real del actor.
   */
  useEffect(() => {
    if (vista !== 'auditoria' || accesoPermitido) return
    registrarAccesoDenegado('Módulo de Auditoría OSI')
  }, [vista, accesoPermitido])

  /**
   * Navega a la vista de perfil, opcionalmente a una de sus secciones.
   * El `Header` y el `Sidebar` la invocan con un destino simple:
   *   'perfil' | 'password' | 'multas' | 'deudas'
   */
  const irAPerfil = useCallback((destino = 'perfil') => {
    const seccion = typeof destino === 'string' ? destino : destino?.seccion;
    if (seccion) setSeccionPerfil(seccion);
    setVista('perfil');
  }, [])

  /**
   * Cambio de pestaña DENTRO de la vista de perfil: actualiza el estado global
   * para que el Header siga siendo coherente si se navega fuera y se vuelve.
   */
  const cambiarSeccionPerfil = useCallback((seccion) => {
    setSeccionPerfil(seccion);
  }, [])

  // Modo claro/oscuro global: sincroniza la clase 'dark' en <html>.
  // Las vistas 'reglamento', 'estatuto', 'ley-cooperativas' y 'decreto-1995' gestionan su propio tema.
  useLayoutEffect(() => {
    if (vista !== 'reglamento' && vista !== 'estatuto' && vista !== 'ley-cooperativas' && vista !== 'decreto-1995') {
      const root = document.documentElement
      root.classList.toggle('dark', dark)
    }
  }, [dark, vista])

  // Barra de carga mientras se restaura la sesión desde localStorage.
  if (cargando) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-[#0D0B61]">
        <div className="flex flex-col items-center gap-3">
          <div
            className="size-10 rounded-full animate-spin"
            style={{ background: 'conic-gradient(from 0deg, #48B3AF, #7B4BC9, #E4A11B, #48B3AF)' }}
          />
          <p className="font-mono text-[11px] text-[#294669]/70 dark:text-[#476EAE]">
            Verificando su sesión…
          </p>
        </div>
      </div>
    )
  }

  // Barrera de navegación: si un rol intenta abrir por estado/URL una vista
  // financiera que no le corresponde (p. ej. OSI en Caja Chica o Tesorería),
  // se muestra un 403 explícito en lugar de una pantalla vacía.
  if (accesoDenegado) {
    return (
      <div className={`min-h-screen flex items-center justify-center px-6 ${dark ? 'bg-[#0D0B61]' : 'bg-slate-50'}`}>
        <div className={`max-w-md w-full rounded-2xl border p-8 text-center space-y-4 ${dark ? 'border-[#294669] bg-[#0D0B61]/80' : 'border-[#294669]/20 bg-white'}`}>
          <p className="font-mono text-5xl font-bold text-rose-500">403</p>
          <h1 className={`font-display font-bold text-xl ${dark ? 'text-white' : 'text-[#0D0B61]'}`}>
            Acceso Denegado
          </h1>
          <p className={`font-mono text-xs leading-relaxed ${dark ? 'text-slate-400' : 'text-[#294669]/70'}`}>
            Su rol no tiene permiso para acceder a esta sección. El intento quedó registrado en la auditoría de seguridad.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
            {puede(PERMISO_GESTIONAR_USUARIOS) && (
              <button
                onClick={() => setVista('usuarios')}
                className="font-display font-semibold text-sm px-4 py-2 rounded-lg text-white bg-[#7B4BC9] hover:bg-[#6840ad] transition-colors"
              >
                Ir a Gestión de Usuarios
              </button>
            )}
            <button
              onClick={() => setVista('home')}
              className={`font-display font-semibold text-sm px-4 py-2 rounded-lg border transition-colors ${dark ? 'border-[#48B3AF]/60 text-[#48B3AF] hover:bg-[#48B3AF]/10' : 'border-[#294669]/40 text-[#294669] hover:bg-[#294669]/6'}`}
            >
              Volver al Inicio
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen transition-colors duration-300 ${dark ? 'bg-[#0D0B61]' : 'bg-slate-50'}`}>
      {/* Efecto global de ripple que sigue al cursor */}
      <CursorRippleOverlay />

      {vista === 'reglamento' && (
        <ReglamentoInternoView onVolver={() => setVista('home')} onCobrarMulta={irACobrarMulta} />
      )}

      {vista === 'estatuto' && (
        <EstatutoOrganicoView onVolver={() => setVista('home')} />
      )}

      {vista === 'ley-cooperativas' && (
        <LeyCooperativasView onVolver={() => setVista('home')} />
      )}

      {vista === 'decreto-1995' && (
        <Decreto1995View onVolver={() => setVista('home')} />
      )}

      {vista === 'en-desarrollo' && (
        <EnDesarrolloView onVolver={() => setVista('home')} />
      )}

      {vista === 'perfil' && usuario && (
        <ProfileView
          dark={dark}
          onNavigate={setVista}
          onToggleTheme={toggleTheme}
          onIrAPerfil={irAPerfil}
          seccion={seccionPerfil}
          onCambiarSeccion={cambiarSeccionPerfil}
        />
      )}

      {vista === 'caja-chica' && usuario && accesoPermitido && (
        <CajaChicaView
          dark={dark}
          onNavigate={setVista}
          onToggleTheme={toggleTheme}
          cobroInicial={cobroPendiente}
          onCobroConsumido={cerrarCobroPendiente}
        />
      )}

      {vista === 'tesoreria' && usuario && accesoPermitido && (
        <TesoreriaView
          dark={dark}
          onNavigate={setVista}
          onToggleTheme={toggleTheme}
        />
      )}

      {vista === 'usuarios' && usuario && accesoPermitido && (
        <GestionUsuarios dark={dark} onNavigate={setVista} onToggleTheme={toggleTheme} />
      )}

      {vista === 'configuracion-qr' && usuario && accesoPermitido && (
        <ConfiguracionQrView dark={dark} onNavigate={setVista} onToggleTheme={toggleTheme} />
      )}

      {vista === 'tipos-aportes' && usuario && accesoPermitido && (
        <TiposAportesAdmin dark={dark} onNavigate={setVista} onToggleTheme={toggleTheme} />
      )}

      {vista === 'auditoria' && usuario && accesoPermitido && (
        <AuditoriaOSIView dark={dark} onNavigate={setVista} onToggleTheme={toggleTheme} />
      )}

      {(vista === 'home' || vista === 'login' || vista === 'register') && (
        <div className="size-full">
          {vista === 'home' && (
            <HomePanel
              dark={dark}
              onNavigate={setVista}
              onToggleTheme={toggleTheme}
              onIrAPerfil={irAPerfil}
            />
          )}
          {vista === 'login' && (
            <LoginPanel
              dark={dark}
              onNavigate={setVista}
              onToggleTheme={toggleTheme}
              onIrAPerfil={irAPerfil}
            />
          )}
          {vista === 'register' && (
            <RegisterPanel
              dark={dark}
              onNavigate={setVista}
              onToggleTheme={toggleTheme}
              onIrAPerfil={irAPerfil}
            />
          )}
        </div>
      )}
    </div>
  )
}
