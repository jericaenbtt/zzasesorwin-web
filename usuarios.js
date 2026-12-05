// ============================================================================
// usuarios.js - Gestión de usuarios para rol "admin" y avisos (Versión 8)
// ============================================================================

(function () {
  let estadoUsuariosAdmin = {
    usuarios: [],
    metricasPorPerfil: {},
    historialPorPerfil: {},
    filtros: {
      texto: '',
      estado: 'TODOS',
      alerta: 'TODOS'
    }
  };

  let modalAvisoAbierto = false;
  let ultimaComprobacionAvisoPerfilId = null;

  function obtenerPerfilActivo() {
    if (window.appState && window.appState.perfil && window.appState.perfil.id) {
      return window.appState.perfil;
    }
    try {
      const claves = ['zzasesor_sesion_activa', 'zzasesor_perfil_activo', 'perfil_activo'];
      for (const k of claves) {
        const raw = localStorage.getItem(k);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.id) return parsed;
        }
      }
    } catch (_) {}
    return null;
  }

  function esAdminActivo() {
    const perfil = obtenerPerfilActivo();
    return Boolean(
      (window.appState && window.appState.esAdmin) ||
      (perfil && String(perfil.rol || '').toLowerCase() === 'admin')
    );
  }

  function escaparHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function resumirDispositivo() {
    const ua = navigator.userAgent || '';
    let so = 'Equipo';
    if (/windows/i.test(ua)) so = 'Windows';
    else if (/macintosh|mac os x/i.test(ua)) so = 'Mac';
    else if (/android/i.test(ua)) so = 'Android';
    else if (/iphone|ipad|ipod/i.test(ua)) so = 'iOS';
    else if (/linux/i.test(ua)) so = 'Linux';

    let nav = 'Navegador';
    if (/edg/i.test(ua)) nav = 'Edge';
    else if (/opr|opera/i.test(ua)) nav = 'Opera';
    else if (/chrome|crios/i.test(ua)) nav = 'Chrome';
    else if (/firefox|fxios/i.test(ua)) nav = 'Firefox';
    else if (/safari/i.test(ua)) nav = 'Safari';

    return `${nav} · ${so}`;
  }

  function obtenerDispositivoIdPersistente() {
    const claveDisp = 'zzasesor_dispositivo_id_v1';
    try {
      let idDisp = localStorage.getItem(claveDisp);
      if (!idDisp) {
        idDisp = 'dev_' + Math.random().toString(36).slice(2, 10) + '_' + Date.now().toString(36);
        localStorage.setItem(claveDisp, idDisp);
      }
      return idDisp;
    } catch (_) {
      return 'dev_fallback';
    }
  }

  async function obtenerIpPublicaLigera() {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      const resp = await fetch('https://api.ipify.org?format=json', { signal: ctrl.signal });
      clearTimeout(timer);
      if (!resp.ok) return null;
      const data = await resp.json();
      return data && data.ip ? String(data.ip).trim() : null;
    } catch (_) {
      return null;
    }
  }

  function hoyIsoLocal() {
    const hoy = new Date();
    const yyyy = hoy.getFullYear();
    const mm = String(hoy.getMonth() + 1).padStart(2, '0');
    const dd = String(hoy.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function formatearFechaCorta(fechaStr) {
    if (!fechaStr) return '';
    const solo = String(fechaStr).substring(0, 10);
    const partes = solo.split('-');
    if (partes.length !== 3) return solo;
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }

  function mostrarModalAvisoUsuario(aviso, perfilId) {
    if (!aviso || !aviso.aviso_texto || modalAvisoAbierto) return;
    modalAvisoAbierto = true;

    const existente = document.getElementById('zzasesorModalAvisoAdmin');
    if (existente) existente.remove();

    const vecesObjetivo = parseInt(aviso.veces_objetivo, 10) || 2;
    const vecesVistasPrevias = parseInt(aviso.veces_vistas, 10) || 0;
    const lecturaActual = Math.min(vecesObjetivo, vecesVistasPrevias + 1);
    const fechaTxt = aviso.fecha_aviso ? formatearFechaHora(aviso.fecha_aviso) : '';

    const backdrop = document.createElement('div');
    backdrop.id = 'zzasesorModalAvisoAdmin';
    backdrop.style.cssText = [
      'position: fixed;',
      'inset: 0;',
      'z-index: 99999;',
      'background: rgba(2, 6, 23, 0.78);',
      'backdrop-filter: blur(3px);',
      'display: flex;',
      'align-items: center;',
      'justify-content: center;',
      'padding: 16px;'
    ].join('');

    backdrop.innerHTML = `
      <div role="dialog" aria-modal="true" aria-labelledby="zzasesorModalAvisoTitulo" style="width: 100%; max-width: 440px; background: var(--card-dark, #111827); color: var(--text-main, #f9fafb); border: 1px solid rgba(59, 130, 246, 0.45); border-radius: 12px; padding: 20px; box-shadow: 0 20px 45px rgba(0, 0, 0, 0.55);">
        <div style="display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 10px;">
          <h3 id="zzasesorModalAvisoTitulo" style="margin: 0; font-size: 1.05rem; display: flex; align-items: center; gap: 8px; color: #93c5fd;">
            <i class="bi bi-megaphone-fill" aria-hidden="true"></i>
            <span>Aviso importante</span>
          </h3>
          <span style="font-size: 0.72rem; padding: 2px 8px; border-radius: 999px; background: rgba(59, 130, 246, 0.16); color: #93c5fd; font-weight: 600;">
            Aviso ${lecturaActual} de ${vecesObjetivo}
          </span>
        </div>

        <div style="background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 8px; padding: 12px 14px; font-size: 0.9rem; line-height: 1.45; white-space: pre-wrap; word-break: break-word;">
          ${escaparHtml(aviso.aviso_texto)}
        </div>

        <div style="display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 16px; flex-wrap: wrap;">
          <span style="font-size: 0.72rem; color: var(--text-muted, #9ca3af);">
            ${fechaTxt ? `Enviado: ${escaparHtml(fechaTxt)}` : 'Confirmación de lectura'}
          </span>
          <button type="button" id="btnAceptarAvisoUsuario" class="btn btn-primary" style="padding: 8px 18px; font-size: 0.85rem; font-weight: 600; border-radius: 7px; cursor: pointer;">
            Aceptar
          </button>
        </div>
      </div>
    `;

    document.body.appendChild(backdrop);

    const btnAceptar = document.getElementById('btnAceptarAvisoUsuario');
    btnAceptar?.addEventListener('click', async () => {
      btnAceptar.disabled = true;
      btnAceptar.textContent = 'Guardando...';
      try {
        if (typeof db !== 'undefined' && perfilId) {
          await db.rpc('zzasesor_marcar_aviso_aceptado', {
            p_perfil_id: perfilId
          });
        }
      } catch (_) {}

      backdrop.remove();
      modalAvisoAbierto = false;

      if (esAdminActivo() && document.getElementById('usuariosAdminRoot')) {
        cargarModuloUsuariosAdmin(false);
      }
    });
  }

  async function comprobarYMostrarAvisoUsuario(forzar = false) {
    const perfil = obtenerPerfilActivo();
    if (!perfil || !perfil.id || typeof db === 'undefined') return;

    if (!forzar && ultimaComprobacionAvisoPerfilId === String(perfil.id)) {
      return;
    }
    ultimaComprobacionAvisoPerfilId = String(perfil.id);

    try {
      const { data, error } = await db.rpc('zzasesor_obtener_aviso_usuario', {
        p_perfil_id: perfil.id
      });

      if (error || !Array.isArray(data) || data.length === 0) return;

      const aviso = data[0];
      if (!aviso || !String(aviso.aviso_texto || '').trim()) return;

      if (aviso.fecha_inicio) {
        const inicioSolo = String(aviso.fecha_inicio).substring(0, 10);
        if (inicioSolo > hoyIsoLocal()) return;
      }

      mostrarModalAvisoUsuario(aviso, perfil.id);
    } catch (_) {}
  }

  async function registrarConexionPerfilActual(forzarActualizacion = false) {
    const perfil = obtenerPerfilActivo();
    if (!perfil || !perfil.id || typeof db === 'undefined') return;

    const claveUltimoEnvio = `zzasesor_last_ping_${perfil.id}`;
    const ahoraMs = Date.now();
    const ultimoEnvioMs = parseInt(localStorage.getItem(claveUltimoEnvio) || '0', 10) || 0;

    if (!forzarActualizacion && (ahoraMs - ultimoEnvioMs) < (30 * 1000)) {
      return;
    }

    localStorage.setItem(claveUltimoEnvio, String(ahoraMs));

    const ip = await obtenerIpPublicaLigera();
    const dispositivo = resumirDispositivo();
    const dispositivoId = obtenerDispositivoIdPersistente();

    try {
      await db.rpc('zzasesor_registrar_conexion', {
        p_perfil_id: perfil.id,
        p_ip: ip,
        p_dispositivo: dispositivo,
        p_dispositivo_id: dispositivoId,
        p_incrementar_sesion: true
      });
    } catch (_) {}
  }

  function calcularDiasRestantes(fechaFinStr) {
    if (!fechaFinStr) return null;
    const soloFecha = String(fechaFinStr).substring(0, 10);
    const partes = soloFecha.split('-');
    if (partes.length !== 3) return null;

    const finUTC = Date.UTC(parseInt(partes[0], 10), parseInt(partes[1], 10) - 1, parseInt(partes[2], 10));
    const hoy = new Date();
    const hoyUTC = Date.UTC(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());
    return Math.round((finUTC - hoyUTC) / 86400000);
  }

  function textoContadorPlano(dias) {
    if (dias === null || dias === undefined || Number.isNaN(dias)) return 'Sin fecha';
    if (dias > 0) return `Quedan ${dias} días`;
    if (dias === 0) return 'Vence hoy';
    return `Pasado hace ${Math.abs(dias)} días`;
  }

  function formatearBadgeDias(dias) {
    const texto = textoContadorPlano(dias);
    if (dias === null || dias === undefined || Number.isNaN(dias)) {
      return `<span style="color: var(--text-muted); font-size: 0.78rem;">${escaparHtml(texto)}</span>`;
    }
    if (dias > 5) {
      return `<span style="padding: 2px 7px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; background: rgba(34, 197, 94, 0.15); color: #4ade80;">${escaparHtml(texto)}</span>`;
    }
    if (dias >= 1) {
      return `<span style="padding: 2px 7px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; background: rgba(245, 158, 11, 0.18); color: #fbbf24;">${escaparHtml(texto)}</span>`;
    }
    if (dias === 0) {
      return `<span style="padding: 2px 7px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; background: rgba(245, 158, 11, 0.22); color: #f59e0b;">${escaparHtml(texto)}</span>`;
    }
    return `<span style="padding: 2px 7px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; background: rgba(239, 68, 68, 0.18); color: #f87171;">${escaparHtml(texto)}</span>`;
  }

  function formatearFechaHora(fechaIso) {
    if (!fechaIso) return '—';
    const d = new Date(fechaIso);
    if (Number.isNaN(d.getTime())) return String(fechaIso);
    return d.toLocaleString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  function colocarBotonEnSegundaPosicion(navContenedor, btn) {
    if (!navContenedor || !btn) return;
    const hijos = Array.from(navContenedor.children);
    if (hijos.length >= 1) {
      navContenedor.insertBefore(btn, hijos[1] || null);
    } else {
      navContenedor.appendChild(btn);
    }
  }

  function asegurarContenedorPestanaUsuarios() {
    if (!esAdminActivo()) return null;

    let seccion = document.getElementById('tab-usuarios');
    const main = document.querySelector('main') || document.body;

    if (!seccion && main) {
      seccion = document.createElement('section');
      seccion.id = 'tab-usuarios';
      seccion.className = 'tab-content';
      seccion.style.display = 'none';
      main.appendChild(seccion);
    }

    const navContenedor =
      document.querySelector('nav') ||
      document.querySelector('.tabs') ||
      document.querySelector('.nav-tabs') ||
      document.querySelector('.bottom-nav');

    if (navContenedor) {
      let btn = document.getElementById('btnTabUsuariosAdmin');
      if (!btn) {
        btn = document.createElement('button');
        btn.id = 'btnTabUsuariosAdmin';
        btn.type = 'button';
        btn.className = 'btn';
        btn.style.cssText = 'padding: 6px 12px; font-size: 0.82rem; background: rgba(255,255,255,0.06); color: var(--text-main); border: 1px solid var(--border-color); border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px;';
        btn.innerHTML = `<i class="bi bi-people-fill" aria-hidden="true"></i><span>Usuarios</span>`;
        btn.addEventListener('click', () => {
          document.querySelectorAll('.tab-content').forEach(el => {
            el.classList.remove('active');
            el.style.display = 'none';
          });
          const target = document.getElementById('tab-usuarios');
          if (target) {
            target.classList.add('active');
            target.style.display = 'block';
          }
          cargarModuloUsuariosAdmin();
        });
      } else if (!btn.querySelector('.bi-people-fill')) {
        btn.innerHTML = `<i class="bi bi-people-fill" aria-hidden="true"></i><span>Usuarios</span>`;
      }
      colocarBotonEnSegundaPosicion(navContenedor, btn);
    }

    if (seccion && !document.getElementById('usuariosAdminRoot')) {
      seccion.innerHTML = `
        <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; background: var(--card-dark, #111827); padding: 10px 14px; border-radius: 8px; border: 1px solid var(--border-color, #374151);">
          <div>
            <h2 style="margin: 0; font-size: 1.05rem;">Gestión de Usuarios (Admin - V8)</h2>
            <span style="font-size: 0.76rem; color: var(--text-muted);">Estado, métricas de apuestas, suscripción, avisos programados y conexiones</span>
          </div>
          <div style="display: flex; gap: 8px; flex-wrap: wrap;">
            <button type="button" id="btnExportarUsuariosExcel" class="btn btn-success" style="padding: 6px 12px; font-size: 0.8rem;">
              <i class="bi bi-file-earmark-excel"></i> Exportar Excel
            </button>
            <button type="button" id="btnRefrescarUsuariosAdmin" class="btn btn-primary" style="padding: 6px 12px; font-size: 0.8rem;">
              <i class="bi bi-arrow-clockwise"></i> Actualizar
            </button>
          </div>
        </div>

        <div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin-bottom: 14px; background: rgba(255,255,255,0.03); padding: 10px 12px; border-radius: 8px; border: 1px solid var(--border-color, #374151);">
          <input type="text" id="filtroUsuarioTexto" placeholder="Buscar por email, nombre, IP, aviso o notas..." style="flex: 1; min-width: 210px; padding: 6px 10px; border-radius: 6px; background: var(--bg-dark, #0b1120); color: var(--text-main, #f9fafb); border: 1px solid var(--border-color, #374151); font-size: 0.8rem;" />

          <select id="filtroUsuarioEstado" style="padding: 6px 10px; border-radius: 6px; background: var(--bg-dark, #0b1120); color: var(--text-main, #f9fafb); border: 1px solid var(--border-color, #374151); font-size: 0.8rem;">
            <option value="TODOS">Estado: Todos</option>
            <option value="TRUE">Estado: True (Activo)</option>
            <option value="FALSE">Estado: False (Inactivo)</option>
          </select>

          <select id="filtroUsuarioAlerta" style="padding: 6px 10px; border-radius: 6px; background: var(--bg-dark, #0b1120); color: var(--text-main, #f9fafb); border: 1px solid var(--border-color, #374151); font-size: 0.8rem;">
            <option value="TODOS">Alertas: Todas</option>
            <option value="VENCIDOS_O_CERCA">Vencidos o <= 5 días</option>
            <option value="SIMULTANEAS">Conexiones simultáneas (> 1)</option>
            <option value="CON_AVISO_TEXTO">Con aviso de texto</option>
          </select>

          <button type="button" id="btnLimpiarFiltrosUsuarios" class="btn" style="padding: 6px 10px; font-size: 0.78rem; background: var(--border-color, #374151); color: #fff; border-radius: 6px; cursor: pointer;">
            Limpiar filtros
          </button>
        </div>

        <div id="usuariosAdminRoot" class="card" style="overflow-x: auto; padding: 12px; border-radius: 8px; border: 1px solid var(--border-color, #374151);">
          Cargando usuarios...
        </div>
      `;

      document.getElementById('btnExportarUsuariosExcel')?.addEventListener('click', () => exportarUsuariosExcel());
      document.getElementById('btnRefrescarUsuariosAdmin')?.addEventListener('click', () => cargarModuloUsuariosAdmin(true));
      document.getElementById('filtroUsuarioTexto')?.addEventListener('input', e => {
        estadoUsuariosAdmin.filtros.texto = e.target.value.trim().toLowerCase();
        renderizarTablaUsuarios();
      });
      document.getElementById('filtroUsuarioEstado')?.addEventListener('change', e => {
        estadoUsuariosAdmin.filtros.estado = e.target.value;
        renderizarTablaUsuarios();
      });
      document.getElementById('filtroUsuarioAlerta')?.addEventListener('change', e => {
        estadoUsuariosAdmin.filtros.alerta = e.target.value;
        renderizarTablaUsuarios();
      });
      document.getElementById('btnLimpiarFiltrosUsuarios')?.addEventListener('click', () => {
        estadoUsuariosAdmin.filtros = { texto: '', estado: 'TODOS', alerta: 'TODOS' };
        const t = document.getElementById('filtroUsuarioTexto');
        const e = document.getElementById('filtroUsuarioEstado');
        const al = document.getElementById('filtroUsuarioAlerta');
        if (t) t.value = '';
        if (e) e.value = 'TODOS';
        if (al) al.value = 'TODOS';
        renderizarTablaUsuarios();
      });
    }

    return document.getElementById('usuariosAdminRoot');
  }

  async function obtenerMetricasApuestasPorUsuario() {
    const mapa = {};
    if (typeof db === 'undefined') return mapa;

    try {
      const [resAp, resCasas] = await Promise.all([
        db.from('zzasesor_apuestas').select('perfil_id, casa_id, beneficio, cantidad'),
        db.from('zzasesor_casas_apuestas').select('id, nombre')
      ]);

      const casasPropuesta = new Set();
      if (!resCasas.error && Array.isArray(resCasas.data)) {
        resCasas.data.forEach(c => {
          if (String(c.nombre || '').trim().toLowerCase() === 'propuesta') {
            casasPropuesta.add(String(c.id));
          }
        });
      }

      if (!resAp.error && Array.isArray(resAp.data)) {
        resAp.data.forEach(ap => {
          if (!ap.perfil_id) return;
          if (ap.casa_id != null && casasPropuesta.has(String(ap.casa_id))) return;

          const pid = String(ap.perfil_id);
          if (!mapa[pid]) {
            mapa[pid] = { beneficio: 0, volumen: 0, apuestas: 0 };
          }
          mapa[pid].beneficio += parseFloat(ap.beneficio) || 0;
          mapa[pid].volumen += parseFloat(ap.cantidad) || 0;
          mapa[pid].apuestas += 1;
        });
      }
    } catch (_) {}

    return mapa;
  }

  async function cargarHistorialConexionesUsuario(usuarioId) {
    const perfilAdmin = obtenerPerfilActivo();
    if (!perfilAdmin || !perfilAdmin.id || typeof db === 'undefined') return [];

    const { data, error } = await db.rpc('zzasesor_admin_listar_historial_conexiones', {
      p_admin_id: perfilAdmin.id,
      p_usuario_id: usuarioId,
      p_limite: 20
    });

    if (error || !Array.isArray(data)) return [];
    estadoUsuariosAdmin.historialPorPerfil[String(usuarioId)] = data;
    return data;
  }

  function filtrarUsuarios() {
    const { texto, estado, alerta } = estadoUsuariosAdmin.filtros;

    return (estadoUsuariosAdmin.usuarios || []).filter(u => {
      const autorizadoBool = Boolean(u.autorizado);
      const sesionesNum = parseInt(u.sesiones_activas, 10) || 0;
      const dias = calcularDiasRestantes(u.fecha_fin_acceso);
      const tieneAvisoTexto = Boolean(String(u.aviso_texto_admin || '').trim());

      if (estado === 'TRUE' && !autorizadoBool) return false;
      if (estado === 'FALSE' && autorizadoBool) return false;

      if (alerta === 'SIMULTANEAS' && sesionesNum <= 1) return false;
      if (alerta === 'VENCIDOS_O_CERCA') {
        if (dias === null || dias > 5) return false;
      }
      if (alerta === 'CON_AVISO_TEXTO' && !tieneAvisoTexto) return false;

      if (texto) {
        const bolsa = [
          u.email,
          u.nombre,
          u.rol,
          u.ultima_ip,
          u.ultimo_dispositivo,
          u.aviso_texto_admin,
          u.notas_admin
        ]
          .join(' ')
          .toLowerCase();
        if (!bolsa.includes(texto)) return false;
      }

      return true;
    });
  }

  function sumarDiasAFechaStr(fechaStr, diasASumar) {
    const base = fechaStr
      ? new Date(`${String(fechaStr).substring(0, 10)}T00:00:00`)
      : new Date();
    const fechaBase = Number.isNaN(base.getTime()) ? new Date() : base;
    fechaBase.setDate(fechaBase.getDate() + diasASumar);
    const yyyy = fechaBase.getFullYear();
    const mm = String(fechaBase.getMonth() + 1).padStart(2, '0');
    const dd = String(fechaBase.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  function actualizarContadorVisualFila(usuarioId, fechaStr) {
    const root = document.getElementById('usuariosAdminRoot');
    if (!root) return;
    const celda = root.querySelector(`.usr-contador-celda[data-id="${usuarioId}"]`);
    if (!celda) return;
    const dias = calcularDiasRestantes(fechaStr);
    celda.innerHTML = formatearBadgeDias(dias);
  }

  function exportarUsuariosExcel() {
    const lista = filtrarUsuarios();
    if (!lista.length) {
      alert('No hay usuarios para exportar con los filtros actuales.');
      return;
    }

    const filas = lista.map(u => {
      const uid = String(u.id);
      const m = estadoUsuariosAdmin.metricasPorPerfil[uid] || { beneficio: 0, volumen: 0, apuestas: 0 };
      const dias = calcularDiasRestantes(u.fecha_fin_acceso);
      const vecesObj = parseInt(u.aviso_veces_objetivo, 10) || 0;
      const vecesVis = parseInt(u.aviso_veces_vistas, 10) || 0;
      return `
        <tr>
          <td>${escaparHtml(u.email || '')}</td>
          <td>${escaparHtml(u.nombre || '')}</td>
          <td>${escaparHtml(u.rol || 'usuario')}</td>
          <td>${Boolean(u.autorizado) ? 'True' : 'False'}</td>
          <td>${m.beneficio.toFixed(2)}</td>
          <td>${m.volumen.toFixed(2)}</td>
          <td>${m.apuestas}</td>
          <td>${escaparHtml(u.fecha_fin_acceso ? String(u.fecha_fin_acceso).substring(0, 10) : '')}</td>
          <td>${escaparHtml(textoContadorPlano(dias))}</td>
          <td>${escaparHtml(u.aviso_texto_admin || '')}</td>
          <td>${escaparHtml(u.aviso_fecha_inicio ? String(u.aviso_fecha_inicio).substring(0, 10) : '')}</td>
          <td>${vecesObj > 0 ? `${vecesVis}/${vecesObj}` : '—'}</td>
          <td>${escaparHtml(formatearFechaHora(u.ultima_conexion))}</td>
          <td>${escaparHtml(u.ultima_ip || '')}</td>
          <td>${escaparHtml(u.ultimo_dispositivo || '')}</td>
          <td>${parseInt(u.sesiones_activas, 10) || 0}</td>
          <td>${escaparHtml(u.notas_admin || '')}</td>
        </tr>
      `;
    }).join('');

    const htmlExcel = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="UTF-8">
      </head>
      <body>
        <table border="1">
          <thead>
            <tr>
              <th>Email</th>
              <th>Nombre</th>
              <th>Rol</th>
              <th>Estado</th>
              <th>Beneficio (€)</th>
              <th>Volumen (€)</th>
              <th>Apuestas</th>
              <th>Fecha fin</th>
              <th>Contador</th>
              <th>Aviso texto admin</th>
              <th>Fecha inicio aviso</th>
              <th>Lecturas aviso</th>
              <th>Última conexión</th>
              <th>Última IP</th>
              <th>Dispositivo</th>
              <th>Sesiones activas</th>
              <th>Notas admin</th>
            </tr>
          </thead>
          <tbody>${filas}</tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff', htmlExcel], {
      type: 'application/vnd.ms-excel;charset=utf-8;'
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const hoy = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `usuarios_zzasesor_${hoy}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function construirHtmlHistorial(usuarioId, registros, ultimaConexionGlobal) {
    if (!Array.isArray(registros) || registros.length === 0) {
      const fallbackTxt = ultimaConexionGlobal
        ? `Última conexión conocida: ${escaparHtml(formatearFechaHora(ultimaConexionGlobal))} (sin historial previo)`
        : 'Sin historial de conexiones registrado.';
      return `<div style="font-size: 0.72rem; color: var(--text-muted);">${fallbackTxt}</div>`;
    }

    const vistasUnicas = new Set();
    const registrosUnicos = [];

    for (const r of registros) {
      const claveUnica = `${String(r.dispositivo || '—').trim().toLowerCase()}|${String(r.ip || '—').trim().toLowerCase()}`;
      if (!vistasUnicas.has(claveUnica)) {
        vistasUnicas.add(claveUnica);
        registrosUnicos.push(r);
      }
    }

    const items = registrosUnicos.map((r, idx) => {
      const esUltima = idx === 0;
      return `
        <div style="padding: 4px 6px; border-bottom: 1px dashed rgba(255,255,255,0.08); font-size: 0.71rem; display: flex; flex-direction: column; gap: 1px;">
          <div style="display: flex; justify-content: space-between; align-items: center; gap: 6px;">
            <strong style="color: ${esUltima ? '#4ade80' : 'var(--text-main)'};">${escaparHtml(formatearFechaHora(r.conectado_en))}</strong>
            ${esUltima ? '<span style="font-size: 0.66rem; padding: 1px 5px; border-radius: 4px; background: rgba(34,197,94,0.16); color: #4ade80;">Última</span>' : ''}
          </div>
          <span style="color: var(--text-muted);">IP: ${escaparHtml(r.ip || '—')} · ${escaparHtml(r.dispositivo || '—')}</span>
        </div>
      `;
    }).join('');

    return `<div style="max-height: 155px; overflow-y: auto; background: rgba(0,0,0,0.22); border: 1px solid var(--border-color, #374151); border-radius: 6px; margin-top: 5px;">${items}</div>`;
  }

  function renderizarTablaUsuarios() {
    const root = document.getElementById('usuariosAdminRoot');
    if (!root) return;

    const lista = filtrarUsuarios();
    if (lista.length === 0) {
      root.innerHTML = `<div style="padding: 16px; color: var(--text-muted); font-size: 0.85rem;">No hay usuarios que coincidan con los filtros actuales.</div>`;
      return;
    }

    const hoyStr = hoyIsoLocal();

    const filasHtml = lista.map(u => {
      const uid = String(u.id);
      const m = estadoUsuariosAdmin.metricasPorPerfil[uid] || { beneficio: 0, volumen: 0, apuestas: 0 };
      const autorizadoBool = Boolean(u.autorizado);
      const sesionesNum = parseInt(u.sesiones_activas, 10) || 0;
      const dias = calcularDiasRestantes(u.fecha_fin_acceso);
      const fechaValor = u.fecha_fin_acceso ? String(u.fecha_fin_acceso).substring(0, 10) : '';
      const avisoTexto = u.aviso_texto_admin || '';
      const fechaInicioAviso = u.aviso_fecha_inicio ? String(u.aviso_fecha_inicio).substring(0, 10) : '';
      const vecesObjetivoNum = parseInt(u.aviso_veces_objetivo, 10) || 2;
      const vecesVistasNum = parseInt(u.aviso_veces_vistas, 10) || 0;

      const colorBen = m.beneficio > 0 ? '#4ade80' : (m.beneficio < 0 ? '#f87171' : 'var(--text-main)');
      const badgeSesiones = sesionesNum > 1
        ? `<span style="padding: 2px 7px; border-radius: 999px; font-size: 0.74rem; font-weight: 600; background: rgba(239, 68, 68, 0.2); color: #f87171;">${sesionesNum} simultáneas</span>`
        : `<span style="font-size: 0.76rem; color: var(--text-muted);">${sesionesNum} activa</span>`;

      let estadoAvisoTxt = 'Sin aviso activo';
      if (avisoTexto) {
        if (fechaInicioAviso && fechaInicioAviso > hoyStr) {
          estadoAvisoTxt = `Programado desde ${escaparHtml(formatearFechaCorta(fechaInicioAviso))} · ${vecesVistasNum}/${vecesObjetivoNum}`;
        } else {
          estadoAvisoTxt = `Visto ${vecesVistasNum}/${vecesObjetivoNum}${fechaInicioAviso ? ` · Desde ${escaparHtml(formatearFechaCorta(fechaInicioAviso))}` : ''}`;
        }
      }

      return `
        <tr data-user-id="${escaparHtml(uid)}" style="border-bottom: 1px solid rgba(255,255,255,0.06); vertical-align: top;">
          <td style="padding: 8px; white-space: nowrap;">
            <strong style="display: block; font-size: 0.82rem;">${escaparHtml(u.email || u.nombre || uid.slice(0, 8))}</strong>
            <span style="font-size: 0.73rem; color: var(--text-muted);">${escaparHtml(u.nombre || '—')} · ${escaparHtml(u.rol || 'usuario')}</span>
          </td>

          <td style="padding: 8px; white-space: nowrap;">
            <select class="usr-estado-select" data-id="${escaparHtml(uid)}" style="padding: 4px 8px; border-radius: 5px; background: var(--bg-dark, #0b1120); color: ${autorizadoBool ? '#4ade80' : '#f87171'}; border: 1px solid var(--border-color, #374151); font-size: 0.78rem; font-weight: 600;">
              <option value="true" ${autorizadoBool ? 'selected' : ''}>True</option>
              <option value="false" ${!autorizadoBool ? 'selected' : ''}>False</option>
            </select>
          </td>

          <td style="padding: 8px; white-space: nowrap; font-weight: 600; color: ${colorBen};">${m.beneficio.toFixed(0)} €</td>
          <td style="padding: 8px; white-space: nowrap;">${m.volumen.toFixed(0)} €</td>
          <td style="padding: 8px; white-space: nowrap;">${m.apuestas}</td>

          <td style="padding: 8px; white-space: nowrap;">
            <input type="date" class="usr-fecha-fin" data-id="${escaparHtml(uid)}" value="${escaparHtml(fechaValor)}" style="padding: 4px 6px; border-radius: 5px; background: var(--bg-dark, #0b1120); color: var(--text-main, #f9fafb); border: 1px solid var(--border-color, #374151); font-size: 0.76rem;" />
            <button type="button" class="btn usr-sumar-dias" data-id="${escaparHtml(uid)}" data-dias="15" title="Sumar 15 días a la fecha" style="padding: 3px 6px; font-size: 0.72rem; border-radius: 4px; background: rgba(59,130,246,0.18); color: #93c5fd; border: 1px solid rgba(59,130,246,0.35); cursor: pointer; margin-left: 4px;">+15d</button>
            <button type="button" class="btn usr-sumar-dias" data-id="${escaparHtml(uid)}" data-dias="30" title="Sumar 30 días a la fecha" style="padding: 3px 6px; font-size: 0.72rem; border-radius: 4px; background: rgba(59,130,246,0.18); color: #93c5fd; border: 1px solid rgba(59,130,246,0.35); cursor: pointer; margin-left: 2px;">+30d</button>
          </td>

          <td class="usr-contador-celda" data-id="${escaparHtml(uid)}" style="padding: 8px; white-space: nowrap;">${formatearBadgeDias(dias)}</td>

          <td style="padding: 8px; min-width: 245px;">
            <input type="text" class="usr-aviso-texto" data-id="${escaparHtml(uid)}" value="${escaparHtml(avisoTexto)}" placeholder="Escribir aviso de texto..." style="width: 100%; padding: 4px 7px; border-radius: 5px; background: var(--bg-dark, #0b1120); color: var(--text-main, #f9fafb); border: 1px solid var(--border-color, #374151); font-size: 0.76rem;" />
            <div style="display: flex; gap: 6px; align-items: center; margin-top: 5px; flex-wrap: wrap;">
              <label style="font-size: 0.69rem; color: var(--text-muted); display: inline-flex; align-items: center; gap: 4px;">
                <span>Desde:</span>
                <input type="date" class="usr-aviso-fecha-inicio" data-id="${escaparHtml(uid)}" value="${escaparHtml(fechaInicioAviso)}" title="Fecha desde la que se activa (vacío = desde ya)" style="padding: 2px 5px; border-radius: 5px; background: var(--bg-dark, #0b1120); color: var(--text-main, #f9fafb); border: 1px solid var(--border-color, #374151); font-size: 0.72rem;" />
              </label>
              <select class="usr-aviso-veces" data-id="${escaparHtml(uid)}" title="Veces que se mostrará al conectarse" style="padding: 3px 5px; border-radius: 5px; background: var(--bg-dark, #0b1120); color: var(--text-main, #f9fafb); border: 1px solid var(--border-color, #374151); font-size: 0.73rem;">
                <option value="1" ${vecesObjetivoNum === 1 ? 'selected' : ''}>1 vez</option>
                <option value="2" ${vecesObjetivoNum === 2 ? 'selected' : ''}>2 veces</option>
                <option value="3" ${vecesObjetivoNum === 3 ? 'selected' : ''}>3 veces</option>
                <option value="4" ${vecesObjetivoNum === 4 ? 'selected' : ''}>4 veces</option>
                <option value="5" ${vecesObjetivoNum === 5 ? 'selected' : ''}>5 veces</option>
              </select>
            </div>
            <div style="display: flex; justify-content: space-between; align-items: center; margin-top: 4px; font-size: 0.69rem; color: var(--text-muted);">
              <span>${estadoAvisoTxt}</span>
              ${avisoTexto ? `<button type="button" class="usr-limpiar-aviso" data-id="${escaparHtml(uid)}" style="background: none; border: none; color: #f87171; cursor: pointer; font-size: 0.69rem; padding: 0;">Borrar</button>` : ''}
            </div>
          </td>

          <td style="padding: 8px; min-width: 185px;">
            <div style="font-size: 0.76rem; font-weight: 600;">Última: ${formatearFechaHora(u.ultima_conexion)}</div>
            <div style="font-size: 0.72rem; color: var(--text-muted);">IP: ${escaparHtml(u.ultima_ip || '—')} · ${escaparHtml(u.ultimo_dispositivo || '—')}</div>
            <div style="margin-top: 3px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap;">
              ${badgeSesiones}
              <button type="button" class="usr-toggle-historial" data-id="${escaparHtml(uid)}" data-ultima="${escaparHtml(u.ultima_conexion || '')}" style="background: rgba(255,255,255,0.06); color: var(--text-main); border: 1px solid var(--border-color, #374151); border-radius: 4px; padding: 1px 6px; font-size: 0.7rem; cursor: pointer;">
                ▸ Historial
              </button>
            </div>
            <div class="usr-historial-panel" data-id="${escaparHtml(uid)}" style="display: none;"></div>
          </td>

          <td style="padding: 8px; min-width: 145px;">
            <input type="text" class="usr-notas-input" data-id="${escaparHtml(uid)}" value="${escaparHtml(u.notas_admin || '')}" placeholder="Notas admin..." style="width: 100%; padding: 4px 7px; border-radius: 5px; background: var(--bg-dark, #0b1120); color: var(--text-main, #f9fafb); border: 1px solid var(--border-color, #374151); font-size: 0.76rem;" />
          </td>

          <td style="padding: 8px; white-space: nowrap;">
            <button type="button" class="btn btn-success usr-guardar-btn" data-id="${escaparHtml(uid)}" style="padding: 5px 10px; font-size: 0.76rem; border-radius: 5px; cursor: pointer;">
              Guardar
            </button>
          </td>
        </tr>
      `;
    }).join('');

    root.innerHTML = `
      <table style="width: 100%; border-collapse: collapse; font-size: 0.8rem;">
        <thead>
          <tr style="text-align: left; border-bottom: 1px solid var(--border-color, #374151); color: var(--text-muted, #9ca3af);">
            <th style="padding: 8px;">Usuario</th>
            <th style="padding: 8px;">Estado</th>
            <th style="padding: 8px;">Beneficio</th>
            <th style="padding: 8px;">Volumen</th>
            <th style="padding: 8px;">Apuestas</th>
            <th style="padding: 8px;">Fecha fin</th>
            <th style="padding: 8px;">Contador</th>
            <th style="padding: 8px;">Aviso texto</th>
            <th style="padding: 8px;">Conexiones</th>
            <th style="padding: 8px;">Notas</th>
            <th style="padding: 8px;">Acción</th>
          </tr>
        </thead>
        <tbody>${filasHtml}</tbody>
      </table>
    `;

    root.querySelectorAll('.usr-fecha-fin').forEach(inp => {
      inp.addEventListener('input', () => {
        actualizarContadorVisualFila(inp.dataset.id, inp.value);
      });
      inp.addEventListener('change', () => {
        actualizarContadorVisualFila(inp.dataset.id, inp.value);
      });
    });

    root.querySelectorAll('.usr-sumar-dias').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const diasSumar = parseInt(btn.dataset.dias, 10) || 15;
        const inputFecha = root.querySelector(`.usr-fecha-fin[data-id="${id}"]`);
        if (!inputFecha) return;

        const nuevaFecha = sumarDiasAFechaStr(inputFecha.value, diasSumar);
        inputFecha.value = nuevaFecha;
        actualizarContadorVisualFila(id, nuevaFecha);
      });
    });

    root.querySelectorAll('.usr-limpiar-aviso').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        const inpAviso = root.querySelector(`.usr-aviso-texto[data-id="${id}"]`);
        const inpFechaInicio = root.querySelector(`.usr-aviso-fecha-inicio[data-id="${id}"]`);
        if (inpAviso) inpAviso.value = '';
        if (inpFechaInicio) inpFechaInicio.value = '';
      });
    });

    root.querySelectorAll('.usr-toggle-historial').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        const ultima = btn.dataset.ultima || '';
        const panel = root.querySelector(`.usr-historial-panel[data-id="${id}"]`);
        if (!panel) return;

        const estaAbierto = panel.style.display === 'block';
        if (estaAbierto) {
          panel.style.display = 'none';
          btn.textContent = '▸ Historial';
          return;
        }

        panel.style.display = 'block';
        btn.textContent = '▾ Historial';
        panel.innerHTML = `<div style="font-size: 0.7rem; color: var(--text-muted); padding: 4px;">Cargando historial...</div>`;

        const registros = await cargarHistorialConexionesUsuario(id);
        panel.innerHTML = construirHtmlHistorial(id, registros, ultima);
      });
    });

    root.querySelectorAll('.usr-guardar-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.id;
        await guardarCambiosUsuarioAdmin(id);
      });
    });
  }

  async function guardarCambiosUsuarioAdmin(usuarioId) {
    const perfilAdmin = obtenerPerfilActivo();
    if (!perfilAdmin || !perfilAdmin.id || typeof db === 'undefined') return;

    const root = document.getElementById('usuariosAdminRoot');
    if (!root) return;

    const estadoSel = root.querySelector(`.usr-estado-select[data-id="${usuarioId}"]`);
    const fechaInp = root.querySelector(`.usr-fecha-fin[data-id="${usuarioId}"]`);
    const avisoInp = root.querySelector(`.usr-aviso-texto[data-id="${usuarioId}"]`);
    const fechaInicioInp = root.querySelector(`.usr-aviso-fecha-inicio[data-id="${usuarioId}"]`);
    const vecesSel = root.querySelector(`.usr-aviso-veces[data-id="${usuarioId}"]`);
    const notasInp = root.querySelector(`.usr-notas-input[data-id="${usuarioId}"]`);

    const autorizadoVal = estadoSel ? estadoSel.value === 'true' : true;
    const fechaFinVal = fechaInp && fechaInp.value ? fechaInp.value : null;
    const avisoTextoVal = avisoInp ? avisoInp.value : '';
    const fechaInicioVal = fechaInicioInp && fechaInicioInp.value ? fechaInicioInp.value : null;
    const vecesObjetivoVal = vecesSel ? (parseInt(vecesSel.value, 10) || 2) : 2;
    const notasVal = notasInp ? notasInp.value : '';

    const { error } = await db.rpc('zzasesor_admin_actualizar_usuario', {
      p_admin_id: perfilAdmin.id,
      p_usuario_id: usuarioId,
      p_autorizado: autorizadoVal,
      p_fecha_fin_acceso: fechaFinVal,
      p_aviso_texto_admin: avisoTextoVal,
      p_aviso_fecha_inicio: fechaInicioVal,
      p_aviso_veces_objetivo: vecesObjetivoVal,
      p_notas_admin: notasVal
    });

    if (error) {
      alert('Error al guardar cambios del usuario: ' + error.message);
      return;
    }

    if (String(usuarioId) === String(perfilAdmin.id) && avisoTextoVal.trim()) {
      ultimaComprobacionAvisoPerfilId = null;
      await comprobarYMostrarAvisoUsuario(true);
    }

    await cargarModuloUsuariosAdmin(false);
  }

  async function cargarModuloUsuariosAdmin(forzarPingConexion = false) {
    if (!esAdminActivo() || typeof db === 'undefined') return;
    await registrarConexionPerfilActual(forzarPingConexion);

    const root = asegurarContenedorPestanaUsuarios();
    if (!root) return;

    const perfilAdmin = obtenerPerfilActivo();
    const { data, error } = await db.rpc('zzasesor_admin_listar_usuarios', {
      p_admin_id: perfilAdmin.id
    });

    if (error) {
      root.innerHTML = `<div style="padding: 14px; color: #f87171;">Error cargando usuarios: ${escaparHtml(error.message)}</div>`;
      return;
    }

    estadoUsuariosAdmin.usuarios = Array.isArray(data) ? data : [];
    estadoUsuariosAdmin.metricasPorPerfil = await obtenerMetricasApuestasPorUsuario();
    renderizarTablaUsuarios();
  }

  window.cargarModuloUsuariosAdmin = cargarModuloUsuariosAdmin;
  window.registrarConexionPerfilActual = registrarConexionPerfilActual;
  window.comprobarYMostrarAvisoUsuario = comprobarYMostrarAvisoUsuario;

  document.addEventListener('DOMContentLoaded', () => {
    registrarConexionPerfilActual(false);
    comprobarYMostrarAvisoUsuario(false);
    setTimeout(() => {
      comprobarYMostrarAvisoUsuario(false);
    }, 800);

    if (esAdminActivo()) {
      setTimeout(() => {
        asegurarContenedorPestanaUsuarios();
        cargarModuloUsuariosAdmin(false);
      }, 400);
    }
  });
})();