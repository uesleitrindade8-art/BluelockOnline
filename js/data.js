// PROJECT EGOIST — data.js (v0.1 MOTOR)
// Dados puros do jogo: atributos, arquétipos, Armas e ações.
// Sem tela, sem rede, sem aleatoriedade. O motor (engine.js) só lê daqui.
(function (global) {
  'use strict';

  var ATRIBUTOS = ['chute', 'drible', 'velocidade', 'visao', 'fisico', 'instinto'];
  var NOMES_ATRIBUTOS = {
    chute: 'Chute', drible: 'Drible', velocidade: 'Velocidade',
    visao: 'Visão', fisico: 'Físico', instinto: 'Instinto'
  };

  // Distribuição-base de cada arquétipo (30 pontos) + bônus/fraqueza do plano.
  var ARQUETIPOS = {
    finalizador: {
      nome: 'Finalizador', bonus: 'chute', fraqueza: 'drible',
      base: { chute: 7, drible: 3, velocidade: 5, visao: 5, fisico: 5, instinto: 5 },
      descricao: 'Poucos toques, decide na área.'
    },
    driblador: {
      nome: 'Driblador', bonus: 'drible', fraqueza: 'fisico',
      base: { chute: 5, drible: 7, velocidade: 5, visao: 5, fisico: 3, instinto: 5 },
      descricao: 'Ganha o 1x1 no corpo a corpo.'
    },
    velocista: {
      nome: 'Velocista', bonus: 'velocidade', fraqueza: 'chute',
      base: { chute: 3, drible: 5, velocidade: 7, visao: 5, fisico: 5, instinto: 5 },
      descricao: 'Arranca por trás da marcação.'
    },
    visionario: {
      nome: 'Visionário', bonus: 'visao', fraqueza: 'velocidade',
      base: { chute: 5, drible: 5, velocidade: 3, visao: 7, fisico: 5, instinto: 5 },
      descricao: 'Lê o jogo e devora por antecipação.'
    },
    forca: {
      nome: 'Força Bruta', bonus: 'fisico', fraqueza: 'visao',
      base: { chute: 5, drible: 5, velocidade: 5, visao: 3, fisico: 7, instinto: 5 },
      descricao: 'Protege, gira e bate de força.'
    }
  };

  var ARMAS = {
    chute_direto: { nome: 'Chute Direto', descricao: 'Chutar do Terço Final conta como uma zona mais perto.' },
    elastico:     { nome: 'Drible Elástico', descricao: 'Driblar inverte a desvantagem contra Contenção.' },
    arranque:     { nome: 'Arranque', descricao: 'Arrancar avança 2 zonas também em sucesso parcial (se não houver Pressão).' },
    metavisao:    { nome: 'Metavisão', descricao: 'Devorar rende 2 Peças e revela a tendência do adversário.' },
    dominio:      { nome: 'Domínio Absurdo', descricao: 'Primeira ação após recuperar a posse não custa Fôlego.' },
    corpo_aco:    { nome: 'Corpo de Aço', descricao: 'Proteger nunca perde a bola e restaura mais Fôlego.' }
  };

  // Famílias do confronto (pedra-papel-tesoura):
  // agressao vence contencao · contencao vence construcao · construcao vence pressao · pressao vence agressao
  var ACOES_COM_BOLA = {
    conduzir: { nome: 'Conduzir', familia: 'construcao', atributo: 'drible',     custo: 5,  avanco: 1 },
    driblar:  { nome: 'Driblar',  familia: 'agressao',   atributo: 'drible',     custo: 12, avanco: 1 },
    fintar:   { nome: 'Fintar',   familia: 'construcao', atributo: 'instinto',   custo: 10, avanco: 1 },
    proteger: { nome: 'Proteger', familia: 'construcao', atributo: 'fisico',     custo: 4,  avanco: 0 },
    chutar:   { nome: 'Chutar',   familia: 'finalizacao',atributo: 'chute',      custo: 15, avanco: 0 },
    arrancar: { nome: 'Arrancar', familia: 'agressao',   atributo: 'velocidade', custo: 16, avanco: 2 },
    recuar:   { nome: 'Recuar',   familia: 'construcao', atributo: 'visao',      custo: 0,  avanco: -1 },
    provocar: { nome: 'Provocar', familia: 'especial',   atributo: 'instinto',   custo: 3,  avanco: 0 }
  };

  var ACOES_SEM_BOLA = {
    pressionar:     { nome: 'Pressionar',      familia: 'pressao',   atributo: 'fisico' },
    cercar:         { nome: 'Cercar',          familia: 'contencao', atributo: 'instinto' },
    antecipar:      { nome: 'Antecipar',       familia: 'leitura',   atributo: 'visao' },
    roubar:         { nome: 'Roubar',          familia: 'pressao',   atributo: 'instinto' },
    bloquear:       { nome: 'Bloquear Chute',  familia: 'reacao',    atributo: 'fisico' },
    recuar_marcacao:{ nome: 'Recuar Marcação', familia: 'contencao', atributo: 'velocidade' },
    posicionar:     { nome: 'Posicionar',      familia: 'construcao',atributo: 'visao' },
    provocar:       { nome: 'Provocar',        familia: 'especial',  atributo: 'instinto' }
  };

  var CUSTO_SEM_BOLA = {
    pressionar: 12, cercar: 6, antecipar: 8, roubar: 14,
    bloquear: 8, recuar_marcacao: 0, posicionar: 4, provocar: 3
  };

  var ZONAS = ['Defesa', 'Meio', 'Terço Final', 'Área'];
  var GOLS_PARA_VENCER = 3;
  var MAX_TURNOS = 200;

  var DATA = {
    VERSAO_MOTOR: 1,
    ATRIBUTOS: ATRIBUTOS, NOMES_ATRIBUTOS: NOMES_ATRIBUTOS,
    ARQUETIPOS: ARQUETIPOS, ARMAS: ARMAS,
    ACOES_COM_BOLA: ACOES_COM_BOLA, ACOES_SEM_BOLA: ACOES_SEM_BOLA,
    CUSTO_SEM_BOLA: CUSTO_SEM_BOLA, ZONAS: ZONAS,
    GOLS_PARA_VENCER: GOLS_PARA_VENCER, MAX_TURNOS: MAX_TURNOS
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = DATA;
  global.EGOIST_DATA = DATA;
})(typeof window !== 'undefined' ? window : globalThis);
