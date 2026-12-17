// =====================================================================
//  Monstros de Auroria — guarda/carregamento via localStorage
//  Mantem AUR.Estado (estado atual do jogo) e funcoes de persistencia.
//  Tolerante a falhas (modo privado, quota, etc.): nunca rebenta.
// =====================================================================
"use strict";

(function () {
  const CHAVE = "monstros_de_auroria_v1";

  // Estado por omissao (novo jogo). Posicao inicial = spawn de Vila Corala.
  function padrao() {
    const sp = (window.AUR && AUR.MAPAS && AUR.MAPAS.vila && AUR.MAPAS.vila.spawn) || { x: 15, y: 18 };
    return {
      versao: 1,
      jogador: { mapa: "vila", x: sp.x, y: sp.y, dir: "down" },
      equipa: [],                                   // [{id, nivel, xp, hp, psMax, atq, def, vel, golpes:[{pp,ppMax}]}]
      mochila: { pocoes: 3, esferas: 5, frutas: 0 },
      moedas: 500,
      flags: { inicial: null, ritaDerrotada: false, introVista: false, frutais: {} },
      opcoes: { volMusica: 0.7, volSfx: 0.8 },
      hora: 0.30                                    // 0..1 do ciclo dia/noite
    };
  }

  AUR.padraoEstado = padrao;
  AUR.Estado = padrao();

  AUR.temGravacao = function () {
    try { return !!window.localStorage.getItem(CHAVE); } catch (e) { return false; }
  };

  AUR.guardar = function () {
    try { window.localStorage.setItem(CHAVE, JSON.stringify(AUR.Estado)); } catch (e) { /* ignora */ }
  };

  AUR.carregar = function () {
    try {
      const bruto = window.localStorage.getItem(CHAVE);
      if (!bruto) return false;
      const dados = JSON.parse(bruto);
      const base = padrao();
      // Fusao defensiva: campos em falta voltam ao default
      AUR.Estado = Object.assign(base, dados);
      AUR.Estado.jogador = Object.assign(base.jogador, dados.jogador || {});
      AUR.Estado.mochila = Object.assign(base.mochila, dados.mochila || {});
      AUR.Estado.opcoes = Object.assign(base.opcoes, dados.opcoes || {});
      AUR.Estado.flags = Object.assign(base.flags, dados.flags || {});
      if (!Array.isArray(AUR.Estado.equipa)) AUR.Estado.equipa = [];
      return true;
    } catch (e) {
      return false;
    }
  };

  AUR.novoJogo = function () {
    AUR.Estado = padrao();
    AUR.guardar();
  };
})();