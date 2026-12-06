// ============================================================================
// casas.js - Gestion de Casas de Apuestas (zzasesor_casas_apuestas)
// ============================================================================

let casasMap = {};
let perfilesCasasMap = {};
let casasListaCasasCache = [];
let usuariosSeleccionadosCasasFiltro = []; // array de perfil_id (string)
let ordenCasasAsc = true;

function obtenerPerfilActual() {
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

function esAdminActual() {
  return Boolean(window.appState?.esAdmin || obtenerPerfilActual()?.rol === 'admin');
}

function normalizarNombreCasa(str) {
  return String(str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function esCasaQPerdidaNombre(nombre) {
  return normalizarNombreCasa(nombre) === 'q perdida';
}

function escaparHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escaparJsArg(str) {
  return String(str || '')
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'");
}

function sincronizarCabeceraIdCasas(esAdmin) {
  const tbody = document.getElementById('tablaCasasBody');
  const tabla = tbody?.closest('table');
  const thRow = tabla?.querySelector('thead tr');
  if (!thRow) return;

  const ths = Array.from(thRow.querySelectorAll('th'));
  const thId = ths.find(th => th.dataset.colId === '1' || th.textContent.trim().toUpperCase() === 'ID');

  if (esAdmin) {
    if (!thId) {
      const nuevoTh = document.createElement('th');
      nuevoTh.dataset.colId = '1';
      nuevoTh.textContent = 'ID';
      thRow.insertBefore(nuevoTh, thRow.firstElementChild);
    } else {
      thId.style.display = '';
    }
  } else if (thId) {
    thId.style.display = 'none';
  }
}

function asegurarBarraFiltrosAdminCasas() {
  const tbody = document.getElementById('tablaCasasBody');
  if (!tbody) return;
  const tabla = tbody.closest('table');
  if (!tabla || !tabla.parentElement) return;

  let barra = document.getElementById('filtrosCasasAdminBarra');

  if (!esAdminActual()) {
    if (barra) barra.style.display = 'none';
    return;
  }

  if (!barra) {
    barra = document.createElement('div');
    barra.id = 'filtrosCasasAdminBarra';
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
        <label for="filtroUsuarioCasasAdmin" style="font-size: 0.78rem; color: var(--text-muted); font-weight: 500;">
          Usuario
        </label>
        <select id="filtroUsuarioCasasAdmin" multiple size="2" onchange="onCambiarFiltroUsuarioCasasAdmin(this)"
          style="min-width: 210px; height: 44px; padding: 3px 6px; font-size: 0.78rem; line-height: 1.25; border-radius: 6px;">
        </select>
      </div>

      <button type="button" class="btn btn-secondary" onclick="limpiarFiltrosCasasAdmin()" style="padding: 5px 10px; font-size: 0.76rem;">
        Limpiar filtros
      </button>
    `;

    tabla.parentElement.insertBefore(barra, tabla);
  } else {
    barra.style.display = 'flex';
  }

  poblarOpcionesFiltrosAdminCasas();
}

function poblarOpcionesFiltrosAdminCasas() {
  if (!esAdminActual()) return;
  const selectUsuario = document.getElementById('filtroUsuarioCasasAdmin');
  if (!selectUsuario) return;

  const perfilesOrdenados = Object.values(perfilesCasasMap)
    .filter(p => p && p.id)
    .sort((a, b) => String(a.email || '').localeCompare(String(b.email || '')));

  selectUsuario.innerHTML = perfilesOrdenados.map(p => {
    const idStr = String(p.id);
    const selected = usuariosSeleccionadosCasasFiltro.includes(idStr) ? 'selected' : '';
    const etiqueta = p.email || ('Perfil ' + idStr.slice(0, 8));
    return `<option value="${escaparHtml(idStr)}" ${selected}>${escaparHtml(etiqueta)}</option>`;
  }).join('');
}

function onCambiarFiltroUsuarioCasasAdmin(selectEl) {
  usuariosSeleccionadosCasasFiltro = Array.from(selectEl.selectedOptions || [])
    .map(opt => String(opt.value))
    .filter(Boolean);

  renderizarTablaCasas();
}

function limpiarFiltrosCasasAdmin() {
  usuariosSeleccionadosCasasFiltro = [];
  poblarOpcionesFiltrosAdminCasas();
  renderizarTablaCasas();
}

async function cargarMapaPerfilesCasas() {
  perfilesCasasMap = {};
  if (!esAdminActual()) return perfilesCasasMap;

  const perfilActual = obtenerPerfilActual();
  if (perfilActual?.id) {
    const { data, error } = await db.rpc('zzasesor_listar_perfiles_admin', {
      p_perfil_id: perfilActual.id
    });

    if (!error && Array.isArray(data) && data.length > 0) {
      data.forEach(p => {
        perfilesCasasMap[String(p.id)] = p;
      });
    }
  }

  if (Object.keys(perfilesCasasMap).length === 0) {
    const { data, error } = await db
      .from('zzasesor_perfiles')
      .select('id, email, nombre, rol');

    if (!error && Array.isArray(data)) {
      data.forEach(p => {
        perfilesCasasMap[String(p.id)] = p;
      });
    }
  }

  if (perfilActual?.id && perfilActual?.email && !perfilesCasasMap[String(perfilActual.id)]) {
    perfilesCasasMap[String(perfilActual.id)] = perfilActual;
  }

  return perfilesCasasMap;
}

function obtenerCorreoPropietarioCasa(perfilId, esFicticia) {
  if (esFicticia) return 'Casa Ficticia (Admin)';
  if (!perfilId) return 'Sin correo';
  const p = perfilesCasasMap[String(perfilId)];
  if (p?.email) return p.email;
  return 'Perfil ' + String(perfilId).slice(0, 8);
}

function renderCasasError(tbody, mensaje) {
  const colspan = esAdminActual() ? 6 : 5;
  tbody.innerHTML = '<tr><td colspan="' + colspan + '" style="text-align:center; color:var(--danger); padding:15px;">' + escaparHtml(mensaje) + '</td></tr>';
}

async function loadCasasMap() {
  const perfil = obtenerPerfilActual();
  if (!perfil?.id) return {};

  let query = db
    .from('zzasesor_casas_apuestas')
    .select('*')
    .order('nombre', { ascending: true });

  if (!esAdminActual()) {
    query = query.or('perfil_id.eq.' + perfil.id + ',es_ficticia_admin.eq.true');
  }

  const { data, error } = await query;

  casasMap = {};
  if (!error && data) {
    data
      .filter(c => esAdminActual() || !esCasaQPerdidaNombre(c.nombre))
      .forEach(c => {
        casasMap[c.id] = c.nombre;
      });
  }
  return casasMap;
}

function renderizarTablaCasas() {
  const tbody = document.getElementById('tablaCasasBody');
  if (!tbody) return;

  const esAdmin = esAdminActual();
  const colspan = esAdmin ? 6 : 5;
  sincronizarCabeceraIdCasas(esAdmin);

  let lista = Array.isArray(casasListaCasasCache) ? [...casasListaCasasCache] : [];

  if (!esAdmin) {
    lista = lista.filter(c => !esCasaQPerdidaNombre(c.nombre));
  } else if (usuariosSeleccionadosCasasFiltro.length > 0) {
    lista = lista.filter(c => usuariosSeleccionadosCasasFiltro.includes(String(c.perfil_id || '')));
  }

  if (lista.length === 0) {
    tbody.innerHTML = '<tr><td colspan="' + colspan + '" style="text-align:center; color:var(--text-muted); padding:15px;">No hay casas dadas de alta todavia.</td></tr>';
    return;
  }

  tbody.innerHTML = lista.map(c => {
    const estadoActivo = c.activa !== false;
    const comentarioCompleto = c.comentarios || '';
    const comentarioCorto = comentarioCompleto.length > 50
      ? comentarioCompleto.substring(0, 50) + '...'
      : comentarioCompleto;
    const esFicticia = Boolean(c.es_ficticia_admin);

    const correoDueno = obtenerCorreoPropietarioCasa(c.perfil_id, esFicticia);
    const etiquetaCorreo = esAdmin
      ? '<div style="font-size: 0.75rem; color: var(--accent); margin-top: 2px;">' + escaparHtml(correoDueno) + '</div>'
      : '';

    let celdaUso = '';
    if (esAdmin) {
      const usoActual = c.uso || 'Sin uso .es';
      const opcionesUso = estadoActivo
        ? [
            '<option value="En uso .es" ' + (usoActual === 'En uso .es' ? 'selected' : '') + '>En uso .es</option>',
            '<option value="Sin uso .es" ' + (usoActual === 'Sin uso .es' ? 'selected' : '') + '>Sin uso .es</option>',
            '<option value="En uso .com" ' + (usoActual === 'En uso .com' ? 'selected' : '') + '>En uso .com</option>',
            '<option value="Sin uso .com" ' + (usoActual === 'Sin uso .com' ? 'selected' : '') + '>Sin uso .com</option>'
          ].join('')
        : [
            '<option value="Sin uso .es" ' + (usoActual === 'Sin uso .es' ? 'selected' : '') + '>Sin uso .es</option>',
            '<option value="Sin uso .com" ' + (usoActual === 'Sin uso .com' ? 'selected' : '') + '>Sin uso .com</option>'
          ].join('');

      celdaUso = '<td><select id="uso_' + c.id + '" onchange="actualizarUsoCasa(' + c.id + ', this)" style="font-size: 0.8rem;">' + opcionesUso + '</select></td>';
    } else {
      const usoSimple = c.uso && !c.uso.includes('.es') && !c.uso.includes('.com')
        ? c.uso
        : (estadoActivo ? 'En uso' : 'Sin uso');

      celdaUso = '<td><select id="uso_' + c.id + '" onchange="actualizarUsoCasa(' + c.id + ', this)" style="font-size: 0.8rem;">'
        + '<option value="En uso" ' + (usoSimple === 'En uso' ? 'selected' : '') + '>En uso</option>'
        + '<option value="Sin uso" ' + (usoSimple === 'Sin uso' ? 'selected' : '') + '>Sin uso</option>'
        + '</select></td>';
    }

    const etiquetaFicticia = esFicticia
      ? ' <span style="font-size: 0.7rem; background: rgba(56, 178, 172, 0.2); color: var(--accent); padding: 2px 6px; border-radius: 4px; margin-left: 6px;">Casa Ficticia</span>'
      : '';

    const nombreEscapadoJs = escaparJsArg(c.nombre);
    const comentarioEscapadoJs = escaparJsArg(comentarioCompleto);

    const botonesAdmin = esAdmin
      ? '<button class="btn btn-secondary" onclick="alternarCasaFicticia(' + c.id + ', ' + esFicticia + ')">' + (esFicticia ? 'Quitar Ficticia' : 'Marcar Ficticia') + '</button>'
      : '';

    const celdaId = esAdmin ? '  <td>#' + c.id + '</td>' : '';

    return [
      '<tr>',
      celdaId,
      '  <td><strong>' + escaparHtml(c.nombre) + '</strong>' + etiquetaFicticia + etiquetaCorreo + '</td>',
      '  <td><span style="color: ' + (estadoActivo ? 'var(--success)' : 'var(--danger)') + '; font-weight: bold;">' + (estadoActivo ? 'Activa' : 'Inactiva') + '</span></td>',
      '  ' + celdaUso,
      '  <td title="' + escaparHtml(comentarioCompleto) + '">' + escaparHtml(comentarioCorto) + '</td>',
      '  <td>',
      '    <div class="actions-cell">',
      '      <button class="btn ' + (estadoActivo ? 'btn-danger' : 'btn-primary') + '" onclick="confirmarCambioEstadoCasa(' + c.id + ', \'' + nombreEscapadoJs + '\', ' + estadoActivo + ')">' + (estadoActivo ? 'Inactivar' : 'Activar') + '</button>',
      '      <button class="btn btn-primary" onclick="editarNombreCasaCascada(' + c.id + ', \'' + nombreEscapadoJs + '\')">Nombre</button>',
      '      <button class="btn btn-primary" onclick="editarComentarioCasa(' + c.id + ', \'' + comentarioEscapadoJs + '\')">Comentario</button>',
      '      ' + botonesAdmin,
      '      <button class="btn btn-danger" onclick="eliminarCasa(' + c.id + ')"><i class="bi bi-trash"></i></button>',
      '    </div>',
      '  </td>',
      '</tr>'
    ].filter(Boolean).join('');
  }).join('');
}

async function loadCasas() {
  const tbody = document.getElementById('tablaCasasBody');
  if (!tbody) return;

  const perfil = obtenerPerfilActual();
  const esAdmin = esAdminActual();

  sincronizarCabeceraIdCasas(esAdmin);
  asegurarBarraFiltrosAdminCasas();

  if (!perfil?.id) {
    const colspan = esAdmin ? 6 : 5;
    tbody.innerHTML = '<tr><td colspan="' + colspan + '" style="text-align:center; color:var(--text-muted); padding:15px;">Sin sesion activa.</td></tr>';
    return;
  }

  if (esAdmin) {
    await cargarMapaPerfilesCasas();
    poblarOpcionesFiltrosAdminCasas();
  }

  let query = db
    .from('zzasesor_casas_apuestas')
    .select('*')
    .order('nombre', { ascending: ordenCasasAsc });

  if (!esAdmin) {
    query = query.eq('perfil_id', perfil.id);
  }

  const { data, error } = await query;

  if (error) {
    renderCasasError(tbody, 'Error al cargar casas: ' + error.message);
    return;
  }

  casasListaCasasCache = (data || []).filter(c =>
    esAdmin ? true : (!c.es_ficticia_admin && !esCasaQPerdidaNombre(c.nombre))
  );
  renderizarTablaCasas();
}

async function alternarCasaFicticia(id, estadoActual) {
  if (!esAdminActual()) return;
  const { error } = await db
    .from('zzasesor_casas_apuestas')
    .update({ es_ficticia_admin: !estadoActual })
    .eq('id', id);

  if (error) {
    alert('Error al actualizar marca de casa ficticia: ' + error.message);
  } else {
    await loadCasas();
    await loadCasasMap();
    if (typeof cargarSelectCasasTransacciones === 'function') {
      await cargarSelectCasasTransacciones();
    }
  }
}

async function actualizarUsoCasa(id, selectElement) {
  const nuevoUso = selectElement.value;
  const { error } = await db
    .from('zzasesor_casas_apuestas')
    .update({ uso: nuevoUso })
    .eq('id', id);

  if (error) {
    alert('Error al actualizar el uso de la casa: ' + error.message);
    await loadCasas();
  }
}

function cambiarOrdenCasas() {
  ordenCasasAsc = !ordenCasasAsc;
  loadCasas();
}

async function crearCasa() {
  const input = document.getElementById('nuevaCasaNombre');
  const btn = document.querySelector('#tab-casas button[onclick="crearCasa()"]');
  const nombre = input ? input.value.trim() : '';
  const perfil = obtenerPerfilActual();

  if (!perfil?.id) {
    alert('No hay sesion de perfil valida. Cierra sesion y vuelve a entrar.');
    return;
  }
  if (!nombre) {
    alert('Escribe el nombre de la casa de apuestas.');
    return;
  }

  if (btn) btn.disabled = true;

  try {
    const { data: casasExistentes, error: errCheck } = await db
      .from('zzasesor_casas_apuestas')
      .select('id, nombre')
      .eq('perfil_id', perfil.id);

    if (errCheck) {
      alert('Error al comprobar casas existentes: ' + errCheck.message);
      return;
    }

    const yaExiste = (casasExistentes || []).some(
      c => String(c.nombre || '').trim().toLowerCase() === nombre.toLowerCase()
    );
    if (yaExiste) {
      alert('La casa de apuestas "' + nombre + '" ya existe en tu lista.');
      return;
    }

    const usoInicial = esAdminActual() ? 'En uso .es' : 'En uso';

    const { error } = await db.from('zzasesor_casas_apuestas').insert([{
      perfil_id: perfil.id,
      nombre: nombre,
      activa: true,
      uso: usoInicial,
      es_ficticia_admin: false
    }]);

    if (error) {
      alert('No se pudo guardar la casa: ' + error.message);
      return;
    }

    input.value = '';
    await loadCasas();
    await loadCasasMap();
    if (typeof cargarSelectCasasTransacciones === 'function') {
      await cargarSelectCasasTransacciones();
    }
  } catch (err) {
    alert('Error inesperado al guardar la casa: ' + (err?.message || err));
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function confirmarCambioEstadoCasa(id, nombre, estadoActual) {
  const nuevoEstado = !estadoActual;
  const mensaje = estadoActual
    ? 'Estas seguro de que deseas marcar como INACTIVA la casa "' + nombre + '"?'
    : 'Deseas activar nuevamente la casa "' + nombre + '"?';

  if (confirm(mensaje)) {
    const { error } = await db
      .from('zzasesor_casas_apuestas')
      .update({ activa: nuevoEstado })
      .eq('id', id);

    if (error) {
      alert('Error al cambiar estado: ' + error.message);
    } else {
      await loadCasas();
      await loadCasasMap();
    }
  }
}

async function editarNombreCasaCascada(id, nombreActual) {
  const nuevoNombre = prompt('Editar nombre para la casa "' + nombreActual + '":', nombreActual);
  if (!nuevoNombre || nuevoNombre.trim() === '' || nuevoNombre === nombreActual) return;
  const nombreLimpio = nuevoNombre.trim();

  if (confirm('Confirmas cambiar el nombre "' + nombreActual + '" a "' + nombreLimpio + '"?')) {
    const { error } = await db
      .from('zzasesor_casas_apuestas')
      .update({ nombre: nombreLimpio })
      .eq('id', id);

    if (error) {
      alert('Error al actualizar nombre: ' + error.message);
      return;
    }
    await loadCasas();
    await loadCasasMap();
    if (typeof cargarSelectCasasTransacciones === 'function') {
      await cargarSelectCasasTransacciones();
    }
  }
}

async function editarComentarioCasa(id, comentarioActual) {
  const nuevoComentario = prompt('Modifica el comentario:', comentarioActual);
  if (nuevoComentario === null) return;

  const { error } = await db
    .from('zzasesor_casas_apuestas')
    .update({ comentarios: nuevoComentario.trim() })
    .eq('id', id);

  if (error) {
    alert('Error al guardar comentario: ' + error.message);
  } else {
    await loadCasas();
  }
}

async function eliminarCasa(id) {
  if (confirm('Eliminar esta casa de apuestas?')) {
    const { error } = await db
      .from('zzasesor_casas_apuestas')
      .delete()
      .eq('id', id);

    if (error) {
      alert('Error al eliminar la casa: ' + error.message);
    } else {
      await loadCasas();
      await loadCasasMap();
      if (typeof cargarSelectCasasTransacciones === 'function') {
        await cargarSelectCasasTransacciones();
      }
    }
  }
}

async function exportarCasasCSV() {
  const perfil = obtenerPerfilActual();
  const esAdmin = esAdminActual();
  if (!perfil?.id) return;

  if (esAdmin) {
    await cargarMapaPerfilesCasas();
  }

  let query = db
    .from('zzasesor_casas_apuestas')
    .select('*')
    .order('nombre', { ascending: ordenCasasAsc });

  if (!esAdmin) {
    query = query.eq('perfil_id', perfil.id);
  }

  const { data, error } = await query;
  const lista = (data || []).filter(c =>
    esAdmin ? true : (!c.es_ficticia_admin && !esCasaQPerdidaNombre(c.nombre))
  );
  if (error || lista.length === 0) {
    alert('No hay casas para exportar.');
    return;
  }

  const sep = ';';
  const nl = String.fromCharCode(13, 10);
  const cabeceras = esAdmin
    ? ['ID', 'Nombre', 'Activa', 'Uso', 'Comentarios', 'Casa Ficticia Admin', 'Usuario']
    : ['Nombre', 'Activa', 'Uso', 'Comentarios'];

  let csvContent = '\uFEFF' + cabeceras.join(sep) + nl;

  lista.forEach(c => {
    const estadoActivo = c.activa !== false;
    const usoValor = esAdmin
      ? (c.uso || 'Sin uso .es')
      : (c.uso && !c.uso.includes('.es') && !c.uso.includes('.com') ? c.uso : (estadoActivo ? 'En uso' : 'Sin uso'));

    const fila = esAdmin
      ? [
          c.id ?? '',
          '"' + String(c.nombre || '').replace(/"/g, '""') + '"',
          estadoActivo ? 'Si' : 'No',
          '"' + String(usoValor || '').replace(/"/g, '""') + '"',
          '"' + String(c.comentarios || '').replace(/"/g, '""') + '"',
          c.es_ficticia_admin ? 'Si' : 'No',
          '"' + String(obtenerCorreoPropietarioCasa(c.perfil_id, Boolean(c.es_ficticia_admin)) || '').replace(/"/g, '""') + '"'
        ]
      : [
          '"' + String(c.nombre || '').replace(/"/g, '""') + '"',
          estadoActivo ? 'Si' : 'No',
          '"' + String(usoValor || '').replace(/"/g, '""') + '"',
          '"' + String(c.comentarios || '').replace(/"/g, '""') + '"'
        ];

    csvContent += fila.join(sep) + nl;
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', 'casas_' + new Date().toISOString().slice(0, 10) + '.csv');
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
