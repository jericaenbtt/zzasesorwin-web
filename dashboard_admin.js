// ============================================================================
// dashboard_admin.js - Dashboard completo para rol "admin" y selector de usuario
// ============================================================================

(function () {
  function obtenerPerfilSesion() {
    if (window.appState && window.appState.perfil && window.appState.perfil.id) {
      return window.appState.perfil;
    }
    try {
      const raw = localStorage.getItem('zzasesor_sesion_activa');
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.id) return p;
      }
    } catch (_) {}
    return null;
  }

  function esRolAdminReal() {
    const perfil = obtenerPerfilSesion();
    return Boolean((window.appState && window.appState.esAdmin) || (perfil && perfil.rol === 'admin'));
  }

  function escaparHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function asegurarEstilosMovilAdmin() {
    if (document.getElementById('estilosMovilDashboardAdmin')) return;
    const style = document.createElement('style');
    style.id = 'estilosMovilDashboardAdmin';
    style.textContent = `
      @media (max-width: 640px) {
        #dashFiltroDesde,
        #dashFiltroHasta {
          min-width: 0 !important;
          width: auto !important;
          max-width: 92px !important;
          flex: 1 1 0 !important;
          padding: 3px 4px !important;
          font-size: 0.64rem !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function compactarFiltroFechasMovilAdmin() {
    const desde = document.getElementById('dashFiltroDesde');
    const hasta = document.getElementById('dashFiltroHasta');
    if (!desde && !hasta) return;

    const ref = desde || hasta;
    let contenedor = ref.closest('form, .filtros, .filter-bar, .filters, .toolbar, .card, .panel');
    if (!contenedor || contenedor.id === 'app-container') {
      let cand = ref.parentElement;
      for (let i = 0; i < 4 && cand && cand.parentElement; i++) {
        if (hasta && cand.contains(hasta)) {
          contenedor = cand;
          break;
        }
        cand = cand.parentElement;
      }
    }
    if (!contenedor) return;

    if (window.innerWidth <= 640) {
      contenedor.dataset.filtroCompactadoMovilAdmin = '1';
      contenedor.style.display = 'flex';
      contenedor.style.flexDirection = 'row';
      contenedor.style.flexWrap = 'nowrap';
      contenedor.style.alignItems = 'center';
      contenedor.style.justifyContent = 'space-between';
      contenedor.style.gap = '3px';
      contenedor.style.padding = '7px 6px';
      contenedor.style.overflowX = 'auto';

      contenedor.querySelectorAll('label').forEach(lbl => {
        lbl.style.fontSize = '0.62rem';
        lbl.style.whiteSpace = 'nowrap';
        lbl.style.margin = '0';
      });

      [desde, hasta].forEach(inp => {
        if (!inp) return;
        inp.style.minWidth = '0';
        inp.style.width = 'auto';
        inp.style.maxWidth = '92px';
        inp.style.flex = '1 1 0';
        inp.style.padding = '3px 4px';
        inp.style.fontSize = '0.62rem';
        inp.style.margin = '0';
      });

      contenedor.querySelectorAll('button').forEach(btn => {
        btn.style.padding = '3px 6px';
        btn.style.fontSize = '0.62rem';
        btn.style.whiteSpace = 'nowrap';
        btn.style.flexShrink = '0';
        btn.style.margin = '0';
      });
    } else if (contenedor.dataset.filtroCompactadoMovilAdmin === '1') {
      contenedor.style.display = '';
      contenedor.style.flexDirection = '';
      contenedor.style.flexWrap = '';
      contenedor.style.alignItems = '';
      contenedor.style.justifyContent = '';
      contenedor.style.gap = '';
      contenedor.style.padding = '';
      contenedor.style.overflowX = '';

      contenedor.querySelectorAll('label').forEach(lbl => {
        lbl.style.fontSize = '';
        lbl.style.whiteSpace = '';
        lbl.style.margin = '';
      });

      [desde, hasta].forEach(inp => {
        if (!inp) return;
        inp.style.minWidth = '';
        inp.style.width = '';
        inp.style.maxWidth = '';
        inp.style.flex = '';
        inp.style.padding = '';
        inp.style.fontSize = '';
        inp.style.margin = '';
      });

      contenedor.querySelectorAll('button').forEach(btn => {
        btn.style.padding = '';
        btn.style.fontSize = '';
        btn.style.whiteSpace = '';
        btn.style.flexShrink = '';
        btn.style.margin = '';
      });
    }
  }

  function obtenerNombreCasaApuesta(apuesta, mapaCasas) {
    return (
      apuesta.casa_nombre ||
      apuesta.casa ||
      (apuesta.casa_id != null && mapaCasas[String(apuesta.casa_id)] && mapaCasas[String(apuesta.casa_id)].nombre) ||
      ''
    ).toString().trim();
  }

  function esCasaPropuesta(apuesta, mapaCasas) {
    return obtenerNombreCasaApuesta(apuesta, mapaCasas).toLowerCase() === 'propuesta';
  }

  function esApuestaResueltaAdmin(apuesta) {
    if (!apuesta) return false;
    const res = String(apuesta.resultado ?? '').trim().toUpperCase();
    return Boolean(res && res !== 'SIN RESULTADO' && res !== '--');
  }

  function actualizarEtiquetaTarjetaAdmin(elValor, textoObjetivo, textosAnteriores) {
    if (!elValor) return;
    const tarjeta = elValor.closest('.card, .kpi-card, .metric-card, .stat-card') || elValor.parentElement;
    if (!tarjeta) return;

    const listaPosibles = (textosAnteriores || []).map(t => String(t).trim().toLowerCase());
    listaPosibles.push(String(textoObjetivo).trim().toLowerCase());

    const candidatos = tarjeta.querySelectorAll('h2, h3, h4, p, span, div, label');
    for (const nodo of candidatos) {
      if (nodo === elValor || nodo.contains(elValor)) continue;
      const txt = (nodo.textContent || '').trim().toLowerCase();
      if (listaPosibles.includes(txt)) {
        nodo.textContent = textoObjetivo;
        break;
      }
    }
  }

  function obtenerCuotaEfectivaApuesta(apuesta, esPropuesta) {
    if (!esPropuesta) {
      return parseFloat(apuesta.cuota) || 0;
    }
    const qMedia = parseFloat(apuesta.q_media);
    if (!isNaN(qMedia) && qMedia > 0) {
      return qMedia;
    }
    const qMin = parseFloat(apuesta.q_minima);
    if (!isNaN(qMin) && qMin > 0) {
      return qMin;
    }
    return parseFloat(apuesta.cuota) || 0;
  }

  function calcularBeneficioConCuota(resultado, cantidad, cuota) {
    const I = parseFloat(cantidad) || 0;
    const G = parseFloat(cuota) || 0;
    const L = (resultado || '').trim().toUpperCase();
    if (L === 'HL') return -I / 2;
    if (L === 'HW') return (I * (G - 1)) / 2;
    if (L === 'DRAW') return 0;
    if (L === 'OK') return I * (G - 1);
    if (L === 'KO') return -I;
    return 0;
  }

  function obtenerBeneficioEfectivoApuesta(apuesta, esPropuesta) {
    if (!esPropuesta) {
      return parseFloat(apuesta.beneficio) || 0;
    }
    const cuotaEf = obtenerCuotaEfectivaApuesta(apuesta, true);
    if (cuotaEf > 0 && apuesta.resultado && String(apuesta.resultado).trim() !== '') {
      return calcularBeneficioConCuota(apuesta.resultado, apuesta.cantidad, cuotaEf);
    }
    return parseFloat(apuesta.beneficio) || 0;
  }

  async function listarPerfilesAdmin(perfilAdmin) {
    const lista = [];
    if (perfilAdmin && perfilAdmin.id && typeof db !== 'undefined' && typeof db.rpc === 'function') {
      try {
        const { data, error } = await db.rpc('zzasesor_listar_perfiles_admin', {
          p_perfil_id: perfilAdmin.id
        });
        if (!error && Array.isArray(data) && data.length > 0) {
          return data;
        }
      } catch (_) {}
    }

    if (typeof db !== 'undefined') {
      try {
        const { data, error } = await db.from('zzasesor_perfiles').select('id, email, nombre, rol');
        if (!error && Array.isArray(data) && data.length > 0) {
          return data;
        }
      } catch (_) {}
    }

    if (perfilAdmin && perfilAdmin.id) {
      lista.push(perfilAdmin);
    }
    return lista;
  }

  function obtenerSeleccionAdminActual(perfilesDisponibles, perfilAdmin) {
    const selectEl = document.getElementById('dashAdminSelectorUsuario');
    if (selectEl && selectEl.value) {
      return selectEl.value;
    }
    try {
      const guardada = localStorage.getItem('zzasesor_dash_admin_filtro_usuario');
      if (guardada && (guardada === '__ADMIN__' || perfilesDisponibles.some(p => String(p.id) === String(guardada)))) {
        return guardada;
      }
    } catch (_) {}
    return '__ADMIN__';
  }

  function estaEnPestanaDashboard() {
    const seccionDash = document.getElementById('tab-dashboard');
    if (!seccionDash) return true;
    return Boolean(seccionDash.classList.contains('active') || seccionDash.offsetParent !== null);
  }

  function renderizarSelectorUsuarioAdmin(perfilesDisponibles, perfilAdmin, valorSeleccionado) {
    const barraExistente = document.getElementById('barraFiltroUsuarioDashboardAdmin');
    if (!estaEnPestanaDashboard()) {
      if (barraExistente) barraExistente.remove();
      return;
    }

    const seccionDash = document.getElementById('tab-dashboard');
    const contenedorMain = seccionDash || document.querySelector('main') || document.body;
    if (!contenedorMain) return;

    let barra = barraExistente;
    if (!barra) {
      barra = document.createElement('div');
      barra.id = 'barraFiltroUsuarioDashboardAdmin';
      barra.style.cssText = [
        'display: flex',
        'flex-wrap: wrap',
        'align-items: center',
        'justify-content: space-between',
        'gap: 10px',
        'margin-bottom: 14px',
        'padding: 10px 14px',
        'border-radius: 8px',
        'background: rgba(255, 255, 255, 0.03)',
        'border: 1px solid var(--border-color)'
      ].join('; ');

      const primerHijo = contenedorMain.firstElementChild;
      if (primerHijo) {
        contenedorMain.insertBefore(barra, primerHijo);
      } else {
        contenedorMain.appendChild(barra);
      }
    }

    const otrosUsuarios = (perfilesDisponibles || []).filter(
      p => !perfilAdmin || String(p.id) !== String(perfilAdmin.id)
    );

    const etiquetaAdmin = perfilAdmin
      ? `Admin (${perfilAdmin.nombre || perfilAdmin.email || 'Principal'})`
      : 'Admin';

    let opcionesHtml = `<option value="__ADMIN__" ${valorSeleccionado === '__ADMIN__' ? 'selected' : ''}>${escaparHtml(etiquetaAdmin)}</option>`;
    otrosUsuarios.forEach(u => {
      const idStr = String(u.id);
      const etiqueta = u.nombre
        ? `${u.nombre}${u.email ? ` (${u.email})` : ''}`
        : (u.email || `Usuario ${idStr.slice(0, 8)}`);
      opcionesHtml += `<option value="${escaparHtml(idStr)}" ${valorSeleccionado === idStr ? 'selected' : ''}>${escaparHtml(etiqueta)}</option>`;
    });

    barra.innerHTML = `
      <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
        <label for="dashAdminSelectorUsuario" style="font-size: 0.82rem; font-weight: 600; color: var(--text-main);">
          Vista del Dashboard:
        </label>
        <select id="dashAdminSelectorUsuario" style="padding: 6px 10px; border-radius: 6px; background: var(--bg-card, #111827); color: var(--text-main, #f9fafb); border: 1px solid var(--border-color, #374151); font-size: 0.82rem; min-width: 240px;">
          ${opcionesHtml}
        </select>
      </div>
      <span id="dashAdminIndicadorModo" style="font-size: 0.76rem; color: var(--text-muted);">
        ${valorSeleccionado === '__ADMIN__' ? 'Mostrando panel completo de Administrador' : 'Mostrando vista de Usuario seleccionado'}
      </span>
    `;

    const selectEl = document.getElementById('dashAdminSelectorUsuario');
    if (selectEl && !selectEl.dataset.listenerBound) {
      selectEl.dataset.listenerBound = '1';
      selectEl.addEventListener('change', () => {
        try {
          localStorage.setItem('zzasesor_dash_admin_filtro_usuario', selectEl.value);
        } catch (_) {}
        cargarDashboardAdmin();
      });
    }
  }

  function construirHtmlResumenMensualColapsable(filas, tituloBloque, idPrefijo, mapaCasas = {}) {
    const diasMap = {};
    (filas || []).forEach(row => {
      if (!row.fecha) return;
      const diaStr = String(row.fecha).substring(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(diaStr)) return;

      const beneficio = obtenerBeneficioEfectivoApuesta(row, esCasaPropuesta(row, mapaCasas));
      const tipoLimpio = (row.tipo || '').trim().toLowerCase();
      const cantidad = tipoLimpio === 'sure fb' ? 0 : (parseFloat(row.cantidad) || 0);

      if (!diasMap[diaStr]) {
        diasMap[diaStr] = { beneficio: 0, volumen: 0, count: 0 };
      }
      diasMap[diaStr].beneficio += beneficio;
      diasMap[diaStr].volumen += cantidad;
      diasMap[diaStr].count += 1;
    });

    const diasCronologicos = Object.keys(diasMap).sort();
    let acumulado = 0;
    const mesesMap = {};

    diasCronologicos.forEach(dia => {
      const info = diasMap[dia];
      acumulado += info.beneficio;
      const anioMes = dia.substring(0, 7);

      if (!mesesMap[anioMes]) {
        mesesMap[anioMes] = {
          beneficioMes: 0,
          volumenMes: 0,
          countMes: 0,
          dias: {}
        };
      }
      mesesMap[anioMes].beneficioMes += info.beneficio;
      mesesMap[anioMes].volumenMes += info.volumen;
      mesesMap[anioMes].countMes += info.count;
      mesesMap[anioMes].dias[dia] = {
        beneficioDia: info.beneficio,
        volumenDia: info.volumen,
        countDia: info.count,
        acumulado
      };
    });

    const mesesOrdenadosDesc = Object.keys(mesesMap)
      .filter(anioMes => mesesMap[anioMes].countMes > 0)
      .sort()
      .reverse();

    function renderizarTarjetaMes(anioMes) {
      const mesData = mesesMap[anioMes];
      const [anio, mes] = anioMes.split('-');
      let nombreMes = new Date(parseInt(anio, 10), parseInt(mes, 10) - 1, 1)
        .toLocaleString('es-ES', { month: 'long', year: 'numeric' });
      nombreMes = nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1);

      const colorMes = mesData.beneficioMes >= 0 ? 'var(--success)' : 'var(--danger)';
      const idContenedorDias = `dias-adm-${idPrefijo}-${anioMes}`;

      let diasHtml = '';
      const diasOrdenados = Object.keys(mesData.dias).sort().reverse();
      diasOrdenados.forEach(dia => {
        const info = mesData.dias[dia];
        const colorDia = info.beneficioDia >= 0 ? 'var(--success)' : 'var(--danger)';
        const colorAcum = info.acumulado >= 0 ? 'var(--success)' : 'var(--danger)';

        diasHtml += `
          <div style="padding: 6px 0; border-bottom: 1px dashed rgba(255,255,255,0.05); display: flex; justify-content: space-between; align-items: center;">
            <div>
              <span style="color: var(--text-muted); font-weight: 500; display: block;">📅 ${dia}</span>
              <span style="font-size: 0.68rem; color: var(--text-muted);">Vol: ${info.volumenDia.toFixed(0)} € (${info.countDia} aps)</span>
            </div>
            <div style="text-align: right;">
              <span style="color: ${colorDia}; font-weight: bold; display: block; font-size: 0.8rem;">${info.beneficioDia.toFixed(0)} €</span>
              <span style="color: var(--text-muted); font-size: 0.68rem;">Acum: <strong style="color: ${colorAcum};">${info.acumulado.toFixed(0)} €</strong></span>
            </div>
          </div>
        `;
      });

      return `
        <div class="mes-card" style="border: 1px solid var(--border-color); border-radius: 6px; overflow: hidden; background: rgba(255,255,255,0.02); margin-bottom: 8px;">
          <div class="mes-header" onclick="toggleResumenMesAdmin('${idContenedorDias}')" style="padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; cursor: pointer; background: rgba(255,255,255,0.04);">
            <div>
              <span style="font-weight: 600; font-size: 0.85rem; display: block;">📂 ${nombreMes}</span>
              <span style="font-size: 0.7rem; color: var(--text-muted);">Vol: ${mesData.volumenMes.toFixed(2)} € | Aps: ${mesData.countMes}</span>
            </div>
            <span style="font-weight: bold; color: ${colorMes}; font-size: 0.85rem;">${mesData.beneficioMes.toFixed(0)} €</span>
          </div>
          <div id="${idContenedorDias}" class="dias-container" style="display: none; padding: 8px 12px; border-top: 1px solid var(--border-color); font-size: 0.8rem;">
            ${diasHtml}
          </div>
        </div>
      `;
    }

    let bodyHtml = '';
    if (mesesOrdenadosDesc.length === 0) {
      bodyHtml = `<div style="padding: 10px 6px; color: var(--text-muted); font-size: 0.78rem;">Sin meses con apuestas registradas.</div>`;
    } else {
      const recientes = mesesOrdenadosDesc.slice(0, 4);
      const anteriores = mesesOrdenadosDesc.slice(4);

      bodyHtml += recientes.map(renderizarTarjetaMes).join('');

      if (anteriores.length > 0) {
        const idDesplegable = `anteriores-adm-${idPrefijo}`;
        const anterioresHtml = anteriores.map(renderizarTarjetaMes).join('');
        bodyHtml += `
          <div style="margin-top: 8px; border: 1px dashed var(--border-color); border-radius: 6px; overflow: hidden; background: rgba(255,255,255,0.015);">
            <button type="button" onclick="toggleResumenMesAdmin('${idDesplegable}')" style="width: 100%; padding: 8px 10px; background: rgba(255,255,255,0.04); color: var(--text-muted); border: none; font-size: 0.76rem; font-weight: 600; cursor: pointer; display: flex; justify-content: space-between; align-items: center;">
              <span>▸ Meses anteriores (${anteriores.length})</span>
              <span style="font-size: 0.68rem;">Desplegar</span>
            </button>
            <div id="${idDesplegable}" style="display: none; padding: 8px 8px 2px 8px; border-top: 1px solid rgba(255,255,255,0.06);">
              ${anterioresHtml}
            </div>
          </div>
        `;
      }
    }

    return `
      <div style="margin-bottom: 18px;">
        <h3 style="font-size: 0.95rem; margin-bottom: 12px; color: var(--text-main); border-bottom: 1px solid var(--border-color); padding-bottom: 8px;">
          ${tituloBloque}
        </h3>
        <div>${bodyHtml}</div>
      </div>
    `;
  }

  window.toggleResumenMesAdmin = function (idElemento) {
    const el = document.getElementById(idElemento);
    if (el) {
      el.style.display = el.style.display === 'none' ? 'block' : 'none';
    }
  };

  function obtenerGananciaAjustadaAdmin(apuesta, todasApuestas) {
    const ben = parseFloat(apuesta.beneficio) || 0;
    const tipo = (apuesta.tipo || '').trim().toLowerCase();
    if (!tipo.includes('sure') && !tipo.includes('híbrido') && !tipo.includes('hibrido')) {
      return ben;
    }
    const evento = (apuesta.evento || apuesta.mercado || '').trim();
    if (!evento || !Array.isArray(todasApuestas)) {
      return ben / 2;
    }
    const grupo = todasApuestas.filter(
      other =>
        (other.evento || other.mercado || '').trim() === evento &&
        String(other.fecha || '').substring(0, 16) === String(apuesta.fecha || '').substring(0, 16)
    );
    if (grupo.length <= 1) {
      return ben / 2;
    }
    const sumaGrupo = grupo.reduce((acc, item) => acc + (parseFloat(item.beneficio) || 0), 0);
    const mitadGrupo = sumaGrupo / 2;
    const totalPositivo = grupo.reduce((acc, item) => acc + Math.abs(parseFloat(item.beneficio) || 0), 0);
    if (totalPositivo === 0) {
      return mitadGrupo / grupo.length;
    }
    return mitadGrupo * (Math.abs(ben) / totalPositivo);
  }

  function calcularMetricasFilaAdmin(apCasas, trCasas, todasApuestas, esFilaPropuesta = false) {
    const sumTrans = (trCasas || []).reduce((acc, t) => acc + (parseFloat(t.importe) || 0), 0);
    const benTotal = (apCasas || []).reduce((acc, a) => acc + obtenerBeneficioEfectivoApuesta(a, esFilaPropuesta), 0);
    const enJuego = (apCasas || [])
      .filter(a => !a.resultado || String(a.resultado).trim() === '')
      .reduce((acc, a) => acc + (parseFloat(a.cantidad) || 0), 0);
    const enJuegoSaldo = (apCasas || [])
      .filter(a => (!a.resultado || String(a.resultado).trim() === '') && (a.tipo || '').trim().toLowerCase() !== 'sure fb')
      .reduce((acc, a) => acc + (parseFloat(a.cantidad) || 0), 0);

    const saldo = (sumTrans + benTotal) - enJuegoSaldo;

    const apSure = (apCasas || []).filter(a => (a.tipo || '').toLowerCase().includes('sure'));
    const volSure = apSure.reduce((acc, a) => acc + (parseFloat(a.cantidad) || 0), 0);
    const ganSure = apSure.reduce((acc, a) => acc + obtenerBeneficioEfectivoApuesta(a, esFilaPropuesta), 0);
    const ganSure2 = apSure.reduce((acc, a) => acc + obtenerGananciaAjustadaAdmin(a, todasApuestas), 0);
    const pctSure = volSure > 0 ? (ganSure2 / volSure) * 100 : 0;

    const apHib = (apCasas || []).filter(a => {
      const t = (a.tipo || '').toLowerCase();
      return t.includes('híbrido') || t.includes('hibrido');
    });
    const volHib = apHib.reduce((acc, a) => acc + (parseFloat(a.cantidad) || 0), 0);
    const ganHib = apHib.reduce((acc, a) => acc + obtenerBeneficioEfectivoApuesta(a, esFilaPropuesta), 0);
    const ganHib2 = apHib.reduce((acc, a) => acc + obtenerGananciaAjustadaAdmin(a, todasApuestas), 0);
    const pctHib = volHib > 0 ? (ganHib2 / volHib) * 100 : 0;

    const apVal = (apCasas || []).filter(a => (a.tipo || '').toLowerCase().includes('value'));
    const volVal = apVal.reduce((acc, a) => acc + (parseFloat(a.cantidad) || 0), 0);
    const ganVal = apVal.reduce((acc, a) => acc + obtenerBeneficioEfectivoApuesta(a, esFilaPropuesta), 0);
    const pctVal = volVal > 0 ? (ganVal / volVal) * 100 : 0;

    const irpf = benTotal;

    return {
      saldo,
      enJuego,
      volSure,
      ganSure,
      ganSure2,
      pctSure,
      volHib,
      ganHib,
      ganHib2,
      pctHib,
      volVal,
      ganVal,
      pctVal,
      irpf
    };
  }

  function obtenerOrdenManualCasasAdmin(perfilId) {
    try {
      const raw = localStorage.getItem(`zzasesor_orden_casas_admin_${perfilId || 'default'}`);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.map(String);
      }
    } catch (_) {}
    return [];
  }

  function guardarOrdenManualCasasAdmin(perfilId, idsOrdenados) {
    try {
      localStorage.setItem(`zzasesor_orden_casas_admin_${perfilId || 'default'}`, JSON.stringify(idsOrdenados));
    } catch (_) {}
  }

  window.moverCasaAdmin = function (keyCasa, direccion) {
    const perfil = obtenerPerfilSesion();
    const perfilId = perfil && perfil.id ? perfil.id : 'default';
    const tbody = document.querySelector('#tablaCasasRendimiento tbody');
    if (!tbody) return;

    const filas = Array.from(tbody.querySelectorAll('tr[data-casa-key]'));
    const ordenActual = filas.map(tr => String(tr.dataset.casaKey));
    const idx = ordenActual.indexOf(String(keyCasa));
    if (idx === -1) return;

    const nuevoIdx = idx + direccion;
    if (nuevoIdx < 0 || nuevoIdx >= ordenActual.length) return;

    const temp = ordenActual[idx];
    ordenActual[idx] = ordenActual[nuevoIdx];
    ordenActual[nuevoIdx] = temp;

    guardarOrdenManualCasasAdmin(perfilId, ordenActual);
    cargarDashboardAdmin();
  };

  function colorNumero(val, estiloClaro = true) {
    if (val > 0) return estiloClaro ? '#15803d' : 'var(--success)';
    if (val < 0) return estiloClaro ? '#b91c1c' : 'var(--danger)';
    return estiloClaro ? '#1f2937' : 'var(--text-main)';
  }

  function renderizarTablaCentralAdmin(apuestasSinPropuesta, apuestasPropuesta, casasAdmin, transaccionesAdmin, perfilId) {
    const contenedor = document.getElementById('tablaCasasRendimiento');
    if (!contenedor) return;

    const esMovil = window.innerWidth <= 640;

    const casasActivasNoPropuesta = (casasAdmin || []).filter(
      c => !c.es_ficticia_admin && (c.nombre || '').trim().toLowerCase() !== 'propuesta' && c.activa !== false
    );
    const casasInactivasNoPropuesta = (casasAdmin || []).filter(
      c => !c.es_ficticia_admin && (c.nombre || '').trim().toLowerCase() !== 'propuesta' && c.activa === false
    );
    const idsInactivas = new Set(casasInactivasNoPropuesta.map(c => String(c.id)));
    const nombresInactivas = new Set(casasInactivasNoPropuesta.map(c => (c.nombre || '').trim().toLowerCase()));

    const grupos = new Map();
    casasActivasNoPropuesta.forEach(c => {
      grupos.set(String(c.id), {
        key: String(c.id),
        nombre: c.nombre,
        esInactivo: false,
        apuestas: [],
        transacciones: []
      });
    });

    const grupoInactivos = {
      key: '__inactivos__',
      nombre: 'Inactivos',
      esInactivo: true,
      apuestas: [],
      transacciones: []
    };

    const grupoSinCasa = {
      key: '__sin_casa__',
      nombre: '(Sin casa asociada)',
      esInactivo: true,
      apuestas: [],
      transacciones: []
    };

    (apuestasSinPropuesta || []).forEach(ap => {
      const cid = ap.casa_id != null ? String(ap.casa_id) : '';
      if (!cid) {
        grupoSinCasa.apuestas.push(ap);
      } else if (idsInactivas.has(cid)) {
        grupoInactivos.apuestas.push(ap);
      } else if (grupos.has(cid)) {
        grupos.get(cid).apuestas.push(ap);
      } else {
        grupos.set(cid, {
          key: cid,
          nombre: obtenerNombreCasaApuesta(ap, {}) || `Casa #${cid}`,
          esInactivo: false,
          apuestas: [ap],
          transacciones: []
        });
      }
    });

    (transaccionesAdmin || []).forEach(tr => {
      const nombreTr = (tr.casa || '').trim().toLowerCase();
      if (!nombreTr || nombreTr === 'propuesta') return;
      if (nombresInactivas.has(nombreTr)) {
        grupoInactivos.transacciones.push(tr);
        return;
      }
      for (const [, g] of grupos.entries()) {
        if ((g.nombre || '').trim().toLowerCase() === nombreTr) {
          g.transacciones.push(tr);
          break;
        }
      }
    });

    let filasNormales = [];
    for (const [key, g] of grupos.entries()) {
      if (g.apuestas.length === 0 && g.transacciones.length === 0) continue;
      const m = calcularMetricasFilaAdmin(g.apuestas, g.transacciones, apuestasSinPropuesta);
      filasNormales.push({ key, nombre: g.nombre, esInactivo: false, ...m });
    }

    const ordenGuardado = obtenerOrdenManualCasasAdmin(perfilId);
    if (ordenGuardado.length > 0) {
      filasNormales.sort((a, b) => {
        const ia = ordenGuardado.indexOf(String(a.key));
        const ib = ordenGuardado.indexOf(String(b.key));
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
    }

    const filasEspeciales = [];
    if (grupoInactivos.apuestas.length > 0 || grupoInactivos.transacciones.length > 0) {
      filasEspeciales.push({
        key: grupoInactivos.key,
        nombre: grupoInactivos.nombre,
        esInactivo: true,
        ...calcularMetricasFilaAdmin(grupoInactivos.apuestas, grupoInactivos.transacciones, apuestasSinPropuesta)
      });
    }
    filasEspeciales.push({
      key: grupoSinCasa.key,
      nombre: grupoSinCasa.nombre,
      esInactivo: true,
      ...calcularMetricasFilaAdmin(grupoSinCasa.apuestas, grupoSinCasa.transacciones, apuestasSinPropuesta)
    });

    const todasFilasCuerpo = [...filasNormales, ...filasEspeciales];

    let totSaldo = 0, totEnJuego = 0;
    let totVolSure = 0, totGanSure = 0, totGanSure2 = 0;
    let totVolHib = 0, totGanHib = 0, totGanHib2 = 0;
    let totVolVal = 0, totGanVal = 0;
    let totIrpf = 0;

    const estiloCasaFija = esMovil
      ? 'position: sticky; left: 0; font-weight: bold; z-index: 20; color: #1f2937; max-width: 74px; width: 74px; padding: 5px 4px; font-size: 0.62rem;'
      : 'position: sticky; left: 0; font-weight: bold; z-index: 20; color: #1f2937;';

    const estiloCeldaMovil = esMovil ? 'padding: 5px 4px; font-size: 0.62rem;' : '';

    let bodyHtml = '';
    todasFilasCuerpo.forEach((f, idx) => {
      totSaldo += f.saldo;
      totEnJuego += f.enJuego;
      totVolSure += f.volSure;
      totGanSure += f.ganSure;
      totGanSure2 += f.ganSure2;
      totVolHib += f.volHib;
      totGanHib += f.ganHib;
      totGanHib2 += f.ganHib2;
      totVolVal += f.volVal;
      totGanVal += f.ganVal;
      totIrpf += f.irpf;

      const bgFila = f.esInactivo ? '#f8fafc' : '#fffdf2';
      const styleCursiva = f.esInactivo ? 'font-style: italic;' : '';
      const esPrimera = idx === 0;
      const esUltima = idx === filasNormales.length - 1;

      const controlesOrden = (f.esInactivo || esMovil)
        ? ''
        : `<span style="display: inline-flex; gap: 3px;">
            <button type="button" onclick="moverCasaAdmin('${escaparHtml(f.key)}', -1)" ${esPrimera ? 'disabled' : ''} title="Subir posición" style="background: #fef08a; color: #713f12; border: 1px solid #eab308; border-radius: 3px; padding: 1px 5px; font-size: 0.7rem; cursor: ${esPrimera ? 'not-allowed' : 'pointer'}; opacity: ${esPrimera ? '0.35' : '1'};">▲</button>
            <button type="button" onclick="moverCasaAdmin('${escaparHtml(f.key)}', 1)" ${esUltima ? 'disabled' : ''} title="Bajar posición" style="background: #fef08a; color: #713f12; border: 1px solid #eab308; border-radius: 3px; padding: 1px 5px; font-size: 0.7rem; cursor: ${esUltima ? 'not-allowed' : 'pointer'}; opacity: ${esUltima ? '0.35' : '1'};">▼</button>
          </span>`;

      bodyHtml += `
        <tr data-casa-key="${escaparHtml(f.key)}" style="background: ${bgFila}; color: #1f2937; ${styleCursiva}">
          <td style="${estiloCasaFija} background: ${bgFila};">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px; min-width: 0;">
              <span title="${escaparHtml(f.nombre)}" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block;">${escaparHtml(f.nombre)}</span>
              ${controlesOrden}
            </div>
          </td>
          <td style="${estiloCeldaMovil} font-weight: bold; color: ${colorNumero(f.saldo)};">${f.saldo.toFixed(0)} €</td>
          <td style="${estiloCeldaMovil}">${f.enJuego.toFixed(0)} €</td>
          <td style="${estiloCeldaMovil} background: rgba(59, 130, 246, 0.10);">${f.volSure.toFixed(0)} €</td>
          <td style="${estiloCeldaMovil} background: rgba(59, 130, 246, 0.10); color: ${colorNumero(f.ganSure)};">${f.ganSure.toFixed(0)} €</td>
          <td style="${estiloCeldaMovil} background: rgba(59, 130, 246, 0.10); color: ${colorNumero(f.ganSure2)};">${f.ganSure2.toFixed(0)} €</td>
          <td style="${estiloCeldaMovil} background: rgba(59, 130, 246, 0.10);">0 € / 0 €</td>
          <td style="${estiloCeldaMovil} background: rgba(59, 130, 246, 0.10);">${f.pctSure.toFixed(1)}%</td>
          <td style="${estiloCeldaMovil} background: rgba(168, 85, 247, 0.10);">${f.volHib.toFixed(0)} €</td>
          <td style="${estiloCeldaMovil} background: rgba(168, 85, 247, 0.10); color: ${colorNumero(f.ganHib)};">${f.ganHib.toFixed(0)} €</td>
          <td style="${estiloCeldaMovil} background: rgba(168, 85, 247, 0.10); color: ${colorNumero(f.ganHib2)};">${f.ganHib2.toFixed(0)} €</td>
          <td style="${estiloCeldaMovil} background: rgba(168, 85, 247, 0.10);">0 € / 0 €</td>
          <td style="${estiloCeldaMovil} background: rgba(168, 85, 247, 0.10);">${f.pctHib.toFixed(1)}%</td>
          <td style="${estiloCeldaMovil} background: rgba(20, 184, 166, 0.12);">${f.volVal.toFixed(0)} €</td>
          <td style="${estiloCeldaMovil} background: rgba(20, 184, 166, 0.12); color: ${colorNumero(f.ganVal)};">${f.ganVal.toFixed(0)} €</td>
          <td style="${estiloCeldaMovil} background: rgba(20, 184, 166, 0.12);">${f.pctVal.toFixed(1)}%</td>
          <td style="${estiloCeldaMovil} font-weight: bold; color: ${colorNumero(f.irpf)};">${f.irpf.toFixed(0)} €</td>
        </tr>
      `;
    });

    const pctTotSure = totVolSure > 0 ? (totGanSure2 / totVolSure) * 100 : 0;
    const pctTotHib = totVolHib > 0 ? (totGanHib2 / totVolHib) * 100 : 0;
    const pctTotVal = totVolVal > 0 ? (totGanVal / totVolVal) * 100 : 0;

    const bottomTotales = esMovil ? '22px' : '28px';

    const mProp = calcularMetricasFilaAdmin(apuestasPropuesta || [], [], apuestasPropuesta || [], true);
    const filaPropuestaHtml = `
      <tr class="fila-propuesta-fija" style="position: sticky; left: 0; bottom: 0; z-index: 22; background: #fef3c7; color: #78350f; font-weight: bold; border-top: 2px solid #d97706;">
        <td style="${estiloCasaFija} bottom: 0; z-index: 26; background: #fde68a; color: #78350f; border-top: 2px solid #d97706;">Propuesta</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; color: ${colorNumero(mProp.saldo)}; border-top: 2px solid #d97706;">${mProp.saldo.toFixed(0)} €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; border-top: 2px solid #d97706;">${mProp.enJuego.toFixed(0)} €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; border-top: 2px solid #d97706;">${mProp.volSure.toFixed(0)} €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; color: ${colorNumero(mProp.ganSure)}; border-top: 2px solid #d97706;">${mProp.ganSure.toFixed(0)} €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; color: ${colorNumero(mProp.ganSure2)}; border-top: 2px solid #d97706;">${mProp.ganSure2.toFixed(0)} €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; border-top: 2px solid #d97706;">0 € / 0 €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; border-top: 2px solid #d97706;">${mProp.pctSure.toFixed(1)}%</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; border-top: 2px solid #d97706;">${mProp.volHib.toFixed(0)} €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; color: ${colorNumero(mProp.ganHib)}; border-top: 2px solid #d97706;">${mProp.ganHib.toFixed(0)} €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; color: ${colorNumero(mProp.ganHib2)}; border-top: 2px solid #d97706;">${mProp.ganHib2.toFixed(0)} €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; border-top: 2px solid #d97706;">0 € / 0 €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; border-top: 2px solid #d97706;">${mProp.pctHib.toFixed(1)}%</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; border-top: 2px solid #d97706;">${mProp.volVal.toFixed(0)} €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; color: ${colorNumero(mProp.ganVal)}; border-top: 2px solid #d97706;">${mProp.ganVal.toFixed(0)} €</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; border-top: 2px solid #d97706;">${mProp.pctVal.toFixed(1)}%</td>
        <td style="${estiloCeldaMovil} position: sticky; bottom: 0; z-index: 12; background: #fef3c7; color: ${colorNumero(mProp.irpf)}; border-top: 2px solid #d97706;">${mProp.irpf.toFixed(0)} €</td>
      </tr>
    `;

    contenedor.innerHTML = `
      <div class="card" style="margin-top: 20px; overflow-x: auto; background: #fffbeb; color: #1f2937; border: 1px solid #fde68a; padding: ${esMovil ? '10px 7px' : ''};">
        <h3 style="margin-bottom: 12px; font-size: ${esMovil ? '0.8rem' : '0.9rem'}; color: #1f2937;">
          Análisis por casas de apuestas
        </h3>
        <div class="table-container" style="max-height: 520px; overflow: auto; position: relative;">
          <table style="font-size: ${esMovil ? '0.62rem' : '0.75rem'}; white-space: nowrap; border-collapse: separate; border-spacing: 0; width: 100%;">
            <thead>
              <tr>
                <th style="${estiloCasaFija} top: 0; background: #fef08a; color: #713f12; z-index: 30;">Casa</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #fef08a; color: #713f12; z-index: 15;">Saldo (€)</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #fef08a; color: #713f12; z-index: 15;">En juego (€)</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #bfdbfe; color: #1e3a8a; z-index: 15;">Vol. Sure</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #bfdbfe; color: #1e3a8a; z-index: 15;">Gan. Sure</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #bfdbfe; color: #1e3a8a; z-index: 15;">Gan. Sure/2</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #bfdbfe; color: #1e3a8a; z-index: 15;">com vs es</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #bfdbfe; color: #1e3a8a; z-index: 15;">% Sure</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #e9d5ff; color: #581c87; z-index: 15;">Vol. Híbrido</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #e9d5ff; color: #581c87; z-index: 15;">Gan. Híbrido</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #e9d5ff; color: #581c87; z-index: 15;">Gan. Híbrido/2</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #e9d5ff; color: #581c87; z-index: 15;">com vs es</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #e9d5ff; color: #581c87; z-index: 15;">% Híbrido</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #99f6e4; color: #134e4a; z-index: 15;">Vol. Value</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #99f6e4; color: #134e4a; z-index: 15;">Gan. Value</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #99f6e4; color: #134e4a; z-index: 15;">% Value</th>
                <th style="${estiloCeldaMovil} position: sticky; top: 0; background: #fef08a; color: #713f12; z-index: 15;">IRPF</th>
              </tr>
            </thead>
            <tbody>${bodyHtml}</tbody>
            <tfoot>
              <tr>
                <td style="${estiloCasaFija} bottom: ${bottomTotales}; z-index: 25; background: #facc15; border-top: 2px solid #ca8a04;">TOTALES</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #fde047; font-weight: bold; color: ${colorNumero(totSaldo)}; border-top: 2px solid #ca8a04;">${totSaldo.toFixed(0)} €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #fde047; font-weight: bold; border-top: 2px solid #ca8a04;">${totEnJuego.toFixed(0)} €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #93c5fd; font-weight: bold; border-top: 2px solid #ca8a04;">${totVolSure.toFixed(0)} €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #93c5fd; font-weight: bold; color: ${colorNumero(totGanSure)}; border-top: 2px solid #ca8a04;">${totGanSure.toFixed(0)} €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #93c5fd; font-weight: bold; color: ${colorNumero(totGanSure2)}; border-top: 2px solid #ca8a04;">${totGanSure2.toFixed(0)} €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #93c5fd; font-weight: bold; border-top: 2px solid #ca8a04;">0 € / 0 €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #93c5fd; font-weight: bold; border-top: 2px solid #ca8a04;">${pctTotSure.toFixed(1)}%</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #d8b4fe; font-weight: bold; border-top: 2px solid #ca8a04;">${totVolHib.toFixed(0)} €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #d8b4fe; font-weight: bold; color: ${colorNumero(totGanHib)}; border-top: 2px solid #ca8a04;">${totGanHib.toFixed(0)} €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #d8b4fe; font-weight: bold; color: ${colorNumero(totGanHib2)}; border-top: 2px solid #ca8a04;">${totGanHib2.toFixed(0)} €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #d8b4fe; font-weight: bold; border-top: 2px solid #ca8a04;">0 € / 0 €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #d8b4fe; font-weight: bold; border-top: 2px solid #ca8a04;">${pctTotHib.toFixed(1)}%</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #a7f3d0; font-weight: bold; border-top: 2px solid #ca8a04;">${totVolVal.toFixed(0)} €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #a7f3d0; font-weight: bold; color: ${colorNumero(totGanVal)}; border-top: 2px solid #ca8a04;">${totGanVal.toFixed(0)} €</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #a7f3d0; font-weight: bold; border-top: 2px solid #ca8a04;">${pctTotVal.toFixed(1)}%</td>
                <td style="${estiloCeldaMovil} position: sticky; bottom: ${bottomTotales}; z-index: 10; background: #fde047; font-weight: bold; color: ${colorNumero(totIrpf)}; border-top: 2px solid #ca8a04;">${totIrpf.toFixed(0)} €</td>
              </tr>
              ${filaPropuestaHtml}
            </tfoot>
          </table>
        </div>
      </div>
    `;
  }

  function actualizarSidebarAdmin(apuestasAdminSinPropuesta, apuestasPropuesta, mapaCasas = {}) {
    const sidebar = document.getElementById('sidebar-historico');
    if (!sidebar) return;

    const h3Original = sidebar.querySelector('h3');
    if (h3Original) h3Original.style.display = 'none';
    const contOriginal = document.getElementById('contenedorMeses');
    if (contOriginal) contOriginal.style.display = 'none';

    let wrapper = document.getElementById('resumenMensualDobleAdmin');
    if (!wrapper) {
      wrapper = document.createElement('div');
      wrapper.id = 'resumenMensualDobleAdmin';
      sidebar.appendChild(wrapper);
    }

    wrapper.innerHTML =
      construirHtmlResumenMensualColapsable(apuestasAdminSinPropuesta, 'Resumen Mensual', 'admin_main', mapaCasas) +
      construirHtmlResumenMensualColapsable(apuestasPropuesta, 'Resumen Mensual — Propuesta', 'admin_prop', mapaCasas);
  }

  async function renderizarVistaUsuarioSeleccionado(perfilAdmin, usuarioIdSeleccionado, fechaDesde, fechaHasta, mapaCasas) {
    const prevPerfil = window.appState ? window.appState.perfil : null;
    const prevEsAdmin = window.appState ? window.appState.esAdmin : null;

    if (window.appState) {
      window.appState.perfil = { id: usuarioIdSeleccionado, rol: 'usuario' };
      window.appState.esAdmin = false;
    }

    try {
      let queryAp = db.from('zzasesor_apuestas').select('*').eq('perfil_id', usuarioIdSeleccionado).order('fecha', { ascending: true });
      if (fechaDesde) queryAp = queryAp.gte('fecha', fechaDesde + ' 00:00:00');
      if (fechaHasta) queryAp = queryAp.lte('fecha', fechaHasta + ' 23:59:59');

      const [resAp, resCasas, resTr] = await Promise.all([
        queryAp,
        db.from('zzasesor_casas_apuestas').select('*').order('nombre', { ascending: true }),
        db.from('zzasesor_transacciones').select('*').eq('perfil_id', usuarioIdSeleccionado)
      ]);

      const apuestasUsr = (!resAp.error && Array.isArray(resAp.data)) ? resAp.data : [];
      const casasUsr = (!resCasas.error && Array.isArray(resCasas.data))
        ? resCasas.data.filter(c => String(c.perfil_id) === String(usuarioIdSeleccionado))
        : [];
      const transUsr = (!resTr.error && Array.isArray(resTr.data)) ? resTr.data : [];

      const apuestasSinProp = apuestasUsr.filter(ap => !esCasaPropuesta(ap, mapaCasas));
      const apuestasResueltasSinProp = apuestasSinProp.filter(r => esApuestaResueltaAdmin(r));
      const benTot = apuestasSinProp.reduce((acc, r) => acc + (parseFloat(r.beneficio) || 0), 0);
      const capResuelto = apuestasResueltasSinProp.reduce((acc, r) => acc + (parseFloat(r.cantidad) || 0), 0);
      const numResueltos = apuestasResueltasSinProp.length;

      const elBen = document.getElementById('totBeneficio');
      const elVol = document.getElementById('totVolumen');
      const elAps = document.getElementById('totApuestas');
      if (elBen) {
        actualizarEtiquetaTarjetaAdmin(elBen, 'BENEFICIO TOTAL', ['BENEFICIO TOTAL']);
        elBen.textContent = benTot.toFixed(0) + ' €';
        elBen.style.color = colorNumero(benTot, false);
      }
      if (elVol) {
        actualizarEtiquetaTarjetaAdmin(elVol, 'CAPITAL RESUELTO', ['VOLUMEN APOSTADO']);
        elVol.textContent = capResuelto.toFixed(0) + ' €';
      }
      if (elAps) {
        actualizarEtiquetaTarjetaAdmin(elAps, 'REGISTROS RESUELTOS', ['APUESTAS REGISTRADAS']);
        elAps.textContent = String(numResueltos);
      }

      if (typeof window.loadDashboard === 'function' && window.loadDashboard !== cargarDashboardAdmin) {
        await window.loadDashboard();
      } else {
        const cont = document.getElementById('tablaCasasRendimiento');
        if (cont) {
          let filasUsr = '';
          casasUsr.forEach(c => {
            const apC = apuestasSinProp.filter(a => String(a.casa_id) === String(c.id));
            const trC = transUsr.filter(t => (t.casa || '').trim().toLowerCase() === (c.nombre || '').trim().toLowerCase());
            const m = calcularMetricasFilaAdmin(apC, trC, apuestasSinProp);
            const volC = apC.reduce((acc, a) => acc + (parseFloat(a.cantidad) || 0), 0);
            const benC = apC.reduce((acc, a) => acc + (parseFloat(a.beneficio) || 0), 0);
            const pctC = volC > 0 ? (benC / volC) * 100 : 0;
            filasUsr += `
              <tr style="background: #fffdf2; color: #1f2937;">
                <td style="font-weight: bold;">${escaparHtml(c.nombre)}</td>
                <td style="font-weight: bold; color: ${colorNumero(m.saldo)};">${m.saldo.toFixed(0)} €</td>
                <td>${m.enJuego.toFixed(0)} €</td>
                <td>${volC.toFixed(0)} €</td>
                <td style="color: ${colorNumero(benC)};">${benC.toFixed(0)} €</td>
                <td>${pctC.toFixed(1)}%</td>
              </tr>
            `;
          });
          cont.innerHTML = `
            <div class="card" style="margin-top: 20px; overflow-x: auto; background: #fffbeb; color: #1f2937; border: 1px solid #fde68a;">
              <h3 style="margin-bottom: 15px; font-size: 0.9rem; color: #1f2937;">Análisis por casas de apuestas</h3>
              <table>
                <thead>
                  <tr>
                    <th>Casa</th><th>Saldo (€)</th><th>En juego (€)</th><th>Volumen</th><th>Beneficio</th><th>%Beneficio</th>
                  </tr>
                </thead>
                <tbody>${filasUsr || '<tr><td colspan="6" style="text-align:center;">Sin datos para este usuario</td></tr>'}</tbody>
              </table>
            </div>
          `;
        }
        const sidebar = document.getElementById('sidebar-historico');
        if (sidebar) {
          const h3Original = sidebar.querySelector('h3');
          if (h3Original) h3Original.style.display = 'none';
          const contOriginal = document.getElementById('contenedorMeses');
          if (contOriginal) contOriginal.style.display = 'none';
          let wrapper = document.getElementById('resumenMensualDobleAdmin');
          if (!wrapper) {
            wrapper = document.createElement('div');
            wrapper.id = 'resumenMensualDobleAdmin';
            sidebar.appendChild(wrapper);
          }
          wrapper.innerHTML = construirHtmlResumenMensualColapsable(apuestasSinProp, 'Resumen Mensual', 'usr_sel', mapaCasas);
        }
      }
    } finally {
      if (window.appState) {
        window.appState.perfil = prevPerfil;
        window.appState.esAdmin = prevEsAdmin;
      }
    }
  }

  async function cargarDashboardAdmin() {
    if (!esRolAdminReal() || typeof db === 'undefined') return;

    asegurarEstilosMovilAdmin();
    compactarFiltroFechasMovilAdmin();

    const perfilAdmin = obtenerPerfilSesion();
    const perfilesDisponibles = await listarPerfilesAdmin(perfilAdmin);
    const seleccion = obtenerSeleccionAdminActual(perfilesDisponibles, perfilAdmin);
    renderizarSelectorUsuarioAdmin(perfilesDisponibles, perfilAdmin, seleccion);

    const fechaDesde = document.getElementById('dashFiltroDesde')?.value || '';
    const fechaHasta = document.getElementById('dashFiltroHasta')?.value || '';

    const mapaCasas = {};
    const resCasasAll = await db.from('zzasesor_casas_apuestas').select('*').order('nombre', { ascending: true });
    if (!resCasasAll.error && Array.isArray(resCasasAll.data)) {
      resCasasAll.data.forEach(c => {
        mapaCasas[String(c.id)] = c;
      });
    }

    if (seleccion !== '__ADMIN__') {
      await renderizarVistaUsuarioSeleccionado(perfilAdmin, seleccion, fechaDesde, fechaHasta, mapaCasas);
      return;
    }

    let queryApAdmin = db.from('zzasesor_apuestas').select('*').order('fecha', { ascending: true });
    if (perfilAdmin && perfilAdmin.id) {
      queryApAdmin = queryApAdmin.eq('perfil_id', perfilAdmin.id);
    }
    if (fechaDesde) queryApAdmin = queryApAdmin.gte('fecha', fechaDesde + ' 00:00:00');
    if (fechaHasta) queryApAdmin = queryApAdmin.lte('fecha', fechaHasta + ' 23:59:59');

    const [resApAdmin, resTrAdmin] = await Promise.all([
      queryApAdmin,
      perfilAdmin && perfilAdmin.id
        ? db.from('zzasesor_transacciones').select('*').eq('perfil_id', perfilAdmin.id)
        : db.from('zzasesor_transacciones').select('*')
    ]);

    const apuestasAdminAll = (!resApAdmin.error && Array.isArray(resApAdmin.data)) ? resApAdmin.data : [];
    const transaccionesAdmin = (!resTrAdmin.error && Array.isArray(resTrAdmin.data)) ? resTrAdmin.data : [];
    const casasAdmin = (!resCasasAll.error && Array.isArray(resCasasAll.data) && perfilAdmin && perfilAdmin.id)
      ? resCasasAll.data.filter(c => !c.perfil_id || String(c.perfil_id) === String(perfilAdmin.id))
      : ((!resCasasAll.error && Array.isArray(resCasasAll.data)) ? resCasasAll.data : []);

    const apuestasAdminSinPropuesta = apuestasAdminAll.filter(ap => !esCasaPropuesta(ap, mapaCasas));
    const apuestasPropuesta = apuestasAdminAll.filter(ap => esCasaPropuesta(ap, mapaCasas));
    const apuestasResueltasSinPropuesta = apuestasAdminSinPropuesta.filter(r => esApuestaResueltaAdmin(r));

    const totBeneficio = apuestasAdminSinPropuesta.reduce(
      (acc, r) => acc + obtenerBeneficioEfectivoApuesta(r, false),
      0
    );
    const capitalResuelto = apuestasResueltasSinPropuesta.reduce(
      (acc, r) => acc + (parseFloat(r.cantidad) || 0),
      0
    );
    const registrosResueltos = apuestasResueltasSinPropuesta.length;

    const elBen = document.getElementById('totBeneficio');
    const elVol = document.getElementById('totVolumen');
    const elAps = document.getElementById('totApuestas');

    if (elBen) {
      actualizarEtiquetaTarjetaAdmin(elBen, 'BENEFICIO TOTAL', ['BENEFICIO TOTAL']);
      elBen.textContent = totBeneficio.toFixed(0) + ' €';
      elBen.style.color = colorNumero(totBeneficio, false);
    }
    if (elVol) {
      actualizarEtiquetaTarjetaAdmin(elVol, 'CAPITAL RESUELTO', ['VOLUMEN APOSTADO']);
      elVol.textContent = capitalResuelto.toFixed(0) + ' €';
    }
    if (elAps) {
      actualizarEtiquetaTarjetaAdmin(elAps, 'REGISTROS RESUELTOS', ['APUESTAS REGISTRADAS']);
      elAps.textContent = String(registrosResueltos);
    }

    renderizarTablaCentralAdmin(
      apuestasAdminSinPropuesta,
      apuestasPropuesta,
      casasAdmin,
      transaccionesAdmin,
      perfilAdmin && perfilAdmin.id ? perfilAdmin.id : 'admin'
    );

    actualizarSidebarAdmin(apuestasAdminSinPropuesta, apuestasPropuesta, mapaCasas);
  }

  window.addEventListener('resize', () => {
    compactarFiltroFechasMovilAdmin();
  });

  if (esRolAdminReal()) {
    window.loadDashboard = cargarDashboardAdmin;
    window.loadDashboardTablaCentral = cargarDashboardAdmin;
    window.loadEvolucionTemporal = cargarDashboardAdmin;

    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(cargarDashboardAdmin, 350);
    });
  }

  (function vigilarBarraDashboardAdminEnOtrasPestanas() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const limpiarSiNoEsDashboard = () => {
      const barra = document.getElementById('barraFiltroUsuarioDashboardAdmin');
      if (!barra) return;
      const seccionDash = document.getElementById('tab-dashboard');
      const activa = Boolean(seccionDash && (seccionDash.classList.contains('active') || seccionDash.offsetParent !== null));
      if (!activa) {
        barra.remove();
      }
    };
    document.addEventListener('click', () => setTimeout(limpiarSiNoEsDashboard, 0), true);
    window.addEventListener('hashchange', limpiarSiNoEsDashboard);
  })();
})();
