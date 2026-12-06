// ============================================================================
// dashboard_usuario.js - Dashboard completo para rol "usuario"
// ============================================================================

(function () {
  function obtenerPerfilActivo() {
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

  function esRolAdmin() {
    const perfil = obtenerPerfilActivo();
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

  function normalizarNombreCasa(nombre) {
    return String(nombre || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function esNombreCasaPropuesta(nombre) {
    return normalizarNombreCasa(nombre) === 'propuesta';
  }

  function esNombreCasaQPerdida(nombre) {
    return normalizarNombreCasa(nombre) === 'q perdida';
  }

  function asegurarEstilosMovilUsuario() {
    if (esRolAdmin()) return;
    if (document.getElementById('estilosMovilDashboardUsuario')) return;

    const style = document.createElement('style');
    style.id = 'estilosMovilDashboardUsuario';
    style.textContent = `
      @media (max-width: 640px) {
        body:not(.es-admin) #dashFiltroDesde,
        body:not(.es-admin) #dashFiltroHasta {
          min-width: 0 !important;
          width: auto !important;
          flex: 1 1 0 !important;
          padding: 4px 5px !important;
          font-size: 0.7rem !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  function compactarFiltroFechasMovil() {
    if (esRolAdmin()) return;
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
      contenedor.dataset.filtroCompactadoMovil = '1';
      contenedor.style.display = 'flex';
      contenedor.style.flexDirection = 'row';
      contenedor.style.flexWrap = 'nowrap';
      contenedor.style.alignItems = 'center';
      contenedor.style.justifyContent = 'space-between';
      contenedor.style.gap = '4px';
      contenedor.style.padding = '8px 8px';
      contenedor.style.overflowX = 'auto';

      contenedor.querySelectorAll('label').forEach(lbl => {
        lbl.style.fontSize = '0.68rem';
        lbl.style.whiteSpace = 'nowrap';
        lbl.style.margin = '0';
      });

      [desde, hasta].forEach(inp => {
        if (!inp) return;
        inp.style.minWidth = '0';
        inp.style.width = 'auto';
        inp.style.maxWidth = '106px';
        inp.style.flex = '1 1 0';
        inp.style.padding = '4px 4px';
        inp.style.fontSize = '0.68rem';
        inp.style.margin = '0';
      });

      contenedor.querySelectorAll('button').forEach(btn => {
        btn.style.padding = '4px 7px';
        btn.style.fontSize = '0.68rem';
        btn.style.whiteSpace = 'nowrap';
        btn.style.flexShrink = '0';
        btn.style.margin = '0';
      });
    } else if (contenedor.dataset.filtroCompactadoMovil === '1') {
      contenedor.style.display = '';
      contenedor.style.flexDirection = '';
      contenedor.style.flexWrap = '';
      contenedor.style.alignItems = '';
      contenedor.style.justifyContent = '';
      contenedor.style.gap = '';
      contenedor.style.padding = '';
      contenedor.style.overflowX = '';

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
    }
  }

  function esValorVerdaderoCheck(val) {
    return (
      val === true ||
      val === 1 ||
      String(val ?? '').trim().toLowerCase() === 'true' ||
      String(val ?? '').trim().toLowerCase() === 'on' ||
      String(val ?? '').trim() === '1'
    );
  }

  function esFreeBetRegistro(apuesta) {
    if (!apuesta) return false;
    if (apuesta.es_freebet !== undefined && apuesta.es_freebet !== null) {
      return esValorVerdaderoCheck(apuesta.es_freebet);
    }
    if (apuesta.freebet !== undefined && apuesta.freebet !== null) {
      return esValorVerdaderoCheck(apuesta.freebet);
    }
    if (apuesta.es_fb !== undefined && apuesta.es_fb !== null) {
      return esValorVerdaderoCheck(apuesta.es_fb);
    }
    return false;
  }

  function obtenerCantidadEnJuego(apuesta) {
    if (!apuesta || esFreeBetRegistro(apuesta)) return 0;
    const num = parseFloat(apuesta.cantidad);
    return Number.isFinite(num) ? num : 0;
  }

  function esApuestaEnCurso(apuesta) {
    if (!apuesta) return true;
    const res = String(apuesta.resultado ?? '').trim().toUpperCase();
    return !res || res === 'SIN RESULTADO' || res === '--';
  }

  function obtenerAporteBeneficioASaldo(apuesta, beneficioCalc) {
    const ben = Number.isFinite(beneficioCalc) ? beneficioCalc : (parseFloat(apuesta?.beneficio) || 0);
    if (esFreeBetRegistro(apuesta)) {
      return ben > 0 ? ben : 0;
    }
    return ben;
  }

  function actualizarEtiquetaTarjeta(elValor, textoObjetivo, textosAnteriores) {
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

  function asegurarBoxRegistrosPendientes(elResueltos) {
    let elPendientes = document.getElementById('totPendientes');
    if (elPendientes) {
      actualizarEtiquetaTarjeta(elPendientes, 'REGISTROS PENDIENTES', ['REGISTROS PENDIENTES']);
      return elPendientes;
    }

    if (!elResueltos) return null;
    const tarjetaResueltos = elResueltos.closest('.card, .kpi-card, .metric-card, .stat-card') || elResueltos.parentElement;
    if (!tarjetaResueltos || !tarjetaResueltos.parentElement) return null;

    const padre = tarjetaResueltos.parentElement;
    const computedParent = window.getComputedStyle ? window.getComputedStyle(padre) : null;
    if (computedParent && computedParent.display !== 'grid' && computedParent.display !== 'flex') {
      padre.style.display = 'flex';
      padre.style.flexWrap = 'wrap';
      padre.style.gap = padre.style.gap || '16px';
    }

    const nuevaTarjeta = tarjetaResueltos.cloneNode(true);
    nuevaTarjeta.id = 'cardRegistrosPendientesUsuario';
    nuevaTarjeta.style.flex = nuevaTarjeta.style.flex || '1 1 200px';

    const nodosTexto = nuevaTarjeta.querySelectorAll('h2, h3, h4, p, span, div, label');
    let valorAsignado = false;
    for (const nodo of nodosTexto) {
      const txt = (nodo.textContent || '').trim().toLowerCase();
      if (txt === 'apuestas registradas' || txt === 'registros resueltos') {
        nodo.textContent = 'REGISTROS PENDIENTES';
      } else if (nodo.id === 'totApuestas' || (!valorAsignado && nodo.children.length === 0 && /^\d+$/.test((nodo.textContent || '').trim()))) {
        nodo.id = 'totPendientes';
        nodo.textContent = '0';
        valorAsignado = true;
      }
    }

    if (!valorAsignado) {
      const spanVal = document.createElement('div');
      spanVal.id = 'totPendientes';
      spanVal.style.cssText = 'font-size: 1.5rem; font-weight: 700; margin-top: 6px;';
      spanVal.textContent = '0';
      nuevaTarjeta.appendChild(spanVal);
    }

    tarjetaResueltos.insertAdjacentElement('afterend', nuevaTarjeta);
    return document.getElementById('totPendientes');
  }

  function obtenerNombreCasaDeApuesta(apuesta, mapaCasas) {
    if (!apuesta) return '';
    if (apuesta.casa_nombre) return String(apuesta.casa_nombre);
    if (apuesta.casa) return String(apuesta.casa);
    if (apuesta.casa_id != null && mapaCasas && mapaCasas[String(apuesta.casa_id)]) {
      return String(mapaCasas[String(apuesta.casa_id)].nombre || '');
    }
    return '';
  }

  function esCasaPropuesta(apuesta, mapaCasas) {
    return esNombreCasaPropuesta(obtenerNombreCasaDeApuesta(apuesta, mapaCasas));
  }

  function esCasaQPerdida(apuesta, mapaCasas) {
    return esNombreCasaQPerdida(obtenerNombreCasaDeApuesta(apuesta, mapaCasas));
  }

  function tieneOnActivado(apuesta) {
    const val = apuesta.publicar_propuesta;
    return val === true || val === 1 || String(val).trim().toLowerCase() === 'true' || String(val).trim().toLowerCase() === 'on';
  }

  function esPropuestaPublicadaOn(apuesta, mapaCasas) {
    return esCasaPropuesta(apuesta, mapaCasas) && tieneOnActivado(apuesta);
  }

  function esApuestaDePropuesta(apuesta, mapaCasas) {
    return Boolean(tieneOnActivado(apuesta) || esCasaPropuesta(apuesta, mapaCasas));
  }

  function ocultarBotonNuevoRegistroUsuario() {
    if (esRolAdmin()) return;
    document.querySelectorAll('header button').forEach(btn => {
      if (btn.textContent && btn.textContent.toLowerCase().includes('nuevo registro')) {
        btn.dataset.ocultoPorRolUsuario = '1';
        btn.style.display = 'none';
      }
    });
  }

  function obtenerCuotaEfectivaPropuestaUsuario(apuesta) {
    const qMedia = parseFloat(apuesta?.q_media);
    if (!isNaN(qMedia) && qMedia > 0) return qMedia;
    const qFound = parseFloat(apuesta?.q_found);
    if (!isNaN(qFound) && qFound > 0) return qFound;
    return parseFloat(apuesta?.cuota) || 0;
  }

  function calcularBeneficioPropuestaUsuario(apuesta) {
    const cuotaEf = obtenerCuotaEfectivaPropuestaUsuario(apuesta);
    const I = parseFloat(apuesta?.cantidad) || 0;
    const G = cuotaEf;
    const L = (apuesta?.resultado || '').trim().toUpperCase();
    if (!L || G <= 0) return parseFloat(apuesta?.beneficio) || 0;
    if (L === 'HL') return -I / 2;
    if (L === 'HW') return (I * (G - 1)) / 2;
    if (L === 'DRAW') return 0;
    if (L === 'OK') return I * (G - 1);
    if (L === 'KO') return -I;
    return parseFloat(apuesta?.beneficio) || 0;
  }

  function claveEventoConcatenado(row) {
    const f = row?.fecha ? String(row.fecha).trim().slice(0, 16).toLowerCase() : '';
    const e = String(row?.evento || '').trim().toLowerCase().replace(/[–—−]/g, '-').replace(/\s+/g, ' ');
    const m = String(row?.mercado || '').trim().toLowerCase().replace(/[–—−]/g, '-').replace(/\s+/g, ' ');
    return `${f}||${e}||${m}`;
  }

  function buscarOrigenAdminParaApuesta(apuestaUsuario, propuestasAdmin) {
    if (!apuestaUsuario || !Array.isArray(propuestasAdmin) || propuestasAdmin.length === 0) return null;
    const claveUsr = claveEventoConcatenado(apuestaUsuario);
    let match = propuestasAdmin.find(p => claveEventoConcatenado(p) === claveUsr);
    if (!match) {
      match = propuestasAdmin.find(
        p => p.evento === apuestaUsuario.evento && p.mercado === apuestaUsuario.mercado
      );
    }
    return match || null;
  }

  function calcularMetricasQPerdida(apuestasUsuario, propuestasAdmin, mapaCasas) {
    const filasQPerdida = (apuestasUsuario || []).filter(ap => esCasaQPerdida(ap, mapaCasas));
    let volumen = 0;
    let beneficio = 0;
    let saldo = 0;
    let enJuego = 0;

    filasQPerdida.forEach(apUsr => {
      const origen = buscarOrigenAdminParaApuesta(apUsr, propuestasAdmin);
      const cantFila = parseFloat(apUsr.cantidad) || 0;
      const resFila = String(apUsr.resultado ?? '').trim().toUpperCase();
      const sinResultado = !resFila || resFila === 'SIN RESULTADO' || resFila === '--';
      const tipoFila = String(apUsr.tipo || origen?.tipo || '').trim().toLowerCase();

      let cuotaQPerdida = 0;
      const candidatosMedia = [origen?.q_found, origen?.q_media, apUsr.q_media];
      for (const val of candidatosMedia) {
        if (val !== null && val !== undefined && String(val).trim() !== '') {
          const num = parseFloat(String(val).replace(',', '.'));
          if (Number.isFinite(num) && num > 0) {
            cuotaQPerdida = num;
            break;
          }
        }
      }
      if (cuotaQPerdida <= 0) {
        const candidatosMin = [origen?.cuota, origen?.q_minima, apUsr.cuota];
        for (const val of candidatosMin) {
          if (val !== null && val !== undefined && String(val).trim() !== '') {
            const num = parseFloat(String(val).replace(',', '.'));
            if (Number.isFinite(num) && num > 0) {
              cuotaQPerdida = num;
              break;
            }
          }
        }
      }

      volumen += cantFila;

      let benFila = 0;
      if (sinResultado) {
        benFila = 0;
        const cantAdmin = origen && origen.cantidad !== undefined && origen.cantidad !== null
          ? (parseFloat(origen.cantidad) || 0)
          : cantFila;
        if (!esFreeBetRegistro(origen || apUsr)) {
          enJuego += cantAdmin;
        }
      } else if (tipoFila === 'sure fb' && (resFila === 'DRAW' || resFila === 'KO' || resFila === 'HL')) {
        benFila = 0;
      } else if (resFila === 'HL') {
        benFila = -cantFila / 2;
      } else if (resFila === 'HW') {
        benFila = (cantFila * (cuotaQPerdida - 1)) / 2;
      } else if (resFila === 'DRAW') {
        benFila = 0;
      } else if (resFila === 'OK') {
        benFila = cantFila * (cuotaQPerdida - 1);
      } else if (resFila === 'KO') {
        benFila = -cantFila;
      } else {
        benFila = parseFloat(apUsr.beneficio) || 0;
      }

      beneficio += benFila;
      saldo += benFila;
    });

    const pctBeneficio = volumen > 0 ? (beneficio / volumen) * 100 : 0;
    return {
      nombre: 'Q perdida',
      saldo,
      enJuego,
      volumen,
      beneficio,
      pctBeneficio
    };
  }

  function construirHtmlResumenMensual(filas, tituloBloque, idPrefijo) {
    const diasMap = {};
    filas.forEach(row => {
      if (!row.fecha) return;
      const diaStr = String(row.fecha).substring(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(diaStr)) return;

      const beneficio = idPrefijo === 'prop' ? calcularBeneficioPropuestaUsuario(row) : (parseFloat(row.beneficio) || 0);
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

    const mesesConApuestas = Object.keys(mesesMap)
      .filter(anioMes => mesesMap[anioMes].countMes > 0)
      .sort()
      .reverse();

    let bodyHtml = '';
    if (mesesConApuestas.length === 0) {
      bodyHtml = `<div style="padding: 10px 6px; color: var(--text-muted); font-size: 0.78rem;">Sin meses con apuestas registradas.</div>`;
    } else {
      mesesConApuestas.forEach(anioMes => {
        const mesData = mesesMap[anioMes];
        const [anio, mes] = anioMes.split('-');
        let nombreMes = new Date(parseInt(anio, 10), parseInt(mes, 10) - 1, 1)
          .toLocaleString('es-ES', { month: 'long', year: 'numeric' });
        nombreMes = nombreMes.charAt(0).toUpperCase() + nombreMes.slice(1);

        const colorMes = mesData.beneficioMes >= 0 ? 'var(--success)' : 'var(--danger)';
        const idContenedorDias = `dias-${idPrefijo}-${anioMes}`;

        bodyHtml += `
          <div class="mes-card" style="border: 1px solid var(--border-color); border-radius: 6px; overflow: hidden; background: rgba(255,255,255,0.02); margin-bottom: 8px;">
            <div class="mes-header" onclick="toggleResumenMesUsuario('${idContenedorDias}')" style="padding: 10px 12px; display: flex; justify-content: space-between; align-items: center; cursor: pointer; background: rgba(255,255,255,0.04);">
              <div>
                <span style="font-weight: 600; font-size: 0.85rem; display: block;">📂 ${nombreMes}</span>
                <span style="font-size: 0.7rem; color: var(--text-muted);">Vol: ${mesData.volumenMes.toFixed(2)} € | Aps: ${mesData.countMes}</span>
              </div>
              <span style="font-weight: bold; color: ${colorMes}; font-size: 0.85rem;">${mesData.beneficioMes.toFixed(0)} €</span>
            </div>
            <div id="${idContenedorDias}" class="dias-container" style="display: none; padding: 8px 12px; border-top: 1px solid var(--border-color); font-size: 0.8rem;">
        `;

        const diasOrdenados = Object.keys(mesData.dias).sort().reverse();
        diasOrdenados.forEach(dia => {
          const info = mesData.dias[dia];
          const colorDia = info.beneficioDia >= 0 ? 'var(--success)' : 'var(--danger)';
          const colorAcum = info.acumulado >= 0 ? 'var(--success)' : 'var(--danger)';

          bodyHtml += `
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

        bodyHtml += `
            </div>
          </div>
        `;
      });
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

  function obtenerOrdenManualCasas(perfilId) {
    try {
      const raw = localStorage.getItem(`zzasesor_orden_casas_dash_${perfilId || 'default'}`);
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.map(String);
      }
    } catch (_) {}
    return [];
  }

  function guardarOrdenManualCasas(perfilId, idsOrdenados) {
    try {
      localStorage.setItem(`zzasesor_orden_casas_dash_${perfilId || 'default'}`, JSON.stringify(idsOrdenados));
    } catch (_) {}
  }

  window.moverCasaHorizontalUsuario = function (keyCasa, direccion) {
    const perfil = obtenerPerfilActivo();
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

    guardarOrdenManualCasas(perfilId, ordenActual);
    cargarDatosDashboardUsuario();
  };

  function renderizarTablaCentralUsuario(apuestasUsuario, casasUsuario, transaccionesUsuario, propuestasAdmin, mapaCasas) {
    const contenedor = document.getElementById('tablaCasasRendimiento');
    if (!contenedor) return;

    const esMovil = window.innerWidth <= 640;
    const perfil = obtenerPerfilActivo();
    const perfilId = perfil && perfil.id ? perfil.id : 'default';

    const casasFiltradas = (casasUsuario || []).filter(c => {
      const nom = normalizarNombreCasa(c.nombre);
      return !c.es_ficticia_admin && nom !== 'propuesta' && nom !== 'q perdida';
    });

    const grupos = new Map();
    casasFiltradas.forEach(c => {
      grupos.set(String(c.id), { key: String(c.id), nombre: c.nombre, apuestas: [], transacciones: [] });
    });

    (apuestasUsuario || []).forEach(ap => {
      if (esCasaQPerdida(ap, mapaCasas)) return;
      const key = ap.casa_id != null ? String(ap.casa_id) : '__sin_casa__';
      if (!grupos.has(key)) {
        const nombreFallback = key === '__sin_casa__' ? '(Sin casa asociada)' : `Casa #${key}`;
        grupos.set(key, { key, nombre: nombreFallback, apuestas: [], transacciones: [] });
      }
      grupos.get(key).apuestas.push(ap);
    });

    (transaccionesUsuario || []).forEach(tr => {
      const nombreTr = normalizarNombreCasa(tr.casa);
      if (!nombreTr || nombreTr === 'propuesta' || nombreTr === 'q perdida') return;
      for (const [, g] of grupos.entries()) {
        if (normalizarNombreCasa(g.nombre) === nombreTr) {
          g.transacciones.push(tr);
          break;
        }
      }
    });

    let listaFilasData = [];
    for (const [key, g] of grupos.entries()) {
      if (g.apuestas.length === 0 && g.transacciones.length === 0 && key !== '__sin_casa__') continue;

      const sumTrans = g.transacciones.reduce((acc, t) => acc + (parseFloat(t.importe) || 0), 0);
      const benCasa = g.apuestas.reduce((acc, a) => acc + (parseFloat(a.beneficio) || 0), 0);
      const aporteSaldoApuestas = g.apuestas.reduce(
        (acc, a) => acc + obtenerAporteBeneficioASaldo(a, parseFloat(a.beneficio) || 0),
        0
      );
      const enJuego = g.apuestas
        .filter(a => esApuestaEnCurso(a))
        .reduce((acc, a) => acc + obtenerCantidadEnJuego(a), 0);
      const enJuegoSaldo = g.apuestas
        .filter(a => esApuestaEnCurso(a) && (a.tipo || '').trim().toLowerCase() !== 'sure fb')
        .reduce((acc, a) => acc + obtenerCantidadEnJuego(a), 0);

      const saldoCasa = (sumTrans + aporteSaldoApuestas) - enJuegoSaldo;
      const volCasa = g.apuestas.reduce((acc, a) => acc + (parseFloat(a.cantidad) || 0), 0);
      const pctCasa = volCasa > 0 ? (benCasa / volCasa) * 100 : 0;

      listaFilasData.push({
        key,
        nombre: g.nombre,
        saldoCasa,
        enJuego,
        volCasa,
        benCasa,
        pctCasa
      });
    }

    const ordenGuardado = obtenerOrdenManualCasas(perfilId);
    if (ordenGuardado.length > 0) {
      listaFilasData.sort((a, b) => {
        const ia = ordenGuardado.indexOf(String(a.key));
        const ib = ordenGuardado.indexOf(String(b.key));
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });
    }

    let totSaldo = 0;
    let totEnJuego = 0;
    let totVolumen = 0;
    let totBeneficio = 0;
    let filasHtml = '';

    const estiloCeldaCasa = esMovil
      ? 'position: sticky; left: 0; background: #fffdf2; font-weight: bold; z-index: 20; color: #1f2937; max-width: 78px; width: 78px; padding: 6px 5px; font-size: clamp(0.64rem, 2.2vw, 0.74rem);'
      : 'position: sticky; left: 0; background: #fffdf2; font-weight: bold; z-index: 20; color: #1f2937;';

    const estiloCeldaDato = esMovil
      ? 'padding: 6px 5px; font-size: clamp(0.64rem, 2.2vw, 0.74rem);'
      : '';

    listaFilasData.forEach((item, idx) => {
      totSaldo += item.saldoCasa;
      totEnJuego += item.enJuego;
      totVolumen += item.volCasa;
      totBeneficio += item.benCasa;

      const esPrimera = idx === 0;
      const esUltima = idx === listaFilasData.length - 1;

      const flechasHtml = esMovil
        ? ''
        : `
          <span style="display: inline-flex; gap: 3px;">
            <button type="button" onclick="moverCasaHorizontalUsuario('${escaparHtml(item.key)}', -1)" ${esPrimera ? 'disabled' : ''} title="Subir posición" style="background: #fef08a; color: #713f12; border: 1px solid #eab308; border-radius: 3px; padding: 1px 5px; font-size: 0.7rem; cursor: ${esPrimera ? 'not-allowed' : 'pointer'}; opacity: ${esPrimera ? '0.35' : '1'};">▲</button>
            <button type="button" onclick="moverCasaHorizontalUsuario('${escaparHtml(item.key)}', 1)" ${esUltima ? 'disabled' : ''} title="Bajar posición" style="background: #fef08a; color: #713f12; border: 1px solid #eab308; border-radius: 3px; padding: 1px 5px; font-size: 0.7rem; cursor: ${esUltima ? 'not-allowed' : 'pointer'}; opacity: ${esUltima ? '0.35' : '1'};">▼</button>
          </span>
        `;

      filasHtml += `
        <tr data-casa-key="${escaparHtml(item.key)}" style="background: #fffdf2; color: #1f2937;">
          <td style="${estiloCeldaCasa}">
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 4px; min-width: 0;">
              <span title="${escaparHtml(item.nombre)}" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block;">${escaparHtml(item.nombre)}</span>
              ${flechasHtml}
            </div>
          </td>
          <td style="${estiloCeldaDato} font-weight: bold; color: ${item.saldoCasa >= 0 ? '#15803d' : '#b91c1c'};">${item.saldoCasa.toFixed(0)} €</td>
          <td style="${estiloCeldaDato}">${item.enJuego.toFixed(0)} €</td>
          <td style="${estiloCeldaDato} background: rgba(20, 184, 166, 0.12); color: #1f2937;">${item.volCasa.toFixed(0)} €</td>
          <td style="${estiloCeldaDato} background: rgba(20, 184, 166, 0.12); color: ${item.benCasa >= 0 ? '#15803d' : '#b91c1c'};">${item.benCasa.toFixed(0)} €</td>
          <td style="${estiloCeldaDato} background: rgba(20, 184, 166, 0.12); color: #1f2937;">${item.pctCasa.toFixed(1)}%</td>
        </tr>
      `;
    });

    if (!filasHtml) {
      filasHtml = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 18px; color: #4b5563;">Sin registros de apuestas para este usuario.</td>
        </tr>
      `;
    }

    const totPct = totVolumen > 0 ? (totBeneficio / totVolumen) * 100 : 0;
    const qPerdida = calcularMetricasQPerdida(apuestasUsuario, propuestasAdmin, mapaCasas);

    const filaQPerdidaHtml = `
      <tr data-casa-key="__q_perdida__" style="background: #fef3c7; color: #1f2937; border-top: 2px solid #d97706;">
        <td style="position: sticky; left: 0; background: #fde68a; font-weight: bold; z-index: 20; color: #78350f; ${esMovil ? 'max-width: 78px; width: 78px; padding: 6px 5px; font-size: clamp(0.64rem, 2.2vw, 0.74rem);' : ''}">
          <span title="Q perdida" style="overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block;">${escaparHtml(qPerdida.nombre)}</span>
        </td>
        <td style="${estiloCeldaDato} font-weight: bold; color: ${qPerdida.saldo >= 0 ? '#15803d' : '#b91c1c'};">${qPerdida.saldo.toFixed(0)} €</td>
        <td style="${estiloCeldaDato} font-weight: 600;">${qPerdida.enJuego.toFixed(0)} €</td>
        <td style="${estiloCeldaDato} background: rgba(245, 158, 11, 0.16); font-weight: 600; color: #1f2937;">${qPerdida.volumen.toFixed(0)} €</td>
        <td style="${estiloCeldaDato} background: rgba(245, 158, 11, 0.16); font-weight: bold; color: ${qPerdida.beneficio >= 0 ? '#15803d' : '#b91c1c'};">${qPerdida.beneficio.toFixed(0)} €</td>
        <td style="${estiloCeldaDato} background: rgba(245, 158, 11, 0.16); font-weight: 600; color: #1f2937;">${qPerdida.pctBeneficio.toFixed(1)}%</td>
      </tr>
    `;

    contenedor.innerHTML = `
      <div class="card" style="margin-top: 20px; overflow-x: auto; background: #fffbeb; color: #1f2937; border: 1px solid #fde68a; padding: ${esMovil ? '10px 8px' : ''};">
        <h3 style="margin-bottom: 12px; font-size: ${esMovil ? '0.82rem' : '0.9rem'}; color: #1f2937;">
          Análisis por casa de apuestas
        </h3>
        <div class="table-container" style="max-height: 540px; overflow-y: auto; position: relative;">
          <table style="font-size: ${esMovil ? 'clamp(0.64rem, 2.2vw, 0.74rem)' : '0.75rem'}; white-space: nowrap; border-collapse: separate; border-spacing: 0; width: 100%;">
            <thead>
              <tr>
                <th style="position: sticky; top: 0; left: 0; background: #fef08a; color: #713f12; z-index: 30; ${esMovil ? 'max-width: 78px; width: 78px; padding: 6px 5px;' : ''}">Casa</th>
                <th style="position: sticky; top: 0; background: #fef08a; color: #713f12; z-index: 15; ${esMovil ? 'padding: 6px 5px;' : ''}">Saldo (€)</th>
                <th style="position: sticky; top: 0; background: #fef08a; color: #713f12; z-index: 15; ${esMovil ? 'padding: 6px 5px;' : ''}">En juego (€)</th>
                <th style="position: sticky; top: 0; background: #99f6e4; color: #134e4a; z-index: 15; ${esMovil ? 'padding: 6px 5px;' : ''}">Volumen</th>
                <th style="position: sticky; top: 0; background: #99f6e4; color: #134e4a; z-index: 15; ${esMovil ? 'padding: 6px 5px;' : ''}">Beneficio</th>
                <th style="position: sticky; top: 0; background: #99f6e4; color: #134e4a; z-index: 15; ${esMovil ? 'padding: 6px 5px;' : ''}">%Beneficio</th>
              </tr>
            </thead>
            <tbody>
              ${filasHtml}
              <tr style="background: #facc15; font-weight: bold; color: #1f2937; border-top: 2px solid #ca8a04;">
                <td style="position: sticky; left: 0; z-index: 22; background: #facc15; font-weight: bold; color: #1f2937; ${esMovil ? 'max-width: 78px; width: 78px; padding: 6px 5px;' : ''}">TOTALES</td>
                <td style="background: #fde047; font-weight: bold; color: ${totSaldo >= 0 ? '#15803d' : '#b91c1c'}; ${esMovil ? 'padding: 6px 5px;' : ''}">${totSaldo.toFixed(0)} €</td>
                <td style="background: #fde047; font-weight: bold; color: #1f2937; ${esMovil ? 'padding: 6px 5px;' : ''}">${totEnJuego.toFixed(0)} €</td>
                <td style="background: #a7f3d0; font-weight: bold; color: #1f2937; ${esMovil ? 'padding: 6px 5px;' : ''}">${totVolumen.toFixed(0)} €</td>
                <td style="background: #a7f3d0; font-weight: bold; color: ${totBeneficio >= 0 ? '#15803d' : '#b91c1c'}; ${esMovil ? 'padding: 6px 5px;' : ''}">${totBeneficio.toFixed(0)} €</td>
                <td style="background: #a7f3d0; font-weight: bold; color: #1f2937; ${esMovil ? 'padding: 6px 5px;' : ''}">${totPct.toFixed(1)}%</td>
              </tr>
              ${filaQPerdidaHtml}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  window.toggleResumenMesUsuario = function (idElemento) {
    const el = document.getElementById(idElemento);
    if (el) {
      el.style.display = el.style.display === 'none' ? 'block' : 'none';
    }
  };

  async function cargarDatosDashboardUsuario(reintentos = 0) {
    if (esRolAdmin()) return;

    asegurarEstilosMovilUsuario();
    compactarFiltroFechasMovil();

    if (typeof db === 'undefined') {
      if (reintentos < 10) {
        setTimeout(() => cargarDatosDashboardUsuario(reintentos + 1), 250);
      }
      return;
    }

    try {
      ocultarBotonNuevoRegistroUsuario();

      const perfil = obtenerPerfilActivo();
      const fechaDesde = document.getElementById('dashFiltroDesde')?.value || '';
      const fechaHasta = document.getElementById('dashFiltroHasta')?.value || '';

      const mapaCasas = {};
      let casasUsuario = [];
      const resCasas = await db.from('zzasesor_casas_apuestas').select('*').order('nombre', { ascending: true });
      if (!resCasas.error && Array.isArray(resCasas.data)) {
        casasUsuario = perfil && perfil.id
          ? resCasas.data.filter(c => !c.perfil_id || String(c.perfil_id) === String(perfil.id))
          : resCasas.data;
        resCasas.data.forEach(c => {
          mapaCasas[String(c.id)] = c;
        });
      }

      let queryApUsuario = db.from('zzasesor_apuestas').select('*').order('fecha', { ascending: true });
      if (perfil && perfil.id) {
        queryApUsuario = queryApUsuario.eq('perfil_id', perfil.id);
      }
      if (fechaDesde) queryApUsuario = queryApUsuario.gte('fecha', fechaDesde + ' 00:00:00');
      if (fechaHasta) queryApUsuario = queryApUsuario.lte('fecha', fechaHasta + ' 23:59:59');

      const resApUsuario = await queryApUsuario;
      if (resApUsuario.error) {
        console.error('Error cargando apuestas del usuario en dashboard:', resApUsuario.error.message);
        return;
      }

      let queryApPropuesta = db
        .from('zzasesor_apuestas')
        .select('*')
        .eq('publicar_propuesta', true)
        .order('fecha', { ascending: true });
      if (fechaDesde) queryApPropuesta = queryApPropuesta.gte('fecha', fechaDesde + ' 00:00:00');
      if (fechaHasta) queryApPropuesta = queryApPropuesta.lte('fecha', fechaHasta + ' 23:59:59');

      const resApPropuesta = await queryApPropuesta;
      const apuestasPropuestaCrudas = (!resApPropuesta.error && Array.isArray(resApPropuesta.data))
        ? resApPropuesta.data
        : [];

      let transaccionesUsuario = [];
      const resTr = await db.from('zzasesor_transacciones').select('*');
      if (!resTr.error && Array.isArray(resTr.data)) {
        transaccionesUsuario = perfil && perfil.id
          ? resTr.data.filter(t => !t.perfil_id || String(t.perfil_id) === String(perfil.id))
          : resTr.data;
      }

      const listaUsuario = Array.isArray(resApUsuario.data) ? resApUsuario.data : [];
      const apuestasUsuarioSinPropuesta = listaUsuario.filter(ap => !esApuestaDePropuesta(ap, mapaCasas));
      const apuestasSinQPerdida = apuestasUsuarioSinPropuesta.filter(r => !esCasaQPerdida(r, mapaCasas));
      const apuestasResueltasSinQPerdida = apuestasSinQPerdida.filter(r => !esApuestaEnCurso(r));

      const apuestasSoloPropuesta = apuestasPropuestaCrudas.filter(ap =>
        esPropuestaPublicadaOn(ap, mapaCasas)
      );

      // Beneficio total = suma de beneficio de apuestas reales del usuario excluyendo Propuesta y Q perdida
      const totBeneficio = apuestasSinQPerdida.reduce((acc, r) => acc + (parseFloat(r.beneficio) || 0), 0);

      // Capital resuelto = suma de cantidad SOLO de apuestas resueltas (excluyendo pendientes y Q perdida)
      const capitalResuelto = apuestasResueltasSinQPerdida
        .reduce((acc, r) => acc + (parseFloat(r.cantidad) || 0), 0);

      const registrosPendientes = apuestasSinQPerdida.filter(r => esApuestaEnCurso(r)).length;
      const registrosResueltos = apuestasSinQPerdida.filter(r => !esApuestaEnCurso(r)).length;

      const elBen = document.getElementById('totBeneficio');
      const elVol = document.getElementById('totVolumen');
      const elAps = document.getElementById('totApuestas');
      const elPend = asegurarBoxRegistrosPendientes(elAps);

      if (elBen) {
        elBen.textContent = totBeneficio.toFixed(0) + ' €';
        elBen.style.color = totBeneficio >= 0 ? 'var(--success)' : 'var(--danger)';
      }
      if (elVol) {
        actualizarEtiquetaTarjeta(elVol, 'CAPITAL RESUELTO', ['VOLUMEN APOSTADO']);
        elVol.textContent = capitalResuelto.toFixed(0) + ' €';
      }
      if (elAps) {
        actualizarEtiquetaTarjeta(elAps, 'REGISTROS RESUELTOS', ['APUESTAS REGISTRADAS']);
        elAps.textContent = String(registrosResueltos);
      }
      if (elPend) {
        actualizarEtiquetaTarjeta(elPend, 'REGISTROS PENDIENTES', ['REGISTROS PENDIENTES']);
        elPend.textContent = String(registrosPendientes);
      }

      renderizarTablaCentralUsuario(
        apuestasUsuarioSinPropuesta,
        casasUsuario,
        transaccionesUsuario,
        apuestasSoloPropuesta,
        mapaCasas
      );

      const sidebar = document.getElementById('sidebar-historico');
      if (sidebar) {
        const h3Original = sidebar.querySelector('h3');
        if (h3Original) h3Original.style.display = 'none';
        const contOriginal = document.getElementById('contenedorMeses');
        if (contOriginal) contOriginal.style.display = 'none';

        let wrapper = document.getElementById('resumenMensualDobleUsuario');
        if (!wrapper) {
          wrapper = document.createElement('div');
          wrapper.id = 'resumenMensualDobleUsuario';
          sidebar.appendChild(wrapper);
        }

        wrapper.innerHTML =
          construirHtmlResumenMensual(apuestasSinQPerdida, 'Resumen Mensual', 'usr') +
          construirHtmlResumenMensual(apuestasSoloPropuesta, 'Resumen Mensual Q_medio', 'prop');
      }
    } catch (err) {
      console.error('Error inesperado en cargarDatosDashboardUsuario:', err);
    }
  }

  window.addEventListener('resize', () => {
    compactarFiltroFechasMovil();
  });

  window.loadDashboard = cargarDatosDashboardUsuario;
  window.loadDashboardTablaCentral = cargarDatosDashboardUsuario;
  window.loadEvolucionTemporal = cargarDatosDashboardUsuario;
  window.refrescarDashboardEnJuego = cargarDatosDashboardUsuario;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      setTimeout(cargarDatosDashboardUsuario, 350);
    });
  } else {
    setTimeout(cargarDatosDashboardUsuario, 350);
  }
})();
