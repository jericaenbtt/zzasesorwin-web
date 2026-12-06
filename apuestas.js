// ============================================================================
// apuestas.js - Gestion de Apuestas por perfil (zzasesor_apuestas)
// ============================================================================

var campoOrdenActual = null;      // 'cuota', 'error_pct', 'k_pct' o null
var direccionOrdenAsc = true;
if (typeof globalThis.casasMap === 'undefined') {
  globalThis.casasMap = {};
}
var nombresTodasCasasMap = {};
var idsCasasPropuesta = [];
var idsCasasQPerdida = [];
var ofertasPropuestasAdminCache = [];
var perfilesApuestasMap = {};
var usuariosSeleccionadosApuestasFiltro = []; // array de perfil_id (string)
var filasConcatenadasUsuarioMap = {};       // idFilaVirtual -> { origenAdmin, registroUsuario, tieneRegistroUsuario }
var detallesRegistroUsuarioMap = {};        // filaIdStr -> { evento, liga, mercado, qMinima, libre }
var observadorBotonesApuestasMovil = null;

function obtenerPerfilApuesta() {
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

function esAdminApuesta() {
  return Boolean(window.appState?.esAdmin || obtenerPerfilApuesta()?.rol === 'admin');
}

function escaparHtmlApuesta(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizarNombreCasaApuesta(nom) {
  return String(nom || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function esNombrePropuestaApuesta(nom) {
  return normalizarNombreCasaApuesta(nom) === 'propuesta';
}

function esNombreQPerdidaApuesta(nom) {
  return normalizarNombreCasaApuesta(nom) === 'q perdida';
}

function esMovilApuestas() {
  return typeof window !== 'undefined' && window.innerWidth <= 640;
}

function leerValorActualElemento(idEl, fallback) {
  const el = document.getElementById(idEl);
  if (el && el.value !== undefined && el.value !== null && String(el.value).trim() !== '') {
    return String(el.value).trim();
  }
  return fallback !== undefined && fallback !== null ? String(fallback).trim() : '';
}

window.mostrarDetalleRegistroUsuario = function (filaIdStr) {
  const idStr = String(filaIdStr);
  const base = detallesRegistroUsuarioMap[idStr] || {};

  const eventoVal = leerValorActualElemento(`evento_${idStr}`, base.evento);
  const ligaVal = leerValorActualElemento(`liga_${idStr}`, base.liga);
  const mercadoVal = leerValorActualElemento(`mercado_${idStr}`, base.mercado);
  const qMinimaVal = leerValorActualElemento(`cuota_${idStr}`, base.qMinima);
  const libreVal = leerValorActualElemento(`libre_${idStr}`, base.libre);

  const lineas = [
    `Evento: ${eventoVal || '(vacío)'}`,
    `Liga: ${ligaVal || '(vacío)'}`,
    `Mercado: ${mercadoVal || '(vacío)'}`,
    `Q_mínima: ${qMinimaVal || '(vacío)'}`,
    `Libre: ${libreVal || '(vacío)'}`
  ].join('\n');

  const existente = document.getElementById('modalDetalleRegistroUsuario');
  if (existente) existente.remove();

  const overlay = document.createElement('div');
  overlay.id = 'modalDetalleRegistroUsuario';
  overlay.style.cssText = [
    'position: fixed;',
    'inset: 0;',
    'background: rgba(15, 23, 42, 0.65);',
    'display: flex;',
    'align-items: center;',
    'justify-content: center;',
    'padding: 16px;',
    'z-index: 10000;'
  ].join(' ');

  const caja = document.createElement('div');
  caja.style.cssText = [
    'background: #ffffff;',
    'color: #0f172a;',
    'border: 2px solid #0ea5e9;',
    'border-radius: 12px;',
    'max-width: 460px;',
    'width: 100%;',
    'padding: 16px 18px;',
    'box-shadow: 0 16px 36px rgba(0, 0, 0, 0.35);'
  ].join(' ');

  const titulo = document.createElement('div');
  titulo.style.cssText = 'font-weight: 700; font-size: 0.95rem; color: #0369a1; margin-bottom: 10px;';
  titulo.textContent = 'Detalle del registro';

  const cuerpo = document.createElement('div');
  cuerpo.style.cssText = 'font-size: 0.88rem; line-height: 1.55; white-space: pre-line; word-break: break-word; margin-bottom: 14px; color: #1e293b;';
  cuerpo.textContent = lineas;

  const btnCerrar = document.createElement('button');
  btnCerrar.type = 'button';
  btnCerrar.textContent = 'Cerrar';
  btnCerrar.style.cssText = [
    'background: #0ea5e9;',
    'color: #ffffff;',
    'border: none;',
    'border-radius: 7px;',
    'padding: 7px 14px;',
    'font-size: 0.8rem;',
    'font-weight: 600;',
    'cursor: pointer;',
    'float: right;'
  ].join(' ');
  btnCerrar.onclick = () => overlay.remove();

  overlay.onclick = (e) => {
    if (e.target === overlay) overlay.remove();
  };

  caja.appendChild(titulo);
  caja.appendChild(cuerpo);
  caja.appendChild(btnCerrar);
  overlay.appendChild(caja);
  document.body.appendChild(overlay);
};

function construirEventoConBotonInfo(filaIdStr, eventoTexto, estiloInput, disabledAttr) {
  return `
    <div style="display: flex; align-items: center; gap: 3px; min-width: 0;">
      <input type="text" id="evento_${escaparHtmlApuesta(filaIdStr)}" value="${escaparHtmlApuesta(eventoTexto)}" title="${escaparHtmlApuesta(eventoTexto)}" style="${estiloInput}" ${disabledAttr}>
      <button type="button" onclick="mostrarDetalleRegistroUsuario('${escaparHtmlApuesta(filaIdStr)}')" title="Detalle del registro" style="flex-shrink: 0; width: 18px; height: 18px; padding: 0; border-radius: 50%; border: 1px solid #0284c7; background: #e0f2fe; color: #0369a1; font-size: 0.68rem; font-weight: 800; line-height: 1; display: inline-flex; align-items: center; justify-content: center; cursor: pointer;">i</button>
    </div>
  `;
}

function aplicarTextoCortoBotonMovil(btn, textoCorto) {
  if (!btn) return;
  if (!btn.dataset.textoOriginalApuestas) {
    const rawOriginal = (btn.textContent || '').trim();
    if (!/registro manual/i.test(rawOriginal)) {
      btn.dataset.textoOriginalApuestas = rawOriginal;
    }
  }

  if (esMovilApuestas()) {
    const textoActualLimpio = (btn.textContent || '').replace(/\s+/g, ' ').trim();
    if (textoActualLimpio !== textoCorto) {
      const icono = btn.querySelector('i, svg');
      if (icono) {
        const clonarIcono = icono.cloneNode(true);
        btn.innerHTML = '';
        btn.appendChild(clonarIcono);
        btn.appendChild(document.createTextNode(' ' + textoCorto));
      } else {
        btn.textContent = textoCorto;
      }
    }
    btn.style.flex = '1 1 0';
    btn.style.minWidth = '0';
    btn.style.padding = '6px 6px';
    btn.style.fontSize = '0.68rem';
    btn.style.whiteSpace = 'nowrap';
    btn.style.overflow = 'hidden';
    btn.style.textOverflow = 'ellipsis';
    btn.style.borderRadius = '8px';
    btn.style.fontWeight = '600';
  } else if (btn.dataset.textoOriginalApuestas) {
    const actualSinEspacios = (btn.textContent || '').replace(/\s+/g, ' ').trim();
    if (actualSinEspacios !== btn.dataset.textoOriginalApuestas) {
      const icono = btn.querySelector('i, svg');
      if (icono) {
        const clonarIcono = icono.cloneNode(true);
        btn.innerHTML = '';
        btn.appendChild(clonarIcono);
        btn.appendChild(document.createTextNode(' ' + btn.dataset.textoOriginalApuestas));
      } else {
        btn.textContent = btn.dataset.textoOriginalApuestas;
      }
    }
    btn.style.flex = '';
    btn.style.minWidth = '';
    btn.style.padding = '';
    btn.style.fontSize = '';
    btn.style.whiteSpace = '';
    btn.style.overflow = '';
    btn.style.textOverflow = '';
  }
}

function ajustarControlesSuperioresApuestasMovil() {
  const seccion = document.getElementById('tab-apuestas');
  if (!seccion) return;

  const desde = document.getElementById('filtroDesde');
  const hasta = document.getElementById('filtroHasta');

  if (desde || hasta) {
    const ref = desde || hasta;
    let filaFechas = ref.closest('.filtros-fecha, .date-filters, .filter-row');
    if (!filaFechas || filaFechas === seccion) {
      let cand = ref.parentElement;
      for (let i = 0; i < 4 && cand && cand !== seccion; i++) {
        if (hasta && cand.contains(hasta)) {
          filaFechas = cand;
          break;
        }
        cand = cand.parentElement;
      }
    }

    if (filaFechas && esMovilApuestas()) {
      filaFechas.dataset.compactadoMovil = '1';
      filaFechas.style.display = 'flex';
      filaFechas.style.flexDirection = 'row';
      filaFechas.style.flexWrap = 'nowrap';
      filaFechas.style.alignItems = 'center';
      filaFechas.style.justifyContent = 'space-between';
      filaFechas.style.gap = '4px';
      filaFechas.style.padding = '6px 8px';
      filaFechas.style.overflowX = 'auto';

      filaFechas.querySelectorAll('label').forEach(lbl => {
        lbl.style.fontSize = '0.68rem';
        lbl.style.whiteSpace = 'nowrap';
        lbl.style.margin = '0';
      });

      [desde, hasta].forEach(inp => {
        if (!inp) return;
        inp.style.minWidth = '0';
        inp.style.width = 'auto';
        inp.style.maxWidth = '102px';
        inp.style.flex = '1 1 0';
        inp.style.padding = '4px 4px';
        inp.style.fontSize = '0.68rem';
        inp.style.height = '24px';
        inp.style.margin = '0';
      });

      filaFechas.querySelectorAll('button').forEach(btn => {
        btn.style.padding = '4px 7px';
        btn.style.fontSize = '0.68rem';
        btn.style.whiteSpace = 'nowrap';
        btn.style.flexShrink = '0';
        btn.style.margin = '0';
      });
    } else if (filaFechas && filaFechas.dataset.compactadoMovil === '1') {
      filaFechas.style.display = '';
      filaFechas.style.flexDirection = '';
      filaFechas.style.flexWrap = '';
      filaFechas.style.alignItems = '';
      filaFechas.style.justifyContent = '';
      filaFechas.style.gap = '';
      filaFechas.style.padding = '';
      filaFechas.style.overflowX = '';
      [desde, hasta].forEach(inp => {
        if (!inp) return;
        inp.style.minWidth = '';
        inp.style.width = '';
        inp.style.maxWidth = '';
        inp.style.flex = '';
        inp.style.padding = '';
        inp.style.fontSize = '';
        inp.style.height = '';
        inp.style.margin = '';
      });
    }
  }

  if (esAdminApuesta()) return;

  const botones = Array.from(seccion.querySelectorAll('button'));
  const btnManual = botones.find(b => {
    const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
    const idOrTitle = `${b.id || ''} ${b.title || ''} ${b.getAttribute('onclick') || ''}`;
    return /registrar apuesta|registro manual|nueva apuesta/i.test(txt) || /nuevaApuesta|registrarApuesta|manual/i.test(idOrTitle);
  });
  const btnExportar = botones.find(b => /exportar vista|exportar/i.test((b.textContent || '').trim()));
  const btnActualizar = botones.find(b => /^actualizar$/i.test((b.textContent || '').trim()));

  aplicarTextoCortoBotonMovil(btnManual, 'Registro manual');
  aplicarTextoCortoBotonMovil(btnExportar, 'Exportar');
  aplicarTextoCortoBotonMovil(btnActualizar, 'Actualizar');

  const encontrados = [btnManual, btnExportar, btnActualizar].filter(Boolean);
  if (encontrados.length >= 2) {
    let barraBotones = encontrados[0].parentElement;
    for (let i = 0; i < 3 && barraBotones && barraBotones !== seccion; i++) {
      if (encontrados.every(b => barraBotones.contains(b))) break;
      barraBotones = barraBotones.parentElement;
    }

    if (barraBotones && esMovilApuestas()) {
      barraBotones.dataset.filaBotonesMovil = '1';
      barraBotones.style.display = 'flex';
      barraBotones.style.flexDirection = 'row';
      barraBotones.style.flexWrap = 'nowrap';
      barraBotones.style.alignItems = 'center';
      barraBotones.style.justifyContent = 'space-between';
      barraBotones.style.gap = '6px';
      barraBotones.style.marginTop = '8px';
      barraBotones.style.marginBottom = '10px';
      barraBotones.style.width = '100%';
    } else if (barraBotones && barraBotones.dataset.filaBotonesMovil === '1') {
      barraBotones.style.display = '';
      barraBotones.style.flexDirection = '';
      barraBotones.style.flexWrap = '';
      barraBotones.style.alignItems = '';
      barraBotones.style.justifyContent = '';
      barraBotones.style.gap = '';
      barraBotones.style.marginTop = '';
      barraBotones.style.marginBottom = '';
      barraBotones.style.width = '';
    }
  }

  if (!observadorBotonesApuestasMovil && typeof MutationObserver !== 'undefined') {
    observadorBotonesApuestasMovil = new MutationObserver(() => {
      if (esAdminApuesta()) return;
      const secc = document.getElementById('tab-apuestas');
      if (!secc) return;
      const bManual = Array.from(secc.querySelectorAll('button')).find(b => {
        const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
        return /registrar apuesta/i.test(txt);
      });
      if (bManual && esMovilApuestas()) {
        observadorBotonesApuestasMovil.disconnect();
        aplicarTextoCortoBotonMovil(bManual, 'Registro manual');
        observadorBotonesApuestasMovil.observe(secc, { childList: true, subtree: true, characterData: true });
      }
    });
    observadorBotonesApuestasMovil.observe(seccion, { childList: true, subtree: true, characterData: true });
  }
}

function fijarColumnaAccionesYEstilosTabla() {
  const seccion = document.getElementById('tab-apuestas');
  if (!seccion) return;
  const tabla = seccion.querySelector('table');
  if (!tabla) return;

  const movil = esMovilApuestas();
  tabla.style.fontSize = movil ? 'clamp(0.64rem, 2.1vw, 0.74rem)' : '0.78rem';
  tabla.style.borderCollapse = 'separate';
  tabla.style.borderSpacing = '0';

  const ths = Array.from(tabla.querySelectorAll('thead th'));
  ths.forEach((th, idx) => {
    const esAcciones = idx === 0 || identificarClaveColumnaTh(th) === 'acciones';
    if (esAcciones) {
      th.style.position = 'sticky';
      th.style.left = '0';
      th.style.zIndex = '35';
      th.style.background = '#0ea5e9';
      th.style.color = '#ffffff';
      th.style.boxShadow = '2px 0 6px rgba(15, 23, 42, 0.25)';
      th.style.padding = movil ? '5px 4px' : '6px 7px';
      th.style.fontSize = movil ? '0.65rem' : '0.74rem';
    } else {
      th.style.padding = movil ? '5px 5px' : '6px 7px';
      th.style.fontSize = movil ? '0.65rem' : '0.74rem';
    }
  });

  tabla.querySelectorAll('tbody tr').forEach((tr, rowIdx) => {
    const esPar = rowIdx % 2 === 1;
    const fondoBaseAcciones = esPar ? '#bae6fd' : '#f0f9ff';

    const primeraCelda = tr.querySelector('td:first-child');
    if (primeraCelda) {
      primeraCelda.style.position = 'sticky';
      primeraCelda.style.left = '0';
      primeraCelda.style.zIndex = '25';
      primeraCelda.style.background = fondoBaseAcciones;
      primeraCelda.style.boxShadow = '2px 0 6px rgba(15, 23, 42, 0.24)';
      primeraCelda.style.padding = movil ? '4px 4px' : '5px 6px';

      primeraCelda.querySelectorAll('button').forEach(btn => {
        if (movil) {
          btn.style.padding = '3px 5px';
          btn.style.fontSize = '0.66rem';
          btn.style.lineHeight = '1.1';
        } else {
          btn.style.padding = '3px 6px';
          btn.style.fontSize = '0.72rem';
          btn.style.lineHeight = '1.15';
        }
      });
    }

    if (movil) {
      tr.querySelectorAll('td:not(:first-child)').forEach(td => {
        td.style.padding = '4px 4px';
        td.style.fontSize = '0.65rem';
        td.querySelectorAll('input:not([type="checkbox"]), select').forEach(ctrl => {
          ctrl.style.padding = '2px 4px';
          ctrl.style.fontSize = '0.65rem';
          ctrl.style.height = '24px';
          ctrl.style.maxWidth = ctrl.tagName === 'SELECT' ? '86px' : '76px';
        });
      });
    } else {
      tr.querySelectorAll('td:not(:first-child)').forEach(td => {
        td.style.padding = '5px 6px';
        td.style.fontSize = '0.76rem';
        td.querySelectorAll('input:not([type="checkbox"]), select').forEach(ctrl => {
          ctrl.style.padding = '3px 5px';
          ctrl.style.fontSize = '0.75rem';
          ctrl.style.height = '26px';
        });
      });
    }
  });
}

function obtenerEstadoFreeBetFila(row) {
  if (!row) return false;
  if (typeof row.es_freebet === 'boolean') return row.es_freebet;
  if (typeof row.freebet === 'boolean') return row.freebet;
  if (row.es_freebet !== undefined && row.es_freebet !== null) return Boolean(row.es_freebet);
  if (row.freebet !== undefined && row.freebet !== null) return Boolean(row.freebet);
  return false;
}

function esCasaIdQPerdida(casaId) {
  if (casaId === null || casaId === undefined || casaId === '') return false;
  if (idsCasasQPerdida.some(idQ => String(idQ) === String(casaId))) return true;
  const nom = nombresTodasCasasMap[casaId] ?? (globalThis.casasMap?.[casaId] ?? '');
  return esNombreQPerdidaApuesta(nom);
}

function esApuestaCasaQPerdida(row) {
  if (!row) return false;
  if (esCasaIdQPerdida(row.casa_id)) return true;
  if (row.casa_nombre && esNombreQPerdidaApuesta(row.casa_nombre)) return true;
  if (row.casa && esNombreQPerdidaApuesta(row.casa)) return true;
  return false;
}

function buscarOrigenAdminParaFila(row) {
  if (!row) return null;
  if (row.origenAdmin) return row.origenAdmin;
  const lista = Array.isArray(ofertasPropuestasAdminCache) ? ofertasPropuestasAdminCache : [];
  if (lista.length === 0) return null;
  const claveRow = claveEventoConcatenado(row);
  let match = lista.find(p => claveEventoConcatenado(p) === claveRow);
  if (!match) {
    match = lista.find(p => p.evento === row.evento && p.mercado === row.mercado);
  }
  return match || null;
}

function obtenerCuotaEfectivaQPerdida(origenAdmin, rowFallback) {
  const candidatosMedia = [
    origenAdmin?.q_found,
    origenAdmin?.q_media,
    rowFallback?.q_media
  ];
  for (const val of candidatosMedia) {
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      const num = parseFloat(String(val).replace(',', '.'));
      if (Number.isFinite(num) && num > 0) return num;
    }
  }

  const candidatosMin = [
    origenAdmin?.cuota,
    origenAdmin?.q_minima,
    rowFallback?.cuota
  ];
  for (const val of candidatosMin) {
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      const num = parseFloat(String(val).replace(',', '.'));
      if (Number.isFinite(num) && num > 0) return num;
    }
  }

  return 0;
}

function calcularBeneficioEfectivoFilaUsuario(row) {
  if (!row) return 0;
  const regUsuario = row.registroUsuario || row;
  if (esApuestaCasaQPerdida(regUsuario)) {
    const origen = buscarOrigenAdminParaFila(row);
    const fuente = origen || regUsuario;
    const cantAdmin = parseFloat(fuente.cantidad) || 0;
    const resAdmin = fuente.resultado || '';
    const cuotaAdmin = obtenerCuotaEfectivaQPerdida(origen, row);
    const tipoAdmin = fuente.tipo || row.tipo || '';
    return calcularBeneficio(resAdmin, cantAdmin, cuotaAdmin, tipoAdmin);
  }

  const esConc = Boolean(row.esConcatenadaPropuesta);
  const origenAdmin = row.origenAdmin || row;
  const qFoundUserValor = regUsuario && regUsuario.q_found !== null && regUsuario.q_found !== undefined ? regUsuario.q_found : '';
  const cantidadUserValor = regUsuario && regUsuario.cantidad !== null && regUsuario.cantidad !== undefined ? regUsuario.cantidad : '';
  const resUserValor = regUsuario ? (regUsuario.resultado || '') : '';
  const cuotaCalculoUser = qFoundUserValor !== '' ? qFoundUserValor : (origenAdmin.cuota || 0);
  return regUsuario || !esConc
    ? calcularBeneficio(resUserValor, cantidadUserValor, cuotaCalculoUser, origenAdmin.tipo)
    : 0;
}

function calcularEnJuegoApuesta(row) {
  if (!row) return 0;
  const reg = row.registroUsuario || row;
  if (esApuestaCasaQPerdida(reg)) return 0;
  const esFreeBet = obtenerEstadoFreeBetFila(reg);
  if (esFreeBet) return 0;
  const fuenteCant = reg.cantidad;
  const num = parseFloat(fuenteCant);
  return Number.isFinite(num) ? num : 0;
}

window.calcularEnJuegoApuesta = calcularEnJuegoApuesta;

function formatPorcentaje(valor) {
  if (valor === null || valor === undefined || valor === '' || isNaN(valor)) {
    return '';
  }
  const num = Number(valor);
  return num.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
}

function limpiarFiltrosFechas() {
  const desde = document.getElementById('filtroDesde');
  const hasta = document.getElementById('filtroHasta');
  if (desde) desde.value = '';
  if (hasta) hasta.value = '';
  loadApuestas();
}

function toggleDropdown(id, event) {
  if (event) event.stopPropagation();
  const dropdowns = document.querySelectorAll('[id^="dropdown"]');
  dropdowns.forEach(d => {
    if (d.id !== id) d.style.display = 'none';
  });
  const el = document.getElementById(id);
  if (el) {
    const abrir = el.style.display !== 'block';
    el.style.display = abrir ? 'block' : 'none';
    if (abrir) {
      el.style.backgroundColor = '#ffffff';
      el.style.color = '#0f172a';
      el.style.border = '1px solid #cbd5e1';
      el.style.boxShadow = '0 8px 20px rgba(0, 0, 0, 0.35)';
      el.style.zIndex = '9999';
    }
  }
}

window.addEventListener('click', () => {
  document.querySelectorAll('[id^="dropdown"]').forEach(d => {
    d.style.display = 'none';
  });
});

window.addEventListener('resize', () => {
  ajustarControlesSuperioresApuestasMovil();
  fijarColumnaAccionesYEstilosTabla();
});

function formatearFechaHora(valor) {
  const txt = valor ? String(valor).trim() : '';
  if (!txt) return '';
  const d = new Date(txt);
  if (!isNaN(d.getTime())) {
    const dia = String(d.getDate()).padStart(2, '0');
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    const horas = String(d.getHours()).padStart(2, '0');
    const minutos = String(d.getMinutes()).padStart(2, '0');
    return `${dia}/${mes} ${horas}:${minutos}`;
  }
  return txt;
}

function formatearSoloDiaMes(valor) {
  const txt = valor ? String(valor).trim() : '';
  if (!txt) return '';
  const d = new Date(txt);
  if (!isNaN(d.getTime())) {
    const dia = String(d.getDate()).padStart(2, '0');
    const mes = String(d.getMonth() + 1).padStart(2, '0');
    return `${dia}/${mes}`;
  }
  const sinHora = txt.split(' ')[0];
  const partes = sinHora.split('-');
  if (partes.length === 3) {
    return `${partes[2].padStart(2, '0')}/${partes[1].padStart(2, '0')}`;
  }
  const slashPartes = sinHora.split('/');
  if (slashPartes.length >= 2) {
    return `${slashPartes[0].padStart(2, '0')}/${slashPartes[1].padStart(2, '0')}`;
  }
  return txt;
}

function normalizarTextoCabecera(txt) {
  return String(txt || '')
    .replace(/[↑↓↕]/g, '')
    .replace(/[()%]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function identificarClaveColumnaTh(th) {
  const colAttr = (th.getAttribute('data-col') || '').toLowerCase();
  if (colAttr) return colAttr;

  const texto = normalizarTextoCabecera(th.textContent);
  const ordenAttr = normalizarTextoCabecera(th.getAttribute('data-sort') || th.getAttribute('onclick') || '');

  if (texto === 'id') return 'id';
  if (texto === 'fecha') return 'fecha';
  if (texto === 'casa') return 'casa';
  if (texto === 'tipo') return 'tipo';
  if (texto === 'evento') return 'evento';
  if (texto === 'liga') return 'liga';
  if (texto === 'mercado') return 'mercado';
  if (texto === 'deporte') return 'deporte';
  if (texto.startsWith('error') || ordenAttr.includes('error_pct')) return 'error_pct';
  if (texto.startsWith('roi') || ordenAttr.includes("'roi'") || ordenAttr.includes('"roi"')) return 'roi';
  if (texto === 'cuota' || texto === 'q_mínimo' || texto === 'q_minima') return 'cuota';
  if (texto === 'q_found' || texto === 'q found') return 'q_found';
  if (texto === 'q_media' || texto === 'q media') return 'q_media';
  if (texto.startsWith('k ') || texto === 'k' || ordenAttr.includes('k_pct')) return 'k_pct';
  if (texto.startsWith('cantidad')) return 'cantidad';
  if (texto.startsWith('resultado')) return 'resultado';
  if (texto === 'beneficio') return 'beneficio';
  if (texto === 'libre') return 'libre';
  if (texto === 'freebet') return 'freebet';
  if (texto === 'año' || texto === 'ano') return 'ano';
  if (texto === 'fecha_click' || texto === 'fecha click' || texto === 'fecha_prop' || texto === 'fecha_prop.' || texto === 'día_prop.' || texto === 'dia_prop.') return 'fecha_click';
  if (texto === 'acciones') return 'acciones';

  return texto;
}

function reordenarFilaSegunClaves(filaEl, clavesOrdenadas, mapaNodosPorClave, esCabeceraTh) {
  if (!filaEl || !mapaNodosPorClave) return;

  const fragmento = document.createDocumentFragment();
  const clavesUsadas = new Set();

  clavesOrdenadas.forEach(item => {
    const nodo = mapaNodosPorClave.get(item.key);
    if (nodo) {
      if (esCabeceraTh && item.titulo) {
        if (item.key === 'cuota' && nodo.dataset.originalHtml) {
          nodo.innerHTML = nodo.dataset.originalHtml.replace(/Cuota/i, 'Q_mínimo');
        } else {
          nodo.textContent = item.titulo;
        }
      }
      nodo.style.display = '';
      fragmento.appendChild(nodo);
      clavesUsadas.add(item.key);
    } else {
      const nuevo = document.createElement(esCabeceraTh ? 'th' : 'td');
      if (esCabeceraTh) {
        nuevo.dataset.colKey = item.key;
        nuevo.dataset.originalHtml = item.titulo;
        nuevo.textContent = item.titulo;
      } else {
        nuevo.dataset.filterFor = item.key;
      }
      nuevo.style.display = '';
      fragmento.appendChild(nuevo);
    }
  });

  mapaNodosPorClave.forEach((nodo, key) => {
    if (!clavesUsadas.has(key)) {
      nodo.style.display = 'none';
      fragmento.appendChild(nodo);
    }
  });

  filaEl.innerHTML = '';
  filaEl.appendChild(fragmento);
}

function sincronizarCabeceraUsuario() {
  try {
    const seccion = document.getElementById('tab-apuestas');
    if (!seccion) return;
    const tabla = seccion.querySelector('table');
    if (!tabla) return;

    const esAdmin = esAdminApuesta();
    const filasHead = Array.from(tabla.querySelectorAll('thead tr'));
    if (filasHead.length === 0) return;

    const filaTitulos = filasHead[0];
    const filaFiltros = filasHead.length > 1 ? filasHead[1] : null;

    const thsOriginales = Array.from(filaTitulos.querySelectorAll('th'));
    thsOriginales.forEach(th => {
      if (!th.dataset.originalHtml) {
        th.dataset.originalHtml = th.innerHTML;
      }
      if (!th.dataset.colKey) {
        th.dataset.colKey = identificarClaveColumnaTh(th);
      }
    });

    const filtrosOriginales = filaFiltros ? Array.from(filaFiltros.children) : [];
    filtrosOriginales.forEach((celda, idx) => {
      if (!celda.dataset.filterFor && thsOriginales[idx]) {
        celda.dataset.filterFor = thsOriginales[idx].dataset.colKey;
      }
    });

    const ordenColumnas = esAdmin
      ? [
          { key: 'acciones', titulo: 'Acciones' },
          { key: 'id', titulo: 'ID' },
          { key: 'fecha', titulo: 'Fecha' },
          { key: 'casa', titulo: 'Casa' },
          { key: 'tipo', titulo: 'Tipo' },
          { key: 'evento', titulo: 'Evento' },
          { key: 'liga', titulo: 'Liga' },
          { key: 'mercado', titulo: 'Mercado' },
          { key: 'deporte', titulo: 'Deporte' },
          { key: 'error_pct', titulo: 'Error (%)' },
          { key: 'roi', titulo: 'ROI %' },
          { key: 'cuota', titulo: 'Q_mínimo' },
          { key: 'q_found', titulo: 'Q_found' },
          { key: 'k_pct', titulo: 'K (%)' },
          { key: 'cantidad', titulo: 'Cantidad (€) (I)' },
          { key: 'resultado', titulo: 'Resultado (L)' },
          { key: 'beneficio', titulo: 'Beneficio' },
          { key: 'libre', titulo: 'Libre' },
          { key: 'ano', titulo: 'Año' },
          { key: 'fecha_click', titulo: 'Fecha_Prop' }
        ]
      : [
          { key: 'acciones', titulo: 'Acciones' },
          { key: 'fecha', titulo: 'Fecha' },
          { key: 'casa', titulo: 'Casa' },
          { key: 'evento', titulo: 'Evento' },
          { key: 'liga', titulo: 'Liga' },
          { key: 'mercado', titulo: 'Mercado' },
          { key: 'deporte', titulo: 'Deporte' },
          { key: 'cuota', titulo: 'Q_mínimo' },
          { key: 'q_found', titulo: 'Q_found' },
          { key: 'q_media', titulo: 'Q_media' },
          { key: 'cantidad', titulo: 'Cantidad (€) (I)' },
          { key: 'resultado', titulo: 'Resultado (Admin / Usuario)' },
          { key: 'beneficio', titulo: 'Beneficio (Admin / Usuario)' },
          { key: 'libre', titulo: 'Libre' },
          { key: 'freebet', titulo: 'FreeBet' },
          { key: 'fecha_click', titulo: 'Fecha_Prop' }
        ];

    const mapaTh = new Map();
    thsOriginales.forEach(th => {
      if (th.dataset.colKey) mapaTh.set(th.dataset.colKey, th);
    });

    reordenarFilaSegunClaves(filaTitulos, ordenColumnas, mapaTh, true);

    if (filaFiltros) {
      const mapaFiltro = new Map();
      filtrosOriginales.forEach(celda => {
        if (celda.dataset.filterFor) mapaFiltro.set(celda.dataset.filterFor, celda);
      });
      reordenarFilaSegunClaves(filaFiltros, ordenColumnas, mapaFiltro, false);
    }

    tabla.querySelectorAll('tbody tr').forEach(tr => {
      const celdas = Array.from(tr.querySelectorAll('td'));
      if (celdas.length === 1 && celdas[0].hasAttribute('colspan')) {
        celdas[0].colSpan = ordenColumnas.length;
      }
    });

    fijarColumnaAccionesYEstilosTabla();
  } catch (err) {
    console.warn('Aviso en sincronizarCabeceraUsuario:', err);
  }
}

async function cargarMapaPerfilesApuestas() {
  perfilesApuestasMap = {};
  if (!esAdminApuesta()) return perfilesApuestasMap;

  const perfilActual = obtenerPerfilApuesta();

  try {
    if (perfilActual?.id && typeof db !== 'undefined' && db?.rpc) {
      const { data, error } = await db.rpc('zzasesor_listar_perfiles_admin', {
        p_perfil_id: perfilActual.id
      });

      if (!error && Array.isArray(data) && data.length > 0) {
        data.forEach(p => {
          if (p?.id) perfilesApuestasMap[String(p.id)] = p;
        });
      }
    }
  } catch (err) {
    console.warn('Aviso al cargar perfiles via RPC:', err);
  }

  if (Object.keys(perfilesApuestasMap).length === 0 && typeof db !== 'undefined') {
    try {
      const { data, error } = await db
        .from('zzasesor_perfiles')
        .select('id, email, nombre, rol');

      if (!error && Array.isArray(data)) {
        data.forEach(p => {
          if (p?.id) perfilesApuestasMap[String(p.id)] = p;
        });
      }
    } catch (err) {
      console.warn('Aviso al leer zzasesor_perfiles:', err);
    }
  }

  if (perfilActual?.id && !perfilesApuestasMap[String(perfilActual.id)]) {
    perfilesApuestasMap[String(perfilActual.id)] = perfilActual;
  }

  return perfilesApuestasMap;
}

function obtenerCorreoUsuarioApuesta(perfilId) {
  if (!perfilId) return 'Sin usuario';
  const p = perfilesApuestasMap[String(perfilId)];
  if (p?.email) return p.email;
  return 'Perfil ' + String(perfilId).slice(0, 8);
}

function asegurarBarraFiltrosAdminApuestas() {
  const barraExistente = document.getElementById('filtrosApuestasAdminBarra');
  const seccionApuestas = document.getElementById('tab-apuestas');

  const estaEnSeccionApuestas = Boolean(
    seccionApuestas &&
    (seccionApuestas.classList.contains('active') || seccionApuestas.offsetParent !== null)
  );

  if (!esAdminApuesta() || !estaEnSeccionApuestas) {
    if (barraExistente) barraExistente.remove();
    return;
  }

  const contenedorTabla = seccionApuestas.querySelector('.table-container');
  if (!contenedorTabla || !contenedorTabla.parentElement) return;

  let barra = barraExistente;
  if (!barra) {
    barra = document.createElement('div');
    barra.id = 'filtrosApuestasAdminBarra';
    barra.style.cssText = [
      'display: flex;',
      'flex-wrap: wrap;',
      'gap: 10px;',
      'align-items: center;',
      'margin-bottom: 10px;',
      'padding: 8px 12px;',
      'background: var(--card-dark);',
      'border: 1px solid var(--border-color);',
      'border-radius: 8px;'
    ].join(' ');

    barra.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px;">
        <label for="filtroUsuarioApuestasAdmin" style="font-size: 0.75rem; color: var(--text-muted); font-weight: 600;">
          Usuario
        </label>
        <select id="filtroUsuarioApuestasAdmin" onchange="onCambiarFiltroUsuarioApuestasAdmin(this)"
          style="min-width: 225px; height: 28px; padding: 3px 8px; font-size: 0.76rem; line-height: 1.2; border-radius: 6px; background: #ffffff; color: #0f172a; border: 1px solid #cbd5e1; cursor: pointer;">
        </select>
      </div>

      <button type="button" class="btn" style="background: #334155; color: #f8fafc; padding: 5px 10px; font-size: 0.74rem; border-radius: 6px; font-weight: 600;" onclick="limpiarFiltrosApuestasAdmin()">
        Limpiar
      </button>
    `;

    contenedorTabla.parentElement.insertBefore(barra, contenedorTabla);
  } else {
    const btnLimpiar = barra.querySelector('button[onclick*="limpiarFiltrosApuestasAdmin"]');
    if (btnLimpiar) btnLimpiar.textContent = 'Limpiar';
    barra.style.display = 'flex';
  }

  poblarOpcionesFiltroUsuarioApuestasAdmin();
}

(function vigilarBarraApuestasEnOtrosModulos() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const limpiarSiNoEsApuestas = () => {
    const barra = document.getElementById('filtrosApuestasAdminBarra');
    const seccionApuestas = document.getElementById('tab-apuestas');
    if (!barra) return;
    const activa = Boolean(
      seccionApuestas &&
      (seccionApuestas.classList.contains('active') || seccionApuestas.offsetParent !== null)
    );
    if (!activa || !esAdminApuesta()) {
      barra.remove();
    }
  };
  document.addEventListener('click', () => setTimeout(limpiarSiNoEsApuestas, 0), true);
  window.addEventListener('hashchange', limpiarSiNoEsApuestas);
})();

function poblarOpcionesFiltroUsuarioApuestasAdmin() {
  if (!esAdminApuesta()) return;
  const selectUsuario = document.getElementById('filtroUsuarioApuestasAdmin');
  if (!selectUsuario) return;

  const seleccionadoActual = usuariosSeleccionadosApuestasFiltro[0] || '';
  const perfilesOrdenados = Object.values(perfilesApuestasMap)
    .filter(p => p && p.id)
    .sort((a, b) => String(a.email || '').localeCompare(String(b.email || '')));

  const opcionTodos = `<option value="" ${seleccionadoActual === '' ? 'selected' : ''} style="background:#ffffff; color:#0f172a;">Todos los usuarios</option>`;
  const opcionesUsuarios = perfilesOrdenados.map(p => {
    const idStr = String(p.id);
    const selected = seleccionadoActual === idStr ? 'selected' : '';
    const etiqueta = p.email || ('Perfil ' + idStr.slice(0, 8));
    return `<option value="${escaparHtmlApuesta(idStr)}" ${selected} style="background:#ffffff; color:#0f172a;">${escaparHtmlApuesta(etiqueta)}</option>`;
  }).join('');

  selectUsuario.innerHTML = opcionTodos + opcionesUsuarios;
}

async function onCambiarFiltroUsuarioApuestasAdmin(selectEl) {
  const valor = selectEl && selectEl.value ? String(selectEl.value) : '';
  usuariosSeleccionadosApuestasFiltro = valor ? [valor] : [];

  await poblarFiltrosCabecera();
  await loadApuestas();
}

async function limpiarFiltrosApuestasAdmin() {
  usuariosSeleccionadosApuestasFiltro = [];
  poblarOpcionesFiltroUsuarioApuestasAdmin();
  await poblarFiltrosCabecera();
  await loadApuestas();
}

async function loadCasasMapApuestas() {
  const perfil = obtenerPerfilApuesta();
  const esAdmin = esAdminApuesta();
  const mapaLocal = {};
  const mapaTodas = {};
  const propuestaIds = [];
  const qPerdidaIds = [];

  if (!perfil?.id || typeof db === 'undefined') {
    globalThis.casasMap = mapaLocal;
    nombresTodasCasasMap = mapaTodas;
    idsCasasPropuesta = propuestaIds;
    idsCasasQPerdida = qPerdidaIds;
    return mapaLocal;
  }

  try {
    let query = db
      .from('zzasesor_casas_apuestas')
      .select('id, nombre, perfil_id, es_ficticia_admin')
      .order('nombre', { ascending: true });

    if (!esAdmin) {
      query = query.or(`perfil_id.eq.${perfil.id},nombre.eq.Propuesta,nombre.ilike.q perdida`);
    } else if (usuariosSeleccionadosApuestasFiltro.length > 0) {
      const idsFiltro = usuariosSeleccionadosApuestasFiltro.join(',');
      query = query.or(`perfil_id.in.(${idsFiltro}),nombre.eq.Propuesta,nombre.ilike.q perdida`);
    }

    const { data, error } = await query;
    if (!error && Array.isArray(data)) {
      data
        .filter(c => esAdmin || !c.es_ficticia_admin || esNombreQPerdidaApuesta(c.nombre))
        .forEach(c => {
          mapaTodas[c.id] = c.nombre;
          if (esNombrePropuestaApuesta(c.nombre)) {
            propuestaIds.push(c.id);
          }
          if (esNombreQPerdidaApuesta(c.nombre)) {
            qPerdidaIds.push(c.id);
          }

          if (esAdmin) {
            const coincideUsuario =
              usuariosSeleccionadosApuestasFiltro.length === 0 ||
              usuariosSeleccionadosApuestasFiltro.includes(String(c.perfil_id)) ||
              esNombrePropuestaApuesta(c.nombre) ||
              esNombreQPerdidaApuesta(c.nombre);
            if (coincideUsuario) {
              mapaLocal[c.id] = c.nombre;
            }
          } else {
            if (
              String(c.perfil_id) === String(perfil.id) ||
              esNombrePropuestaApuesta(c.nombre) ||
              esNombreQPerdidaApuesta(c.nombre)
            ) {
              mapaLocal[c.id] = c.nombre;
            }
          }
        });
    }
  } catch (err) {
    console.warn('Aviso al cargar casas en apuestas:', err);
  }

  globalThis.casasMap = mapaLocal;
  nombresTodasCasasMap = mapaTodas;
  idsCasasPropuesta = propuestaIds;
  idsCasasQPerdida = qPerdidaIds;
  return mapaLocal;
}

function esApuestaCasaPropuesta(row) {
  if (!row || row.casa_id === null || row.casa_id === undefined || row.casa_id === '') {
    return false;
  }
  const nombreCasa = nombresTodasCasasMap[row.casa_id] ?? (globalThis.casasMap?.[row.casa_id] ?? '');
  return esNombrePropuestaApuesta(nombreCasa);
}

async function alternarPublicarPropuesta(id, estadoActual) {
  if (!esAdminApuesta()) return;
  if (typeof db === 'undefined') return;

  const nuevoEstado = !Boolean(estadoActual);
  const { error } = await db
    .from('zzasesor_apuestas')
    .update({ publicar_propuesta: nuevoEstado })
    .eq('id', id);

  if (error) {
    alert('Error al cambiar estado ON/OFF: ' + error.message);
    return;
  }

  await loadApuestas();
}

async function poblarFiltrosCabecera(mapaCasasPreCargado) {
  const perfil = obtenerPerfilApuesta();
  const esAdmin = esAdminApuesta();
  if (!perfil?.id || typeof db === 'undefined') return;

  try {
    const mapaCasas = mapaCasasPreCargado || await loadCasasMapApuestas();

    let query = db.from('zzasesor_apuestas').select('casa_id, tipo, deporte, perfil_id, publicar_propuesta');
    if (!esAdmin) {
      if (idsCasasPropuesta.length > 0) {
        query = query.or(
          `perfil_id.eq.${perfil.id},and(publicar_propuesta.eq.true,casa_id.in.(${idsCasasPropuesta.join(',')}))`
        );
      } else {
        query = query.eq('perfil_id', perfil.id);
      }
    } else if (usuariosSeleccionadosApuestasFiltro.length > 0) {
      query = query.in('perfil_id', usuariosSeleccionadosApuestasFiltro);
    }

    const { data, error } = await query;
    if (error || !Array.isArray(data)) return;

    const tipos = [...new Set(data.map(item => item.tipo).filter(Boolean))].sort();
    const deportes = [...new Set(data.map(item => item.deporte).filter(Boolean))].sort();

    const haySinCasa = data.some(item => item.casa_id === null || item.casa_id === undefined || item.casa_id === '');
    const idsCasasUsadas = [...new Set(data.map(item => item.casa_id).filter(id => id !== null && id !== undefined && id !== ''))];

    const casasConNombre = idsCasasUsadas
      .map(idCasa => ({
        id: idCasa,
        nombre: mapaCasas[idCasa] || nombresTodasCasasMap[idCasa] || `Casa ${idCasa}`
      }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'accent' }));

    const estiloDrop = 'background:#ffffff; color:#0f172a; border:1px solid #cbd5e1; z-index:9999;';
    const estiloLabel = 'display:flex; align-items:center; gap:6px; font-size:0.78rem; padding:4px 8px; cursor:pointer; color:#0f172a; background:#ffffff; font-weight:500;';

    let htmlCasas = '';
    if (haySinCasa) {
      htmlCasas += `<label style="${estiloLabel} color:#475569;"><input type="checkbox" value="__sin_casa__" onchange="actualizarFiltroMultiselect('Casa')"> (Sin casa asociada)</label>`;
    }
    casasConNombre.forEach(casa => {
      htmlCasas += `<label style="${estiloLabel}"><input type="checkbox" value="${casa.id}" onchange="actualizarFiltroMultiselect('Casa')"> ${escaparHtmlApuesta(casa.nombre)}</label>`;
    });
    const dropCasa = document.getElementById('dropdownCasa');
    if (dropCasa) {
      dropCasa.style.cssText += estiloDrop;
      dropCasa.innerHTML = htmlCasas;
    }

    const dropTipo = document.getElementById('dropdownTipo');
    if (dropTipo) {
      dropTipo.style.cssText += estiloDrop;
      dropTipo.innerHTML = tipos
        .map(t => `<label style="${estiloLabel}"><input type="checkbox" value="${escaparHtmlApuesta(t)}" onchange="actualizarFiltroMultiselect('Tipo')"> ${escaparHtmlApuesta(t)}</label>`)
        .join('');
    }

    const dropDep = document.getElementById('dropdownDeporte');
    if (dropDep) {
      dropDep.style.cssText += estiloDrop;
      dropDep.innerHTML = deportes
        .map(d => `<label style="${estiloLabel}"><input type="checkbox" value="${escaparHtmlApuesta(d)}" onchange="actualizarFiltroMultiselect('Deporte')"> ${escaparHtmlApuesta(d)}</label>`)
        .join('');
    }

    const dropRes = document.getElementById('dropdownResultado');
    if (dropRes) {
      dropRes.style.cssText += estiloDrop;
      dropRes.querySelectorAll('label').forEach(lbl => {
        lbl.style.cssText = estiloLabel;
      });
    }
  } catch (err) {
    console.warn('Aviso al poblar filtros de cabecera:', err);
  }
}

function actualizarFiltroMultiselect(nombreCampo) {
  const checkboxes = document.querySelectorAll(`#dropdown${nombreCampo} input[type="checkbox"]`);
  const seleccionados = Array.from(checkboxes).filter(chk => chk.checked);

  const labelEl = document.getElementById(`label${nombreCampo}`);
  if (!labelEl) return;

  if (seleccionados.length === 0) {
    labelEl.textContent = nombreCampo === 'Casa' ? 'Todas' : 'Todos';
  } else if (seleccionados.length === 1) {
    labelEl.textContent = seleccionados[0].parentNode.textContent.trim();
  } else {
    labelEl.textContent = `${seleccionados.length} seleccionados`;
  }

  loadApuestas();
}

function ordenarPor(campo) {
  if (campoOrdenActual === campo) {
    if (direccionOrdenAsc === true) {
      direccionOrdenAsc = false;
    } else {
      campoOrdenActual = null;
      direccionOrdenAsc = true;
    }
  } else {
    campoOrdenActual = campo;
    direccionOrdenAsc = true;
  }
  loadApuestas();
}

function calcularBeneficio(resultado, cantidad, cuota, tipo) {
  const I = parseFloat(cantidad) || 0;
  const G = parseFloat(cuota) || 0;
  const L = (resultado || '').trim().toUpperCase();
  const T = (tipo || '').trim().toLowerCase();

  if (T === 'sure fb') {
    if (L === 'DRAW' || L === 'KO' || L === 'HL') {
      return 0;
    }
  }

  if (L === 'HL') return -I / 2;
  if (L === 'HW') return (I * (G - 1)) / 2;
  if (L === 'DRAW') return 0;
  if (L === 'OK') return I * (G - 1);
  if (L === 'KO') return -I;
  return 0;
}

function obtenerCuotaBloqueNaranja(origenAdmin, rowFallback) {
  const candidatosMedia = [
    origenAdmin?.q_media,
    origenAdmin?.q_found,
    rowFallback?.q_media
  ];
  for (const val of candidatosMedia) {
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      const num = parseFloat(String(val).replace(',', '.'));
      if (Number.isFinite(num) && num > 0) return num;
    }
  }

  const candidatosMin = [
    origenAdmin?.cuota,
    origenAdmin?.q_minima,
    rowFallback?.cuota
  ];
  for (const val of candidatosMin) {
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      const num = parseFloat(String(val).replace(',', '.'));
      if (Number.isFinite(num) && num > 0) return num;
    }
  }

  return 0;
}

function claveEventoConcatenado(row) {
  const f = row?.fecha ? String(row.fecha).trim().slice(0, 16).toLowerCase() : '';
  const e = String(row?.evento || '').trim().toLowerCase().replace(/[–—−]/g, '-').replace(/\s+/g, ' ');
  const m = String(row?.mercado || '').trim().toLowerCase().replace(/[–—−]/g, '-').replace(/\s+/g, ' ');
  return `${f}||${e}||${m}`;
}

function construirFilasConcatenadasUsuario(propiasData, propuestasData, perfilId) {
  const propuestasOrigen = (propuestasData || []).filter(
    r => String(r.perfil_id) !== String(perfilId) && esApuestaCasaPropuesta(r)
  );
  ofertasPropuestasAdminCache = propuestasOrigen;

  const propiasRestantes = [...(propiasData || [])];
  const usadasComoMatch = new Set();
  const filasConcatenadas = [];

  propuestasOrigen.forEach(propAdmin => {
    const claveProp = claveEventoConcatenado(propAdmin);
    let matchIdx = propiasRestantes.findIndex(p => {
      if (usadasComoMatch.has(p.id)) return false;
      if (esApuestaCasaPropuesta(p)) return false;
      return claveEventoConcatenado(p) === claveProp;
    });

    if (matchIdx === -1) {
      matchIdx = propiasRestantes.findIndex(p => !usadasComoMatch.has(p.id) && !esApuestaCasaPropuesta(p) && p.evento === propAdmin.evento && p.mercado === propAdmin.mercado);
    }

    let regUsuario = null;
    if (matchIdx !== -1) {
      regUsuario = propiasRestantes[matchIdx];
      usadasComoMatch.add(regUsuario.id);
    }

    const esQPerdidaReg = regUsuario ? esApuestaCasaQPerdida(regUsuario) : false;
    const freebetUser = !esQPerdidaReg && regUsuario ? obtenerEstadoFreeBetFila(regUsuario) : false;
    const cantEnJuegoUser = esQPerdidaReg ? 0 : (freebetUser ? 0 : (regUsuario && regUsuario.cantidad ? (parseFloat(regUsuario.cantidad) || 0) : 0));
    const benUserCalculado = esQPerdidaReg
      ? calcularBeneficio(
          propAdmin.resultado,
          propAdmin.cantidad,
          obtenerCuotaEfectivaQPerdida(propAdmin, propAdmin),
          propAdmin.tipo
        )
      : (regUsuario ? regUsuario.beneficio : 0);

    const filaId = `prop_${propAdmin.id}`;
    filasConcatenadas.push({
      id: filaId,
      esConcatenadaPropuesta: true,
      origenAdmin: propAdmin,
      registroUsuario: regUsuario,
      tieneRegistroUsuario: Boolean(regUsuario),
      fecha: propAdmin.fecha,
      evento: propAdmin.evento,
      liga: propAdmin.liga,
      mercado: propAdmin.mercado,
      deporte: propAdmin.deporte,
      cuota: propAdmin.cuota,
      q_found: regUsuario ? regUsuario.q_found : null,
      q_media: propAdmin.q_found,
      cantidad: esQPerdidaReg ? propAdmin.cantidad : (regUsuario ? regUsuario.cantidad : null),
      es_freebet: freebetUser,
      en_juego: cantEnJuegoUser,
      resultado: esQPerdidaReg ? propAdmin.resultado : (regUsuario ? regUsuario.resultado : null),
      beneficio: benUserCalculado,
      libre: regUsuario ? regUsuario.libre : '',
      fecha_click: propAdmin.fecha_click,
      casa_id: regUsuario ? regUsuario.casa_id : propAdmin.casa_id,
      tipo: propAdmin.tipo
    });
  });

  propiasRestantes.forEach(reg => {
    if (!usadasComoMatch.has(reg.id)) {
      const esQPerdidaReg = esApuestaCasaQPerdida(reg);
      const origenMatch = esQPerdidaReg ? buscarOrigenAdminParaFila(reg) : null;
      const freebetReg = !esQPerdidaReg && obtenerEstadoFreeBetFila(reg);
      const cantEnJuegoReg = esQPerdidaReg ? 0 : (freebetReg ? 0 : (reg.cantidad ? (parseFloat(reg.cantidad) || 0) : 0));
      const benRegCalculado = esQPerdidaReg
        ? calcularBeneficio(
            origenMatch?.resultado ?? reg.resultado,
            origenMatch?.cantidad ?? reg.cantidad,
            obtenerCuotaEfectivaQPerdida(origenMatch, reg),
            origenMatch?.tipo ?? reg.tipo
          )
        : reg.beneficio;

      filasConcatenadas.push({
        ...reg,
        cantidad: esQPerdidaReg && origenMatch ? origenMatch.cantidad : reg.cantidad,
        resultado: esQPerdidaReg && origenMatch ? origenMatch.resultado : reg.resultado,
        beneficio: benRegCalculado,
        es_freebet: freebetReg,
        en_juego: cantEnJuegoReg,
        esConcatenadaPropuesta: false,
        origenAdmin: origenMatch,
        registroUsuario: reg,
        tieneRegistroUsuario: true
      });
    }
  });

  return filasConcatenadas;
}

function aplicarFiltrosEnMemoria(filas, {
  fechaDesde,
  fechaHasta,
  textoEvento,
  textoMercado,
  casasSeleccionadas,
  tiposSeleccionados,
  deportesSeleccionados,
  resultadosSeleccionados
}) {
  return filas.filter(row => {
    if (fechaDesde) {
      const fStr = row.fecha ? String(row.fecha).slice(0, 10) : '';
      if (!fStr || fStr < fechaDesde) return false;
    }
    if (fechaHasta) {
      const fStr = row.fecha ? String(row.fecha).slice(0, 10) : '';
      if (!fStr || fStr > fechaHasta) return false;
    }
    if (textoEvento) {
      if (!String(row.evento || '').toLowerCase().includes(textoEvento.toLowerCase())) return false;
    }
    if (textoMercado) {
      if (!String(row.mercado || '').toLowerCase().includes(textoMercado.toLowerCase())) return false;
    }
    if (casasSeleccionadas.length > 0) {
      const tieneSinCasa = casasSeleccionadas.includes('__sin_casa__');
      const casasIdsNormales = casasSeleccionadas.filter(v => v !== '__sin_casa__');
      const sinCasa = row.casa_id === null || row.casa_id === undefined || row.casa_id === '';
      const coincideId = casasIdsNormales.includes(String(row.casa_id));
      if (!((tieneSinCasa && sinCasa) || coincideId)) return false;
    }
    if (tiposSeleccionados.length > 0) {
      if (!tiposSeleccionados.includes(String(row.tipo || ''))) return false;
    }
    if (deportesSeleccionados.length > 0) {
      if (!deportesSeleccionados.includes(String(row.deporte || ''))) return false;
    }
    if (resultadosSeleccionados.length > 0) {
      const tieneNull = resultadosSeleccionados.includes('__NULL__');
      const normales = resultadosSeleccionados.filter(v => v !== '__NULL__');
      const resVacio = !row.resultado || String(row.resultado).trim() === '';
      const coincideRes = normales.includes(String(row.resultado || ''));
      if (!((tieneNull && resVacio) || coincideRes)) return false;
    }
    return true;
  });
}

function ordenarFilasEnMemoria(filas) {
  const copia = [...filas];
  copia.sort((a, b) => {
    if (campoOrdenActual) {
      const valA = a[campoOrdenActual];
      const valB = b[campoOrdenActual];
      const numA = valA === null || valA === undefined || valA === '' ? null : Number(valA);
      const numB = valB === null || valB === undefined || valB === '' ? null : Number(valB);

      if (numA === null && numB !== null) return 1;
      if (numA !== null && numB === null) return -1;
      if (numA !== null && numB !== null && numA !== numB) {
        return direccionOrdenAsc ? numA - numB : numB - numA;
      }
      return (Number(b.origenAdmin?.id || b.id) || 0) - (Number(a.origenAdmin?.id || a.id) || 0);
    }

    const fechaA = a.fecha ? String(a.fecha) : '';
    const fechaB = b.fecha ? String(b.fecha) : '';
    if (fechaA !== fechaB) {
      return fechaB.localeCompare(fechaA);
    }
    return (Number(b.origenAdmin?.id || b.id) || 0) - (Number(a.origenAdmin?.id || a.id) || 0);
  });
  return copia;
}

async function loadApuestas() {
  const perfil = obtenerPerfilApuesta();
  const esAdmin = esAdminApuesta();
  const tbody = document.getElementById('tablaApuestasBody');
  if (!tbody) return;

  detallesRegistroUsuarioMap = {};
  ajustarControlesSuperioresApuestasMovil();
  filasConcatenadasUsuarioMap = {};
  ofertasPropuestasAdminCache = [];
  const spanCols = esAdmin ? 20 : 16;
  tbody.innerHTML = `<tr><td colspan="${spanCols}" style="text-align:center; color:var(--text-muted);">Cargando apuestas...</td></tr>`;
  sincronizarCabeceraUsuario();

  if (typeof window.asegurarBotonNuevaApuestaUsuario === 'function') {
    try {
      window.asegurarBotonNuevaApuestaUsuario();
      ajustarControlesSuperioresApuestasMovil();
    } catch (_) {}
  }

  try {
    if (typeof db === 'undefined') {
      tbody.innerHTML = `<tr><td colspan="${spanCols}" style="text-align:center; color:var(--danger);">Cliente de base de datos (db) no inicializado.</td></tr>`;
      sincronizarCabeceraUsuario();
      return;
    }

    if (esAdmin) {
      await cargarMapaPerfilesApuestas();
    }
    asegurarBarraFiltrosAdminApuestas();

    if (!perfil?.id) {
      tbody.innerHTML = `<tr><td colspan="${spanCols}" style="text-align:center; color:var(--text-muted);">Sin sesion activa.</td></tr>`;
      sincronizarCabeceraUsuario();
      return;
    }

    const mapaCasas = await loadCasasMapApuestas();
    poblarFiltrosCabecera(mapaCasas).catch(() => {});

    const fechaDesde = document.getElementById('filtroDesde')?.value || '';
    const fechaHasta = document.getElementById('filtroHasta')?.value || '';
    const textoEvento = (document.getElementById('filtroEvento')?.value || '').trim();
    const textoMercado = (document.getElementById('filtroMercado')?.value || '').trim();

    const casasSeleccionadas = Array.from(document.querySelectorAll('#dropdownCasa input:checked')).map(chk => chk.value);
    const tiposSeleccionados = Array.from(document.querySelectorAll('#dropdownTipo input:checked')).map(chk => chk.value);
    const deportesSeleccionados = Array.from(document.querySelectorAll('#dropdownDeporte input:checked')).map(chk => chk.value);
    const resultadosSeleccionados = Array.from(document.querySelectorAll('#dropdownResultado input:checked')).map(chk => chk.value);

    let data = [];

    if (esAdmin) {
      let query = db.from('zzasesor_apuestas').select('*');
      if (usuariosSeleccionadosApuestasFiltro.length > 0) {
        query = query.in('perfil_id', usuariosSeleccionadosApuestasFiltro);
      }
      if (campoOrdenActual) {
        query = query
          .order(campoOrdenActual, { ascending: direccionOrdenAsc, nullsFirst: false })
          .order('id', { ascending: false });
      } else {
        query = query
          .order('fecha', { ascending: false })
          .order('id', { ascending: false });
      }
      if (fechaDesde) query = query.gte('fecha', fechaDesde + ' 00:00:00');
      if (fechaHasta) query = query.lte('fecha', fechaHasta + ' 23:59:59');
      if (textoEvento) query = query.ilike('evento', `%${textoEvento}%`);
      if (textoMercado) query = query.ilike('mercado', `%${textoMercado}%`);

      if (casasSeleccionadas.length > 0) {
        const tieneSinCasa = casasSeleccionadas.includes('__sin_casa__');
        const casasIdsNormales = casasSeleccionadas.filter(v => v !== '__sin_casa__');
        if (tieneSinCasa && casasIdsNormales.length > 0) {
          query = query.or(`casa_id.is.null,casa_id.in.(${casasIdsNormales.join(',')})`);
        } else if (tieneSinCasa) {
          query = query.is('casa_id', null);
        } else if (casasIdsNormales.length > 0) {
          query = query.in('casa_id', casasIdsNormales);
        }
      }
      if (tiposSeleccionados.length > 0) query = query.in('tipo', tiposSeleccionados);
      if (deportesSeleccionados.length > 0) query = query.in('deporte', deportesSeleccionados);
      if (resultadosSeleccionados.length > 0) {
        const tieneNull = resultadosSeleccionados.includes('__NULL__');
        const normales = resultadosSeleccionados.filter(v => v !== '__NULL__');
        if (tieneNull && normales.length > 0) {
          query = query.or(`resultado.is.null,resultado.in.(${normales.join(',')})`);
        } else if (tieneNull) {
          query = query.is('resultado', null);
        } else if (normales.length > 0) {
          query = query.in('resultado', normales);
        }
      }

      const resAdmin = await query;
      if (resAdmin.error) {
        tbody.innerHTML = `<tr><td colspan="${spanCols}" style="color:var(--danger)">Error al cargar: ${escaparHtmlApuesta(resAdmin.error.message)}</td></tr>`;
        sincronizarCabeceraUsuario();
        return;
      }
      data = resAdmin.data || [];

      for (const row of data) {
        const beneficioReal = calcularBeneficio(row.resultado, row.cantidad, row.cuota, row.tipo);
        if (row.beneficio !== beneficioReal || row.beneficio === null || row.beneficio === undefined) {
          row.beneficio = beneficioReal;
          db.from('zzasesor_apuestas')
            .update({ beneficio: beneficioReal })
            .eq('id', row.id)
            .then(({ error: errUpd }) => {
              if (errUpd) console.error(`Error actualizando beneficio para #${row.id}:`, errUpd.message);
            });
        }
      }
    } else {
      const resPropias = await db
        .from('zzasesor_apuestas')
        .select('*')
        .eq('perfil_id', perfil.id);

      if (resPropias.error) {
        tbody.innerHTML = `<tr><td colspan="${spanCols}" style="color:var(--danger)">Error al cargar: ${escaparHtmlApuesta(resPropias.error.message)}</td></tr>`;
        sincronizarCabeceraUsuario();
        return;
      }

      let propuestasRows = [];
      if (idsCasasPropuesta.length > 0) {
        const resPropuestas = await db
          .from('zzasesor_apuestas')
          .select('*')
          .eq('publicar_propuesta', true)
          .in('casa_id', idsCasasPropuesta);

        if (resPropuestas.error) {
          tbody.innerHTML = `<tr><td colspan="${spanCols}" style="color:var(--danger)">Error al cargar propuestas: ${escaparHtmlApuesta(resPropuestas.error.message)}</td></tr>`;
          sincronizarCabeceraUsuario();
          return;
        }
        propuestasRows = resPropuestas.data || [];
      }

      const combinadas = construirFilasConcatenadasUsuario(resPropias.data || [], propuestasRows, perfil.id);
      combinadas.forEach(item => {
        if (item.esConcatenadaPropuesta) {
          filasConcatenadasUsuarioMap[String(item.id)] = item;
        }
      });

      const filtradas = aplicarFiltrosEnMemoria(combinadas, {
        fechaDesde,
        fechaHasta,
        textoEvento,
        textoMercado,
        casasSeleccionadas,
        tiposSeleccionados,
        deportesSeleccionados,
        resultadosSeleccionados
      });
      data = ordenarFilasEnMemoria(filtradas);
    }

    window.apuestasActuales = data || [];

    if (!data || data.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${spanCols}" style="text-align:center; color:var(--text-muted);">No hay apuestas registradas.</td></tr>`;
      sincronizarCabeceraUsuario();
      return;
    }

    const movil = esMovilApuestas();

    tbody.innerHTML = data.map((row, idxFila) => {
      if (esAdmin) {
        const filaIdStr = String(row.id);
        const beneficioCalculado = calcularBeneficio(row.resultado, row.cantidad, row.cuota, row.tipo);
        const fechaVisual = formatearFechaHora(row.fecha);
        const fechaClickVisual = formatearFechaHora(row.fecha_click);
        const eventoTexto = row.evento || '';
        const ligaTexto = row.liga || '';
        const mercadoTexto = row.mercado || '';
        const deporteTexto = row.deporte || '';
        const libreTexto = row.libre || '';
        const cuotaValor = row.cuota !== null && row.cuota !== undefined ? row.cuota : '';
        const qFoundValor = row.q_found !== null && row.q_found !== undefined ? row.q_found : '';
        const cantidadValor = row.cantidad !== null && row.cantidad !== undefined ? row.cantidad : '';
        const resultadoValor = row.resultado || '';

        detallesRegistroUsuarioMap[filaIdStr] = {
          evento: eventoTexto,
          liga: ligaTexto,
          mercado: mercadoTexto,
          qMinima: cuotaValor !== '' ? String(cuotaValor) : '',
          libre: libreTexto
        };

        const esFilaPar = idxFila % 2 === 1;
        const estiloFondoFila = esFilaPar
          ? 'background-color: rgba(125, 211, 252, 0.34);'
          : 'background-color: rgba(253, 224, 71, 0.26);';

        const estiloInputAdmin = esFilaPar
          ? 'background: #ffffff; color: #0f172a; border: 1px solid #0284c7; font-weight: 600;'
          : 'background: #fffef5; color: #0f172a; border: 1px solid #d97706; font-weight: 600;';
        const estiloSelectAdmin = esFilaPar
          ? 'background: #ffffff; color: #0f172a; border: 1px solid #0369a1; font-weight: 600;'
          : 'background: #fffef5; color: #0f172a; border: 1px solid #b45309; font-weight: 600;';

        const etiquetaUsuarioAdmin = `<div style="font-size: 0.68rem; color: #7dd3fc; font-weight: 700; margin-top: 2px; line-height: 1.15;">${escaparHtmlApuesta(obtenerCorreoUsuarioApuesta(row.perfil_id))}</div>`;
        const estaOn = Boolean(row.publicar_propuesta);
        const botonTogglePropuesta = `<button type="button" class="btn ${estaOn ? 'btn-success' : 'btn-secondary'}" onclick="alternarPublicarPropuesta(${row.id}, ${estaOn})" title="Compartir propuesta con usuarios" style="padding: 2px 6px; font-size: 0.66rem; font-weight: 700; border-radius: 5px;">${estaOn ? 'ON' : 'OFF'}</button>`;

        const opcionesCasaAdmin = Object.entries(mapaCasas)
          .map(([id, nom]) => `<option value="${id}" ${row.casa_id == id ? 'selected' : ''} style="background:#ffffff; color:#0f172a;">${escaparHtmlApuesta(nom)}</option>`)
          .join('');

        return `
          <tr id="fila_${row.id}" data-id="${row.id}" style="${estiloFondoFila}">
            <td>
              <div class="actions-cell" style="display: flex; gap: 3px; flex-direction: row; align-items: center; white-space: nowrap;">
                ${botonTogglePropuesta}
                <button id="btn_editar_${row.id}" class="btn btn-primary" onclick="habilitarEdicionApuesta(${row.id})" title="Editar"><i class="bi bi-pencil-square"></i></button>
                <button id="btn_guardar_${row.id}" class="btn btn-success" onclick="guardarApuesta(${row.id})" title="Guardar cambios" style="display:none;"><i class="bi bi-check-lg"></i></button>
                <button id="btn_cancelar_${row.id}" class="btn btn-secondary" onclick="loadApuestas()" title="Cancelar" style="display:none;"><i class="bi bi-x-lg"></i></button>
                <button class="btn btn-primary" onclick="duplicarApuesta(${row.id})" title="Duplicar"><i class="bi bi-files"></i></button>
                <button class="btn btn-danger" onclick="eliminarApuesta(${row.id})" title="Eliminar"><i class="bi bi-trash"></i></button>
              </div>
            </td>
            <td style="font-weight: 700; color: #f8fafc; font-size: 0.72rem;">#${row.id}</td>
            <td><input type="text" id="fecha_${row.id}" value="${escaparHtmlApuesta(fechaVisual)}" style="width:98px; ${estiloInputAdmin}" title="Formato: DD/MM HH:mm" disabled></td>
            <td>
              <select id="casa_${row.id}" style="${estiloSelectAdmin}" disabled>
                <option value="" style="background:#ffffff; color:#0f172a;">-- Casa --</option>
                ${opcionesCasaAdmin}
              </select>
              ${etiquetaUsuarioAdmin}
            </td>
            <td>
              <select id="tipo_${row.id}" style="${estiloSelectAdmin}" disabled>
                ${['Sure FB', '1 Value', '2 Values comb.', 'Sure', 'Híbrido'].map(t => `<option ${row.tipo === t ? 'selected' : ''} style="background:#ffffff; color:#0f172a;">${t}</option>`).join('')}
              </select>
            </td>
            <td>${construirEventoConBotonInfo(filaIdStr, eventoTexto, `width:132px; ${estiloInputAdmin}`, 'disabled')}</td>
            <td><input type="text" id="liga_${row.id}" value="${escaparHtmlApuesta(ligaTexto)}" title="${escaparHtmlApuesta(ligaTexto)}" style="width:125px; ${estiloInputAdmin}" disabled></td>
            <td><input type="text" id="mercado_${row.id}" value="${escaparHtmlApuesta(mercadoTexto)}" title="${escaparHtmlApuesta(mercadoTexto)}" style="width:145px; ${estiloInputAdmin}" disabled></td>
            <td><input type="text" id="deporte_${row.id}" value="${escaparHtmlApuesta(deporteTexto)}" style="width:92px; ${estiloInputAdmin}" disabled></td>
            <td style="white-space: nowrap;">
              <input type="text" inputmode="decimal" id="error_pct_${row.id}" value="${escaparHtmlApuesta(row.error_pct ?? '')}" style="width:52px; ${estiloInputAdmin}" disabled> %
            </td>
            <td style="white-space: nowrap;">
              <input type="text" inputmode="decimal" id="roi_${row.id}" value="${escaparHtmlApuesta(row.roi ?? '')}" style="width:52px; ${estiloInputAdmin}" disabled> %
            </td>
            <td><input type="number" step="0.001" id="cuota_${row.id}" value="${escaparHtmlApuesta(cuotaValor)}" style="width:74px; ${estiloInputAdmin}" disabled></td>
            <td><input type="number" step="0.001" id="q_found_${row.id}" value="${escaparHtmlApuesta(qFoundValor)}" style="width:74px; ${estiloInputAdmin}" title="Media de Q_found de usuarios para este evento" disabled></td>
            <td><input type="number" step="0.01" id="k_pct_${row.id}" value="${row.k_pct || 0}" style="width:64px; ${estiloInputAdmin}" disabled></td>
            <td><input type="number" step="0.01" id="cant_${row.id}" value="${escaparHtmlApuesta(cantidadValor)}" style="width:82px; ${estiloInputAdmin}" disabled></td>
            <td>
              <select id="res_${row.id}" style="${estiloSelectAdmin}" disabled>
                ${['', 'OK', 'KO', 'DRAW', 'HL', 'HW'].map(r => `<option value="${r}" ${resultadoValor === r ? 'selected' : ''} style="background:#ffffff; color:#0f172a;">${r || '--'}</option>`).join('')}
              </select>
            </td>
            <td id="bene_${row.id}" style="font-weight:700; font-size:0.74rem; padding:3px 6px; border-radius:4px; background:rgba(15,23,42,0.35); color:${beneficioCalculado >= 0 ? '#6ee7b7' : '#fda4af'}">${beneficioCalculado.toFixed(2)} €</td>
            <td><input type="text" id="libre_${row.id}" value="${escaparHtmlApuesta(libreTexto)}" title="${escaparHtmlApuesta(libreTexto)}" style="width:120px; ${estiloInputAdmin}" disabled></td>
            <td><input type="number" id="ano_${row.id}" value="${row.ano || new Date().getFullYear()}" style="width:64px; ${estiloInputAdmin}" disabled></td>
            <td><input type="text" id="fecha_click_${row.id}" value="${escaparHtmlApuesta(fechaClickVisual)}" style="width:98px; ${estiloInputAdmin}" title="Formato: DD/MM HH:mm" disabled></td>
          </tr>
        `;
      }

      const filaIdStr = String(row.id);
      const esConc = Boolean(row.esConcatenadaPropuesta);
      const origenAdmin = row.origenAdmin || row;
      const regUsuario = row.registroUsuario || (esConc ? null : row);
      const esQPerdidaActual = regUsuario ? esApuestaCasaQPerdida(regUsuario) : false;

      const esFilaPar = idxFila % 2 === 1;
      const celdaPropuesta = esFilaPar
        ? 'background: rgba(234, 88, 12, 0.36);'
        : 'background: rgba(251, 146, 60, 0.14);';
      const celdaUsuario = esFilaPar
        ? 'background: rgba(13, 148, 136, 0.34);'
        : 'background: rgba(20, 184, 166, 0.13);';
      const inputPropuesta = esFilaPar
        ? 'background: #ffedd5; color: #0f172a; border: 1px solid #ea580c; font-weight: 600;'
        : 'background: #fff7ed; color: #0f172a; border: 1px solid #fb923c; font-weight: 600;';
      const inputUsuario = esFilaPar
        ? 'background: #ccfbf1; color: #0f172a; border: 1px solid #0d9488; font-weight: 600;'
        : 'background: #f0fdfa; color: #0f172a; border: 1px solid #2dd4bf; font-weight: 600;';
      const selectLegible = esFilaPar
        ? 'background: #e0f2fe; color: #0f172a; border: 1px solid #0284c7; font-weight: 600;'
        : 'background: #ffffff; color: #0f172a; border: 1px solid #0d9488; font-weight: 600;';

      const wFecha = movil ? '86px' : '118px';
      const wEvento = movil ? '58px' : '165px';
      const wTextoLargo = movil ? '74px' : '175px';
      const wDeporte = movil ? '64px' : '105px';
      const wNumeroCorto = movil ? '60px' : '82px';
      const wCantidad = movil ? '68px' : '92px';
      const wLibre = movil ? '72px' : '145px';
      const wDiaProp = movil ? '58px' : '78px';

      const fechaVisual = formatearFechaHora(origenAdmin.fecha);
      const diaPropVisual = formatearSoloDiaMes(origenAdmin.fecha_click);
      const eventoTexto = origenAdmin.evento || '';
      const ligaTexto = origenAdmin.liga || '';
      const mercadoTexto = origenAdmin.mercado || '';
      const deporteTexto = origenAdmin.deporte || '';
      const cuotaMinimaValor = origenAdmin.cuota !== null && origenAdmin.cuota !== undefined ? origenAdmin.cuota : '';
      const qMediaValor = origenAdmin.q_found !== null && origenAdmin.q_found !== undefined ? origenAdmin.q_found : '';

      const resAdminTexto = esConc || esQPerdidaActual ? (origenAdmin.resultado || '--') : '--';
      const cuotaBloqueNaranja = obtenerCuotaBloqueNaranja(origenAdmin, row);
      const beneAdminNum = esConc || esQPerdidaActual
        ? calcularBeneficio(origenAdmin.resultado, origenAdmin.cantidad, cuotaBloqueNaranja, origenAdmin.tipo)
        : 0;

      const qFoundUserValor = regUsuario && regUsuario.q_found !== null && regUsuario.q_found !== undefined ? regUsuario.q_found : '';
      const cantidadUserValor = esQPerdidaActual
        ? (origenAdmin.cantidad !== null && origenAdmin.cantidad !== undefined ? origenAdmin.cantidad : '')
        : (regUsuario && regUsuario.cantidad !== null && regUsuario.cantidad !== undefined ? regUsuario.cantidad : '');
      const resUserValor = esQPerdidaActual
        ? (origenAdmin.resultado || '')
        : (regUsuario ? (regUsuario.resultado || '') : '');
      const cuotaCalculoUser = esQPerdidaActual
        ? obtenerCuotaEfectivaQPerdida(origenAdmin, row)
        : (qFoundUserValor !== '' ? qFoundUserValor : cuotaMinimaValor);
      const beneUserNum = esQPerdidaActual
        ? calcularBeneficio(resUserValor, cantidadUserValor, cuotaCalculoUser, origenAdmin.tipo)
        : (regUsuario
            ? calcularBeneficio(resUserValor, cantidadUserValor, cuotaCalculoUser, origenAdmin.tipo)
            : 0);
      const libreUserTexto = regUsuario ? (regUsuario.libre || '') : '';
      const freebetChecked = !esQPerdidaActual && regUsuario ? obtenerEstadoFreeBetFila(regUsuario) : false;

      detallesRegistroUsuarioMap[filaIdStr] = {
        evento: eventoTexto,
        liga: ligaTexto,
        mercado: mercadoTexto,
        qMinima: cuotaMinimaValor !== '' ? String(cuotaMinimaValor) : '',
        libre: libreUserTexto
      };

      const casasUsuarioDisponibles = Object.entries(mapaCasas).filter(([, nom]) => !esNombrePropuestaApuesta(nom));
      let opcionesCasaHtml = `<option value="" style="background:#ffffff; color:#0f172a;">-- Casa --</option>`;
      if (esConc && (!regUsuario || !regUsuario.casa_id || esNombrePropuestaApuesta(nombresTodasCasasMap[regUsuario.casa_id]))) {
        opcionesCasaHtml += `<option value="__propuesta_origen__" selected style="background:#ffffff; color:#0f172a;">Propuesta</option>`;
      }
      casasUsuarioDisponibles.forEach(([idC, nomC]) => {
        const selected = regUsuario && String(regUsuario.casa_id) === String(idC) ? 'selected' : '';
        opcionesCasaHtml += `<option value="${idC}" ${selected} style="background:#ffffff; color:#0f172a;">${escaparHtmlApuesta(nomC)}</option>`;
      });

      const puedeEliminar = !esConc || Boolean(row.tieneRegistroUsuario);

      const btnEliminarHtml = puedeEliminar
        ? `<button type="button" class="btn btn-danger" onclick="eliminarApuesta('${escaparHtmlApuesta(filaIdStr)}')" title="${esConc ? 'Eliminar registro de usuario' : 'Eliminar'}"><i class="bi bi-trash"></i></button>`
        : `<button type="button" class="btn btn-danger" disabled style="opacity: 0.35; cursor: not-allowed;" title="Aún no existe registro de usuario"><i class="bi bi-trash"></i></button>`;

      return `
        <tr id="fila_${escaparHtmlApuesta(filaIdStr)}" data-id="${escaparHtmlApuesta(filaIdStr)}">
          <td>
            <div class="actions-cell" style="display: flex; gap: 3px; flex-direction: row; align-items: center; white-space: nowrap;">
              <button id="btn_editar_${escaparHtmlApuesta(filaIdStr)}" type="button" class="btn btn-primary" onclick="habilitarEdicionApuesta('${escaparHtmlApuesta(filaIdStr)}')" title="Editar"><i class="bi bi-pencil-square"></i></button>
              <button id="btn_guardar_${escaparHtmlApuesta(filaIdStr)}" type="button" class="btn btn-success" onclick="guardarApuesta('${escaparHtmlApuesta(filaIdStr)}')" title="Guardar cambios" style="display:none;"><i class="bi bi-check-lg"></i></button>
              <button id="btn_cancelar_${escaparHtmlApuesta(filaIdStr)}" type="button" class="btn btn-secondary" onclick="loadApuestas()" title="Cancelar" style="display:none;"><i class="bi bi-x-lg"></i></button>
              ${btnEliminarHtml}
            </div>
          </td>
          <td style="${celdaPropuesta}"><input type="text" id="fecha_${escaparHtmlApuesta(filaIdStr)}" value="${escaparHtmlApuesta(fechaVisual)}" style="width:${wFecha}; ${inputPropuesta}" disabled></td>
          <td style="${celdaUsuario}">
            <select id="casa_${escaparHtmlApuesta(filaIdStr)}" style="${selectLegible}" onchange="recalcularBeneficioConcatenado('${escaparHtmlApuesta(filaIdStr)}')" disabled>
              ${opcionesCasaHtml}
            </select>
          </td>
          <td style="${celdaPropuesta}">${construirEventoConBotonInfo(filaIdStr, eventoTexto, `width:${wEvento}; ${inputPropuesta}`, 'disabled')}</td>
          <td style="${celdaPropuesta}"><input type="text" id="liga_${escaparHtmlApuesta(filaIdStr)}" value="${escaparHtmlApuesta(ligaTexto)}" title="${escaparHtmlApuesta(ligaTexto)}" style="width:${wTextoLargo}; ${inputPropuesta}" disabled></td>
          <td style="${celdaPropuesta}"><input type="text" id="mercado_${escaparHtmlApuesta(filaIdStr)}" value="${escaparHtmlApuesta(mercadoTexto)}" title="${escaparHtmlApuesta(mercadoTexto)}" style="width:${wTextoLargo}; ${inputPropuesta}" disabled></td>
          <td style="${celdaPropuesta}"><input type="text" id="deporte_${escaparHtmlApuesta(filaIdStr)}" value="${escaparHtmlApuesta(deporteTexto)}" style="width:${wDeporte}; ${inputPropuesta}" disabled></td>
          <td style="${celdaPropuesta}"><input type="text" id="cuota_${escaparHtmlApuesta(filaIdStr)}" value="${escaparHtmlApuesta(cuotaMinimaValor)}" style="width:${wNumeroCorto}; ${inputPropuesta}" disabled></td>
          <td style="${celdaUsuario}"><input type="number" step="0.001" id="q_found_${escaparHtmlApuesta(filaIdStr)}" value="${escaparHtmlApuesta(qFoundUserValor)}" style="width:${wNumeroCorto}; ${inputUsuario}" oninput="recalcularBeneficioConcatenado('${escaparHtmlApuesta(filaIdStr)}')" disabled></td>
          <td style="${celdaPropuesta}"><input type="text" id="q_media_${escaparHtmlApuesta(filaIdStr)}" value="${esConc ? escaparHtmlApuesta(qMediaValor) : ''}" style="width:${wNumeroCorto}; ${inputPropuesta}" disabled></td>
          <td style="${celdaUsuario}"><input type="number" step="0.01" id="cant_${escaparHtmlApuesta(filaIdStr)}" value="${escaparHtmlApuesta(cantidadUserValor)}" style="width:${wCantidad}; ${inputUsuario}" oninput="recalcularBeneficioConcatenado('${escaparHtmlApuesta(filaIdStr)}')" disabled></td>
          <td style="${celdaUsuario}">
            <div style="display:flex; flex-direction:column; gap:2px;">
              <span style="font-size:0.68rem; padding:1px 5px; border-radius:4px; background:#fff7ed; color:#9a3412; border:1px solid #fb923c; font-weight:700;">${escaparHtmlApuesta(resAdminTexto)}</span>
              <select id="res_${escaparHtmlApuesta(filaIdStr)}" style="font-size:0.7rem; ${selectLegible}" onchange="recalcularBeneficioConcatenado('${escaparHtmlApuesta(filaIdStr)}')" disabled>
                ${['', 'OK', 'KO', 'DRAW', 'HL', 'HW'].map(r => `<option value="${r}" ${resUserValor === r ? 'selected' : ''} style="background:#ffffff; color:#0f172a;">${r || '--'}</option>`).join('')}
              </select>
            </div>
          </td>
          <td style="${celdaUsuario}">
            <div style="display:flex; flex-direction:column; gap:2px; font-weight:bold;">
              <span id="bene_admin_${escaparHtmlApuesta(filaIdStr)}" style="font-size:0.68rem; padding:1px 5px; border-radius:4px; background:#fff7ed; color:${beneAdminNum >= 0 ? '#047857' : '#be123c'}; border:1px solid #fb923c;">${beneAdminNum.toFixed(2)} €</span>
              <span id="bene_${escaparHtmlApuesta(filaIdStr)}" style="font-size:0.72rem; padding:1px 5px; border-radius:4px; background:#f0fdfa; color:${beneUserNum >= 0 ? '#047857' : '#be123c'}; border:1px solid #14b8a6;">${beneUserNum.toFixed(2)} €</span>
            </div>
          </td>
          <td style="${celdaUsuario}"><input type="text" id="libre_${escaparHtmlApuesta(filaIdStr)}" value="${escaparHtmlApuesta(libreUserTexto)}" title="${escaparHtmlApuesta(libreUserTexto)}" style="width:${wLibre}; ${inputUsuario}" disabled></td>
          <td style="${celdaUsuario} text-align:center;">
            <input type="checkbox" id="freebet_${escaparHtmlApuesta(filaIdStr)}" ${freebetChecked ? 'checked' : ''} title="FreeBet: si está marcado, computa 0 € en 'en juego'" onchange="actualizarEnJuegoFila('${escaparHtmlApuesta(filaIdStr)}')" style="width:15px; height:15px; cursor:pointer; accent-color:#0d9488;" disabled>
          </td>
          <td style="${celdaPropuesta}"><input type="text" id="fecha_click_${escaparHtmlApuesta(filaIdStr)}" value="${escaparHtmlApuesta(diaPropVisual)}" style="width:${wDiaProp}; ${inputPropuesta}" disabled></td>
        </tr>
      `;
    }).join('');

    sincronizarCabeceraUsuario();
  } catch (err) {
    console.error('Error inesperado en loadApuestas:', err);
    tbody.innerHTML = `<tr><td colspan="${spanCols}" style="text-align:center; color:var(--danger);">Error al cargar apuestas: ${escaparHtmlApuesta(err?.message || err)}</td></tr>`;
    sincronizarCabeceraUsuario();
  }
}

function actualizarEnJuegoFila(filaId) {
  const idStr = String(filaId);
  const casaSelVal = document.getElementById(`casa_${idStr}`)?.value || '';
  const esQPerdidaSel = esCasaIdQPerdida(casaSelVal);
  const chk = document.getElementById(`freebet_${idStr}`);
  const cantVal = document.getElementById(`cant_${idStr}`)?.value;
  const marcado = esQPerdidaSel ? false : Boolean(chk?.checked);
  const cantNum = esQPerdidaSel ? 0 : (parseFloat(String(cantVal || '0').replace(',', '.')) || 0);
  const enJuegoValor = marcado ? 0 : cantNum;

  const item = filasConcatenadasUsuarioMap[idStr];
  if (item) {
    item.es_freebet = marcado;
    item.en_juego = enJuegoValor;
    if (item.registroUsuario) {
      item.registroUsuario.es_freebet = marcado;
    }
  }

  const filaLista = (window.apuestasActuales || []).find(r => String(r.id) === idStr);
  if (filaLista) {
    filaLista.es_freebet = marcado;
    filaLista.en_juego = enJuegoValor;
  }

  if (typeof window.refrescarDashboardEnJuego === 'function') {
    window.refrescarDashboardEnJuego(window.apuestasActuales || []);
  }
}

function recalcularBeneficioConcatenado(filaId) {
  const idStr = String(filaId);
  const item = filasConcatenadasUsuarioMap[idStr];
  const filaLista = (window.apuestasActuales || []).find(r => String(r.id) === idStr);
  const origen = item?.origenAdmin || buscarOrigenAdminParaFila(filaLista) || filaLista;
  const tipo = origen?.tipo || filaLista?.tipo || '';
  const casaSelVal = document.getElementById(`casa_${idStr}`)?.value || '';
  const esQPerdidaSel = esCasaIdQPerdida(casaSelVal);

  let calc = 0;
  if (esQPerdidaSel && origen) {
    const cantAdmin = parseFloat(origen.cantidad) || 0;
    const resAdmin = origen.resultado || '';
    const cuotaAdmin = obtenerCuotaEfectivaQPerdida(origen, filaLista);
    calc = calcularBeneficio(resAdmin, cantAdmin, cuotaAdmin, tipo);
  } else {
    const cuotaBase = origen?.cuota || filaLista?.cuota || 0;
    const qFoundVal = document.getElementById(`q_found_${idStr}`)?.value;
    const cantVal = document.getElementById(`cant_${idStr}`)?.value;
    const resVal = document.getElementById(`res_${idStr}`)?.value;
    const cuotaUsar = qFoundVal !== undefined && qFoundVal !== '' ? parseFloat(String(qFoundVal).replace(',', '.')) : cuotaBase;
    calc = calcularBeneficio(resVal, cantVal, cuotaUsar, tipo);
  }

  const beneEl = document.getElementById(`bene_${idStr}`);
  if (beneEl) {
    beneEl.textContent = `${calc.toFixed(2)} €`;
    beneEl.style.color = calc >= 0 ? '#047857' : '#be123c';
  }
  actualizarEnJuegoFila(idStr);
}

async function habilitarEdicionApuesta(id) {
  const idStr = String(id);
  const esAdmin = esAdminApuesta();
  const filaActual = (window.apuestasActuales || []).find(r => String(r.id) === idStr);

  document.querySelectorAll('tr[id^="fila_"]').forEach(tr => {
    const filaId = tr.id.replace('fila_', '');
    const btnGuardar = document.getElementById(`btn_guardar_${filaId}`);
    if (btnGuardar && btnGuardar.style.display === 'inline-block' && filaId !== idStr) {
      tr.querySelectorAll('input, select').forEach(el => { el.disabled = true; });
      tr.classList.remove('fila-editando');
      const btnEd = document.getElementById(`btn_editar_${filaId}`);
      const btnCa = document.getElementById(`btn_cancelar_${filaId}`);
      if (btnEd) btnEd.style.display = 'inline-block';
      btnGuardar.style.display = 'none';
      if (btnCa) btnCa.style.display = 'none';
    }
  });

  const fila = document.getElementById(`fila_${idStr}`);
  if (!fila) return;

  if (!esAdmin) {
    const esConcatenada = Boolean(filasConcatenadasUsuarioMap[idStr]?.esConcatenadaPropuesta);
    const idsEditablesUsuario = esConcatenada
      ? [
          `casa_${idStr}`,
          `q_found_${idStr}`,
          `cant_${idStr}`,
          `res_${idStr}`,
          `libre_${idStr}`,
          `freebet_${idStr}`
        ]
      : [
          `fecha_${idStr}`,
          `casa_${idStr}`,
          `evento_${idStr}`,
          `liga_${idStr}`,
          `mercado_${idStr}`,
          `deporte_${idStr}`,
          `q_found_${idStr}`,
          `cant_${idStr}`,
          `res_${idStr}`,
          `libre_${idStr}`,
          `freebet_${idStr}`
        ];

    idsEditablesUsuario.forEach(elId => {
      const el = document.getElementById(elId);
      if (el) el.disabled = false;
    });

    const selCasa = document.getElementById(`casa_${idStr}`);
    if (selCasa) {
      Array.from(selCasa.options).forEach(opt => {
        if (opt.value === '__propuesta_origen__' || esNombrePropuestaApuesta(opt.textContent)) {
          if (opt.selected) selCasa.value = '';
          opt.remove();
        }
      });
    }
  } else {
    fila.querySelectorAll('input, select').forEach(el => { el.disabled = false; });

    if (filaActual && window.QFoundMediaModule?.calcularMediaQFoundParaFilaAdmin) {
      const cuotaActualInput = document.getElementById(`cuota_${idStr}`)?.value;
      const filaParaCalculo = {
        ...filaActual,
        fecha: document.getElementById(`fecha_${idStr}`)?.value || filaActual.fecha,
        evento: document.getElementById(`evento_${idStr}`)?.value ?? filaActual.evento,
        mercado: document.getElementById(`mercado_${idStr}`)?.value ?? filaActual.mercado,
        cuota: cuotaActualInput !== undefined && cuotaActualInput !== '' ? cuotaActualInput : filaActual.cuota
      };

      const mediaQFound = await window.QFoundMediaModule.calcularMediaQFoundParaFilaAdmin(
        filaParaCalculo,
        {
          db: typeof db !== 'undefined' ? db : undefined,
          registrosCandidatos: window.apuestasActuales || []
        }
      );

      const inputQFound = document.getElementById(`q_found_${idStr}`);
      if (inputQFound && mediaQFound !== null && Number.isFinite(mediaQFound)) {
        inputQFound.value = String(mediaQFound);
      }
    }
  }

  fila.classList.add('fila-editando');

  const btnEditar = document.getElementById(`btn_editar_${idStr}`);
  const btnGuardar = document.getElementById(`btn_guardar_${idStr}`);
  const btnCancelar = document.getElementById(`btn_cancelar_${idStr}`);
  if (btnEditar) btnEditar.style.display = 'none';
  if (btnGuardar) btnGuardar.style.display = 'inline-block';
  if (btnCancelar) btnCancelar.style.display = 'inline-block';
}

async function guardarApuesta(id) {
  if (!confirm('¿Estás seguro de que deseas guardar los cambios de esta apuesta?')) return;

  const idStr = String(id);
  const esAdmin = esAdminApuesta();
  const perfil = obtenerPerfilApuesta();

  if (!esAdmin && filasConcatenadasUsuarioMap[idStr]?.esConcatenadaPropuesta) {
    const conc = filasConcatenadasUsuarioMap[idStr];
    const origen = conc.origenAdmin;
    const regPrevio = conc.registroUsuario;

    const casaRaw = document.getElementById(`casa_${idStr}`)?.value || '';
    if (casaRaw === '__propuesta_origen__' || (casaRaw && esNombrePropuestaApuesta(nombresTodasCasasMap[casaRaw]))) {
      alert('No puedes asignar la casa "Propuesta".');
      return;
    }

    const esQPerdidaElegida = esCasaIdQPerdida(casaRaw);
    const qFoundRaw = document.getElementById(`q_found_${idStr}`)?.value;
    const cantRaw = document.getElementById(`cant_${idStr}`)?.value;
    const resRaw = document.getElementById(`res_${idStr}`)?.value || '';
    const libreRaw = document.getElementById(`libre_${idStr}`)?.value || '';
    const freebetChecked = esQPerdidaElegida ? false : Boolean(document.getElementById(`freebet_${idStr}`)?.checked);

    const qFoundNum = qFoundRaw !== undefined && qFoundRaw !== '' ? parseFloat(String(qFoundRaw).replace(',', '.')) : null;
    const cantNum = esQPerdidaElegida
      ? (parseFloat(origen.cantidad) || 0)
      : (cantRaw !== undefined && cantRaw !== '' ? parseFloat(String(cantRaw).replace(',', '.')) : 0);
    const resFinal = esQPerdidaElegida ? (origen.resultado || null) : (resRaw || null);
    const cuotaCalc = esQPerdidaElegida
      ? obtenerCuotaEfectivaQPerdida(origen, conc)
      : (qFoundNum !== null && Number.isFinite(qFoundNum) ? qFoundNum : (parseFloat(origen.cuota) || 0));
    const beneCalc = calcularBeneficio(resFinal, cantNum, cuotaCalc, origen.tipo);

    const camposUsuarioUpdate = {
      casa_id: casaRaw ? parseInt(casaRaw, 10) : null,
      q_found: qFoundNum,
      cantidad: cantNum,
      resultado: resFinal,
      beneficio: beneCalc,
      libre: libreRaw || null,
      es_freebet: freebetChecked
    };

    if (regPrevio && regPrevio.id) {
      const { error } = await db
        .from('zzasesor_apuestas')
        .update(camposUsuarioUpdate)
        .eq('id', regPrevio.id);

      if (error && /column.*es_freebet/i.test(error.message)) {
        const sinFreebet = { ...camposUsuarioUpdate };
        delete sinFreebet.es_freebet;
        const resRetry = await db.from('zzasesor_apuestas').update(sinFreebet).eq('id', regPrevio.id);
        if (resRetry.error) {
          alert('Error al guardar el registro del usuario: ' + resRetry.error.message);
          return;
        }
      } else if (error) {
        alert('Error al guardar el registro del usuario: ' + error.message);
        return;
      }
    } else {
      if (!perfil?.id) {
        alert('No se ha detectado el usuario activo.');
        return;
      }

      const nuevoRegistro = {
        perfil_id: perfil.id,
        publicar_propuesta: false,
        ano: origen.ano || new Date().getFullYear(),
        fecha: origen.fecha || null,
        fecha_click: origen.fecha_click || null,
        casa_id: casaRaw ? parseInt(casaRaw, 10) : null,
        tipo: origen.tipo || null,
        evento: origen.evento || null,
        liga: origen.liga || null,
        mercado: origen.mercado || null,
        deporte: origen.deporte || null,
        error_pct: origen.error_pct ?? 0,
        roi: origen.roi ?? 0,
        cuota: origen.cuota ?? 0,
        q_found: qFoundNum,
        k_pct: origen.k_pct ?? 0,
        cantidad: cantNum,
        resultado: resFinal,
        beneficio: beneCalc,
        libre: libreRaw || null,
        es_freebet: freebetChecked,
        es_com: origen.es_com ?? 0
      };

      const { error } = await db
        .from('zzasesor_apuestas')
        .insert([nuevoRegistro]);

      if (error && /column.*es_freebet/i.test(error.message)) {
        delete nuevoRegistro.es_freebet;
        const resRetry = await db.from('zzasesor_apuestas').insert([nuevoRegistro]);
        if (resRetry.error) {
          alert('Error al crear el registro del usuario: ' + resRetry.error.message);
          return;
        }
      } else if (error) {
        alert('Error al crear el registro del usuario: ' + error.message);
        return;
      }
    }

    await loadApuestas();
    return;
  }

  const filaOriginal = (window.apuestasActuales || []).find(r => String(r.id) === idStr) || {};
  const origenQPerdida = buscarOrigenAdminParaFila(filaOriginal);

  const anoEl = document.getElementById(`ano_${idStr}`);
  const ano = anoEl ? anoEl.value : (filaOriginal.ano || new Date().getFullYear());
  const fechaInput = document.getElementById(`fecha_${idStr}`)?.value;
  const fechaClickInput = document.getElementById(`fecha_click_${idStr}`)?.value;
  const casa_id = document.getElementById(`casa_${idStr}`)?.value;
  const tipoApuesta = document.getElementById(`tipo_${idStr}`)?.value ?? filaOriginal.tipo;
  const evento = document.getElementById(`evento_${idStr}`)?.value;
  const liga = document.getElementById(`liga_${idStr}`)?.value;
  const mercado = document.getElementById(`mercado_${idStr}`)?.value;
  const deporte = document.getElementById(`deporte_${idStr}`)?.value;
  const error_pct = document.getElementById(`error_pct_${idStr}`)?.value ?? filaOriginal.error_pct;
  const roi = document.getElementById(`roi_${idStr}`)?.value ?? filaOriginal.roi;
  const cuota = document.getElementById(`cuota_${idStr}`)?.value;
  const q_found = document.getElementById(`q_found_${idStr}`)?.value;
  const k_pct = document.getElementById(`k_pct_${idStr}`)?.value ?? filaOriginal.k_pct;
  const cantidad = document.getElementById(`cant_${idStr}`)?.value;
  const resultado = document.getElementById(`res_${idStr}`)?.value;
  const libre = document.getElementById(`libre_${idStr}`)?.value;
  const freebetEl = document.getElementById(`freebet_${idStr}`);
  const esQPerdidaElegida = !esAdmin && esCasaIdQPerdida(casa_id);
  const freebetVal = esQPerdidaElegida ? false : (freebetEl ? Boolean(freebetEl.checked) : obtenerEstadoFreeBetFila(filaOriginal));
  const anoActual = ano ? parseInt(ano, 10) : new Date().getFullYear();

  if (!esAdmin && casa_id && esNombrePropuestaApuesta(nombresTodasCasasMap[casa_id])) {
    alert('No puedes asignar la casa "Propuesta".');
    return;
  }

  let fechaParaBD = null;
  const textoLimpioFecha = fechaInput ? fechaInput.trim() : '';
  if (textoLimpioFecha) {
    const partes = textoLimpioFecha.split(' ');
    const fechaPartes = partes[0] ? partes[0].split('/') : [];
    const horaPartes = partes[1] ? partes[1] : '00:00';
    if (fechaPartes.length === 2) {
      const dia = fechaPartes[0].padStart(2, '0');
      const mes = fechaPartes[1].padStart(2, '0');
      fechaParaBD = `${anoActual}-${mes}-${dia}T${horaPartes}:00`;
    } else {
      fechaParaBD = textoLimpioFecha;
    }
  }

  let fechaClickParaBD = null;
  const textoLimpioClick = fechaClickInput ? fechaClickInput.trim() : '';
  if (textoLimpioClick) {
    const partes = textoLimpioClick.split(' ');
    const fechaPartes = partes[0] ? partes[0].split('/') : [];
    let horaPartes = partes[1] ? partes[1] : null;
    if (!horaPartes && filaOriginal.fecha_click) {
      const dPrev = new Date(filaOriginal.fecha_click);
      if (!isNaN(dPrev.getTime())) {
        horaPartes = `${String(dPrev.getHours()).padStart(2, '0')}:${String(dPrev.getMinutes()).padStart(2, '0')}`;
      }
    }
    if (!horaPartes) horaPartes = '00:00';

    if (fechaPartes.length === 2) {
      const dia = fechaPartes[0].padStart(2, '0');
      const mes = fechaPartes[1].padStart(2, '0');
      fechaClickParaBD = `${anoActual}-${mes}-${dia}T${horaPartes}:00`;
    } else {
      fechaClickParaBD = textoLimpioClick;
    }
  }

  const cantidadFinalNum = esQPerdidaElegida && origenQPerdida
    ? (parseFloat(origenQPerdida.cantidad) || 0)
    : (cantidad !== undefined && cantidad !== '' ? parseFloat(String(cantidad).replace(',', '.')) : 0);
  const resultadoFinalStr = esQPerdidaElegida && origenQPerdida
    ? (origenQPerdida.resultado || null)
    : (resultado || null);
  const cuotaCalculo = esQPerdidaElegida && origenQPerdida
    ? obtenerCuotaEfectivaQPerdida(origenQPerdida, filaOriginal)
    : (!esAdmin && q_found !== undefined && q_found !== '' ? q_found : cuota);
  const beneficio = calcularBeneficio(resultadoFinalStr, cantidadFinalNum, cuotaCalculo, tipoApuesta);

  const payloadUpdate = {
    ano: ano ? parseInt(ano, 10) : null,
    fecha: fechaParaBD,
    fecha_click: fechaClickParaBD || null,
    casa_id: casa_id ? parseInt(casa_id, 10) : null,
    tipo: tipoApuesta || null,
    evento: evento || null,
    liga: liga !== undefined ? (liga || null) : (filaOriginal.liga || null),
    mercado: mercado || null,
    deporte: deporte || null,
    error_pct: error_pct !== undefined && error_pct !== '' ? parseFloat(String(error_pct).replace(',', '.')) : 0,
    roi: roi !== undefined && roi !== '' ? parseFloat(String(roi).replace(',', '.')) : 0,
    cuota: cuota !== undefined && cuota !== '' ? parseFloat(String(cuota).replace(',', '.')) : 0,
    q_found: q_found !== undefined && q_found !== '' ? parseFloat(String(q_found).replace(',', '.')) : null,
    k_pct: k_pct !== undefined && k_pct !== '' ? parseFloat(String(k_pct).replace(',', '.')) : 0,
    cantidad: cantidadFinalNum,
    resultado: resultadoFinalStr,
    beneficio,
    libre: libre || null,
    es_freebet: freebetVal
  };

  const { error } = await db
    .from('zzasesor_apuestas')
    .update(payloadUpdate)
    .eq('id', id);

  if (error && /column.*es_freebet/i.test(error.message)) {
    const payloadSinFreebet = { ...payloadUpdate };
    delete payloadSinFreebet.es_freebet;
    const resRetry = await db.from('zzasesor_apuestas').update(payloadSinFreebet).eq('id', id);
    if (resRetry.error) {
      alert('Error al guardar la apuesta: ' + resRetry.error.message);
    } else {
      loadApuestas();
    }
  } else if (error) {
    alert('Error al guardar la apuesta: ' + error.message);
  } else {
    loadApuestas();
  }
}

async function duplicarApuesta(id) {
  const perfil = obtenerPerfilApuesta();
  const esAdmin = esAdminApuesta();
  const { data, error } = await db
    .from('zzasesor_apuestas')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !data) return;

  const copia = { ...data };
  delete copia.id;
  delete copia.created_at;

  if (!esAdmin) {
    if (!perfil?.id) {
      alert('No se ha detectado el usuario activo para duplicar el registro.');
      return;
    }
    copia.perfil_id = perfil.id;
    copia.publicar_propuesta = false;

    if (esApuestaCasaPropuesta(data)) {
      copia.casa_id = null;
    }
  } else if (perfil?.id) {
    copia.perfil_id = perfil.id;
  }

  const { error: errInsert } = await db.from('zzasesor_apuestas').insert([copia]);
  if (errInsert) alert('Error al duplicar: ' + errInsert.message);
  else loadApuestas();
}

async function eliminarApuesta(id) {
  const idStr = String(id);
  const esAdmin = esAdminApuesta();

  if (!esAdmin && filasConcatenadasUsuarioMap[idStr]?.esConcatenadaPropuesta) {
    const conc = filasConcatenadasUsuarioMap[idStr];
    if (!conc.tieneRegistroUsuario || !conc.registroUsuario?.id) {
      return;
    }
    if (confirm('¿Seguro que deseas eliminar tu registro de usuario para esta propuesta?')) {
      const { error } = await db
        .from('zzasesor_apuestas')
        .delete()
        .eq('id', conc.registroUsuario.id);

      if (error) alert('Error al eliminar el registro de usuario: ' + error.message);
      else loadApuestas();
    }
    return;
  }

  if (confirm(`¿Seguro que deseas eliminar la apuesta #${idStr}?`)) {
    const { error } = await db.from('zzasesor_apuestas').delete().eq('id', idStr);
    if (error) alert('Error al eliminar: ' + error.message);
    else loadApuestas();
  }
}

function exportarAExcel() {
  if (!window.apuestasActuales || window.apuestasActuales.length === 0) {
    alert('No hay registros visibles para exportar.');
    return;
  }

  const esAdmin = esAdminApuesta();
  const mapaCasas = globalThis.casasMap || {};
  const sep = ';';
  const nl = String.fromCharCode(13, 10);

  const cabeceras = esAdmin
    ? ['ID', 'Fecha', 'Fecha_Prop', 'Casa', 'Tipo', 'Evento', 'Liga', 'Mercado', 'Deporte', 'Error (%)', 'ROI (%)', 'Q_mínimo', 'Q_found', 'K (%)', 'Cantidad', 'Resultado', 'Beneficio', 'Libre', 'Es Com', 'Usuario']
    : ['Fecha', 'Casa', 'Evento', 'Liga', 'Mercado', 'Deporte', 'Q_mínimo', 'Q_found', 'Q_media', 'Cantidad', 'Resultado (Admin)', 'Resultado (Usuario)', 'Beneficio (Admin)', 'Beneficio (Usuario)', 'Libre', 'FreeBet', 'En juego', 'Fecha_Prop'];

  let csvContent = '\uFEFF' + cabeceras.join(sep) + nl;

  window.apuestasActuales.forEach(row => {
    const origenAdmin = row.origenAdmin || row;
    const regUsuario = row.registroUsuario || row;
    const nombreCasa = (row.casa_id && (mapaCasas[row.casa_id] || nombresTodasCasasMap[row.casa_id]))
      ? (mapaCasas[row.casa_id] || nombresTodasCasasMap[row.casa_id])
      : (row.casa_id || '');

    const filaAdmin = [
      row.id ?? '',
      `"${row.fecha ? String(row.fecha).replace('T', ' ') : ''}"`,
      `"${row.fecha_click ? String(row.fecha_click).replace('T', ' ') : ''}"`,
      `"${String(nombreCasa).replace(/"/g, '""')}"`,
      `"${String(row.tipo || '').replace(/"/g, '""')}"`,
      `"${String(row.evento || '').replace(/"/g, '""')}"`,
      `"${String(row.liga || '').replace(/"/g, '""')}"`,
      `"${String(row.mercado || '').replace(/"/g, '""')}"`,
      `"${String(row.deporte || '').replace(/"/g, '""')}"`,
      (row.error_pct ?? 0).toString().replace('.', ','),
      (row.roi ?? 0).toString().replace('.', ','),
      (row.cuota ?? 0).toString().replace('.', ','),
      (row.q_found ?? '').toString().replace('.', ','),
      (row.k_pct ?? 0).toString().replace('.', ','),
      (row.cantidad ?? 0).toString().replace('.', ','),
      `"${String(row.resultado || '').replace(/"/g, '""')}"`,
      (row.beneficio ?? 0).toString().replace('.', ','),
      `"${String(row.libre || '').replace(/"/g, '""')}"`,
      row.es_com ?? 0,
      `"${String(obtenerCorreoUsuarioApuesta(row.perfil_id)).replace(/"/g, '""')}"`
    ];

    const esConc = Boolean(row.esConcatenadaPropuesta);
    const cuotaBloqueNaranjaCsv = obtenerCuotaBloqueNaranja(origenAdmin, row);
    const beneAdminCsv = esConc
      ? calcularBeneficio(origenAdmin.resultado, origenAdmin.cantidad, cuotaBloqueNaranjaCsv, origenAdmin.tipo)
      : 0;
    const beneUserCsv = row.tieneRegistroUsuario
      ? calcularBeneficioEfectivoFilaUsuario(row)
      : 0;
    const freebetCsv = obtenerEstadoFreeBetFila(regUsuario);
    const enJuegoCsv = calcularEnJuegoApuesta(row);

    const filaUsuario = [
      `"${formatearFechaHora(origenAdmin.fecha)}"`,
      `"${String(nombreCasa).replace(/"/g, '""')}"`,
      `"${String(origenAdmin.evento || '').replace(/"/g, '""')}"`,
      `"${String(origenAdmin.liga || '').replace(/"/g, '""')}"`,
      `"${String(origenAdmin.mercado || '').replace(/"/g, '""')}"`,
      `"${String(origenAdmin.deporte || '').replace(/"/g, '""')}"`,
      (origenAdmin.cuota ?? '').toString().replace('.', ','),
      (regUsuario.q_found ?? '').toString().replace('.', ','),
      esConc ? (origenAdmin.q_found ?? '').toString().replace('.', ',') : '',
      (regUsuario.cantidad ?? '').toString().replace('.', ','),
      esConc ? `"${String(origenAdmin.resultado || '').replace(/"/g, '""')}"` : '"--"',
      `"${String(regUsuario.resultado || '').replace(/"/g, '""')}"`,
      beneAdminCsv.toFixed(2).replace('.', ','),
      beneUserCsv.toFixed(2).replace('.', ','),
      `"${String(regUsuario.libre || '').replace(/"/g, '""')}"`,
      freebetCsv ? 'Sí' : 'No',
      enJuegoCsv.toFixed(2).replace('.', ','),
      `"${formatearSoloDiaMes(origenAdmin.fecha_click)}"`
    ];

    csvContent += (esAdmin ? filaAdmin : filaUsuario).join(sep) + nl;
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const fechaStr = new Date().toISOString().slice(0, 10);
  link.setAttribute('href', url);
  link.setAttribute('download', `apuestas_filtradas_${fechaStr}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
