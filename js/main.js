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
  var FAMILIAS = { agressao: 'Agressão', contencao: 'Contenção', construcao: 'Construção', pressao: 'Pressão', finalizacao: 'Finalização', leitura: 'Leitura', reacao: 'Reação', especial: 'Especial' };

  var estado = null, memoria = null, nomes = ['Você', 'Rival'];
  var timer = null, tempoRestante = 0, aguardando = false, despertarAtivo = false, manualPausou = false;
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
    document.querySelectorAll('.btn-manual').forEach(function (b) { b.onclick = abrirManual; });
    $('btn-fechar-manual').onclick = fecharManual;
    montarManual();
  }

  // ================= MANUAL =================
  function tabelaAcoes(fonte, comBola) {
    var linhas = Object.keys(fonte).map(function (id) {
      var a = fonte[id];
      var custo = comBola ? a.custo : DATA.CUSTO_SEM_BOLA[id];
      var extra = comBola ? (a.avanco > 0 ? 'avança ' + a.avanco : (a.avanco < 0 ? 'volta 1' : 'mantém')) : '—';
      return '<tr><td><b>' + a.nome + '</b></td><td>' + FAMILIAS[a.familia] + '</td><td>' + DATA.NOMES_ATRIBUTOS[a.atributo] + '</td><td>' + custo + '</td><td>' + extra + '</td></tr>';
    }).join('');
    return '<table class="manual-tab"><tr><th>Ação</th><th>Família</th><th>Atributo</th><th>Fôlego</th><th>Efeito</th></tr>' + linhas + '</table>';
  }
  function montarManual() {
    var arqs = Object.keys(DATA.ARQUETIPOS).map(function (id) {
      var a = DATA.ARQUETIPOS[id];
      return '<li><b>' + a.nome + '</b> — +' + '2 em ' + DATA.NOMES_ATRIBUTOS[a.bonus] + ', −1 em ' + DATA.NOMES_ATRIBUTOS[a.fraqueza] + '. ' + a.descricao + '</li>';
    }).join('');
    var armas = Object.keys(DATA.ARMAS).map(function (id) {
      return '<li><b>' + DATA.ARMAS[id].nome + '</b> — ' + DATA.ARMAS[id].descricao + '</li>';
    }).join('');
    $('manual-conteudo').innerHTML =
      '<h3>Objetivo</h3><p>Duelo 1x1 por turnos simultâneos: os dois escolhem em segredo e as ações se revelam juntas. <b>Primeiro a 3 gols vence.</b> O campo tem 4 zonas — Defesa, Meio, Terço Final e Área — e quem tem a bola avança zona a zona até poder chutar (só do Terço Final em diante).</p>' +
      '<h3>O ciclo das famílias — quem bate em quem</h3>' +
      '<div class="ciclo">AGRESSÃO <span>➜ bate</span> CONTENÇÃO <span>➜ bate</span> CONSTRUÇÃO <span>➜ bate</span> PRESSÃO <span>➜ bate</span> AGRESSÃO</div>' +
      '<p>Cada ação pertence a uma família (está escrito no botão dela). Se a sua família bate a do adversário, você ganha <b>+2</b> no confronto; se a dele bate a sua, <b>−2</b>; famílias neutras ou iguais, 0.</p>' +
      '<h3>A conta de cada turno</h3><p><b>Valor = atributo da ação + bônus da família + situação</b> (Flow +2, vulnerável −1, protegido e girou +1, Despertar +2, um dado de 0–2 de desempate). Quem defende faz a mesma conta. A <b>diferença</b> entre os valores (a margem) decide:</p>' +
      '<table class="manual-tab"><tr><th>Margem</th><th>Resultado</th></tr>' +
      '<tr><td><b>+3 ou mais</b></td><td>Sucesso total: avança tudo, ganha 1 Peça e +6 de Ego</td></tr>' +
      '<tr><td><b>+1 ou +2</b></td><td>Sucesso parcial: avança 1 zona, gasta Fôlego extra e fica vulnerável</td></tr>' +
      '<tr><td><b>0</b></td><td>Bola solta: decide o Instinto dos dois</td></tr>' +
      '<tr><td><b>negativa</b></td><td>Perde a bola pro adversário</td></tr></table>' +
      '<p>Ou seja: família certa com atributo fraco <b>perde</b> pra família neutra com atributo forte. Leia a jogada <i>e</i> confira a sua ficha.</p>' +
      '<h3>Ações com bola</h3>' + tabelaAcoes(DATA.ACOES_COM_BOLA, true) +
      '<h3>Ações sem bola</h3>' + tabelaAcoes(DATA.ACOES_SEM_BOLA, false) +
      '<h3>As especiais (fogem do ciclo)</h3>' +
      '<p><b>⚡ Antecipar = Devorar:</b> você escolhe qual ação o adversário vai usar. Acertou na mosca = Devorar automático, sem conta: rouba a bola já avançando, +15 de Ego e 1 Peça. Errou = você se expõe e o ataque ganha +3 naquele turno. Recuar não pode ser devorado.</p>' +
      '<p><b>⚽ Chutar:</b> conta própria — seu Chute + bônus da zona (Área +4, Terço Final 0) contra a defesa. A resposta certa é <b>Bloquear Chute (+3)</b>; Cercar/Posicionar dão +1; qualquer outra defesa fica fora de posição (−2). Margem +2 ou mais = gol; −3 ou menos = defesaça e a bola troca de lado; no meio, o chute sai e o rebote é da defesa.</p>' +
      '<p><b>🛡️ Proteger:</b> quase nunca perde a bola (só numa derrota muito grande) e, dando certo, prepara a próxima ação com +1.</p>' +
      '<p><b>🎭 Provocar:</b> duelo puro de Instinto por Ego (+12/−5 se ganhar; −8 e vulnerável se perder). <b>↩️ Recuar:</b> sempre funciona, volta uma zona e recupera Fôlego.</p>' +
      '<h3>Ego, Flow, Peças e Fôlego</h3>' +
      '<p><b>Ego</b> sobe com gol (+20), Devorar (+15) e sucesso total (+6); cai ao ser devorado (−15) e perder a bola (−5). Com <b>Ego 80+ você entra em Flow</b>: +2 em tudo e Fôlego pela metade — até ser devorado. <b>Peças</b> vêm de sucesso total, gol e Devorar: com 3, o <b>Despertar</b> liga a Arma em nível +1 por um turno (+2). <b>Fôlego</b> é o Ki do jogo: ação explosiva custa; abaixo de 25, Drible e Velocidade valem metade.</p>' +
      '<h3>Arquétipos</h3><ul>' + arqs + '</ul>' +
      '<h3>Armas</h3><ul>' + armas + '</ul>' +
      '<p class="desc">Regra de ouro: leitura vence ficha. Um jogador fraco que lê a jogada devora um jogador forte previsível.</p>';
  }
  function abrirManual() {
    if (timer) { manualPausou = true; pararTimer(); }
    $('modal-manual').classList.remove('oculto');
  }
  function fecharManual() {
    $('modal-manual').classList.add('oculto');
    if (manualPausou) {
      manualPausou = false;
      if (estado && !estado.encerrada && aguardando) iniciarTimer(tempoRestante);
    }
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

  function iniciarTimer(restante) {
    pararTimer(); tempoRestante = (typeof restante === 'number') ? restante : 20;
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
        FAMILIAS[a.familia] + ' · ' + DATA.NOMES_ATRIBUTOS[a.atributo] + ' ' + meu.personagem.atributos[a.atributo] +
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
    var det = res.detalhes || {};
    var acaoAtk = DATA.ACOES_COM_BOLA[cb.acao], acaoDef = DATA.ACOES_SEM_BOLA[sb.acao];
    var atk = estado.jogadores[posseAntes], def = estado.jogadores[1 - posseAntes];
    var cabeca = 'Turno ' + (res.turno + 1) + ' — ' + atkNome + ' tem a bola na zona ' + DATA.ZONAS[zonaAntes] +
      ' e tenta ' + acaoAtk.nome + '. ' + defNome + ' responde com ' + acaoDef.nome +
      (sb.acao === 'antecipar' ? ' (previu ' + DATA.ACOES_COM_BOLA[sb.prever].nome + ')' : '') + '.';
    var corpo = '', classe = '';

    function efeitoFlow() {
      res.eventos.forEach(function (e) {
        if (e.tipo === 'flow') corpo += ' 🔥 ' + nomes[e.jogador] + ' bateu 80 de Ego e entrou em FLOW: +2 em todos os confrontos e metade do custo de Fôlego — mas um Devorar apaga o Flow na hora.';
      });
    }

    if (det.tipo === 'devorar') {
      classe = 'devorar';
      corpo = '⚡ DEVORAR! ' + defNome + ' leu a jogada antes dela acontecer: antecipou exatamente o ' + acaoAtk.nome +
        ' — nem houve disputa de atributo. Ele rouba a bola já avançando uma zona, soma +15 de Ego e uma Peça. ' +
        atkNome + ' fica vendido no lance: −15 de Ego' + (atk.emFlow ? ' e o Flow dele se apaga' : '') + '.';
    } else if (det.tipo === 'provocar') {
      corpo = 'Duelo de cabeça fria: Instinto ' + det.valorAtaque + ' de ' + atkNome + ' contra ' + det.valorDefesa + ' de ' + defNome + '.';
      res.eventos.forEach(function (e) {
        if (e.tipo === 'provocacao') corpo += ' A provocação pegou em cheio: ' + atkNome + ' ganha +12 de Ego e ' + defNome + ' perde 5.';
        if (e.tipo === 'provocacao_falhou') corpo += ' A provocação saiu pela culatra: ' + atkNome + ' perde 8 de Ego e fica vulnerável (−1 no próximo turno).';
      });
    } else if (det.tipo === 'chute') {
      var bonusZona = det.zonaEfetiva === 3 ? 4 : 0;
      var respTxt = det.respostaDefesa === 'bloquear' ? 'o Bloquear Chute era a resposta certa (+3 pra defesa)'
        : (det.respostaDefesa === 'cercar' || det.respostaDefesa === 'posicionar') ? 'a defesa ajudou só um pouco (+1)'
        : 'a defesa estava fora de posição pro chute (−2)';
      corpo = atkNome + ' arrisca o chute! A conta: Chute valendo ' + det.valorAtaque +
        ' (bônus da zona +' + bonusZona + (det.exposicao ? ', e a defesa ainda se expôs tentando antecipar (+' + det.exposicao + ')' : '') +
        ') contra ' + det.valorDefesa + ' de defesa — ' + respTxt + '. Margem de ' + res.margem + '.';
      res.eventos.forEach(function (e) {
        if (e.tipo === 'gol') { classe = 'gol'; corpo += ' ⚽ GOOOL DE ' + atkNome.toUpperCase() + '! Ele soma +20 de Ego e uma Peça; ' + defNome + ' sai jogando da própria Defesa.'; }
        if (e.tipo === 'chute_fora') corpo += ' O chute passou e saiu! Faltou margem (o gol pedia +2). Rebote tranquilo pra defesa, que sai com a bola.';
        if (e.tipo === 'defesa_total') { classe = 'devorar'; corpo += ' DEFESAÇA! A defesa venceu por 3 ou mais, anulou o chute e já roubou a saída de bola.'; }
      });
    } else {
      // confronto comum (Recuar ignora a conta: sempre funciona, a narração não finge disputa)
      if (cb.acao === 'recuar') {
        corpo = '';
      } else {
        if (det.bonusFamilia > 0) corpo = 'A família ' + FAMILIAS[det.famAtk] + ' do ' + acaoAtk.nome + ' bate a ' + FAMILIAS[det.famDef] + ' do ' + acaoDef.nome + ' (+2 pro ataque). ';
        else if (det.bonusFamilia < 0) corpo = 'A família ' + FAMILIAS[det.famDef] + ' do ' + acaoDef.nome + ' bate a ' + FAMILIAS[det.famAtk] + ' do ' + acaoAtk.nome + ' (+2 pra defesa). ';
        else corpo = 'Famílias neutras nesse duelo — sem bônus pra ninguém, decidiu o atributo puro. ';
        corpo += 'A conta: ' + DATA.NOMES_ATRIBUTOS[acaoAtk.atributo] + ' valendo ' + det.valorAtaque + ' de ' + atkNome +
          ' contra ' + DATA.NOMES_ATRIBUTOS[acaoDef.atributo] + ' ' + det.valorDefesa + ' de ' + defNome +
          ' — margem de ' + res.margem + '.' +
          (det.exposicao ? ' Detalhe: ' + defNome + ' tentou antecipar, errou a leitura e se expôs (+3 pro ataque).' : '') +
          (det.despertar ? ' ' + atkNome + ' gastou 3 Peças no Despertar: Arma em nível +1 neste turno (+2).' : '');
      }
      res.eventos.forEach(function (e) {
        switch (e.tipo) {
          case 'sucesso_total': corpo += ' Passou limpo! Margem de 3 ou mais é sucesso total: avança pra ' + DATA.ZONAS[estado.zona] + ', ganha uma Peça e +6 de Ego.'; break;
          case 'sucesso_parcial': corpo += ' Passou raspando (margem 1–2): avança pra ' + DATA.ZONAS[estado.zona] + ', mas gastou Fôlego extra e ficou vulnerável (−1 no próximo turno dele).'; break;
          case 'disputa_ataque': corpo += ' Empate na conta (margem 0): bola solta no caminho, e o Instinto decidiu — ficou com ' + atkNome + '.'; break;
          case 'disputa_defesa': corpo += ' Empate na conta (margem 0): bola solta, e o Instinto de ' + defNome + ' falou mais alto — a bola trocou de lado.'; break;
          case 'perdeu_bola': corpo += ' ' + defNome + ' levou o duelo e tomou a bola, que agora está na ' + DATA.ZONAS[estado.zona] + ' do campo dele. ' + atkNome + ' perde 5 de Ego.'; break;
          case 'protegeu': corpo += ' ' + atkNome + ' protegeu, girou por cima da marcação e preparou a próxima jogada (+1 no próximo turno) — e ainda recuperou o fôlego.'; break;
          case 'protegeu_sob_pressao': corpo += ' Segurou a bola sob pressão — proteger quase nunca perde a bola — mas ficou vulnerável (−1 no próximo turno).'; break;
          case 'recuo': corpo += ' ' + atkNome + ' recuou de propósito pra respirar: volta uma zona e recupera bastante Fôlego. Recuar nunca pode ser devorado.'; break;
        }
      });
    }
    efeitoFlow();
    res.eventos.forEach(function (e) { if (e.tipo === 'fim') corpo += ' 🏁 Fim de jogo!'; });
    narrar(cabeca + ' ' + corpo, classe);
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
