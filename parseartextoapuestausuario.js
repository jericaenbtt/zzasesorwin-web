// ============================================================================
// parseartextoapuestausuario.js - Extraccion heuristica de campos desde texto
// ============================================================================

function parsearTextoApuestaUsuario(textoPegado) {
  const resultado = {
    fecha: '',
    evento: '',
    liga: '',
    mercado: '',
    q_found: '',
    deporte: ''
  };

  if (!textoPegado || typeof textoPegado !== 'string') {
    return resultado;
  }

  const DEPORTES_CONOCIDOS = [
    'fútbol', 'futbol', 'baloncesto', 'tenis', 'voleibol', 'voley',
    'balonmano', 'béisbol', 'beisbol', 'hockey', 'rugby', 'golf',
    'ciclismo', 'boxeo', 'mma', 'ufc', 'esports', 'e-sports',
    'fútbol sala', 'futbol sala', 'tenis de mesa', 'ping pong'
  ];

  const PALABRAS_LIGA = [
    'liga', 'la liga', 'laliga', 'premier', 'serie a', 'bundesliga',
    'ligue 1', 'copa', 'champions', 'europa league', 'conference',
    'mundial', 'eurocopa', 'nba', 'acb', 'euroliga', 'atp', 'wta',
    'challenger', 'itf', 'division', 'división', 'superliga'
  ];

  const lineas = textoPegado
    .split(/\r?\n/)
    .map(l => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

  const restantes = [];

  for (const linea of lineas) {
    const lower = linea.toLowerCase();

    if (!resultado.deporte && DEPORTES_CONOCIDOS.includes(lower)) {
      resultado.deporte = linea;
      continue;
    }

    const matchFecha = linea.match(/\b(\d{1,2}\/\d{1,2}\/\d{2,4})(?:\s+(\d{1,2}:\d{2}))?\b/);
    if (!resultado.fecha && matchFecha) {
      resultado.fecha = matchFecha[2] ? `${matchFecha[1]} ${matchFecha[2]}` : matchFecha[1];
      const sinFecha = linea.replace(matchFecha[0], '').trim();
      if (sinFecha) restantes.push(sinFecha);
      continue;
    }

    const matchCuota = linea.match(/^(\d+(?:[.,]\d{1,3})?)$/);
    if (!resultado.q_found && matchCuota) {
      const num = parseFloat(matchCuota[1].replace(',', '.'));
      if (Number.isFinite(num) && num >= 1.01 && num <= 200) {
        resultado.q_found = matchCuota[1].replace(',', '.');
        continue;
      }
    }

    restantes.push(linea);
  }

  const despuesMercado = [];
  for (const linea of restantes) {
    const esMercado =
      /^h[12]\s*\(/i.test(linea) ||
      /^ganador\b/i.test(linea) ||
      /^(más|mas|menos|over|under)\s+(de\s+)?\d/i.test(linea) ||
      /^ambos\s+(marcan|anotan)/i.test(linea) ||
      /^(1x|x2|12|dnb|empate no apuesta)/i.test(linea);

    if (!resultado.mercado && esMercado) {
      resultado.mercado = linea;
    } else {
      despuesMercado.push(linea);
    }
  }

  const despuesEvento = [];
  for (const linea of despuesMercado) {
    const pareceEvento =
      /\s+[–—-]\s+/.test(linea) ||
      /\s+vs\.?\s+/i.test(linea) ||
      /^[A-Za-zÀ-ÿ0-9 .']+-[A-Za-zÀ-ÿ0-9 .']+$/.test(linea);

    if (!resultado.evento && pareceEvento) {
      resultado.evento = linea;
    } else {
      despuesEvento.push(linea);
    }
  }

  for (const linea of despuesEvento) {
    const lower = linea.toLowerCase();
    const pareceLiga = PALABRAS_LIGA.some(p => lower.includes(p));

    if (!resultado.liga && pareceLiga) {
      resultado.liga = linea;
    } else if (!resultado.evento) {
      resultado.evento = linea;
    } else if (!resultado.mercado) {
      resultado.mercado = linea;
    } else if (!resultado.liga) {
      resultado.liga = linea;
    }
  }

  return resultado;
}

window.parsearTextoApuestaUsuario = parsearTextoApuestaUsuario;