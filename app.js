// ============================================================================
// app.js - Navegación e inicialización de módulos (zzasesor_*)
// ============================================================================

function switchTab(tabId, btn) {
  document.querySelectorAll('.tab-content').forEach(el => {
    el.classList.remove('active');
    el.style.display = 'none';
  });
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

  const targetTab = document.getElementById(tabId);
  if (targetTab) {
    targetTab.classList.add('active');
    targetTab.style.display = 'block';
  }

  if (btn) btn.classList.add('active');

  if (tabId === 'tab-casas' && typeof loadCasas === 'function') {
    loadCasas();
  }
  if (tabId === 'tab-transacciones') {
    if (typeof cargarSelectCasasTransacciones === 'function') cargarSelectCasasTransacciones();
    if (typeof loadTransacciones === 'function') loadTransacciones();
  }
}

async function initApp() {
  const syncEl = document.getElementById('syncStatus');
  if (syncEl) {
    syncEl.textContent = window.appState.esAdmin ? 'Conectado (Modo Admin)' : 'Conectado';
    syncEl.style.color = 'var(--success)';
  }

  if (typeof loadCasasMap === 'function') {
    await loadCasasMap();
  }
  if (typeof loadCasas === 'function') {
    await loadCasas();
  }
  if (typeof cargarSelectCasasTransacciones === 'function') {
    await cargarSelectCasasTransacciones();
  }
  if (typeof loadTransacciones === 'function') {
    await loadTransacciones();
  }
}
