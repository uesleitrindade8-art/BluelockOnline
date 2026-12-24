// PROJECT EGOIST — teste-motor.js (v0.1)
// 1) Determinismo: mesma seed + mesmas escolhas = mesmo resultado.
// 2) Varredura: todas as combinações de ações x zonas x arquétipos,
//    conferindo invariantes do estado depois de cada turno.
'use strict';
var DATA = require('./js/data.js');
var ENGINE = require('./js/engine.js');

function pers(arq, arma) { return ENGINE.criarPersonagem({ nome: arq, arquetipo: arq, arma: arma }); }
var armas = Object.keys(DATA.ARMAS);

// --- 1) Determinismo ---
(function () {
  function partida() {
    var est = ENGINE.criarPartida(pers('visionario', 'metavisao'), pers('forca', 'corpo_aco'), 42);
    var seq = [['conduzir', 'pressionar'], ['driblar', 'cercar'], ['conduzir', 'roubar'], ['arrancar', 'antecipar']];
    var log = [];
    seq.forEach(function (s, i) {
      var r = ENGINE.resolverTurno(est, { acao: s[0] }, { acao: s[1], prever: 'arrancar' });
      log.push([r.margem, est.zona, est.posse, est.jogadores[0].ego, est.jogadores[1].ego].join(','));
    });
    return log.join('|');
  }
  var a = partida(), b = partida();
  console.log('Determinismo (mesma seed, mesmo resultado): ' + (a === b ? 'OK' : 'FALHOU — ' + a + ' vs ' + b));
  if (a !== b) process.exitCode = 1;
})();

// --- 2) Varredura de combinações ---
(function () {
  var acoesBola = Object.keys(DATA.ACOES_COM_BOLA);
  var acoesSem = Object.keys(DATA.ACOES_SEM_BOLA);
  var arqs = Object.keys(DATA.ARQUETIPOS);
  var total = 0, erros = 0;
  arqs.forEach(function (a1, i) {
    arqs.forEach(function (a2, j) {
      for (var zona = 0; zona <= 3; zona++) {
        acoesBola.forEach(function (ab) {
          if (ab === 'chutar' && zona < 2) return; // inválido por regra, testado à parte
          acoesSem.forEach(function (as) {
            var est = ENGINE.criarPartida(pers(a1, armas[i % armas.length]), pers(a2, armas[j % armas.length]), 1000 + total);
            est.zona = zona;
            // varia recursos pra cobrir Flow, Fôlego baixo, Peças e Despertar
            est.jogadores[0].ego = [50, 85, 15][total % 3];
            est.jogadores[0].folego = [100, 20, 60][total % 3];
            est.jogadores[0].pecas = total % 4;
            try {
              ENGINE.resolverTurno(est, { acao: ab, usarDespertar: true }, { acao: as, prever: ab });
              total++;
              var ok = est.zona >= 0 && est.zona <= 3 && est.jogadores.every(function (jg) {
                return jg.ego >= 0 && jg.ego <= 100 && jg.folego >= 0 && jg.folego <= 100 && jg.pecas >= 0;
              });
              if (!ok) { erros++; console.log('INVARIANTE QUEBRADA: ' + a1 + '/' + a2 + ' zona ' + zona + ' ' + ab + ' x ' + as); }
            } catch (e) {
              erros++; console.log('ERRO: ' + a1 + '/' + a2 + ' zona ' + zona + ' ' + ab + ' x ' + as + ' -> ' + e.message);
            }
          });
        });
      }
    });
  });
  console.log('Varredura: ' + total + ' turnos resolvidos, ' + erros + ' erros/invariantes quebradas');
  if (erros > 0) process.exitCode = 1;
  // chutar fora da zona deve ser recusado
  var est = ENGINE.criarPartida(pers('finalizador', 'chute_direto'), pers('velocista', 'arranque'), 7);
  try { ENGINE.resolverTurno(est, { acao: 'chutar' }, { acao: 'cercar' }); console.log('FALHOU: chutar na Defesa foi aceito'); process.exitCode = 1; }
  catch (e) { console.log('Chutar fora da zona corretamente recusado: OK'); }
})();
