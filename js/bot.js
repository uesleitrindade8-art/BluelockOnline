// PROJECT EGOIST — bot.js (v0.2)
// Bot local em 3 dificuldades. Não faz parte do motor: só ESCOLHE ações,
// quem resolve é sempre o engine.js. A memória guarda o histórico do
// adversário humano por zona, para o Difícil ler padrões de verdade.
(function (global) {
  'use strict';
  var DATA = global.EGOIST_DATA;

  function novaMemoria() {
    return { porZona: {}, total: {} }; // acoes do adversário: {zona: {acao: n}}, {acao: n}
  }
  function registrar(mem, zona, acao) {
    if (!mem) return;
    mem.porZona[zona] = mem.porZona[zona] || {};
    mem.porZona[zona][acao] = (mem.porZona[zona][acao] || 0) + 1;
    mem.total[acao] = (mem.total[acao] || 0) + 1;
  }
  function maisFrequente(mapa) {
    var melhor = null, n = 0;
    for (var a in mapa) if (mapa[a] > n) { n = mapa[a]; melhor = a; }
    return (melhor && n >= 2) ? melhor : null;
  }
  function pick(pesos) {
    var tot = 0, i; for (i = 0; i < pesos.length; i++) tot += pesos[i][1];
    var r = Math.random() * tot;
    for (i = 0; i < pesos.length; i++) { r -= pesos[i][1]; if (r <= 0) return pesos[i][0]; }
    return pesos[pesos.length - 1][0];
  }

  // ---------- COM BOLA ----------
  function comBolaFacil(est, j) {
    var op = [['conduzir', 25], ['driblar', 20], ['fintar', 15], ['proteger', 12], ['arrancar', 15], ['recuar', 8], ['provocar', 5]];
    if (est.zona >= 2) op.push(['chutar', 25]);
    return { acao: pick(op), usarDespertar: false };
  }
  function comBolaHeuristica(est, j, leitura) {
    if (j.folego < 18) return { acao: Math.random() < 0.6 ? 'recuar' : 'proteger', usarDespertar: false };
    var a;
    if (est.zona === 3) a = pick([['chutar', 75], ['driblar', 10], ['fintar', 10], ['proteger', 5]]);
    else if (est.zona === 2) a = pick([['chutar', 32], ['driblar', 24], ['arrancar', 14], ['conduzir', 16], ['fintar', 10], ['proteger', 4]]);
    else if (est.zona === 1) a = pick([['conduzir', 30], ['driblar', 22], ['arrancar', 18], ['fintar', 14], ['proteger', 8], ['provocar', 3], ['recuar', 5]]);
    else a = pick([['conduzir', 34], ['arrancar', 16], ['driblar', 16], ['proteger', 14], ['fintar', 10], ['recuar', 10]]);
    if (j.ego < 35 && Math.random() < 0.08) a = 'provocar';
    if (j.personagem.atributos.fisico >= 8 && est.zona >= 1 && !j.preparado && Math.random() < 0.18) a = 'proteger';
    // Difícil: se o humano costuma antecipar uma ação nesta zona, evita ela
    if (leitura && leitura.evitar && a === leitura.evitar && Math.random() < 0.7) a = 'conduzir';
    var desp = j.pecas >= 3 && est.zona >= 2 && (a === 'chutar' || a === 'driblar');
    return { acao: a, usarDespertar: desp };
  }

  // ---------- SEM BOLA ----------
  function semBolaFacil(est, j) {
    return { acao: pick([['pressionar', 22], ['cercar', 22], ['roubar', 16], ['bloquear', 12], ['posicionar', 16], ['recuar_marcacao', 12]]) };
  }
  function semBolaHeuristica(est, j, mem, dificil) {
    if (j.folego < 15) return { acao: 'recuar_marcacao' };
    var pAnt = dificil ? 0.55 : 0.30;
    // Leitura por zona (Difícil usa o histórico real do humano naquela zona)
    if (dificil && mem) {
      var freqZona = maisFrequente(mem.porZona[est.zona] || {});
      if (freqZona && freqZona !== 'recuar' && Math.random() < pAnt) return { acao: 'antecipar', prever: freqZona };
    }
    if (est.zona === 3 && Math.random() < (dificil ? 0.42 : 0.34)) return { acao: 'antecipar', prever: 'chutar' };
    if (est.zona === 2 && Math.random() < (dificil ? 0.24 : 0.16)) return { acao: 'antecipar', prever: Math.random() < 0.5 ? 'chutar' : 'driblar' };
    if (!dificil && mem) {
      var freq = maisFrequente(mem.total);
      if (freq && freq !== 'recuar' && Math.random() < 0.20) return { acao: 'antecipar', prever: freq };
    }
    var a;
    if (est.zona === 3) a = pick([['bloquear', 42], ['cercar', 22], ['roubar', 18], ['pressionar', 18]]);
    else if (est.zona === 2) a = pick([['cercar', 30], ['pressionar', 24], ['roubar', 20], ['bloquear', 10], ['posicionar', 16]]);
    else a = pick([['pressionar', 30], ['cercar', 26], ['roubar', 16], ['posicionar', 18], ['recuar_marcacao', 10]]);
    return { acao: a };
  }

  // escolher(estado, idxBot, dificuldade, memoria) -> escolha do bot (com ou sem bola)
  function escolher(est, idx, dificuldade, mem) {
    var j = est.jogadores[idx];
    var leitura = null;
    if (dificuldade === 'dificil' && mem && est.posse === idx) {
      // humano defende: se ele antecipou algo na última vez nesta zona, o bot evita repetir
      leitura = { evitar: mem.ultimaPrevisao || null };
    }
    if (est.posse === idx) {
      if (dificuldade === 'facil') return comBolaFacil(est, j);
      return comBolaHeuristica(est, j, leitura);
    }
    if (dificuldade === 'facil') return semBolaFacil(est, j);
    return semBolaHeuristica(est, j, mem, dificuldade === 'dificil');
  }

  global.EGOIST_BOT = { escolher: escolher, novaMemoria: novaMemoria, registrar: registrar };
})(typeof window !== 'undefined' ? window : globalThis);
