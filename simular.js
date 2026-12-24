// PROJECT EGOIST — simular.js (v0.1)
// Bot heurístico (padrão "Normal" do plano) jogando contra ele mesmo,
// para medir balanceamento do motor. Uso: node simular.js [partidasPorPar]
'use strict';
var DATA = require('./js/data.js');
var ENGINE = require('./js/engine.js');

function lcg(seed) {
  var s = seed >>> 0;
  return function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function pick(rng, pesos) { // pesos: [[acao, peso], ...]
  var tot = 0, i; for (i = 0; i < pesos.length; i++) tot += pesos[i][1];
  var r = rng() * tot;
  for (i = 0; i < pesos.length; i++) { r -= pesos[i][1]; if (r <= 0) return pesos[i][0]; }
  return pesos[pesos.length - 1][0];
}

function escolhaComBola(est, idx, rng) {
  var j = est.jogadores[idx];
  var usarDespertar = j.pecas >= 3 && est.zona >= 2;
  if (j.folego < 18) return { acao: rng() < 0.6 ? 'recuar' : 'proteger', usarDespertar: false };
  var a;
  if (est.zona === 3) a = pick(rng, [['chutar', 75], ['driblar', 10], ['fintar', 10], ['proteger', 5]]);
  else if (est.zona === 2) a = pick(rng, [['chutar', 32], ['driblar', 24], ['arrancar', 14], ['conduzir', 16], ['fintar', 10], ['proteger', 4]]);
  else if (est.zona === 1) a = pick(rng, [['conduzir', 30], ['driblar', 22], ['arrancar', 18], ['fintar', 14], ['proteger', 8], ['provocar', 3], ['recuar', 5]]);
  else a = pick(rng, [['conduzir', 34], ['arrancar', 16], ['driblar', 16], ['proteger', 14], ['fintar', 10], ['recuar', 10]]);
  if (j.ego < 35 && rng() < 0.08) a = 'provocar';
  // quem tem Físico alto protege para girar com bônus (mecânica do motor)
  if (j.personagem.atributos.fisico >= 8 && est.zona >= 1 && !j.preparado && rng() < 0.18) a = 'proteger';
  return { acao: a, usarDespertar: usarDespertar && (a === 'chutar' || a === 'driblar') };
}

function escolhaSemBola(est, idx, rng) {
  var j = est.jogadores[idx], adv = est.jogadores[1 - idx];
  if (j.folego < 15) return { acao: 'recuar_marcacao' };
  // Antecipar: lê a ação ofensiva mais frequente do adversário
  var freq = {}, melhor = null, melhorN = 0;
  adv.historico.forEach(function (a) {
    if (a === 'recuar' || a === 'provocar') return;
    freq[a] = (freq[a] || 0) + 1; if (freq[a] > melhorN) { melhorN = freq[a]; melhor = a; }
  });
  // Leitura por zona: na Área a tendência é chute; no Terço Final, chute/drible
  if (est.zona === 3 && rng() < 0.38) return { acao: 'antecipar', prever: 'chutar' };
  if (est.zona === 2 && rng() < 0.18) return { acao: 'antecipar', prever: rng() < 0.5 ? 'chutar' : 'driblar' };
  if (melhor && adv.historico.length >= 4 && rng() < 0.26) return { acao: 'antecipar', prever: melhor };
  var a;
  if (est.zona === 3) a = pick(rng, [['bloquear', 42], ['cercar', 22], ['roubar', 18], ['pressionar', 18]]);
  else if (est.zona === 2) a = pick(rng, [['cercar', 30], ['pressionar', 24], ['roubar', 20], ['bloquear', 10], ['posicionar', 16]]);
  else a = pick(rng, [['pressionar', 30], ['cercar', 26], ['roubar', 16], ['posicionar', 18], ['recuar_marcacao', 10]]);
  return { acao: a };
}

function jogarPartida(p1, p2, seed) {
  var est = ENGINE.criarPartida(p1, p2, seed);
  var rng = lcg(seed * 7919 + 13);
  while (!est.encerrada) {
    var cb = escolhaComBola(est, est.posse, rng);
    var sb = escolhaSemBola(est, 1 - est.posse, rng);
    ENGINE.resolverTurno(est, cb, sb);
  }
  return est;
}

function personagem(arquetipo, arma) {
  return ENGINE.criarPersonagem({ nome: arquetipo, arquetipo: arquetipo, arma: arma });
}

function main() {
  var porPar = parseInt(process.argv[2] || '200', 10);
  var armasTema = { finalizador: 'chute_direto', driblador: 'elastico', velocista: 'arranque', visionario: 'metavisao', forca: 'corpo_aco' };
  var arqs = Object.keys(DATA.ARQUETIPOS);
  var vitorias = {}, jogos = {}, totalTurnos = 0, totalPartidas = 0, totalDev = 0, totalDef = 0, totalFlow = 0;
  arqs.forEach(function (a) { vitorias[a] = 0; jogos[a] = 0; });
  var seed = 1000;
  arqs.forEach(function (a1) {
    arqs.forEach(function (a2) {
      for (var i = 0; i < porPar; i++) {
        var est = jogarPartida(personagem(a1, armasTema[a1]), personagem(a2, armasTema[a2]), seed++);
        totalPartidas++; totalTurnos += est.turno; totalDev += est.stats.devorares;
        totalDef += est.stats.turnosDefesa; totalFlow += est.stats.entradasFlow;
        jogos[a1]++; if (a1 !== a2) jogos[a2]++;
        if (est.vencedor === 0) vitorias[a1]++; else if (a1 !== a2) vitorias[a2]++;
        // em espelho, vencedor 0/1 é o mesmo arquétipo: conta 0.5 pra cada lado na taxa
        if (a1 === a2) vitorias[a1] += 0; // taxa de espelho é 50% por construção
      }
    });
  });
  console.log('=== PROJECT EGOIST v0.1 — simulação bot x bot ===');
  console.log('Partidas: ' + totalPartidas + ' (' + porPar + ' por par, todos contra todos)');
  console.log('Turnos médios por partida: ' + (totalTurnos / totalPartidas).toFixed(1));
  console.log('Devorar: ' + (100 * totalDev / totalDef).toFixed(1) + '% dos turnos defensivos');
  console.log('Entradas em Flow por partida: ' + (totalFlow / totalPartidas).toFixed(2));
  console.log('--- Taxa de vitória por arquétipo (sem contar espelhos) ---');
  arqs.forEach(function (a) {
    var j = 0, v = 0;
    arqs.forEach(function (b) { if (b !== a) { j += porPar * 2; } });
    // vitórias de 'a' como jogador 0 contra outros + como jogador 1 contra outros:
    console.log(a.padEnd(12) + ' ' + vitorias[a] + ' vitórias registradas (ver detalhe por par abaixo)');
  });
  // detalhe por par (só pares distintos, a como jogador 0)
  console.log('--- Pares (jogador 0 x jogador 1, ' + porPar + ' partidas cada) ---');
  seed = 1000;
  var taxa = {};
  arqs.forEach(function (a) { taxa[a] = { v: 0, j: 0 }; });
  arqs.forEach(function (a1) {
    arqs.forEach(function (a2) {
      var v0 = 0;
      for (var i = 0; i < porPar; i++) {
        var est = jogarPartida(personagem(a1, armasTema[a1]), personagem(a2, armasTema[a2]), seed++);
        if (est.vencedor === 0) v0++;
      }
      if (a1 !== a2) {
        taxa[a1].v += v0; taxa[a1].j += porPar;
        taxa[a2].v += (porPar - v0); taxa[a2].j += porPar;
        console.log(a1.padEnd(12) + ' x ' + a2.padEnd(12) + ' ' + (100 * v0 / porPar).toFixed(1) + '% pro jogador 0');
      }
    });
  });
  console.log('--- Taxa global por arquétipo (alvo: 35%..65%, nenhum acima de 60% de forma dominante) ---');
  var pior = 0, piorNome = '';
  arqs.forEach(function (a) {
    var t = 100 * taxa[a].v / taxa[a].j;
    if (t > pior) { pior = t; piorNome = a; }
    console.log(a.padEnd(12) + ' ' + t.toFixed(1) + '%');
  });
  console.log('Maior taxa: ' + piorNome + ' ' + pior.toFixed(1) + '%');
}
main();
