// PROJECT EGOIST — main.js (v0.2)
// Interface local: setup, partida contra o bot, narração e fim de jogo.
// Toda a regra vive no engine.js; aqui só se escolhe, chama e mostra.
(function () {
  'use strict';
  var DATA = window.EGOIST_DATA, ENGINE = window.EGOIST_ENGINE, BOT = window.EGOIST_BOT;
  var $ = function (id) { return document.getElementById(id); };

  var sel = {
    jogador: { arq: 'finalizador', arma: 'chute_direto' },
    bot: { arq: 'visionario', arma: 'metavisao' },
    dificuldade: 'normal'
  };
  var DIF_DESC = {
    facil: 'Escolhas quase aleatórias, nunca antecipa. Pra aprender as ações.',
    normal: 'Heurística por zona, lê a tendência geral das suas escolhas.',
    dificil: 'Lê o seu padrão POR ZONA e antecipa de propósito. Não seja previsível.'
  };
  var ARMAS_TEMA = { finalizador: 'chute_direto', driblador: 'elastico', velocista: 'arranque', visionario: 'metavisao', forca: 'corpo_aco' };

  var estado = null, memoria = null, nomes = ['Você', 'Rival'];
  var timer = null, tempoRestante = 0, aguardando = false, despertarAtivo = false;
  var historicoLog = [];

  // ================= SETUP =================
  function montarCards(el, grupo) {
    el.innerHTML = '';
    Object.keys(DATA.ARQUETIPOS).forEach(function (id) {
      var a = DATA.ARQUETIPOS[id];
      var d = document.createElement('button');
      d.className = 'card' + (sel[grupo].arq === id ? ' ativo' : '');
      d.innerHTML = '<strong>' + a.nome + '</strong><small>' + a.descricao + '</small>';
      d.onclick = function () {
        sel[grupo].arq = id; sel[grupo].arma = ARMAS_TEMA[id];
        montarCards(el, grupo); montarArmas(grupo); montarAttrs(grupo);
      };
      el.appendChild(d);
    });
  }
  function montarArmas(grupo) {
    var s = $('arma-' + grupo);
    s.innerHTML = '';
    Object.keys(DATA.ARMAS).forEach(function (id) {
      var o = document.createElement('option'); o.value = id; o.textContent = DATA.ARMAS[id].nome;
      s.appendChild(o);
    });
    s.value = sel[grupo].arma;
    s.onchange = function () { sel[grupo].arma = s.value; montarAttrs(grupo); };
    $('arma-desc-' + grupo).textContent = DATA.ARMAS[sel[grupo].arma].descricao;
  }
  function montarAttrs(grupo) {
    $('arma-desc-' + grupo).textContent = DATA.ARMAS[sel[grupo].arma].descricao;
    var p = ENGINE.criarPersonagem({ nome: 'x', arquetipo: sel[grupo].arq, arma: sel[grupo].arma });
    $('attrs-' + grupo).innerHTML = DATA.ATRIBUTOS.map(function (a) {
      return '<span>' + DATA.NOMES_ATRIBUTOS[a] + ' <b>' + p.atributos[a] + '</b></span>';
    }).join('');
  }
  function montarSetup() {
    montarCards($('arq-jogador'), 'jogador'); montarCards($('arq-bot'), 'bot');
    montarArmas('jogador'); montarArmas('bot'); montarAttrs('jogador'); montarAttrs('bot');
    var seg = $('dificuldade');
    seg.querySelectorAll('button').forEach(function (b) {
      b.onclick = function () {
        sel.dificuldade = b.dataset.dif;
        seg.querySelectorAll('button').forEach(function (x) { x.classList.toggle('ativo', x === b); });
        $('dif-desc').textContent = DIF_DESC[sel.dificuldade];
      };
    });
    $('btn-iniciar').onclick = function () { iniciarPartida(); };
  }

  // ================= PARTIDA =================
  function iniciarPartida() {
    nomes = [($('nome-jogador').value || 'Você').trim(), ($('nome-bot').value || 'Rival').trim()];
    var p1 = ENGINE.criarPersonagem({ nome: nomes[0], arquetipo: sel.jogador.arq, arma: sel.jogador.arma });
    var p2 = ENGINE.criarPersonagem({ nome: nomes[1], arquetipo: sel.bot.arq, arma: sel.bot.arma });
    estado = ENGINE.criarPartida(p1, p2, (Date.now() % 2147483647));
    memoria = BOT.novaMemoria();
    historicoLog = [];
    $('log').innerHTML = '';
    $('tela-setup').classList.add('oculto');
    $('tela-fim').classList.add('oculto');
    $('tela-partida').classList.remove('oculto');
    $('token-0').textContent = nomes[0].charAt(0).toUpperCase();
    $('token-1').textContent = nomes[1].charAt(0).toUpperCase();
    narrar('⚔️ ' + nomes[0] + ' (' + DATA.ARQUETIPOS[sel.jogador.arq].nome + '/' + DATA.ARMAS[sel.jogador.arma].nome + ') x ' +
           nomes[1] + ' (' + DATA.ARQUETIPOS[sel.bot.arq].nome + '/' + DATA.ARMAS[sel.bot.arma].nome + '). Primeiro a 3 gols!', 'sistema');
    novoTurno();
  }

  function novoTurno() {
    if (estado.encerrada) return mostrarFim();
    despertarAtivo = false;
    atualizarHUD(); atualizarCampo();
    montarAcoes();
    iniciarTimer();
    aguardando = true;
  }

  function iniciarTimer() {
    pararTimer(); tempoRestante = 20;
    $('timer-barra').style.width = '100%';
    $('timer-barra').classList.remove('urgente');
    timer = setInterval(function () {
      tempoRestante -= 0.1;
      $('timer-barra').style.width = Math.max(0, tempoRestante / 20 * 100) + '%';
      if (tempoRestante <= 5) $('timer-barra').classList.add('urgente');
      if (tempoRestante <= 0) {
        pararTimer();
        if (aguardando) escolher(estado.posse === 0 ? 'recuar' : 'recuar_marcacao');
      }
    }, 100);
  }
  function pararTimer() { if (timer) { clearInterval(timer); timer = null; } }

  function montarAcoes() {
    var comBola = estado.posse === 0;
    $('acoes-titulo').textContent = comBola
      ? '⚽ Você está com a bola — ' + DATA.ZONAS[estado.zona] + '. Escolha a jogada:'
      : '🛡️ ' + nomes[1] + ' está com a bola (' + DATA.ZONAS[estado.zona] + ' dele). Como você defende?';
    $('previsao').classList.add('oculto');
    var area = $('acoes'); area.innerHTML = '';
    var fonte = comBola ? DATA.ACOES_COM_BOLA : DATA.ACOES_SEM_BOLA;
    Object.keys(fonte).forEach(function (id) {
      var a = fonte[id];
      var meu = estado.jogadores[0];
      var b = document.createElement('button');
      b.className = 'acao';
      var custo = comBola ? a.custo : DATA.CUSTO_SEM_BOLA[id];
      var desabilitado = (id === 'chutar' && estado.zona < 2);
      b.innerHTML = '<strong>' + a.nome + '</strong><small>' +
        DATA.NOMES_ATRIBUTOS[a.atributo] + ' ' + meu.personagem.atributos[a.atributo] +
        ' · Fôlego ' + custo + (desabilitado ? ' · só no Terço Final/Área' : '') + '</small>';
      if (desabilitado) b.disabled = true;
      b.onclick = function () { escolher(id); };
      area.appendChild(b);
    });
    if (comBola && estado.jogadores[0].pecas >= 3) {
      var d = document.createElement('button');
      d.className = 'acao despertar';
      d.innerHTML = '<strong>⚡ Usar Despertar (3 Peças)</strong><small>Arma em nível +1 neste turno</small>';
      d.onclick = function () { despertarAtivo = !despertarAtivo; d.classList.toggle('ativo', despertarAtivo); };
      area.appendChild(d);
    }
  }

  function escolher(id, prever) {
    if (!aguardando) return;
    if (id === 'antecipar' && !prever) { mostrarPrevisao(); return; }
    aguardando = false; pararTimer();
    var minha = (estado.posse === 0)
      ? { acao: id, usarDespertar: despertarAtivo }
      : { acao: id, prever: prever };
    var doBot = BOT.escolher(estado, 1, sel.dificuldade, memoria);
    // memória do bot: registra a ação ofensiva do humano e as previsões dele
    if (estado.posse === 0) BOT.registrar(memoria, estado.zona, id);
    if (estado.posse === 1 && id === 'antecipar') memoria.ultimaPrevisao = prever;
    var cb = estado.posse === 0 ? minha : doBot;
    var sb = estado.posse === 0 ? doBot : minha;
    var zonaAntes = estado.zona, posseAntes = estado.posse;
    var res = ENGINE.resolverTurno(estado, cb, sb);
    narrarTurno(res, cb, sb, zonaAntes, posseAntes);
    atualizarHUD(); atualizarCampo();
    setTimeout(novoTurno, 650);
  }

  function mostrarPrevisao() {
    var p = $('previsao'); p.classList.remove('oculto');
    var area = $('previsao-botoes'); area.innerHTML = '';
    ['conduzir', 'driblar', 'fintar', 'proteger', 'chutar', 'arrancar', 'provocar'].forEach(function (id) {
      if (id === 'chutar' && estado.zona < 2) return;
      var b = document.createElement('button');
      b.className = 'acao previsao-btn'; b.textContent = DATA.ACOES_COM_BOLA[id].nome;
      b.onclick = function () { escolher('antecipar', id); };
      area.appendChild(b);
    });
  }

  // ================= NARRAÇÃO =================
  function narrar(txt, classe) {
    historicoLog.push(txt);
    var d = document.createElement('div');
    d.className = 'linha ' + (classe || '');
    d.textContent = txt;
    var log = $('log'); log.appendChild(d); log.scrollTop = log.scrollHeight;
  }
  function narrarTurno(res, cb, sb, zonaAntes, posseAntes) {
    var atkNome = nomes[posseAntes], defNome = nomes[1 - posseAntes];
    var txt = 'Turno ' + (res.turno + 1) + ' — ' + atkNome + ': ' + DATA.ACOES_COM_BOLA[cb.acao].nome +
              ' × ' + defNome + ': ' + DATA.ACOES_SEM_BOLA[sb.acao].nome +
              (sb.acao === 'antecipar' ? ' (previu ' + DATA.ACOES_COM_BOLA[sb.prever].nome + ')' : '');
    var classe = '';
    res.eventos.forEach(function (e) {
      switch (e.tipo) {
        case 'devorar': txt += ' → ⚡ DEVORAR! ' + nomes[e.jogador] + ' leu a jogada e roubou já avançando!'; classe = 'devorar'; break;
        case 'gol': txt += ' → ⚽ GOOOL de ' + nomes[e.jogador] + '!'; classe = 'gol'; break;
        case 'flow': txt += ' → 🔥 ' + nomes[e.jogador] + ' entrou em FLOW!'; break;
        case 'sucesso_total': txt += ' → passou limpo e avançou pra ' + DATA.ZONAS[e.zona] + '.'; break;
        case 'sucesso_parcial': txt += ' → passou no sufoco pra ' + DATA.ZONAS[e.zona] + ', mas ficou vulnerável.'; break;
        case 'perdeu_bola': txt += ' → perdeu a bola pra ' + nomes[e.jogador] + '.'; break;
        case 'disputa_ataque': txt += ' → disputa de bola solta, ficou com o ataque.'; break;
        case 'disputa_defesa': txt += ' → disputa de bola solta, a defesa levou.'; break;
        case 'protegeu': txt += ' → protegeu, girou e preparou a próxima (+1).'; break;
        case 'protegeu_sob_pressao': txt += ' → segurou a bola sob pressão, mas ficou vulnerável.'; break;
        case 'recuo': txt += ' → recuou pra respirar.'; break;
        case 'defesa_total': txt += ' → defesaça! O chute foi anulado e a bola trocou de lado.'; classe = 'devorar'; break;
        case 'chute_fora': txt += ' → o chute não entrou! Rebote pra defesa.'; break;
        case 'provocacao': txt += ' → a provocação pegou: Ego em alta!'; break;
        case 'provocacao_falhou': txt += ' → provocou e se expôs. Vulnerável!'; break;
      }
    });
    if (!res.eventos.length) txt += ' → nada mudou.';
    narrar(txt, classe);
  }

  // ================= HUD / CAMPO =================
  function barra(v, cor) {
    return '<div class="barra"><div style="width:' + v + '%;background:' + cor + '"></div></div>';
  }
  function hudJogador(idx) {
    var j = estado.jogadores[idx];
    return '<div class="nome">' + nomes[idx] + (estado.posse === idx ? ' ⚽' : '') + '</div>' +
      '<div class="sub">' + DATA.ARQUETIPOS[j.personagem.arquetipo].nome + ' · ' + DATA.ARMAS[j.personagem.arma].nome + '</div>' +
      '<label>Ego ' + j.ego + (j.emFlow ? ' 🔥FLOW' : '') + '</label>' + barra(j.ego, '#b26bff') +
      '<label>Fôlego ' + j.folego + '</label>' + barra(j.folego, '#37d67a') +
      '<div class="pecas">Peças: ' + '◆'.repeat(j.pecas) + '○'.repeat(Math.max(0, 3 - j.pecas)) +
      (j.vulneravel ? ' · ⚠️ vulnerável' : '') + (j.preparado ? ' · 🎯 preparado' : '') +
      ' · Devorares: ' + j.devorares + '</div>';
  }
  function atualizarHUD() {
    $('hud-0').innerHTML = hudJogador(0);
    $('hud-1').innerHTML = hudJogador(1);
    $('placar-num').textContent = estado.jogadores[0].gols + ' x ' + estado.jogadores[1].gols;
    $('turno-num').textContent = 'Turno ' + (estado.turno + 1);
  }
  function atualizarCampo() {
    // campo desenhado do ponto de vista de quem ataca (quem tem a bola ataca pra direita)
    var atk = estado.posse, def = 1 - estado.posse;
    var posicoes = [6, 31, 56, 81]; // % por zona
    var x = posicoes[estado.zona];
    var tA = $(atk === 0 ? 'token-0' : 'token-1'), tD = $(def === 0 ? 'token-0' : 'token-1');
    tA.style.left = x + '%'; tD.style.left = 'calc(' + x + '% + 44px)';
    $('bola').style.left = 'calc(' + x + '% + 22px)';
    document.querySelectorAll('.zona').forEach(function (z, i) {
      z.classList.toggle('ativa', i === estado.zona);
    });
    $('direcao').textContent = nomes[atk] + ' ataca → · bola na zona: ' + DATA.ZONAS[estado.zona];
  }

  function mostrarFim() {
    pararTimer();
    $('tela-partida').classList.add('oculto');
    $('tela-fim').classList.remove('oculto');
    var v = estado.vencedor;
    $('fim-titulo').textContent = (v === 0 ? '🏆 VOCÊ VENCEU!' : '💀 ' + nomes[1] + ' venceu') +
      ' — ' + estado.jogadores[0].gols + ' x ' + estado.jogadores[1].gols;
    $('fim-stats').textContent = 'Turnos: ' + estado.turno +
      ' · Seus devorares: ' + estado.jogadores[0].devorares +
      ' · Devorares do rival: ' + estado.jogadores[1].devorares +
      ' · Entradas em Flow na partida: ' + estado.stats.entradasFlow;
    $('btn-revanche').onclick = iniciarPartida;
    $('btn-trocar').onclick = function () {
      $('tela-fim').classList.add('oculto');
      $('tela-setup').classList.remove('oculto');
    };
  }

  montarSetup();
  // gancho de teste automatizado (não aparece na interface)
  window.__ego = {
    get estado() { return estado; },
    iniciar: iniciarPartida, escolher: escolher,
    sel: sel
  };
})();
