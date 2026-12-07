// ============================================================================
// casas_recomendadas.js - Módulo de "Casas recomendadas"
// ============================================================================

(function () {
  const BUCKET_LOGOS = 'casas-recomendadas-logos';

  let cacheCasasRec = [];
  let mapaCasasRec = {};
  let apuestaActualIdModal = null;
  let pintandoModalDetalle = false;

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

  function esAdminActivo() {
    const perfil = obtenerPerfilActivo();
    return Boolean((window.appState && window.appState.esAdmin) || (perfil && perfil.rol === 'admin'));
  }

  function escaparHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizarTextoComparacion(str) {
    return String(str || '')
      .trim()
      .toLowerCase()
      .replace(/[–—−]/g, '-')
      .replace(/\s+/g, ' ');
  }

  function normalizarUrlExterna(url) {
    const limpia = String(url || '').trim();
    if (!limpia) return '';
    if (/^https?:\/\//i.test(limpia)) return limpia;
    return 'https://' + limpia;
  }

  function parsearIdsCasas(val) {
    if (Array.isArray(val)) return val.map(String).filter(Boolean);
    if (typeof val === 'string' && val.trim()) {
      try {
        const parsed = JSON.parse(val);
        if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
      } catch (_) {
        return val.split(',').map(s => s.trim()).filter(Boolean);
      }
    }
    return [];
  }

  function resolverRegistroYIdDb(idRaw) {
    const strId = String(idRaw ?? '').trim();
    let registro = null;

    if (Array.isArray(window.cacheApuestas)) {
      registro = window.cacheApuestas.find(a =>
        String(a.id) === strId ||
        String(a.propuesta_id) === strId ||
        String(a.codigo) === strId ||
        `prop_${a.id}` === strId
      ) || null;
    }

    let idDb = registro ? registro.id : strId;

    if (!/^\d+$/.test(String(idDb))) {
      const matchNum = String(idDb).match(/(\d+)$/);
      if (matchNum) {
        idDb = matchNum[1];
      }
    }

    if (/^\d+$/.test(String(idDb))) {
      idDb = Number(idDb);
    }

    return { registro, idDb, claveUi: strId };
  }

  async function cargarCatalogoCasasRecomendadas(forzar = false) {
    if (!forzar && cacheCasasRec.length > 0) return cacheCasasRec;
    if (typeof db === 'undefined') return [];

    const { data, error } = await db
      .from('zzasesor_casas_recomendadas')
      .select('*')
      .order('orden', { ascending: true })
      .order('nombre', { ascending: true });

    if (error) {
      console.error('Error cargando casas recomendadas:', error.message);
      return cacheCasasRec;
    }

    cacheCasasRec = Array.isArray(data) ? data : [];
    mapaCasasRec = {};
    cacheCasasRec.forEach(c => {
      mapaCasasRec[String(c.id)] = c;
    });
    return cacheCasasRec;
  }

  async function subirLogoCasaRecomendada(file) {
    if (!file || typeof db === 'undefined' || !db.storage) return null;
    const ext = (file.name.split('.').pop() || 'png').toLowerCase().replace(/[^a-z0-9]/g, '');
    const nombreArchivo = `casa_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext || 'png'}`;

    const { error: errUp } = await db.storage
      .from(BUCKET_LOGOS)
      .upload(nombreArchivo, file, { cacheControl: '3600', upsert: false });

    if (errUp) {
      throw new Error('Error subiendo imagen: ' + errUp.message);
    }

    const { data: pubData } = db.storage.from(BUCKET_LOGOS).getPublicUrl(nombreArchivo);
    return pubData?.publicUrl || null;
  }

  // --------------------------------------------------------------------------
  // Modal 1: Panel Administrador para dar de alta / editar / borrar casas
  // --------------------------------------------------------------------------
  function asegurarModalAdminCasas() {
    let modal = document.getElementById('modalAdminCasasRecomendadas');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'modalAdminCasasRecomendadas';
    modal.style.cssText = `
      display: none; position: fixed; inset: 0; z-index: 9999;
      background: rgba(0, 0, 0, 0.72); align-items: center; justify-content: center; padding: 14px;
    `;

    modal.innerHTML = `
      <div style="background: #111827; color: #f9fafb; border: 1px solid #374151; border-radius: 10px; width: 100%; max-width: 860px; max-height: 90vh; overflow-y: auto; padding: 18px; box-shadow: 0 20px 45px rgba(0,0,0,0.5);">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #374151; padding-bottom: 10px; margin-bottom: 14px;">
          <h3 style="margin: 0; font-size: 1.05rem;">Casas recomendadas — Panel Administrador</h3>
          <button type="button" id="btnCerrarModalAdminCasasRec" style="background: #374151; color: #fff; border: none; border-radius: 6px; padding: 5px 10px; cursor: pointer;">✕</button>
        </div>

        <form id="formCasaRecomendadaAdmin" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; background: rgba(255,255,255,0.03); padding: 12px; border-radius: 8px; border: 1px solid #1f2937; margin-bottom: 16px;">
          <input type="hidden" id="crIdEdicion" value="" />
          <input type="hidden" id="crIconoUrlActual" value="" />

          <div>
            <label style="display: block; font-size: 0.75rem; color: #9ca3af; margin-bottom: 4px;">Nombre de la casa *</label>
            <input type="text" id="crNombre" required placeholder="Ej: Winamax" style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid #4b5563; background: #1f2937; color: #fff; font-size: 0.82rem;" />
          </div>

          <div>
            <label style="display: block; font-size: 0.75rem; color: #9ca3af; margin-bottom: 4px;">Imagen / Icono</label>
            <input type="file" id="crArchivoIcono" accept="image/*" style="width: 100%; font-size: 0.75rem; color: #d1d5db;" />
          </div>

          <div>
            <label style="display: block; font-size: 0.75rem; color: #9ca3af; margin-bottom: 4px;">Proveedor</label>
            <input type="text" id="crProveedor" placeholder="Proveedor" style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid #4b5563; background: #1f2937; color: #fff; font-size: 0.82rem;" />
          </div>

          <div>
            <label style="display: block; font-size: 0.75rem; color: #9ca3af; margin-bottom: 4px;">Propietario</label>
            <input type="text" id="crPropietario" placeholder="Propietario" style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid #4b5563; background: #1f2937; color: #fff; font-size: 0.82rem;" />
          </div>

          <div>
            <label style="display: block; font-size: 0.75rem; color: #9ca3af; margin-bottom: 4px;">Licencia</label>
            <input type="text" id="crLicencia" placeholder="Licencia" style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid #4b5563; background: #1f2937; color: #fff; font-size: 0.82rem;" />
          </div>

          <div>
            <label style="display: block; font-size: 0.75rem; color: #9ca3af; margin-bottom: 4px;">Grupo</label>
            <input type="text" id="crGrupo" placeholder="Grupo" style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid #4b5563; background: #1f2937; color: #fff; font-size: 0.82rem;" />
          </div>

          <div>
            <label style="display: block; font-size: 0.75rem; color: #9ca3af; margin-bottom: 4px;">Enlace (URL)</label>
            <input type="url" id="crEnlace" placeholder="https://..." style="width: 100%; padding: 6px 8px; border-radius: 6px; border: 1px solid #4b5563; background: #1f2937; color: #fff; font-size: 0.82rem;" />
          </div>

          <div style="display: flex; align-items: center; gap: 8px; padding-top: 14px;">
            <input type="checkbox" id="crVpn" style="width: 16px; height: 16px; cursor: pointer;" />
            <label for="crVpn" style="font-size: 0.82rem; font-weight: 600; cursor: pointer;">VPN</label>
          </div>

          <div style="grid-column: 1 / -1; display: flex; gap: 8px; justify-content: flex-end; margin-top: 4px;">
            <button type="button" id="btnLimpiarFormCasaRec" style="background: #374151; color: #f9fafb; border: none; border-radius: 6px; padding: 7px 12px; font-size: 0.8rem; cursor: pointer;">Limpiar</button>
            <button type="submit" id="btnGuardarCasaRec" style="background: #10b981; color: #052e16; font-weight: 700; border: none; border-radius: 6px; padding: 7px 14px; font-size: 0.8rem; cursor: pointer;">Guardar casa</button>
          </div>
        </form>

        <div id="listaCatalogoCasasRecomendadas"></div>
      </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('btnCerrarModalAdminCasasRec').addEventListener('click', () => {
      modal.style.display = 'none';
    });
    modal.addEventListener('click', e => {
      if (e.target === modal) modal.style.display = 'none';
    });

    document.getElementById('btnLimpiarFormCasaRec').addEventListener('click', limpiarFormularioCasaRec);
    document.getElementById('formCasaRecomendadaAdmin').addEventListener('submit', async e => {
      e.preventDefault();
      await guardarCasaRecomendadaDesdeForm();
    });

    return modal;
  }

  function limpiarFormularioCasaRec() {
    document.getElementById('crIdEdicion').value = '';
    document.getElementById('crIconoUrlActual').value = '';
    document.getElementById('crNombre').value = '';
    document.getElementById('crArchivoIcono').value = '';
    document.getElementById('crProveedor').value = '';
    document.getElementById('crPropietario').value = '';
    document.getElementById('crLicencia').value = '';
    document.getElementById('crGrupo').value = '';
    document.getElementById('crEnlace').value = '';
    document.getElementById('crVpn').checked = false;
    document.getElementById('btnGuardarCasaRec').textContent = 'Guardar casa';
  }

  window.editarCasaRecomendadaAdmin = function (id) {
    const casa = mapaCasasRec[String(id)];
    if (!casa) return;
    asegurarModalAdminCasas();
    document.getElementById('crIdEdicion').value = casa.id;
    document.getElementById('crIconoUrlActual').value = casa.icono_url || '';
    document.getElementById('crNombre').value = casa.nombre || '';
    document.getElementById('crArchivoIcono').value = '';
    document.getElementById('crProveedor').value = casa.proveedor || '';
    document.getElementById('crPropietario').value = casa.propietario || '';
    document.getElementById('crLicencia').value = casa.licencia || '';
    document.getElementById('crGrupo').value = casa.grupo || '';
    document.getElementById('crEnlace').value = casa.enlace || '';
    document.getElementById('crVpn').checked = Boolean(casa.vpn);
    document.getElementById('btnGuardarCasaRec').textContent = 'Actualizar casa';
  };

  window.eliminarCasaRecomendadaAdmin = async function (id) {
    if (!confirm('¿Eliminar esta casa recomendada?')) return;
    const { error } = await db.from('zzasesor_casas_recomendadas').delete().eq('id', id);
    if (error) {
      alert('No se pudo eliminar: ' + error.message);
      return;
    }
    await cargarCatalogoCasasRecomendadas(true);
    renderizarListaCatalogoAdmin();
    inyectarBotonesEnFilasApuestas();
  };

  async function guardarCasaRecomendadaDesdeForm() {
    const btn = document.getElementById('btnGuardarCasaRec');
    btn.disabled = true;
    try {
      const idEdicion = document.getElementById('crIdEdicion').value.trim();
      const nombre = document.getElementById('crNombre').value.trim();
      if (!nombre) {
        alert('El nombre es obligatorio');
        return;
      }

      let iconoUrl = document.getElementById('crIconoUrlActual').value.trim() || null;
      const fileInput = document.getElementById('crArchivoIcono');
      if (fileInput.files && fileInput.files[0]) {
        iconoUrl = await subirLogoCasaRecomendada(fileInput.files[0]);
      }

      const payload = {
        nombre,
        icono_url: iconoUrl,
        proveedor: document.getElementById('crProveedor').value.trim() || null,
        propietario: document.getElementById('crPropietario').value.trim() || null,
        licencia: document.getElementById('crLicencia').value.trim() || null,
        grupo: document.getElementById('crGrupo').value.trim() || null,
        vpn: Boolean(document.getElementById('crVpn').checked),
        enlace: document.getElementById('crEnlace').value.trim() || null
      };

      let res;
      if (idEdicion) {
        res = await db.from('zzasesor_casas_recomendadas').update(payload).eq('id', idEdicion);
      } else {
        payload.orden = cacheCasasRec.length;
        res = await db.from('zzasesor_casas_recomendadas').insert([payload]);
      }

      if (res.error) {
        alert('Error guardando casa: ' + res.error.message);
        return;
      }

      limpiarFormularioCasaRec();
      await cargarCatalogoCasasRecomendadas(true);
      renderizarListaCatalogoAdmin();
      inyectarBotonesEnFilasApuestas();
    } catch (err) {
      alert(err.message || 'Error inesperado');
    } finally {
      btn.disabled = false;
    }
  }

  function renderizarListaCatalogoAdmin() {
    const cont = document.getElementById('listaCatalogoCasasRecomendadas');
    if (!cont) return;

    if (!cacheCasasRec.length) {
      cont.innerHTML = `<div style="color: #9ca3af; font-size: 0.82rem; padding: 8px;">No hay casas recomendadas registradas todavía.</div>`;
      return;
    }

    const filas = cacheCasasRec.map(c => {
      const imgHtml = c.icono_url
        ? `<img src="${escaparHtml(c.icono_url)}" alt="${escaparHtml(c.nombre)}" style="width: 24px; height: 24px; object-fit: contain; border-radius: 4px; background: #fff;" />`
        : `<span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:4px;background:#374151;font-size:0.7rem;">${escaparHtml((c.nombre || '?').slice(0, 2).toUpperCase())}</span>`;

      return `
        <tr style="border-bottom: 1px solid #1f2937;">
          <td style="padding: 7px 6px;">${imgHtml}</td>
          <td style="padding: 7px 6px; font-weight: 600;">${escaparHtml(c.nombre)}</td>
          <td style="padding: 7px 6px; font-size: 0.76rem; color: #d1d5db;">${escaparHtml(c.proveedor || '-')}</td>
          <td style="padding: 7px 6px; font-size: 0.76rem; color: #d1d5db;">${escaparHtml(c.propietario || '-')}</td>
          <td style="padding: 7px 6px; font-size: 0.76rem; color: #d1d5db;">${escaparHtml(c.licencia || '-')}</td>
          <td style="padding: 7px 6px; font-size: 0.76rem; color: #d1d5db;">${escaparHtml(c.grupo || '-')}</td>
          <td style="padding: 7px 6px; font-size: 0.76rem;">${c.vpn ? 'Sí' : 'No'}</td>
          <td style="padding: 7px 6px; font-size: 0.75rem; max-width: 140px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
            ${c.enlace ? `<a href="${escaparHtml(normalizarUrlExterna(c.enlace))}" target="_blank" rel="noopener noreferrer" style="color: #38bdf8;">${escaparHtml(c.enlace)}</a>` : '-'}
          </td>
          <td style="padding: 7px 6px; white-space: nowrap;">
            <button type="button" onclick="editarCasaRecomendadaAdmin('${escaparHtml(c.id)}')" style="background: #2563eb; color: #fff; border: none; border-radius: 4px; padding: 3px 7px; font-size: 0.72rem; cursor: pointer; margin-right: 4px;">Editar</button>
            <button type="button" onclick="eliminarCasaRecomendadaAdmin('${escaparHtml(c.id)}')" style="background: #dc2626; color: #fff; border: none; border-radius: 4px; padding: 3px 7px; font-size: 0.72rem; cursor: pointer;">Borrar</button>
          </td>
        </tr>
      `;
    }).join('');

    cont.innerHTML = `
      <div style="overflow-x: auto;">
        <table style="width: 100%; border-collapse: collapse; font-size: 0.78rem;">
          <thead>
            <tr style="text-align: left; color: #9ca3af; border-bottom: 1px solid #374151;">
              <th style="padding: 6px;">Icono</th>
              <th style="padding: 6px;">Nombre</th>
              <th style="padding: 6px;">Proveedor</th>
              <th style="padding: 6px;">Propietario</th>
              <th style="padding: 6px;">Licencia</th>
              <th style="padding: 6px;">Grupo</th>
              <th style="padding: 6px;">VPN</th>
              <th style="padding: 6px;">Enlace</th>
              <th style="padding: 6px;">Acciones</th>
            </tr>
          </thead>
          <tbody>${filas}</tbody>
        </table>
      </div>
    `;
  }

  window.abrirGestorCasasRecomendadas = async function () {
    if (!esAdminActivo()) return;
    asegurarModalAdminCasas();
    limpiarFormularioCasaRec();
    await cargarCatalogoCasasRecomendadas(true);
    renderizarListaCatalogoAdmin();
    document.getElementById('modalAdminCasasRecomendadas').style.display = 'flex';
  };

  // --------------------------------------------------------------------------
  // Modal 2: Selector de casas recomendadas en cada registro de apuesta
  // --------------------------------------------------------------------------
  function asegurarModalSeleccionApuesta() {
    let modal = document.getElementById('modalSeleccionCasasApuesta');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'modalSeleccionCasasApuesta';
    modal.style.cssText = `
      display: none; position: fixed; inset: 0; z-index: 9999;
      background: rgba(0, 0, 0, 0.68); align-items: center; justify-content: center; padding: 14px;
    `;

    modal.innerHTML = `
      <div style="background: #111827; color: #f9fafb; border: 1px solid #374151; border-radius: 10px; width: 100%; max-width: 420px; max-height: 85vh; overflow-y: auto; padding: 16px;">
        <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #374151; padding-bottom: 8px; margin-bottom: 12px;">
          <h3 style="margin: 0; font-size: 0.98rem;">Casas recomendadas del registro</h3>
          <button type="button" id="btnCerrarModalSelCasas" style="background: #374151; color: #fff; border: none; border-radius: 6px; padding: 4px 9px; cursor: pointer;">✕</button>
        </div>
        <div id="contenedorChecksCasasApuesta" style="display: flex; flex-direction: column; gap: 8px; margin-bottom: 14px;"></div>
        <div style="display: flex; justify-content: flex-end; gap: 8px;">
          <button type="button" id="btnCancelarSelCasas" style="background: #374151; color: #fff; border: none; border-radius: 6px; padding: 6px 12px; font-size: 0.8rem; cursor: pointer;">Cancelar</button>
          <button type="button" id="btnGuardarSelCasasApuesta" style="background: #2563eb; color: #fff; font-weight: 600; border: none; border-radius: 6px; padding: 6px 14px; font-size: 0.8rem; cursor: pointer;">Guardar</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const cerrar = () => { modal.style.display = 'none'; };
    document.getElementById('btnCerrarModalSelCasas').addEventListener('click', cerrar);
    document.getElementById('btnCancelarSelCasas').addEventListener('click', cerrar);
    modal.addEventListener('click', e => {
      if (e.target === modal) cerrar();
    });

    document.getElementById('btnGuardarSelCasasApuesta').addEventListener('click', async () => {
      if (!apuestaActualIdModal) return;
      const seleccionados = Array.from(
        modal.querySelectorAll('input[type="checkbox"][data-casa-rec-id]:checked')
      ).map(chk => String(chk.dataset.casaRecId));

      const { registro, idDb, claveUi } = resolverRegistroYIdDb(apuestaActualIdModal);

      const { error } = await db
        .from('zzasesor_apuestas')
        .update({ casas_recomendadas: seleccionados })
        .eq('id', idDb);

      if (error) {
        alert('Error guardando casas en el registro: ' + error.message);
        return;
      }

      if (registro) {
        registro.casas_recomendadas = seleccionados;
      } else if (Array.isArray(window.cacheApuestas)) {
        const filaCache = window.cacheApuestas.find(a => String(a.id) === String(idDb));
        if (filaCache) filaCache.casas_recomendadas = seleccionados;
      }

      actualizarBotonFilaApuesta(claveUi, seleccionados);
      if (registro && registro.id !== undefined) {
        actualizarBotonFilaApuesta(registro.id, seleccionados);
        actualizarBotonFilaApuesta(`prop_${registro.id}`, seleccionados);
      }
      cerrar();
    });

    return modal;
  }

  window.abrirSelectorCasasApuesta = async function (apuestaId, idsActualesRaw) {
    if (!esAdminActivo()) return;
    await cargarCatalogoCasasRecomendadas();
    const modal = asegurarModalSeleccionApuesta();
    apuestaActualIdModal = apuestaId;

    const { registro } = resolverRegistroYIdDb(apuestaId);
    let idsMarcados = parsearIdsCasas(idsActualesRaw);
    if (registro && registro.casas_recomendadas !== undefined) {
      idsMarcados = parsearIdsCasas(registro.casas_recomendadas);
    }

    const cont = document.getElementById('contenedorChecksCasasApuesta');
    if (!cacheCasasRec.length) {
      cont.innerHTML = `<div style="color: #9ca3af; font-size: 0.8rem;">Primero crea casas en el panel "Casas recomendadas".</div>`;
    } else {
      cont.innerHTML = cacheCasasRec.map(c => {
        const checked = idsMarcados.includes(String(c.id)) ? 'checked' : '';
        const miniImg = c.icono_url
          ? `<img src="${escaparHtml(c.icono_url)}" alt="" style="width: 20px; height: 20px; object-fit: contain; border-radius: 3px; background: #fff;" />`
          : '';
        return `
          <label style="display: flex; align-items: center; gap: 8px; padding: 6px 8px; border-radius: 6px; background: rgba(255,255,255,0.03); cursor: pointer; font-size: 0.84rem;">
            <input type="checkbox" data-casa-rec-id="${escaparHtml(c.id)}" ${checked} style="width: 15px; height: 15px; cursor: pointer;" />
            ${miniImg}
            <span>${escaparHtml(c.nombre)}</span>
          </label>
        `;
      }).join('');
    }

    modal.style.display = 'flex';
  };

  // --------------------------------------------------------------------------
  // Botón de acceso al panel admin + Botón por fila en historial de apuestas
  // --------------------------------------------------------------------------
  function asegurarBotonGestorEnAdmin() {
    if (!esAdminActivo()) {
      const existente = document.getElementById('btnAbrirGestorCasasRec');
      if (existente) existente.remove();
      return;
    }

    if (document.getElementById('btnAbrirGestorCasasRec')) return;

    const btn = document.createElement('button');
    btn.id = 'btnAbrirGestorCasasRec';
    btn.type = 'button';
    btn.textContent = 'Casas recomendadas';
    btn.onclick = () => window.abrirGestorCasasRecomendadas();
    btn.style.cssText = 'background: #0ea5e9; color: #fff; border: none; border-radius: 6px; padding: 6px 11px; font-size: 0.78rem; font-weight: 600; cursor: pointer; margin-left: 8px;';

    const header = document.querySelector('header');
    if (header) {
      header.appendChild(btn);
    }
  }

  function actualizarBotonFilaApuesta(apuestaId, idsMarcados) {
    const btn = document.querySelector(`button[data-btn-casas-rec-apuesta="${CSS.escape(String(apuestaId))}"]`);
    if (!btn) return;
    const count = (idsMarcados || []).length;
    btn.dataset.idsCasasRec = JSON.stringify(idsMarcados || []);
    btn.textContent = count > 0 ? `🏠 ${count}` : '🏠';
    btn.title = count > 0 ? `Casas recomendadas (${count})` : 'Seleccionar casas recomendadas';
    btn.style.background = count > 0 ? '#0284c7' : '#334155';
  }

  function extraerIdApuestaDeFila(tr) {
    if (!tr) return null;
    if (tr.dataset && tr.dataset.id) return tr.dataset.id;
    if (tr.dataset && tr.dataset.apuestaId) return tr.dataset.apuestaId;
    const elConData = tr.querySelector('[data-id], [data-apuesta-id]');
    if (elConData) {
      return elConData.dataset.id || elConData.dataset.apuestaId;
    }
    const htmlFila = tr.innerHTML || '';
    const match = htmlFila.match(/(?:editarApuesta|eliminarApuesta|togglePublicarPropuesta|verDetalleApuesta)\(\s*['"]?([a-zA-Z0-9_-]+)['"]?/);
    return match ? match[1] : null;
  }

  function inyectarBotonesEnFilasApuestas() {
    asegurarBotonGestorEnAdmin();
    if (!esAdminActivo()) return;

    const filas = document.querySelectorAll('table tbody tr');
    filas.forEach(tr => {
      const apuestaId = extraerIdApuestaDeFila(tr);
      if (!apuestaId) return;

      if (tr.querySelector(`button[data-btn-casas-rec-apuesta="${CSS.escape(String(apuestaId))}"]`)) return;

      const primeraCelda = tr.querySelector('td');
      if (!primeraCelda) return;

      const { registro } = resolverRegistroYIdDb(apuestaId);
      let idsMarcados = [];
      if (registro) idsMarcados = parsearIdsCasas(registro.casas_recomendadas);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.btnCasasRecApuesta = String(apuestaId);
      btn.dataset.idsCasasRec = JSON.stringify(idsMarcados);
      btn.textContent = idsMarcados.length > 0 ? `🏠 ${idsMarcados.length}` : '🏠';
      btn.title = idsMarcados.length > 0 ? `Casas recomendadas (${idsMarcados.length})` : 'Seleccionar casas recomendadas';
      btn.style.cssText = `
        background: ${idsMarcados.length > 0 ? '#0284c7' : '#334155'};
        color: #fff; border: none; border-radius: 4px;
        padding: 3px 6px; font-size: 0.72rem; cursor: pointer; margin-left: 3px; vertical-align: middle;
      `;

      btn.addEventListener('click', e => {
        e.stopPropagation();
        let idsActuales = [];
        try {
          idsActuales = JSON.parse(btn.dataset.idsCasasRec || '[]');
        } catch (_) {}
        window.abrirSelectorCasasApuesta(apuestaId, idsActuales);
      });

      primeraCelda.appendChild(btn);
    });
  }

  // --------------------------------------------------------------------------
  // Renderizado de iconos en el modal "Detalle del registro" ("i")
  // --------------------------------------------------------------------------
  function construirHtmlCasasRecomendadasParaModal(idsCasas) {
    const ids = parsearIdsCasas(idsCasas);
    const casas = ids.map(id => mapaCasasRec[String(id)]).filter(Boolean);
    if (!casas.length) return '';

    const iconosHtml = casas.map(c => {
      const url = normalizarUrlExterna(c.enlace);
      const img = c.icono_url
        ? `<img src="${escaparHtml(c.icono_url)}" alt="${escaparHtml(c.nombre)}" style="width: 24px; height: 24px; object-fit: contain; display: block; border-radius: 4px;" />`
        : `<span style="display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;font-size:0.68rem;font-weight:700;color:#111827;">${escaparHtml((c.nombre || '?').slice(0, 2).toUpperCase())}</span>`;

      const badge = `
        <span title="${escaparHtml(c.nombre)}" style="display: inline-flex; align-items: center; justify-content: center; width: 30px; height: 30px; border-radius: 6px; border: 1px solid #cbd5e1; background: #ffffff; padding: 2px; box-shadow: 0 1px 2px rgba(0,0,0,0.08);">
          ${img}
        </span>
      `;

      if (url) {
        return `<a href="${escaparHtml(url)}" target="_blank" rel="noopener noreferrer" title="Abrir ${escaparHtml(c.nombre)}" style="text-decoration: none; display: inline-flex;">${badge}</a>`;
      }
      return badge;
    }).join('');

    return `
      <div class="bloque-casas-recomendadas-detalle" style="width: 100%; margin-top: 10px; margin-bottom: 10px; padding-top: 8px; border-top: 1px solid #e5e7eb; clear: both;">
        <div style="display: inline-block; border: 1px solid #111827; background: #ffffff; color: #111827; padding: 2px 8px; font-size: 0.78rem; font-weight: 600; border-radius: 4px; margin-bottom: 6px;">
          Casas recomendadas
        </div>
        <div style="display: flex; flex-wrap: wrap; align-items: center; gap: 6px; max-width: 100%;">
          ${iconosHtml}
        </div>
      </div>
    `;
  }

  function encontrarTarjetaPopupDetalle(tituloEl) {
    let curr = tituloEl;
    let tarjetaEncontrada = null;

    while (curr && curr !== document.body && curr !== document.documentElement) {
      const tieneCerrar = Array.from(curr.querySelectorAll('button')).some(
        b => (b.textContent || '').trim().toLowerCase() === 'cerrar'
      );
      if (tieneCerrar) {
        tarjetaEncontrada = curr;
        const style = window.getComputedStyle(curr);
        const esTarjeta =
          style.backgroundColor &&
          style.backgroundColor !== 'rgba(0, 0, 0, 0)' &&
          style.backgroundColor !== 'transparent';
        if (esTarjeta) {
          return curr;
        }
      }
      curr = curr.parentElement;
    }

    return tarjetaEncontrada;
  }

  async function resolverIdsCasasDePopup(modalContenedor) {
    const textoModal = modalContenedor.textContent || '';
    const matchEvento = textoModal.match(/Evento:\s*([^\n]+)/i);
    const matchMercado = textoModal.match(/Mercado:\s*([^\n]+)/i);
    const evBuscado = matchEvento ? normalizarTextoComparacion(matchEvento[1]) : '';
    const merBuscado = matchMercado ? normalizarTextoComparacion(matchMercado[1]) : '';

    if (Array.isArray(window.cacheApuestas) && window.cacheApuestas.length > 0) {
      if (apuestaActualIdModal) {
        const { registro: porId } = resolverRegistroYIdDb(apuestaActualIdModal);
        if (porId && normalizarTextoComparacion(porId.evento) === evBuscado) {
          return parsearIdsCasas(porId.casas_recomendadas);
        }
      }
      if (evBuscado) {
        const encontrada = window.cacheApuestas.find(a => {
          const okEv = normalizarTextoComparacion(a.evento) === evBuscado;
          if (!okEv) return false;
          if (!merBuscado) return true;
          return normalizarTextoComparacion(a.mercado) === merBuscado;
        });
        if (encontrada) {
          return parsearIdsCasas(encontrada.casas_recomendadas);
        }
      }
    }

    if (typeof db !== 'undefined' && evBuscado) {
      try {
        const { data } = await db
          .from('zzasesor_apuestas')
          .select('id, evento, mercado, casas_recomendadas')
          .limit(200);
        if (Array.isArray(data)) {
          const matchDb = data.find(a => {
            const okEv = normalizarTextoComparacion(a.evento) === evBuscado;
            if (!okEv) return false;
            if (!merBuscado) return true;
            return normalizarTextoComparacion(a.mercado) === merBuscado;
          });
          if (matchDb) {
            return parsearIdsCasas(matchDb.casas_recomendadas);
          }
        }
      } catch (_) {}
    }

    return [];
  }

  function insertarBloqueAntesDeCerrar(modalContenedor, bloqueEl) {
    const btnCerrar = Array.from(modalContenedor.querySelectorAll('button')).find(
      b => (b.textContent || '').trim().toLowerCase() === 'cerrar'
    );

    if (btnCerrar && modalContenedor.contains(btnCerrar)) {
      let ancla = btnCerrar;
      while (
        ancla.parentElement &&
        ancla.parentElement !== modalContenedor &&
        ancla.parentElement.children.length === 1
      ) {
        ancla = ancla.parentElement;
      }
      if (ancla.parentElement && modalContenedor.contains(ancla.parentElement)) {
        ancla.parentElement.insertBefore(bloqueEl, ancla);
        return;
      }
    }

    modalContenedor.appendChild(bloqueEl);
  }

  async function intentarPintarEnModalDetalle() {
    if (pintandoModalDetalle) return;

    const nodos = Array.from(document.querySelectorAll('div, h2, h3, h4, p, span'));
    const tituloDetalle = nodos.find(el => (el.textContent || '').trim() === 'Detalle del registro');
    if (!tituloDetalle) {
      document.querySelectorAll('.bloque-casas-recomendadas-detalle').forEach(el => el.remove());
      return;
    }

    const modalContenedor = encontrarTarjetaPopupDetalle(tituloDetalle);
    if (!modalContenedor) return;

    pintandoModalDetalle = true;
    try {
      await cargarCatalogoCasasRecomendadas();
      const idsCasas = await resolverIdsCasasDePopup(modalContenedor);
      const firmaActual = `${normalizarTextoComparacion(modalContenedor.textContent)}::${idsCasas.join(',')}`;

      const existentes = Array.from(document.querySelectorAll('.bloque-casas-recomendadas-detalle'));
      if (
        existentes.length === 1 &&
        modalContenedor.contains(existentes[0]) &&
        existentes[0].dataset.firmaCasas === firmaActual
      ) {
        return;
      }

      existentes.forEach(el => el.remove());

      const htmlBloque = construirHtmlCasasRecomendadasParaModal(idsCasas);
      if (!htmlBloque) return;

      const temp = document.createElement('div');
      temp.innerHTML = htmlBloque;
      const bloqueEl = temp.firstElementChild;
      bloqueEl.dataset.firmaCasas = firmaActual;

      insertarBloqueAntesDeCerrar(modalContenedor, bloqueEl);
    } finally {
      setTimeout(() => {
        pintandoModalDetalle = false;
      }, 150);
    }
  }

  function iniciarObservadores() {
    cargarCatalogoCasasRecomendadas();

    const observer = new MutationObserver(() => {
      if (pintandoModalDetalle) return;
      inyectarBotonesEnFilasApuestas();
      intentarPintarEnModalDetalle();
    });

    observer.observe(document.body, { childList: true, subtree: true });

    document.addEventListener('click', e => {
      if (e.target && e.target.closest('.bloque-casas-recomendadas-detalle')) {
        return;
      }
      const tr = e.target.closest('tr');
      if (tr) {
        const id = extraerIdApuestaDeFila(tr);
        if (id) apuestaActualIdModal = id;
      }
      setTimeout(() => {
        inyectarBotonesEnFilasApuestas();
        intentarPintarEnModalDetalle();
      }, 80);
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(iniciarObservadores, 300));
  } else {
    setTimeout(iniciarObservadores, 300);
  }
})();