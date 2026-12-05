// ============================================================================
// config.js - Configuración global y cliente Supabase
// ============================================================================

const SUPABASE_URL = "https://juqzbczzhwgcmtmtbxcf.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_mS2bpHnkMdi1akpwcKvqCw_QePzMeSU";

// Correo donde quieres recibir las solicitudes de alta
const ADMIN_EMAIL_NOTIFICACION = "butradiego@gmail.com";

// Inicialización del cliente Supabase
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Estado global de la sesión actual
window.appState = {
  user: null,
  perfil: null, // { id, email, nombre, rol: 'admin' | 'usuario', autorizado: true }
  esAdmin: false
};
