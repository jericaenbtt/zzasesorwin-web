// ============================================================================
// transacciones.js - Gestion de Transacciones privadas por perfil
// (zzasesor_transacciones)
// ============================================================================

let ordenActualTransacciones = { columna: 'fecha', ascendente: false };
let perfilesTransMap = {};
let casasAdminCache = [];
let transaccionesAdminCache = [];
let usuariosSeleccionadosFiltro = []; // array de perfil_id (string)
let casaSeleccionadaFiltro = '';

function obtenerPerfilTransaccion() {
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

function esAdminTransaccion() {
  return Boolean(window.appState?.esAdmin || obtenerPerfilTransaccion()?.rol === 'admin');
}

function escaparHtmlTrans(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatearFechaHoraLocal(fechaValor) {
  if (!fechaValor) return '';
  const d = new Date(fechaValor);
  if (isNaN(d.getTime())) {
    return String(fechaValor).replace('T', ' ').substring(0, 16);
  }
  const pad = n => String(n).padStart(2, '0');
  const anio = d.getFullYear();
  const mes = pad(d.getMonth() + 1);
  const dia = pad(d.getDate());
  const hora = pad(d.getHours());
  const min = pad(d.getMinutes());
  return `${anio}-${mes}-${dia} ${hora}:${min}`;
}

async function cargarMapaPerfilesTrans() {
  perfilesTransMap = {};
  if (!esAdminTransaccion()) return perfilesTransMap;

  const perfilActual = obtenerPerfilTransaccion();
  if (perfilActual?.id) {
    const { data, error } = await db.rpc('zzasesor_listar_perfiles_admin', {
      p_perfil_id: perfilActual.id
    });

    if (!error && Array.isArray(data) && data.length > 0) {
      data.forEach(p => {
        perfilesTransMap[String(p.id)] = p;
      });
    }
  }

  if (Object.keys(perfilesTransMap).length === 0) {
    const { data, error } = await db
      .from('zzasesor_perfiles')
      .select('id, email, nombre, rol');

    if (!error && Array.isArray(data)) {
      data.forEach(p => {
        perfilesTransMap[String(p.id)] = p;
      });
    }
  }

  if (perfilActual?.id && perfilActual?.email && !perfilesTransMap[String(perfilActual.id)]) {
    perfilesTransMap[String(perfilActual.id)] = perfilActual;
  }

  return perfilesTransMap;
}

function obtenerCorreoDuenoCasaTrans(perfilId, esFicticia) {
  if (esFicticia) return 'Casa Ficticia (Admin)';
  if (!perfilId) return 'Sin correo';
  const p = perfilesTransMap[String(perfilId)];
  if (p?.email) return p.email;
  return 'Perfil ' + String(perfilId).slice(0, 8);
}

function asegurarBarraFiltrosAdminTransacciones() {
  const tbody = document.getElementById('tablaTransaccionesBody');
  if (!tbody) return;
  const tabla = tbody.closest('table');
  if (!tabla || !tabla.parentElement) return;

  let barra = document.getElementById('filtrosTransaccionesAdminBarra');

  if (!esAdminTransaccion()) {
    if (barra) barra.style.display = 'none';
    return;
  }

  if (!barra) {
    barra = document.createElement('div');
    barra.id = 'filtrosTransaccionesAdminBarra';
    barra.style.cssText = [
      'display: flex;',
      'flex-wrap: wrap;',
      'gap: 12px;',
      'align-items: center;',
      'margin-bottom: 10px;',
      'padding-bottom: 10px;',
      'border-bottom: 1px solid var(--border-color);'
    ].join(' ');

    barra.innerHTML = `
      <div style="display: flex; align-items: center; gap: 8px;">
        <label for="filtroUsuarioTransAdmin" style="font-size: 0.78rem; color: var(--text-muted); font-weight: 500;">
          Usuario
        </label>
        <select id="filtroUsuarioTransAdmin" multiple size="2" onchange="onCambiarFiltroUsuarioAdmin(this)"
          style="min-width: 210px; height: 44px; padding: 3px 6px; font-size: 0.78rem; line-height: 1.25; border-radius: 6px;">
        </select>
      </div>

      <div style="display: flex; align-items: center; gap: 8px;">
        <label for="filtroCasaTransAdmin" style="font-size: 0.78rem; color: var(--text-muted); font-weight: 500;">
          Casa de Apuestas
        </label>
        <select id="filtroCasaTransAdmin" onchange="onCambiarFiltroCasaAdmin(this)"
          style="min-width: 175px; padding: 6px 8px; font-size: 0.82rem; border-radius: 6px;">
          <option value="">Todas las casas</option>
        </select>
      </div>

      <button type="button" class="btn btn-secondary" onclick="limpiarFiltrosTransAdmin()" style="padding: 5px 10px; font-size: 0.76rem;">
        Limpiar filtros
      </button>
    `;

    tabla.parentElement.insertBefore(barra, tabla);
  } else {
    barra.style.display = 'flex';
  }

  poblarOpcionesFiltrosAdminTransacciones();
}

function poblarOpcionesFiltrosAdminTransacciones() {
  if (!esAdminTransaccion()) return;

  const selectUsuario = document.getElementById('filtroUsuarioTransAdmin');
  const selectCasa = document.getElementById('filtroCasaTransAdmin');
  if (!selectUsuario || !selectCasa) return;

  const perfilesOrdenados = Object.values(perfilesTransMap)
    .filter(p => p && p.id)
    .sort((a, b) => String(a.email || '').localeCompare(String(b.email || '')));

  selectUsuario.innerHTML = perfilesOrdenados.map(p => {
    const idStr = String(p.id);
    const selected = usuariosSeleccionadosFiltro.includes(idStr) ? 'selected' : '';
    const etiqueta = p.email || ('Perfil ' + idStr.slice(0, 8));
    return `<option value="${escaparHtmlTrans(idStr)}" ${selected}>${escaparHtmlTrans(etiqueta)}</option>`;
  }).join('');

  const casasFiltradasPorUsuario = casasAdminCache.filter(c => {
    if (usuariosSeleccionadosFiltro.length === 0) return true;
    return usuariosSeleccionadosFiltro.includes(String(c.perfil_id || ''));
  });

  const nombresUnicos = Array.from(
    new Set(casasFiltradasPorUsuario.map(c => String(c.nombre || '').trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  if (casaSeleccionadaFiltro && !nombresUnicos.includes(casaSeleccionadaFiltro)) {
    casaSeleccionadaFiltro = '';
  }

  selectCasa.innerHTML = [
    '<option value="">Todas las casas</option>',
    ...nombresUnicos.map(nombre => {
      const sel = nombre === casaSeleccionadaFiltro ? 'selected' : '';
      return `<option value="${escaparHtmlTrans(nombre)}" ${sel}>${escaparHtmlTrans(nombre)}</option>`;
    })
  ].join('');
}

function onCambiarFiltroUsuarioAdmin(selectEl) {
  usuariosSeleccionadosFiltro = Array.from(selectEl.selectedOptions || [])
    .map(opt => String(opt.value))
    .filter(Boolean);

  poblarOpcionesFiltrosAdminTransacciones();
  renderizarTablaTransacciones();
}

function onCambiarFiltroCasaAdmin(selectEl) {
  casaSeleccionadaFiltro = String(selectEl.value || '');
  renderizarTablaTransacciones();
}

function limpiarFiltrosTransAdmin() {
  usuariosSeleccionadosFiltro = [];
  casaSeleccionadaFiltro = '';
  poblarOpcionesFiltrosAdminTransacciones();
  renderizarTablaTransacciones();
}

async function cargarSelectCasasTransacciones() {
  const select = document.getElementById('transCasa');
  const perfil = obtenerPerfilTransaccion();
  const esAdmin = esAdminTransaccion();
  if (!select) return;

  if (!perfil?.id) {
    select.innerHTML = '<option value="">-- Sin sesion --</option>';
    return;
  }

  if (esAdmin) {
    await cargarMapaPerfilesTrans();
  }

  let query = db
    .from('zzasesor_casas_apuestas')
    .select('id, nombre, perfil_id, es_ficticia_admin, activa')
    .order('nombre', { ascending: true });

  if (!esAdmin) {
    query = query.eq('perfil_id', perfil.id);
  }

  const { data, error } = await query;

  if (error) {
    select.innerHTML = '<option value="">Error al cargar casas</option>';
    return;
  }

  const lista = (data || []).filter(c => {
    const estaActiva = c.activa !== false;
    if (!estaActiva) return false;
    if (!esAdmin && c.es_ficticia_admin) return false;
    return true;
  });

  if (esAdmin) {
    casasAdminCache = lista;
    poblarOpcionesFiltrosAdminTransacciones();
  }

  if (lista.length === 0) {
    select.innerHTML = '<option value="">Crea primero una casa en "Casas"</option>';
    return;
  }

  select.innerHTML = lista.map(c => {
    const correoDueno = obtenerCorreoDuenoCasaTrans(c.perfil_id, c.es_ficticia_admin);
    const textoVisible = esAdmin
      ? c.nombre + ' (' + correoDueno + ')'
      : c.nombre;
    return '<option value="' + escaparHtmlTrans(c.nombre) + '">' + escaparHtmlTrans(textoVisible) + '</option>';
  }).join('');
}

function renderizarTablaTransacciones() {
  const tbody = document.getElementById('tablaTransaccionesBody');
  const esAdmin = esAdminTransaccion();
  if (!tbody) return;

  let filas = Array.isArray(transaccionesAdminCache) ? [...transaccionesAdminCache] : [];

  if (esAdmin) {
    if (usuariosSeleccionadosFiltro.length > 0) {
      filas = filas.filter(t => usuariosSeleccionadosFiltro.includes(String(t.perfil_id || '')));
    }
    if (casaSeleccionadaFiltro) {
      filas = filas.filter(t => String(t.casa || '').trim() === casaSeleccionadaFiltro);
    }
  }

  if (filas.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 20px;">No hay transacciones registradas para los filtros seleccionados.</td></tr>';
    return;
  }

  const idEditando = document.getElementById('transaccionIdEditando')?.value;

  tbody.innerHTML = filas.map(t => {
    const importeNum = parseFloat(t.importe) || 0;
    const colorImporte = importeNum >= 0 ? 'var(--success)' : 'var(--danger)';
    const signoStr = importeNum > 0 ? '+' : '';
    const fechaFormatted = formatearFechaHoraLocal(t.fecha);

    const correoDueno = obtenerCorreoDuenoCasaTrans(t.perfil_id, false);
    const subetiquetaUsuario = esAdmin
      ? '<div style="font-size: 0.72rem; color: var(--accent); margin-top: 2px;">' + escaparHtmlTrans(correoDueno) + '</div>'
      : '';

    const isEditing = idEditando && Number(idEditando) === Number(t.id);
    const rowStyle = isEditing
      ? 'background: rgba(59, 130, 246, 0.15); border-left: 4px solid #3b82f6;'
      : '';

    const payloadSeguro = encodeURIComponent(JSON.stringify(t));

    return [
      '<tr style="' + rowStyle + '">',
      '  <td>' + escaparHtmlTrans(fechaFormatted) + '</td>',
      '  <td style="font-weight: bold;">' + escaparHtmlTrans(t.casa) + subetiquetaUsuario + '</td>',
      '  <td>' + escaparHtmlTrans(t.tipo) + '</td>',
      '  <td style="font-weight: bold; color: ' + colorImporte + ';">' + signoStr + importeNum.toFixed(2) + ' EUR</td>',
      '  <td style="color: var(--text-muted);">' + escaparHtmlTrans(t.metodo || '-') + '</td>',
      '  <td style="color: var(--text-muted);">' + escaparHtmlTrans(t.notas || '-') + '</td>',
      '  <td style="text-align: right; white-space: nowrap;">',
      '    <button class="btn" style="padding: 2px 6px; font-size: 0.75rem; background: var(--border-color); color: white; margin-right: 4px;" onclick="prepararEditarTransaccionDesdeCodificado(\'' + payloadSeguro + '\')" title="Editar">Editar</button>',
      '    <button class="btn" style="padding: 2px 6px; font-size: 0.75rem; background: rgba(239, 68, 68, 0.2); color: var(--danger); border: 1px solid var(--danger);" onclick="borrarTransaccion(' + t.id + ')" title="Borrar">Borrar</button>',
      '  </td>',
      '</tr>'
    ].join('');
  }).join('');
}

async function loadTransacciones() {
  const tbody = document.getElementById('tablaTransaccionesBody');
  const perfil = obtenerPerfilTransaccion();
  const esAdmin = esAdminTransaccion();
  if (!tbody) return;

  if (!perfil?.id) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 20px;">Sin sesion activa.</td></tr>';
    return;
  }

  if (esAdmin) {
    await cargarMapaPerfilesTrans();
    if (casasAdminCache.length === 0) {
      await cargarSelectCasasTransacciones();
    }
    asegurarBarraFiltrosAdminTransacciones();
  } else {
    asegurarBarraFiltrosAdminTransacciones();
  }

  let query = db.from('zzasesor_transacciones').select('*');

  if (!esAdmin) {
    query = query.eq('perfil_id', perfil.id);
  }

  query = query.order(ordenActualTransacciones.columna, {
    ascending: ordenActualTransacciones.ascendente
  });

  if (ordenActualTransacciones.columna === 'casa') {
    query = query.order('fecha', { ascending: false });
  }

  const { data, error } = await query;

  if (error) {
    tbody.innerHTML = '<tr><td colspan="7" style="text-align:center; color:var(--danger); padding:15px;">Error al cargar transacciones: ' + escaparHtmlTrans(error.message) + '</td></tr>';
    return;
  }

  transaccionesAdminCache = data || [];
  renderizarTablaTransacciones();
}

function prepararEditarTransaccionDesdeCodificado(codificado) {
  try {
    const t = JSON.parse(decodeURIComponent(codificado));
    prepararEditarTransaccion(t);
  } catch (e) {
    console.error('Error al decodificar transaccion:', e);
  }
}

function ordenarTransacciones(columna) {
  if (ordenActualTransacciones.columna === columna) {
    ordenActualTransacciones.ascendente = !ordenActualTransacciones.ascendente;
  } else {
    ordenActualTransacciones.columna = columna;
    ordenActualTransacciones.ascendente = true;
  }
  loadTransacciones();
}

async function guardarTransaccion() {
  const perfil = obtenerPerfilTransaccion();
  if (!perfil?.id) return;

  const idEdit = document.getElementById('transaccionIdEditando').value;
  const fecha = document.getElementById('transFecha').value;
  const casa = document.getElementById('transCasa').value;
  const tipo = document.getElementById('transTipo').value;
  let importe = parseFloat(document.getElementById('transImporte').value);
  const metodo = document.getElementById('transMetodo').value.trim();
  const notas = document.getElementById('transNotas').value.trim();

  if (!casa || isNaN(importe)) {
    alert('Por favor, selecciona una casa y escribe un importe valido.');
    return;
  }

  if (tipo === 'Retirada' && importe > 0) {
    importe = -Math.abs(importe);
  } else if ((tipo === 'Deposito' || tipo === 'Depósito' || tipo === 'Bono') && importe < 0) {
    importe = Math.abs(importe);
  }

  const payload = {
    perfil_id: perfil.id,
    fecha: fecha ? new Date(fecha).toISOString() : new Date().toISOString(),
    casa,
    tipo,
    importe,
    metodo,
    notas
  };

  let res;
  if (idEdit) {
    delete payload.perfil_id;
    res = await db
      .from('zzasesor_transacciones')
      .update(payload)
      .eq('id', idEdit);
  } else {
    res = await db
      .from('zzasesor_transacciones')
      .insert([payload]);
  }

  if (res.error) {
    alert('Error al guardar la transaccion: ' + res.error.message);
    return;
  }

  limpiarFormularioTransaccion();
  await loadTransacciones();
}

function prepararEditarTransaccion(t) {
  document.getElementById('transaccionIdEditando').value = t.id;
  document.getElementById('transCasa').value = t.casa;
  document.getElementById('transTipo').value = t.tipo;
  document.getElementById('transImporte').value = Math.abs(t.importe);
  document.getElementById('transMetodo').value = t.metodo || '';
  document.getElementById('transNotas').value = t.notas || '';

  if (t.fecha) {
    document.getElementById('transFecha').value = formatearFechaHoraLocal(t.fecha).replace(' ', 'T');
  }

  document.getElementById('formTransaccionTitulo').textContent = 'Editando Transaccion #' + t.id;
  document.getElementById('btnCancelarEdicion').style.display = 'inline-block';

  renderizarTablaTransacciones();
}

function cancelarEdicionTransaccion() {
  limpiarFormularioTransaccion();
}

function limpiarFormularioTransaccion() {
  document.getElementById('transaccionIdEditando').value = '';
  document.getElementById('transFecha').value = '';
  document.getElementById('transImporte').value = '';
  document.getElementById('transMetodo').value = '';
  document.getElementById('transNotas').value = '';
  document.getElementById('formTransaccionTitulo').textContent = 'Nueva Transaccion';
  document.getElementById('btnCancelarEdicion').style.display = 'none';

  renderizarTablaTransacciones();
}

async function borrarTransaccion(id) {
  if (!confirm('Estas seguro de que deseas eliminar esta transaccion de forma permanente?')) return;

  const { error } = await db
    .from('zzasesor_transacciones')
    .delete()
    .eq('id', id);

  if (error) {
    alert('Error al borrar: ' + error.message);
    return;
  }
  await loadTransacciones();
}

async function exportarTransaccionesExcel() {
  const perfil = obtenerPerfilTransaccion();
  const esAdmin = esAdminTransaccion();
  if (!perfil?.id) return;

  if (esAdmin) {
    await cargarMapaPerfilesTrans();
  }

  let query = db
    .from('zzasesor_transacciones')
    .select('*')
    .order('fecha', { ascending: false });

  if (!esAdmin) {
    query = query.eq('perfil_id', perfil.id);
  }

  const { data: transacciones, error } = await query;

  if (error) {
    alert('No se pudieron cargar las transacciones.');
    return;
  }

  if (!transacciones || transacciones.length === 0) {
    alert('No hay transacciones registradas para exportar.');
    return;
  }

  const sep = ';';
  const nl = String.fromCharCode(13, 10);
  const cabeceras = esAdmin
    ? ['ID', 'Fecha', 'Casa', 'Tipo', 'Importe (EUR)', 'Metodo', 'Notas', 'Usuario']
    : ['Fecha', 'Casa', 'Tipo', 'Importe (EUR)', 'Metodo', 'Notas'];

  let csvContent = '\uFEFF' + cabeceras.join(sep) + nl;

  transacciones.forEach(t => {
    const fecha = formatearFechaHoraLocal(t.fecha);
    const casa = String(t.casa || '').replace(/;/g, ',');
    const tipo = String(t.tipo || '').replace(/;/g, ',');
    const importe = t.importe !== undefined ? Number(t.importe).toFixed(2).replace('.', ',') : '0,00';
    const metodo = String(t.metodo || '').replace(/;/g, ',').replace(/\n/g, ' ');
    const notas = String(t.notas || '').replace(/;/g, ',').replace(/\n/g, ' ');

    const fila = esAdmin
      ? [
          t.id || '',
          fecha,
          casa,
          tipo,
          importe,
          metodo,
          notas,
          '"' + String(obtenerCorreoDuenoCasaTrans(t.perfil_id, false) || '').replace(/"/g, '""') + '"'
        ]
      : [fecha, casa, tipo, importe, metodo, notas];

    csvContent += fila.join(sep) + nl;
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', 'transacciones_' + new Date().toISOString().slice(0, 10) + '.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}