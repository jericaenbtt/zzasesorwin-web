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
        Limpiar filtros
      </button>
    `;

    contenedorTabla.parentElement.insertBefore(barra, contenedorTabla);
  } else {
    barra.style.display = 'flex';
  }

  poblarOpcionesFiltroUsuarioApuestasAdmin();
}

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
