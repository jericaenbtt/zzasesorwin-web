// ============================================================================
// Regla de cuota para el bloque naranja (registro que viene de 'admin')
// en el módulo Apuestas: usar Q_media si existe (> 0), y si no, Q_minima.
// ============================================================================
(function () {
  function parsearNumeroDecimal(val) {
    if (val === null || val === undefined || val === '') return NaN;
    const limpio = String(val).trim().replace(',', '.');
    const num = parseFloat(limpio);
    return isNaN(num) ? NaN : num;
  }

  function calcularBeneficioConCuotaNaranja(resultado, cantidad, cuota) {
    const I = parsearNumeroDecimal(cantidad);
    const G = parsearNumeroDecimal(cuota);
    const inv = isNaN(I) ? 0 : I;
    const odd = isNaN(G) ? 0 : G;
    const L = String(resultado || '').trim().toUpperCase();

    if (!L) return 0;
    if (L === 'HL') return -inv / 2;
    if (L === 'HW') return (inv * (odd - 1)) / 2;
    if (L === 'DRAW') return 0;
    if (L === 'OK') return inv * (odd - 1);
    if (L === 'KO') return -inv;
    return 0;
  }

  function obtenerCuotaBloqueNaranja(fila) {
    if (!fila) return 0;
    // Busca inputs/elementos relacionados con Q_media y Q_minima dentro de la fila o bloque naranja
    const candidatosMedia = fila.querySelectorAll(
      '[name*="q_media" i], [id*="q_media" i], [data-campo*="q_media" i], [data-field*="q_media" i]'
    );
    for (const el of candidatosMedia) {
      const val = parsearNumeroDecimal(el.value !== undefined ? el.value : el.textContent);
      if (!isNaN(val) && val > 0) return val;
    }

    const candidatosMin = fila.querySelectorAll(
      '[name*="q_minima" i], [id*="q_minima" i], [data-campo*="q_minima" i], [data-field*="q_minima" i]'
    );
    for (const el of candidatosMin) {
      const val = parsearNumeroDecimal(el.value !== undefined ? el.value : el.textContent);
      if (!isNaN(val) && val > 0) return val;
    }

    // Fallback posicional según la estructura visible del historial:
    // Q_mínima suele ir antes de Q_found y Q_media (en inputs numéricos de cuota)
    const inputsNum = Array.from(fila.querySelectorAll('input[type="number"], input[type="text"]')).filter(inp => {
      if (inp.readOnly || inp.disabled) return false;
      const v = parsearNumeroDecimal(inp.value);
      return !isNaN(v) && v >= 1 && v <= 500;
    });

    if (inputsNum.length >= 3) {
      // [0] Q_minima, [1] Q_found, [2] Q_media
      const qM = parsearNumeroDecimal(inputsNum[2].value);
      if (!isNaN(qM) && qM > 0) return qM;
      const qMin = parsearNumeroDecimal(inputsNum[0].value);
      if (!isNaN(qMin) && qMin > 0) return qMin;
    } else if (inputsNum.length >= 1) {
      const qMin = parsearNumeroDecimal(inputsNum[0].value);
      if (!isNaN(qMin) && qMin > 0) return qMin;
    }

    return 0;
  }

  function actualizarBeneficioNaranjaEnFila(fila) {
    if (!fila) return;

    // Identificar el sub-bloque / fila naranja (registro que viene de admin)
    const esNaranja =
      fila.classList.contains('fila-admin') ||
      fila.classList.contains('bloque-admin') ||
      fila.dataset.origen === 'admin' ||
      Boolean(fila.querySelector('[style*="#f59e0b"], [style*="orange"], [style*="245, 158, 11"], [style*="217, 119, 6"], .admin-row, .beneficio-admin'));

    const targetsBeneficio = Array.from(
      fila.querySelectorAll(
        '[id*="beneficio_admin" i], [name*="beneficio_admin" i], [data-campo*="beneficio_admin" i], .beneficio-admin'
      )
    );

    // Si no hay selector específico, buscar el primer campo de beneficio del bloque superior (naranja)
    if (targetsBeneficio.length === 0) {
      const todosBen = Array.from(
        fila.querySelectorAll('[id*="beneficio" i], [name*="beneficio" i], [data-campo*="beneficio" i]')
      );
      if (todosBen.length > 0 && esNaranja) {
        targetsBeneficio.push(todosBen[0]);
      }
    }

    if (targetsBeneficio.length === 0) return;

    const cuotaUsar = obtenerCuotaBloqueNaranja(fila);
    if (cuotaUsar <= 0) return;

    // Buscar cantidad y resultado (priorizando los del bloque naranja / admin si existen)
    const cantEl =
      fila.querySelector('[id*="cantidad" i], [name*="cantidad" i], [data-campo*="cantidad" i]') ||
      null;
    const resEl =
      fila.querySelector('[id*="resultado_admin" i], [name*="resultado_admin" i], select[id*="resultado" i], input[id*="resultado" i]') ||
      null;

    const cantidadVal = cantEl ? parsearNumeroDecimal(cantEl.value !== undefined ? cantEl.value : cantEl.textContent) : NaN;
    const resultadoVal = resEl ? (resEl.value !== undefined ? resEl.value : resEl.textContent) : '';

    if (isNaN(cantidadVal) || !String(resultadoVal || '').trim()) return;

    const nuevoBen = calcularBeneficioConCuotaNaranja(resultadoVal, cantidadVal, cuotaUsar);
    const textoFormateado = `${nuevoBen.toFixed(2)} €`;

    targetsBeneficio.forEach(el => {
      if (el.value !== undefined && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT')) {
        if (el.value !== textoFormateado) {
          el.value = textoFormateado;
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
      } else if (el.textContent !== textoFormateado) {
        el.textContent = textoFormateado;
      }
    });
  }

  function escanearYActualizarApuestasNaranja() {
    const contenedor =
      document.getElementById('tablaApuestasBody') ||
      document.getElementById('historialApuestas') ||
      document.body;
    if (!contenedor) return;

    const filas = contenedor.querySelectorAll('tr, .apuesta-row, .fila-apuesta');
    filas.forEach(fila => {
      // Solo actúa cuando existe contexto de admin / bloque naranja y no altera el bloque verde/usuario
      const tieneIndicadorAdmin =
        fila.dataset.origen === 'admin' ||
        fila.classList.contains('fila-admin') ||
        Boolean(fila.querySelector('[id*="beneficio_admin" i], [name*="beneficio_admin" i], .beneficio-admin, [style*="245, 158, 11"], [style*="217, 119, 6"]'));

      if (tieneIndicadorAdmin) {
        actualizarBeneficioNaranjaEnFila(fila);
      }
    });
  }

  // Envolver calcularBeneficio si existe para que en registros de admin priorice Q_media -> Q_minima
  if (typeof window.calcularBeneficio === 'function' && !window.calcularBeneficio.__wrappedNaranja) {
    const originalCalc = window.calcularBeneficio;
    window.calcularBeneficio = function (resultado, cantidad, cuota, extra) {
      if (extra && extra.esAdminNaranja) {
        const qM = parsearNumeroDecimal(extra.q_media);
        const qMin = parsearNumeroDecimal(extra.q_minima);
        const cuotaElegida = (!isNaN(qM) && qM > 0) ? qM : ((!isNaN(qMin) && qMin > 0) ? qMin : cuota);
        return calcularBeneficioConCuotaNaranja(resultado, cantidad, cuotaElegida);
      }
      return originalCalc.apply(this, arguments);
    };
    window.calcularBeneficio.__wrappedNaranja = true;
  }

  document.addEventListener('DOMContentLoaded', () => {
    setTimeout(escanearYActualizarApuestasNaranja, 400);
    const observer = new MutationObserver(() => {
      escanearYActualizarApuestasNaranja();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });

  document.addEventListener('change', (e) => {
    const fila = e.target && e.target.closest ? e.target.closest('tr, .apuesta-row, .fila-apuesta') : null;
    if (fila) actualizarBeneficioNaranjaEnFila(fila);
  });

  window.actualizarBeneficioNaranjaEnFila = actualizarBeneficioNaranjaEnFila;
  window.escanearYActualizarApuestasNaranja = escanearYActualizarApuestasNaranja;
})();