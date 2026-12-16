// =====================================================================
//  Monstros de Auroria — caixa de dialogo reutilizavel
//  Usada no Mundo (interacoes/NPCs), na Intro (abertura) e na Batalha
//  (mensagens de combate). Suporta multiplas linhas, efeito de
//  mecanografia (typewriter) e avanço com Z/Enter/Space.
//
//  Uso:  const caixa = new AUR.CaixaDialogo(cena);            // captura input
//        const caixa = new AUR.CaixaDialogo(cena, { captura: false });
//        caixa.mostrar([{nome, texto}, ...], aoTerminar);
// =====================================================================
"use strict";

(function () {

  function CaixaDialogo(scene, opts) {
    this.scene = scene;
    this.captura = !opts || opts.captura !== false; // gerir input proprio?
    this.batalha = !!(opts && opts.batalha);         // estilo caixa de batalha (Gen 4)
    this.ativo = false;       // true enquanto o dialogo está visível
    this.escrevendo = false;  // mecanografia em curso
    this.falas = [];          // [{nome, texto}]
    this.indice = 0;          // linha atual
    this.aoTerminar = null;   // callback quando todas as linhas terminam
    this._textoCompleto = ""; // texto integral da linha atual
    this._mostrado = 0;       // caracteres já revelados
    this._timer = null;       // timer da mecanografia
    this._criar();
    if (this.captura) this._ligarInput();
  }

  CaixaDialogo.prototype._criar = function () {
    const s = this.scene;
    const estilo = { fontFamily: '"PressStart2P", monospace', fontSize: "8px" };
    if (this.batalha) {
      // Faixa larga em baixo do ecra: azul-escuro com borda dourada (estilo Gen 4)
      this.fundo = s.add.rectangle(240, 240, 480, 60, 0x202848, 0.97)
        .setStrokeStyle(2, 0xf8c830).setScrollFactor(0).setDepth(9500).setVisible(false);
      this.nome = s.add.text(12, 213, "", Object.assign({ color: "#ffd75e" }, estilo))
        .setScrollFactor(0).setDepth(9501).setVisible(false);
      this.texto = s.add.text(12, 225, "", Object.assign({ color: "#f8f8f8", wordWrap: { width: 452 }, lineSpacing: 4 }, estilo))
        .setScrollFactor(0).setDepth(9501).setVisible(false);
      // Seta de "continua": triangulo vermelho no canto inferior direito
      this.seta = s.add.triangle(456, 251, 0, 0, 13, 0, 6, 8, 0xe04840)
        .setScrollFactor(0).setDepth(9501).setVisible(false);
    } else {
      // Fundo escuro com rebordo claro (estilo classico do mundo)
      this.fundo = s.add.rectangle(240, 224, 464, 76, 0x101830, 0.95)
        .setStrokeStyle(2, 0xf8f8f8).setScrollFactor(0).setDepth(9500).setVisible(false);
      this.nome = s.add.text(16, 194, "", Object.assign({ color: "#ffd75e" }, estilo))
        .setScrollFactor(0).setDepth(9501).setVisible(false);
      this.texto = s.add.text(16, 210, "", Object.assign({ color: "#f8f8f8", wordWrap: { width: 448 }, lineSpacing: 5 }, estilo))
        .setScrollFactor(0).setDepth(9501).setVisible(false);
      // Seta piscante a indicar "continua" ("v" porque a fonte pixel não tem triângulos)
      this.seta = s.add.text(452, 244, "v", Object.assign({ color: "#ffd75e" }, estilo))
        .setScrollFactor(0).setDepth(9501).setVisible(false);
    }
    s.tweens.add({ targets: this.seta, alpha: 0.2, duration: 400, yoyo: true, repeat: -1 });
  };

  CaixaDialogo.prototype._ligarInput = function () {
    const self = this;
    const avancar = function () { self.avancar(); };
    this.scene.input.keyboard.on("keydown-Z", avancar);
    this.scene.input.keyboard.on("keydown-ENTER", avancar);
    this.scene.input.keyboard.on("keydown-SPACE", avancar);
  };

  // Mostra uma sequência de falas: [{nome, texto}, ...] (strings simples
  // também são aceites). aoTerminar é chamado quando todas terminam.
  CaixaDialogo.prototype.mostrar = function (falas, aoTerminar) {
    const norm = (falas || []).map(function (f) {
      return typeof f === "string" ? { texto: f } : f;
    });
    if (!norm.length) { if (aoTerminar) aoTerminar(); return; }
    this.falas = norm;
    this.indice = 0;
    this.aoTerminar = aoTerminar || null;
    this.ativo = true;
    this.fundo.setVisible(true);
    this.nome.setVisible(true);
    this.texto.setVisible(true);
    this.seta.setVisible(true);
    this._carregarLinha();
  };

  CaixaDialogo.prototype._carregarLinha = function () {
    const f = this.falas[this.indice];
    this.nome.setText(f.nome || "");
    this._textoCompleto = f.texto || "";
    this._mostrado = 0;
    this.texto.setText("");
    this.seta.setVisible(false);
    this.escrevendo = true;
    const self = this;
    if (this._timer) this._timer.remove();
    // Mecanografia: revela ~2 caracteres por tick
    this._timer = this.scene.time.addEvent({
      delay: 16, loop: true,
      callback: function () {
        self._mostrado += 2;
        if (self._mostrado >= self._textoCompleto.length) {
          self._mostrado = self._textoCompleto.length;
          self.texto.setText(self._textoCompleto);
          self.escrevendo = false;
          self.seta.setVisible(true);
          if (self._timer) { self._timer.remove(); self._timer = null; }
        } else {
          self.texto.setText(self._textoCompleto.substring(0, self._mostrado));
        }
      }
    });
  };

  // Avança: completa a linha atual ou passa à seguinte / termina.
  CaixaDialogo.prototype.avancar = function () {
    if (!this.ativo) return;
    if (this.escrevendo) {
      // Salta a animação: mostra o texto integral já
      if (this._timer) { this._timer.remove(); this._timer = null; }
      this._mostrado = this._textoCompleto.length;
      this.texto.setText(this._textoCompleto);
      this.escrevendo = false;
      this.seta.setVisible(true);
      return;
    }
    if (this.indice + 1 < this.falas.length) {
      this.indice++;
      this._carregarLinha();
      return;
    }
    // Fim do diálogo
    this.esconder();
    const cb = this.aoTerminar;
    this.aoTerminar = null;
    if (cb) cb();
  };

  CaixaDialogo.prototype.esconder = function () {
    this.ativo = false;
    this.escrevendo = false;
    if (this._timer) { this._timer.remove(); this._timer = null; }
    this.fundo.setVisible(false);
    this.nome.setVisible(false);
    this.texto.setVisible(false);
    this.seta.setVisible(false);
  };

  AUR.CaixaDialogo = CaixaDialogo;
})();
