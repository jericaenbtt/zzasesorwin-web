// ============================================================================
// auth.js - Autenticación 100% propia en zzasesor_perfiles (sin Supabase Auth)
// ============================================================================

const STORAGE_SESION_KEY = 'zzasesor_sesion_activa';

function mostrarVistaAuth(vista) {
  document.getElementById('form-login').style.display = vista === 'login' ? 'block' : 'none';
  document.getElementById('form-solicitud').style.display = vista === 'solicitud' ? 'block' : 'none';
  document.getElementById('form-activar').style.display = vista === 'activar' ? 'block' : 'none';

  document.querySelectorAll('.auth-tab-btn').forEach(btn => btn.classList.remove('active'));
  const btnActivo = document.getElementById(`tab-btn-${vista}`);
  if (btnActivo) btnActivo.classList.add('active');

  limpiarMensajeAuth();
}

function mostrarMensajeAuth(texto, tipo = 'info') {
  const box = document.getElementById('auth-mensaje');
  if (!box) return;
  box.style.display = 'block';
  box.textContent = texto;
  if (tipo === 'error') {
    box.style.background = 'rgba(239, 68, 68, 0.15)';
    box.style.borderColor = 'var(--danger)';
    box.style.color = '#fca5a5';
  } else if (tipo === 'success') {
    box.style.background = 'rgba(34, 197, 94, 0.15)';
    box.style.borderColor = 'var(--success)';
    box.style.color = '#86efac';
  } else {
    box.style.background = 'rgba(59, 130, 246, 0.15)';
    box.style.borderColor = 'var(--primary)';
    box.style.color = '#93c5fd';
  }
}

function limpiarMensajeAuth() {
  const box = document.getElementById('auth-mensaje');
  if (box) {
    box.style.display = 'none';
    box.textContent = '';
  }
}

async function iniciarSesion(event) {
  event.preventDefault();
  limpiarMensajeAuth();

  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value;

  if (!email || !password) {
    mostrarMensajeAuth('Introduce tu correo y tu contraseña.', 'error');
    return;
  }

  const { data, error } = await db.rpc('zzasesor_login_propio', {
    p_email: email,
    p_password: password
  });

  if (error || !data || !data.ok) {
    mostrarMensajeAuth(data?.mensaje || 'Correo o contraseña incorrectos.', 'error');
    return;
  }

  establecerSesionPerfil(data.perfil);
}

async function enviarSolicitudAlta(event) {
  event.preventDefault();
  limpiarMensajeAuth();

  const nombre = document.getElementById('regNombre').value.trim();
  const email = document.getElementById('regEmail').value.trim().toLowerCase();
  const comoLlego = document.getElementById('regComoLlego').value.trim();

  if (!email || !comoLlego) {
    mostrarMensajeAuth('Por favor, completa tu correo y dinos cómo has llegado a esta web.', 'error');
    return;
  }

  const { data, error } = await db.rpc('zzasesor_solicitar_alta_usuario', {
    p_email: email,
    p_nombre: nombre,
    p_como_llego: comoLlego
  });

  if (error) {
    mostrarMensajeAuth('Error al registrar la solicitud: ' + error.message, 'error');
    return;
  }

  mostrarMensajeAuth(data.mensaje, 'success');

  if (data.estado === 'creada' && ADMIN_EMAIL_NOTIFICACION) {
    const asunto = encodeURIComponent(`Nueva solicitud de acceso - ${email}`);
    const cuerpo = encodeURIComponent(
      `Hola,\n\nUn nuevo usuario ha solicitado acceso a la web:\n\n` +
      `- Nombre: ${nombre || '(No indicado)'}\n` +
      `- Correo-e: ${email}\n` +
      `- ¿Cómo ha llegado a esta web?: ${comoLlego}\n\n` +
      `Recuerda marcar autorizado = true en la tabla 'zzasesor_perfiles' si deseas darle acceso.`
    );
    window.open(`mailto:${ADMIN_EMAIL_NOTIFICACION}?subject=${asunto}&body=${cuerpo}`, '_blank');
  }
}

async function activarCuentaConPassword(event) {
  event.preventDefault();
  limpiarMensajeAuth();

  const email = document.getElementById('actEmail').value.trim().toLowerCase();
  const password = document.getElementById('actPassword').value;
  const password2 = document.getElementById('actPassword2').value;

  if (!email || !password) {
    mostrarMensajeAuth('Rellena todos los campos.', 'error');
    return;
  }
  if (password.length < 6) {
    mostrarMensajeAuth('La contraseña debe tener al menos 6 caracteres.', 'error');
    return;
  }
  if (password !== password2) {
    mostrarMensajeAuth('Las contraseñas no coinciden.', 'error');
    return;
  }

  const { data, error } = await db.rpc('zzasesor_establecer_password', {
    p_email: email,
    p_password: password
  });

  if (error || !data || !data.ok) {
    mostrarMensajeAuth(data?.mensaje || 'No se pudo establecer la contraseña.', 'error');
    return;
  }

  mostrarMensajeAuth('Contraseña guardada. Ya puedes iniciar sesión.', 'success');
  mostrarVistaAuth('login');
  document.getElementById('loginEmail').value = email;
}

function establecerSesionPerfil(perfil) {
  localStorage.setItem(STORAGE_SESION_KEY, JSON.stringify(perfil));
  window.appState.user = { id: perfil.id, email: perfil.email };
  window.appState.perfil = perfil;
  window.appState.esAdmin = perfil.rol === 'admin';

  document.getElementById('auth-screen').style.display = 'none';
  document.getElementById('app-container').style.display = 'block';

  aplicarPermisosInterfaz();

  if (typeof initApp === 'function') {
    initApp();
  }
}

function mostrarPantallaAuth() {
  document.getElementById('auth-screen').style.display = 'flex';
  document.getElementById('app-container').style.display = 'none';
}

function aplicarPermisosInterfaz() {
  const esAdmin = window.appState.esAdmin;
  const perfil = window.appState.perfil;

  const badgeUsuario = document.getElementById('usuarioActivoBadge');
  if (badgeUsuario) {
    badgeUsuario.textContent = `${perfil.email} (${esAdmin ? 'Admin' : 'Usuario'})`;
  }

  const btnNuevoRegAdmin = document.getElementById('btnNuevoRegistroAdmin');
  if (btnNuevoRegAdmin) {
    btnNuevoRegAdmin.style.display = esAdmin ? 'inline-flex' : 'none';
  }

  const btnNuevoRegUsuario = document.getElementById('btnNuevoRegistroUsuario');
  if (btnNuevoRegUsuario) {
    btnNuevoRegUsuario.style.display = !esAdmin ? 'inline-flex' : 'none';
  }
}

function cerrarSesion() {
  localStorage.removeItem(STORAGE_SESION_KEY);
  window.appState = { user: null, perfil: null, esAdmin: false };
  mostrarPantallaAuth();
}

document.addEventListener('DOMContentLoaded', () => {
  const guardada = localStorage.getItem(STORAGE_SESION_KEY);
  if (guardada) {
    try {
      const perfil = JSON.parse(guardada);
      if (perfil && perfil.id && perfil.autorizado) {
        establecerSesionPerfil(perfil);
        return;
      }
    } catch (_) {}
  }
  mostrarPantallaAuth();
});
