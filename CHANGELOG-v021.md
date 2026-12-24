# Project Egoist — v0.2.1 MANUAL + NARRAÇÃO EXPLICATIVA (24/12/2026)

Correção de rota sobre a v0.2, a pedido do Ueslei: o jogo não explicava a si mesmo.
Duas entregas — **nenhuma regra mudou**.

## 1. Tela "Como Jogar" dentro do jogo
- Botão no setup e botão discreto durante a partida (com o manual aberto, **o relógio do turno pausa**)
- Conteúdo gerado dos dados reais do motor (não é texto decorativo):
  objetivo e zonas · **o ciclo das famílias** (Agressão ➜ Contenção ➜ Construção ➜ Pressão ➜ Agressão) ·
  a fórmula do confronto · tabela de margens (+3 total, +1/+2 parcial, 0 disputa, negativa perde a bola) ·
  tabelas completas das ações com bola e sem bola (família, atributo, custo, efeito) ·
  as especiais (Devorar, chute e suas respostas, Proteger, Provocar, Recuar) ·
  Ego/Flow/Peças/Despertar/Fôlego · arquétipos e Armas
- Bônus: cada **botão de ação agora mostra a família** da ação (ex.: "Pressão · Físico 5 · Fôlego 12"),
  pra leitura acontecer durante o jogo, sem abrir o manual

## 2. Log narrado e explicativo (padrão do log da Arena Tenkaichi)
Antes: "Você: Conduzir × Rival: Roubar → perdeu a bola."
Agora cada turno conta a jogada **e explica o porquê**, com os números reais do confronto:
quem tinha a bola e em que zona, a resposta do defensor, qual família bateu qual (e o ±2),
a conta completa (atributo valendo X contra Y — margem Z) e a consequência explicada
(sucesso total/parcial e o que cada um faz, disputa decidida no Instinto, rebote do chute,
a resposta certa/errada pro chute, a exposição de quem antecipou errado etc.).
- Para isso o motor passou a devolver `detalhes` na resolução do turno (valores, bônus de
  família, famílias, zona efetiva do chute, exposição) — **só leitura nova, nenhuma regra alterada**
- Caso especial tratado: Recuar ignora a conta (sempre funciona), então a narração dele
  não finge disputa de família/atributo

## Verificação
- Simulação de 7.500 partidas **idêntica, número por número, à da v0.1** (28,5 turnos,
  Devorar 8,5%, arquétipos 41,6%–58,5%) — prova de que o motor não mudou
- Varredura do motor: 6.000 turnos, 0 erros · determinismo OK
- Navegador real (Chromium headless): manual abre do setup e da partida com o conteúdo certo,
  duas partidas completas clicando nos botões (PC e celular) com **zero erros**,
  e o log conferido por print mostrando a narração explicativa em ação

## Limites honestos
- A narração explica o turno que passou; ela não mostra a conta *antes* da escolha
  (prever a margem antes de clicar é outra função — fica como candidata futura)
- O restante do roteiro não mudou: v0.3 é a criação/evolução do personagem
