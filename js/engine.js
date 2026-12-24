// PROJECT EGOIST — engine.js (v0.1 MOTOR)
// Motor puro e determinístico: mesma entrada + mesma seed = mesmo resultado,
// nos dois clientes online e na simulação. Não toca em tela, rede ou relógio.
(function (global) {
  'use strict';
  var DATA = (typeof require !== 'undefined') ? require('./data.js') : global.EGOIST_DATA;

  // ---------- RNG determinístico (mulberry32 sobre seed do turno) ----------
  function hashSeed(a, b) {
    var h = (a >>> 0) ^ Math.imul((b >>> 0) + 1, 0x9E3779B1);
    h = Math.imul(h ^ (h >>> 15), 0x85EBCA6B); h ^= h >>> 13;
    h = Math.imul(h, 0xC2B2AE35); h ^= h >>> 16; return h >>> 0;
  }
  function rngTurno(seedPartida, turno) {
    var h = hashSeed(seedPartida, turno);
    return function () { // devolve 0..0.999
      h = (h + 0x6D2B79F5) >>> 0;
      var t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function dado(rng) { return Math.floor(rng() * 3); } // 0..2, só desempate fino

  function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

  // ---------- Personagem ----------
  function criarPersonagem(cfg) {
    var arq = DATA.ARQUETIPOS[cfg.arquetipo];
    if (!arq) throw new Error('arquétipo inválido: ' + cfg.arquetipo);
    if (!DATA.ARMAS[cfg.arma]) throw new Error('arma inválida: ' + cfg.arma);
    var dist = cfg.distribuicao || arq.base;
    var total = 0, attrs = {};
    DATA.ATRIBUTOS.forEach(function (a) {
      var v = dist[a];
      if (typeof v !== 'number' || v < 1 || v > 9) throw new Error('atributo ' + a + ' fora de 1..9 na criação');
      total += v; attrs[a] = v;
    });
    if (total !== 30) throw new Error('distribuição deve somar 30 (somou ' + total + ')');
    attrs[arq.bonus] = clamp(attrs[arq.bonus] + 2, 1, 10);
    attrs[arq.fraqueza] = clamp(attrs[arq.fraqueza] - 1, 1, 10);
    return {
      nome: cfg.nome || 'Atacante', arquetipo: cfg.arquetipo, arma: cfg.arma,
      nivelArma: cfg.nivelArma || 1, atributos: attrs
    };
  }

  function novoJogador(personagem) {
    return {
      personagem: personagem, gols: 0, ego: 50, folego: 100, pecas: 0,
      emFlow: false, turnosFlowSeguidos: 0, vulneravel: false,
      recemRecuperou: false, preparado: false, devorares: 0, historico: []
    };
  }

  function criarPartida(p1, p2, seed) {
    return {
      versaoMotor: DATA.VERSAO_MOTOR, seed: seed >>> 0, turno: 0,
      zona: 0, // zona do ponto de vista de quem está com a bola (0 Defesa .. 3 Área)
      posse: (seed % 2 === 0) ? 0 : 1, // índice de quem começa com a bola
      jogadores: [novoJogador(p1), novoJogador(p2)],
      encerrada: false, vencedor: null,
      stats: { devorares: 0, turnosDefesa: 0, entradasFlow: 0 }
    };
  }

  // ---------- Bônus de família (pedra-papel-tesoura) ----------
  function bonusFamilia(famAtk, famDef, acaoAtk, armaAtk) {
    if (famAtk === 'finalizacao' || famAtk === 'especial') return 0;
    if (famDef === 'reacao' || famDef === 'leitura' || famDef === 'especial') return 0;
    var vence = { agressao: 'contencao', contencao: 'construcao', construcao: 'pressao', pressao: 'agressao' };
    var b = 0;
    if (vence[famAtk] === famDef) b = 2;
    if (vence[famDef] === famAtk) b = -2;
    // Arma Elástico: Driblar inverte a desvantagem contra Contenção
    if (acaoAtk === 'driblar' && armaAtk === 'elastico' && famDef === 'contencao' && b < 0) b = 2;
    return b;
  }

  function valorBase(jog, atributo, acaoDef) {
    var v = jog.personagem.atributos[atributo];
    if (jog.folego < 25 && (atributo === 'velocidade' || atributo === 'drible')) v = Math.ceil(v / 2);
    if (jog.emFlow) v += 2;
    if (jog.vulneravel) v -= 1;
    return v;
  }

  function trocarPosse(est) {
    est.posse = 1 - est.posse;
    est.zona = 3 - est.zona;
    var novo = est.jogadores[est.posse];
    novo.recemRecuperou = true;
  }

  function aplicarGol(est, idxAtk, eventos) {
    var atk = est.jogadores[idxAtk], def = est.jogadores[1 - idxAtk];
    atk.gols += 1; atk.ego = clamp(atk.ego + 20, 0, 100); atk.pecas += 1;
    def.ego = clamp(def.ego - 10, 0, 100);
    eventos.push({ tipo: 'gol', jogador: idxAtk });
    if (atk.gols >= DATA.GOLS_PARA_VENCER) {
      est.encerrada = true; est.vencedor = idxAtk;
      eventos.push({ tipo: 'fim', vencedor: idxAtk });
    } else {
      est.posse = 1 - idxAtk; est.zona = 0; // quem sofreu sai com a bola na Defesa
      est.jogadores[est.posse].recemRecuperou = false;
    }
  }

  function atualizarFlow(est, eventos) {
    est.jogadores.forEach(function (j, i) {
      var antes = j.emFlow;
      j.emFlow = j.ego >= 80;
      if (j.emFlow && !antes) { est.stats.entradasFlow += 1; eventos.push({ tipo: 'flow', jogador: i }); }
      if (!j.emFlow) j.turnosFlowSeguidos = 0; else j.turnosFlowSeguidos += 1;
    });
  }

  // ---------- Resolução do turno ----------
  // escolhaComBola: {acao:'driblar', usarDespertar:bool}
  // escolhaSemBola: {acao:'antecipar', prever:'driblar'} (prever só p/ antecipar)
  function resolverTurno(est, escolhaComBola, escolhaSemBola) {
    if (est.encerrada) throw new Error('partida encerrada');
    var A = DATA.ACOES_COM_BOLA[escolhaComBola.acao];
    var D = DATA.ACOES_SEM_BOLA[escolhaSemBola.acao];
    if (!A) throw new Error('ação com bola inválida: ' + escolhaComBola.acao);
    if (!D) throw new Error('ação sem bola inválida: ' + escolhaSemBola.acao);
    if (escolhaComBola.acao === 'chutar' && est.zona < 2) throw new Error('chutar exige zona >= 2');

    var rng = rngTurno(est.seed, est.turno);
    var iAtk = est.posse, iDef = 1 - est.posse;
    var atk = est.jogadores[iAtk], def = est.jogadores[iDef];
    var eventos = [];
    est.stats.turnosDefesa += 1;
    atk.historico.push(escolhaComBola.acao); def.historico.push(escolhaSemBola.acao);
    var vulneravelAtkAntes = atk.vulneravel, vulneravelDefAntes = def.vulneravel;
    atk.vulneravel = false; def.vulneravel = false;

    // Custos de Fôlego (Domínio Absurdo zera o 1º custo após recuperar)
    var custoAtk = A.custo, custoDef = DATA.CUSTO_SEM_BOLA[escolhaSemBola.acao];
    if (atk.recemRecuperou && atk.personagem.arma === 'dominio') custoAtk = 0;
    if (atk.emFlow) custoAtk = Math.ceil(custoAtk / 2);
    if (def.emFlow) custoDef = Math.ceil(custoDef / 2);
    atk.recemRecuperou = false;
    var despertar = !!escolhaComBola.usarDespertar && atk.pecas >= 3;
    if (despertar) atk.pecas -= 3;

    var resultado = { turno: est.turno, eventos: eventos, devorar: false, gol: false, margem: 0, detalhes: {} };

    // ===== 1) DEVORAR: antecipar previu exatamente a ação ofensiva =====
    if (escolhaSemBola.acao === 'antecipar' && escolhaSemBola.prever === escolhaComBola.acao &&
        escolhaComBola.acao !== 'recuar') {
      resultado.devorar = true; est.stats.devorares += 1;
      def.devorares += 1;
      def.ego = clamp(def.ego + 15, 0, 100); atk.ego = clamp(atk.ego - 15, 0, 100);
      def.pecas += (def.personagem.arma === 'metavisao') ? 2 : 1;
      atk.emFlow = false;
      eventos.push({ tipo: 'devorar', jogador: iDef, previu: escolhaComBola.acao,
                     tendencia: atk.historico.slice(-4) });
      atk.folego = clamp(atk.folego - custoAtk, 0, 100);
      def.folego = clamp(def.folego - custoDef + 6, 0, 100);
      trocarPosse(est); est.zona = clamp(est.zona + 1, 0, 3); // devora já avançado
      fimTurno(est, atk, def);
      resultado.margem = -99;
      resultado.detalhes = { tipo: 'devorar', previu: escolhaComBola.acao };
      return resultado;
    }
    // Antecipar errado: defensor se expõe
    var exposicaoDef = (escolhaSemBola.acao === 'antecipar') ? 3 : 0;

    // ===== 2) PROVOCAR (duelo de Instinto/Ego, sem confronto de famílias) =====
    if (escolhaComBola.acao === 'provocar') {
      var vP = valorBase(atk, 'instinto') + dado(rng);
      var vD = valorBase(def, 'instinto') + dado(rng);
      resultado.margem = vP - vD;
      if (resultado.margem > 0) { atk.ego = clamp(atk.ego + 12, 0, 100); def.ego = clamp(def.ego - 5, 0, 100); eventos.push({ tipo: 'provocacao', jogador: iAtk }); }
      else { atk.ego = clamp(atk.ego - 8, 0, 100); atk.vulneravel = true; eventos.push({ tipo: 'provocacao_falhou', jogador: iAtk }); }
      atk.folego = clamp(atk.folego - custoAtk + 6, 0, 100);
      def.folego = clamp(def.folego - custoDef + 6, 0, 100);
      resultado.detalhes = { tipo: 'provocar', valorAtaque: vP, valorDefesa: vD };
      fimTurno(est, atk, def);
      return resultado;
    }

    // ===== 3) CHUTE =====
    if (escolhaComBola.acao === 'chutar') {
      var zonaEfetiva = est.zona + ((atk.personagem.arma === 'chute_direto' && est.zona === 2) ? 1 : 0);
      var vC = valorBase(atk, 'chute') + (zonaEfetiva === 3 ? 4 : 0) + exposicaoDef + (despertar ? 2 : 0) + (atk.preparado ? 1 : 0) + dado(rng);
      atk.preparado = false;
      var vB = valorBase(def, D.atributo) + dado(rng);
      if (escolhaSemBola.acao === 'bloquear') vB += 3;
      else if (escolhaSemBola.acao === 'cercar') vB += 1;
      else if (escolhaSemBola.acao === 'posicionar') vB += 1;
      else vB -= 2; // defensor fora de posição pro chute
      if (vulneravelDefAntes) vB -= 1;
      resultado.margem = vC - vB;
      resultado.detalhes = { tipo: 'chute', valorAtaque: vC, valorDefesa: vB, zonaEfetiva: zonaEfetiva, respostaDefesa: escolhaSemBola.acao, exposicao: exposicaoDef };
      atk.folego = clamp(atk.folego - custoAtk, 0, 100);
      def.folego = clamp(def.folego - custoDef, 0, 100);
      if (resultado.margem >= 2) {
        resultado.gol = true; aplicarGol(est, iAtk, eventos);
      } else if (resultado.margem <= -3) {
        eventos.push({ tipo: 'defesa_total' });
        trocarPosse(est); est.zona = 0;
      } else {
        eventos.push({ tipo: 'chute_fora' }); // rebote: defesa sai com a bola na própria Defesa
        est.posse = iDef; est.zona = 0;
      }
      fimTurno(est, atk, def);
      return resultado;
    }

    // ===== 4) CONFRONTO COMUM =====
    var vA = valorBase(atk, A.atributo) + bonusFamilia(A.familia, D.familia, escolhaComBola.acao, atk.personagem.arma)
             + exposicaoDef + (despertar ? 2 : 0) + ((atk.preparado && escolhaComBola.acao !== 'proteger') ? 1 : 0) + dado(rng);
    if (escolhaComBola.acao !== 'proteger') atk.preparado = false;
    var vDef = valorBase(def, D.atributo) + dado(rng);
    if (vulneravelAtkAntes) vA -= 1;
    if (escolhaSemBola.acao === 'posicionar') vDef += 1;
    resultado.margem = vA - vDef;
    resultado.detalhes = { tipo: 'confronto', valorAtaque: vA, valorDefesa: vDef,
      bonusFamilia: bonusFamilia(A.familia, D.familia, escolhaComBola.acao, atk.personagem.arma),
      famAtk: A.familia, famDef: D.familia, exposicao: exposicaoDef, despertar: despertar };
    var m = resultado.margem;

    atk.folego = clamp(atk.folego - custoAtk, 0, 100);
    def.folego = clamp(def.folego - custoDef, 0, 100);

    if (escolhaComBola.acao === 'recuar') {
      est.zona = clamp(est.zona - 1, 0, 3);
      atk.folego = clamp(atk.folego + 18, 0, 100);
      eventos.push({ tipo: 'recuo', jogador: iAtk });
    } else if (escolhaComBola.acao === 'proteger') {
      if (m >= 0) {
        atk.folego = clamp(atk.folego + (atk.personagem.arma === 'corpo_aco' ? 16 : 10), 0, 100);
        atk.ego = clamp(atk.ego + 3, 0, 100);
        atk.preparado = true; // protegeu e girou: próxima ação ofensiva entra com +1
        eventos.push({ tipo: 'protegeu', jogador: iAtk });
      } else if (atk.personagem.arma === 'corpo_aco' || m > -4) {
        atk.vulneravel = true; eventos.push({ tipo: 'protegeu_sob_pressao', jogador: iAtk });
      } else {
        eventos.push({ tipo: 'perdeu_bola', jogador: iDef }); trocarPosse(est);
      }
    } else if (m >= 3) { // sucesso total
      est.zona = clamp(est.zona + A.avanco, 0, 3);
      atk.pecas += 1; atk.ego = clamp(atk.ego + 6, 0, 100);
      eventos.push({ tipo: 'sucesso_total', jogador: iAtk, zona: est.zona });
    } else if (m >= 1) { // sucesso parcial
      var avancoParcial = (A.avanco >= 1) ? 1 : 0;
      if (escolhaComBola.acao === 'arrancar' && atk.personagem.arma === 'arranque' && D.familia !== 'pressao') avancoParcial = 2;
      est.zona = clamp(est.zona + avancoParcial, 0, 3);
      atk.folego = clamp(atk.folego - 6, 0, 100); atk.vulneravel = true;
      eventos.push({ tipo: 'sucesso_parcial', jogador: iAtk, zona: est.zona });
    } else if (m === 0) { // disputa: bola solta, decide o Instinto
      var dispA = atk.personagem.atributos.instinto + dado(rng);
      var dispD = def.personagem.atributos.instinto + dado(rng);
      if (dispD > dispA) { eventos.push({ tipo: 'disputa_defesa', jogador: iDef }); trocarPosse(est); }
      else eventos.push({ tipo: 'disputa_ataque', jogador: iAtk });
    } else { // perdeu o confronto: perde a bola
      atk.ego = clamp(atk.ego - 5, 0, 100); def.ego = clamp(def.ego + 4, 0, 100);
      eventos.push({ tipo: 'perdeu_bola', jogador: iDef });
      trocarPosse(est);
    }

    // Recuperação passiva de quem recuou a marcação / posicionou
    if (escolhaSemBola.acao === 'recuar_marcacao') def.folego = clamp(def.folego + 16, 0, 100);
    if (escolhaSemBola.acao === 'posicionar') def.folego = clamp(def.folego + 6, 0, 100);

    fimTurno(est, atk, def);
    return resultado;
  }

  function fimTurno(est, atk, def) {
    // respiro mínimo por turno pra partida não travar em 0 de Fôlego
    atk.folego = clamp(atk.folego + 3, 0, 100);
    def.folego = clamp(def.folego + 3, 0, 100);
    atualizarFlow(est, []);
    est.turno += 1;
    if (!est.encerrada && est.turno >= DATA.MAX_TURNOS) {
      est.encerrada = true;
      var a = est.jogadores[0], b = est.jogadores[1];
      est.vencedor = (a.gols === b.gols) ? (a.ego >= b.ego ? 0 : 1) : (a.gols > b.gols ? 0 : 1);
    }
  }

  var ENGINE = {
    VERSAO: DATA.VERSAO_MOTOR, criarPersonagem: criarPersonagem,
    criarPartida: criarPartida, resolverTurno: resolverTurno
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;
  global.EGOIST_ENGINE = ENGINE;
})(typeof window !== 'undefined' ? window : globalThis);
