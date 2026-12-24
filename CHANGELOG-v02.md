# Project Egoist — v0.2 LOCAL JOGÁVEL (24/12/2026)

Sobre o motor da v0.1 (sem nenhuma mudança nas regras), a primeira versão jogável:
**partida local contra bot, no navegador, PC e celular.**

## O que entrou
- **Tela de setup:** nome, arquétipo (5 cards com bônus/fraqueza visíveis na ficha) e Arma
  (6, com descrição) pros dois lados; ficha de atributos calculada pelo próprio motor
- **Bot em 3 dificuldades** (`js/bot.js`, separado do motor — ele só escolhe, quem resolve é o engine):
  Fácil = quase aleatório, nunca antecipa · Normal = heurística por zona + tendência geral ·
  Difícil = lê o padrão do jogador **por zona** e antecipa de propósito; também evita repetir
  a ação que o jogador previu na última vez naquela zona
- **Tela de partida:** campo em 4 zonas com tokens e bola se movendo, HUD dos dois lados
  (Ego com barra e selo de Flow, Fôlego, Peças, vulnerável/preparado, devorares), placar,
  relógio do turno de 20s (tempo esgotado = Recuar automático, nunca uma ação forte)
- **Ações na tela:** com bola e sem bola conforme a posse, com atributo e custo de Fôlego;
  Chutar desabilitado fora do Terço Final/Área; **Antecipar abre o painel de previsão**
  (escolher qual jogada do adversário você está lendo); botão de **Despertar** quando há 3+ Peças
- **Narração turno a turno** a partir dos eventos do motor (Devorar, gol, Flow, disputa,
  defesaça, provocação etc.), com log rolável
- **Tela de fim:** placar, turnos, devorares dos dois lados, entradas em Flow,
  botões de Revanche (mesmas fichas) e Trocar personagens

## Verificação (real, no navegador headless — Chromium)
- **Duas partidas completas jogadas clicando nos botões da tela**, uma a 1366×768 (PC) e
  outra a 390×844 (celular): as duas terminaram em 21 turnos, placares 0×3 e 2×3 pro bot
  (o piloto automático do teste joga de forma ingênua, priorizando chute — perder pro bot
  Normal assim é o comportamento esperado, não um bug)
- **Zero erros** de página/console nas duas partidas
- Layout conferido por print no meio da partida (PC): HUD, campo, log e os 8 botões de ação
  visíveis e legíveis, sem esmagamento — a lição de layout da Arena aplicada desde o início
- Motor re-testado sem alteração: `teste-motor.js` da v0.1 continua valendo (os arquivos
  `js/data.js` e `js/engine.js` são cópias idênticas)

## Como jogar
Abrir `index.html` no navegador (ou subir a pasta pro Netlify). Sem servidor, sem build.

## Limites honestos
- A ficha é o arquétipo puro: **criação livre de personagem (distribuir os 30 pontos),
  XP/nível e salvamento são a v0.3**, como está no plano — não foram antecipados
- Online continua sendo a v0.4; esta versão é local contra bot
- Visual ainda é o esqueleto funcional (tokens com inicial, sem sprites) — cara de jogo é a v0.5
