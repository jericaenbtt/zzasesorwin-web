// ============================================================================
// nueva_apuesta_texto.js - Modal y alta de apuesta desde texto para rol usuario
// ============================================================================

(function () {
  function obtenerPerfilActivo() {
    if (window.appState?.perfil?.id) return window.appState.perfil;
    try {
      const raw = localStorage.getItem('zzasesor_sesion_activa');
      if (raw) {
        const p = JSON.parse(raw);
        if (p?.id) return p;
      }
    } catch (_) {}
    return null;
  }

  function esRolAdmin() {
    return Boolean(window.appState?.esAdmin || obtenerPerfilActivo()?.rol === 'admin');
  }

  function escaparHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function convertirFechaTextoABD(fechaTxt) {
    const limpio = String(fechaTxt || '').trim();
    if (!limpio) return null;

    const matchConAno = limpio.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})(?:\s+(\d{1,2}):(\d{2}))?$/);
    if (matchConAno) {
      const dia = matchConAno[1].padStart(2, '0');
      const mes = matchConAno[2].padStart(2, '0');
      const anoRaw = matchConAno[3];
      const ano = anoRaw.length === 2 ? `20${anoRaw}` : anoRaw;
      const hh = (matchConAno[4] || '00').padStart(2, '0');
      const mm = (matchConAno[5] || '00').padStart(2, '0');
      return {
        fechaISO: `${ano}-${mes}-${dia}T${hh}:${mm}:00`,
        anoNum: parseInt(ano, 10)
      };
    }

    const matchSinAno = limpio.match(/^(\d{1,2})\/(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$/);
    if (matchSinAno) {
      const anoActual = new Date().getFullYear();
      const dia = matchSinAno[1].padStart(2, '0');
      const mes = matchSinAno[2].padStart(2, '0');
      const hh = (matchSinAno[3] || '00').padStart(2, '0');
      const mm = (matchSinAno[4] || '00').padStart(2, '0');
      return {
        fechaISO: `${anoActual}-${mes}-${dia}T${hh}:${mm}:00`,
        anoNum: anoActual
      };
    }

    return {
      fechaISO: limpio,
      anoNum: new Date().getFullYear()
    };
  }

  function asegurarModalNuevaApuestaTexto() {
    if (document.getElementById('modalNuevaApuestaTexto')) return;

    const modal = document.createElement('div');
    modal.id = 'modalNuevaApuestaTexto';
    modal.style.cssText = [
      'display: none;',
      'position: fixed;',
      'inset: 0;',
      'background: rgba(2, 6, 23, 0.78);',
      'z-index: 10000;',
      'align-items: center;',
      'justify-content: center;',
      'padding: 16px;',
      'overflow-y: auto;'
    ].join(' ');

    modal.innerHTML = `
      <div style="width: 100%; max-width: 560px; background: #0f172a; color: #f8fafc; border: 1px solid #334155; border-radius: 12px; padding: 18px; box-shadow: 0 20px 45px rgba(0,0,0,0.5);">
        <div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px;">
          <h3 style="margin: 0; font-size: 1.05rem; color: #38bdf8;">Registrar apuesta manualmente</h3>
          <button type="button" onclick="cerrarModalNuevaApuestaTexto()" style="background: #1e293b; color: #f8fafc; border: 1px solid #475569; border-radius: 8px; width: 34px; height: 34px; cursor: pointer; font-size: 1rem;">✕</button>
        </div>

        <label for="txtPegadoNuevaApuesta" style="display: block; font-size: 0.82rem; color: #cbd5e1; margin-bottom: 6px;">
          Pega aquí el texto de la apuesta (los campos no detectados quedarán en blanco para editarlos):
        </label>
        <textarea id="txtPegadoNuevaApuesta" rows="5" placeholder="Ejemplo:&#10;Voleibol&#10;Anduva-Guimaraes&#10;Liga portuguesa&#10;21/12/2026&#10;H1(-2,5)&#10;2.5"
          style="width: 100%; box-sizing: border-box; background: #ffffff; color: #0f172a; border: 1px solid #94a3b8; border-radius: 8px; padding: 10px; font-size: 0.88rem; resize: vertical; margin-bottom: 10px;"></textarea>

        <div style="display: flex; gap: 8px; margin-bottom: 14px;">
          <button type="button" class="btn btn-primary" onclick="procesarTextoEnModalNuevaApuesta()" style="font-weight: 600;">
            Extraer campos del texto
          </button>
          <button type="button" class="btn btn-secondary" onclick="limpiarFormularioNuevaApuestaTexto()">
            Limpiar
          </button>
        </div>

        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 14px;">
          <div>
            <label style="display: block; font-size: 0.78rem; color: #cbd5e1; margin-bottom: 4px;">Casa</label>
            <select id="na_casa" style="width: 100%; background: #ffffff; color: #0f172a; border: 1px solid #94a3b8; border-radius: 6px; padding: 7px; font-weight: 600;"></select>
          </div>
          <div>
            <label style="display: block; font-size: 0.78rem; color: #cbd5e1; margin-bottom: 4px;">Fecha (DD/MM/AAAA HH:mm)</label>
            <input type="text" id="na_fecha" placeholder="21/12/2026" style="width: 100%; box-sizing: border-box; background: #ffffff; color: #0f172a; border: 1px solid #94a3b8; border-radius: 6px; padding: 7px;">
          </div>
          <div>
            <label style="display: block; font-size: 0.78rem; color: #cbd5e1; margin-bottom: 4px;">Evento</label>
            <input type="text" id="na_evento" placeholder="Equipo A - Equipo B" style="width: 100%; box-sizing: border-box; background: #ffffff; color: #0f172a; border: 1px solid #94a3b8; border-radius: 6px; padding: 7px;">
          </div>
          <div>
            <label style="display: block; font-size: 0.78rem; color: #cbd5e1; margin-bottom: 4px;">Liga</label>
            <input type="text" id="na_liga" placeholder="" style="width: 100%; box-sizing: border-box; background: #ffffff; color: #0f172a; border: 1px solid #94a3b8; border-radius: 6px; padding: 7px;">
          </div>
          <div>
            <label style="display: block; font-size: 0.78rem; color: #cbd5e1; margin-bottom: 4px;">Mercado</label>
            <input type="text" id="na_mercado" placeholder="" style="width: 100%; box-sizing: border-box; background: #ffffff; color: #0f172a; border: 1px solid #94a3b8; border-radius: 6px; padding: 7px;">
          </div>
          <div>
            <label style="display: block; font-size: 0.78rem; color: #cbd5e1; margin-bottom: 4px;">Deporte</label>
            <input type="text" id="na_deporte" placeholder="" style="width: 100%; box-sizing: border-box; background: #ffffff; color: #0f172a; border: 1px solid #94a3b8; border-radius: 6px; padding: 7px;">
          </div>
          <div>
            <label style="display: block; font-size: 0.78rem; color: #cbd5e1; margin-bottom: 4px;">Q_found</label>
            <input type="number" step="0.001" id="na_q_found" placeholder="" style="width: 100%; box-sizing: border-box; background: #ffffff; color: #0f172a; border: 1px solid #94a3b8; border-radius: 6px; padding: 7px;">
          </div>
          <div>
            <label style="display: block; font-size: 0.78rem; color: #cbd5e1; margin-bottom: 4px;">Cantidad (€)</label>
            <input type="number" step="0.01" id="na_cantidad" placeholder="0" style="width: 100%; box-sizing: border-box; background: #ffffff; color: #0f172a; border: 1px solid #94a3b8; border-radius: 6px; padding: 7px;">
          </div>
        </div>

        <div style="display: flex; justify-content: flex-end; gap: 8px;">
          <button type="button" class="btn btn-secondary" onclick="cerrarModalNuevaApuestaTexto()">Cancelar</button>
          <button type="button" class="btn btn-success" onclick="guardarNuevaApuestaDesdeTexto()" style="font-weight: 600;">Crear apuesta</button>
        </div>
      </div>
    `;

    modal.addEventListener('click', (e) => {
      if (e.target === modal) cerrarModalNuevaApuestaTexto();
    });

    document.body.appendChild(modal);
  }

  async function poblarCasasUsuarioModal() {
    const sel = document.getElementById('na_casa');
    if (!sel) return;

    const perfil = obtenerPerfilActivo();
    let opciones = `<option value="" style="background:#ffffff; color:#0f172a;">-- Casa --</option>`;

    if (perfil?.id && typeof db !== 'undefined') {
      const { data, error } = await db
        .from('zzasesor_casas_apuestas')
        .select('id, nombre, es_ficticia_admin')
        .eq('perfil_id', perfil.id)
        .order('nombre', { ascending: true });

      if (!error && Array.isArray(data)) {
        data
          .filter(c => !c.es_ficticia_admin && c.nombre !== 'Propuesta')
          .forEach(c => {
            opciones += `<option value="${c.id}" style="background:#ffffff; color:#0f172a;">${escaparHtml(c.nombre)}</option>`;
          });
      }
    }

    sel.innerHTML = opciones;
  }

  function limpiarFormularioNuevaApuestaTexto() {
    ['txtPegadoNuevaApuesta', 'na_fecha', 'na_evento', 'na_liga', 'na_mercado', 'na_deporte', 'na_q_found', 'na_cantidad'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const sel = document.getElementById('na_casa');
    if (sel) sel.value = '';
  }

  async function abrirModalNuevaApuestaTexto() {
    if (esRolAdmin()) return;
    asegurarModalNuevaApuestaTexto();
    limpiarFormularioNuevaApuestaTexto();
    await poblarCasasUsuarioModal();
    const modal = document.getElementById('modalNuevaApuestaTexto');
    if (modal) modal.style.display = 'flex';
  }

  function cerrarModalNuevaApuestaTexto() {
    const modal = document.getElementById('modalNuevaApuestaTexto');
    if (modal) modal.style.display = 'none';
  }

  function procesarTextoEnModalNuevaApuesta() {
    const texto = document.getElementById('txtPegadoNuevaApuesta')?.value || '';
    if (typeof window.parsearTextoApuestaUsuario !== 'function') {
      alert('No se ha encontrado parseartextoapuestausuario.js');
      return;
    }

    const extraido = window.parsearTextoApuestaUsuario(texto);
    document.getElementById('na_fecha').value = extraido.fecha || '';
    document.getElementById('na_evento').value = extraido.evento || '';
    document.getElementById('na_liga').value = extraido.liga || '';
    document.getElementById('na_mercado').value = extraido.mercado || '';
    document.getElementById('na_deporte').value = extraido.deporte || '';
    document.getElementById('na_q_found').value = extraido.q_found || '';
  }

  async function guardarNuevaApuestaDesdeTexto() {
    const perfil = obtenerPerfilActivo();
    if (!perfil?.id || typeof db === 'undefined') {
      alert('No hay sesión activa de usuario.');
      return;
    }

    const casaRaw = document.getElementById('na_casa')?.value || '';
    const fechaRaw = document.getElementById('na_fecha')?.value || '';
    const eventoRaw = (document.getElementById('na_evento')?.value || '').trim();
    const ligaRaw = (document.getElementById('na_liga')?.value || '').trim();
    const mercadoRaw = (document.getElementById('na_mercado')?.value || '').trim();
    const deporteRaw = (document.getElementById('na_deporte')?.value || '').trim();
    const qFoundRaw = document.getElementById('na_q_found')?.value || '';
    const cantRaw = document.getElementById('na_cantidad')?.value || '';

    const fechaObj = convertirFechaTextoABD(fechaRaw);
    const qFoundNum = qFoundRaw !== '' ? parseFloat(String(qFoundRaw).replace(',', '.')) : null;
    const cantNum = cantRaw !== '' ? parseFloat(String(cantRaw).replace(',', '.')) : 0;

    const nuevoRegistro = {
      perfil_id: perfil.id,
      publicar_propuesta: false,
      ano: fechaObj ? fechaObj.anoNum : new Date().getFullYear(),
      fecha: fechaObj ? fechaObj.fechaISO : null,
      fecha_click: new Date().toISOString().slice(0, 19),
      casa_id: casaRaw ? parseInt(casaRaw, 10) : null,
      tipo: '1 Value',
      evento: eventoRaw || null,
      liga: ligaRaw || null,
      mercado: mercadoRaw || null,
      deporte: deporteRaw || null,
      error_pct: 0,
      roi: 0,
      cuota: qFoundNum || 0,
      q_found: qFoundNum,
      k_pct: 0,
      cantidad: cantNum,
      resultado: null,
      beneficio: 0,
      libre: null,
      es_com: 0
    };

    const { error } = await db.from('zzasesor_apuestas').insert([nuevoRegistro]);
    if (error) {
      alert('Error al crear la apuesta: ' + error.message);
      return;
    }

    cerrarModalNuevaApuestaTexto();
    if (typeof loadApuestas === 'function') {
      await loadApuestas();
    }
  }

  function asegurarBotonNuevaApuestaUsuario() {
    const seccion = document.getElementById('tab-apuestas');
    if (!seccion) return;

    let btn = document.getElementById('btnNuevaApuestaTextoUsuario');
    if (esRolAdmin()) {
      if (btn) btn.style.display = 'none';
      return;
    }

    if (!btn) {
      const btnExportar = seccion.querySelector('button[onclick*="exportarAExcel"]');
      const contenedorBotones = btnExportar ? btnExportar.parentElement : null;
      if (!contenedorBotones) return;

      btn = document.createElement('button');
      btn.id = 'btnNuevaApuestaTextoUsuario';
      btn.type = 'button';
      btn.className = 'btn btn-primary';
      btn.style.cssText = 'font-weight: 600;';
      btn.textContent = 'registrar apuesta manualmente';
      btn.onclick = abrirModalNuevaApuestaTexto;
      contenedorBotones.insertBefore(btn, btnExportar);
    } else {
      btn.textContent = 'Registrar apuesta manualmente';
      btn.style.display = 'inline-flex';
    }
  }

  window.abrirModalNuevaApuestaTexto = abrirModalNuevaApuestaTexto;
  window.cerrarModalNuevaApuestaTexto = cerrarModalNuevaApuestaTexto;
  window.procesarTextoEnModalNuevaApuesta = procesarTextoEnModalNuevaApuesta;
  window.guardarNuevaApuestaDesdeTexto = guardarNuevaApuestaDesdeTexto;
  window.limpiarFormularioNuevaApuestaTexto = limpiarFormularioNuevaApuestaTexto;
  window.asegurarBotonNuevaApuestaUsuario = asegurarBotonNuevaApuestaUsuario;

  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(asegurarBotonNuevaApuestaUsuario, 250);
  });
})();