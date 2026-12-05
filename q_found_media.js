// ============================================================================
// q_found_media.js - Calculo de media de Q_found para registros coincidentes
// ============================================================================

(function (global) {
  const MARGEN_MINUTOS = 61; // +/- 1 hora y 1 minuto (1h:01min)

  function parsearDiaMesYMinutos(valor) {
    if (!valor) return null;
    const txt = String(valor).trim();
    if (!txt) return null;

    let dia = null;
    let mes = null;
    let horas = null;
    let minutos = null;

    // Caso 1: "DD/MM HH:mm" o "DD/MM/YYYY HH:mm"
    const matchSlash = txt.match(/(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?\s+(\d{1,2}):(\d{2})/);
    if (matchSlash) {
      dia = parseInt(matchSlash[1], 10);
      mes = parseInt(matchSlash[2], 10);
      horas = parseInt(matchSlash[3], 10);
      minutos = parseInt(matchSlash[4], 10);
    } else {
      // Caso 2: ISO / fecha con guiones "YYYY-MM-DDTHH:mm:ss" o "YYYY-MM-DD HH:mm:ss"
      const matchIso = txt.match(/(\d{4})-(\d{1,2})-(\d{1,2})[T\s]+(\d{1,2}):(\d{2})/);
      if (matchIso) {
        dia = parseInt(matchIso[3], 10);
        mes = parseInt(matchIso[2], 10);
        horas = parseInt(matchIso[4], 10);
        minutos = parseInt(matchIso[5], 10);
      } else {
        // Caso 3: objeto Date valido
        const d = new Date(txt);
        if (!isNaN(d.getTime())) {
          dia = d.getDate();
          mes = d.getMonth() + 1;
          horas = d.getHours();
          minutos = d.getMinutes();
        }
      }
    }

    if (
      dia === null || mes === null || horas === null || minutos === null ||
      Number.isNaN(dia) || Number.isNaN(mes) || Number.isNaN(horas) || Number.isNaN(minutos) ||
      mes < 1 || mes > 12 || dia < 1 || dia > 31 || horas < 0 || horas > 23 || minutos < 0 || minutos > 59
    ) {
      return null;
    }

    // Usamos un ano bisiesto fijo (2024) solo para calcular diferencias exactas en minutos entre fechas/horas
    const fechaBase = new Date(2024, mes - 1, dia, horas, minutos, 0, 0);
    if (isNaN(fechaBase.getTime())) return null;

    return {
      diaMes: `${String(dia).padStart(2, '0')}/${String(mes).padStart(2, '0')}`,
      minutosEpoch: Math.floor(fechaBase.getTime() / 60000)
    };
  }

  function estaDentroVentanaFechaHora(fechaAdmin, fechaCandidato, margenMinutos = MARGEN_MINUTOS) {
    const infoAdmin = parsearDiaMesYMinutos(fechaAdmin);
    const infoCand = parsearDiaMesYMinutos(fechaCandidato);

    if (!infoAdmin || !infoCand) return false;

    const diferenciaMinutos = Math.abs(infoCand.minutosEpoch - infoAdmin.minutosEpoch);
    return diferenciaMinutos <= margenMinutos;
  }

  function normalizarFechaHoraClave(valor) {
    const info = parsearDiaMesYMinutos(valor);
    if (!info) return String(valor || '').trim().toLowerCase();
    const d = new Date(info.minutosEpoch * 60000);
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${info.diaMes} ${hh}:${min}`;
  }

  function normalizarTextoClave(valor) {
    return String(valor || '')
      .toLowerCase()
      .replace(/[–—−]/g, '-')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function parsearNumeroDecimal(valor) {
    if (valor === null || valor === undefined || String(valor).trim() === '') {
      return null;
    }
    const limpio = String(valor).trim().replace(/\s+/g, '').replace(',', '.');
    const num = Number(limpio);
    return Number.isFinite(num) ? num : null;
  }

  function esValorQFoundValido(qFound, qMinima) {
    const numQ = parsearNumeroDecimal(qFound);
    if (numQ === null || numQ <= 0) {
      return false;
    }

    const numMin = parsearNumeroDecimal(qMinima);
    if (numMin !== null && numMin > 0) {
      // Descarta valores menores al 70% de Q_minima (caida >= 30% o <= 30% de Q_minima)
      const limiteMinimo = numMin * 0.7;
      if (numQ < limiteMinimo) {
        return false;
      }
    }

    return true;
  }

  async function calcularMediaQFoundParaFilaAdmin(filaAdmin, opciones = {}) {
    if (!filaAdmin) return null;

    const eventoClave = normalizarTextoClave(filaAdmin.evento);
    const mercadoClave = normalizarTextoClave(filaAdmin.mercado);
    const qMinima = filaAdmin.cuota;
    const margenMinutos = typeof opciones.margenMinutos === 'number'
      ? opciones.margenMinutos
      : MARGEN_MINUTOS;

    if (!parsearDiaMesYMinutos(filaAdmin.fecha) || !eventoClave || !mercadoClave) {
      return null;
    }

    let candidatos = Array.isArray(opciones.registrosCandidatos)
      ? [...opciones.registrosCandidatos]
      : [];

    if (typeof opciones.db !== 'undefined' && opciones.db) {
      try {
        const { data, error } = await opciones.db
          .from('zzasesor_apuestas')
          .select('id, perfil_id, fecha, evento, mercado, q_found, cuota')
          .not('q_found', 'is', null);

        if (!error && Array.isArray(data) && data.length > 0) {
          const porId = new Map();
          candidatos.forEach(item => {
            if (item && item.id !== undefined) porId.set(String(item.id), item);
          });
          data.forEach(item => {
            if (item && item.id !== undefined) porId.set(String(item.id), item);
          });
          candidatos = Array.from(porId.values());
        }
      } catch (_) {}
    }

    const valoresValidos = candidatos
      .filter(r => {
        if (!r || String(r.id) === String(filaAdmin.id)) return false;

        const eR = normalizarTextoClave(r.evento);
        const mR = normalizarTextoClave(r.mercado);

        if (eR !== eventoClave || mR !== mercadoClave) {
          return false;
        }

        if (!estaDentroVentanaFechaHora(filaAdmin.fecha, r.fecha, margenMinutos)) {
          return false;
        }

        const qMinRef = qMinima || r.cuota;
        return esValorQFoundValido(r.q_found, qMinRef);
      })
      .map(r => parsearNumeroDecimal(r.q_found))
      .filter(n => n !== null);

    if (valoresValidos.length === 0) {
      return null;
    }

    const suma = valoresValidos.reduce((acc, n) => acc + n, 0);
    const media = suma / valoresValidos.length;
    return Number(media.toFixed(3));
  }

  global.QFoundMediaModule = {
    calcularMediaQFoundParaFilaAdmin,
    esValorQFoundValido,
    estaDentroVentanaFechaHora,
    normalizarFechaHoraClave
  };
})(window);