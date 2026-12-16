// =====================================================================
//  Cena Titulo — ecrã de titulo de "Monstros de Auroria"
//  Fundo animado basico (ceu, sol com glow, colinas, faixa de agua
//  animada, particulas) + menu Nova Jornada / Continuar.
// =====================================================================
"use strict";

class TituloScene extends Phaser.Scene {
  constructor() {
    super("Titulo");
  }

  create() {
    this.cameras.main.fadeIn(400, 0, 0, 0);
    AUR.Audio.tocarMusica("vila");
    this.construirFundo();
    this.construirMenu();
    this.conectarControlos();
  }

  construirFundo() {
    // Ceú (retangulo simples de cor)
    this.add.rectangle(240, 65, 480, 130, 0x87ceeb);
    // Sol com glow aditivo
    this.add.image(400, 42, "brilho").setBlendMode(Phaser.BlendModes.ADD).setScale(2.2).setAlpha(0.9);
    // Colinas
    this.add.rectangle(110, 150, 320, 90, 0x569438);
    this.add.rectangle(390, 158, 280, 80, 0x74b448);
    // Chão de relva
    this.add.rectangle(240, 215, 480, 110, 0x74b448);

    // Faixa de agua animada na base (troca water_0 <-> water_1 a cada 400 ms)
    this.aguaSprites = [];
    for (let i = 0; i < 30; i++) {
      const sp = this.add.sprite(i * 16, 254, "tiles", "tile_4"); // water_0
      this.aguaSprites.push(sp);
    }
    this.frameAgua = 0;
    this.time.addEvent({
      delay: 400,
      loop: true,
      callback: () => {
        this.frameAgua = 1 - this.frameAgua;
        const frame = this.frameAgua ? "tile_5" : "tile_4"; // water_1 : water_0
        for (const sp of this.aguaSprites) sp.setFrame(frame);
      }
    });

    // Partículas de ambiente
    AUR.FX.particulasAmbiente(this);
  }

  construirMenu() {
    const fonte = { fontFamily: '"PressStart2P", monospace' };

    // Titulo do jogo
    this.add.text(240, 66, "MONSTROS", Object.assign({ fontSize: "22px", color: "#ffd75e" }, fonte)).setOrigin(0.5);
    this.add.text(240, 96, "DE AURORIA", Object.assign({ fontSize: "22px", color: "#ffd75e" }, fonte)).setOrigin(0.5);

    // Opcoes do menu
    this.opcoes = ["Nova Jornada"];
    if (AUR.temGravacao()) this.opcoes.push("Continuar");
    this.selecionado = 0;
    this.itensMenu = [];
    const startY = 158;
    for (let i = 0; i < this.opcoes.length; i++) {
      const t = this.add.text(240, startY + i * 26, "", Object.assign({ fontSize: "10px", color: "#ffffff" }, fonte)).setOrigin(0.5);
      this.itensMenu.push(t);
    }
    this.atualizarDestaque();

    // Dica de controlos
    this.add.text(240, 236, "Z / Enter confirma  ·  Setas navegam", Object.assign({ fontSize: "7px", color: "#dddddd" }, fonte)).setOrigin(0.5);
  }

  conectarControlos() {
    const kb = this.input.keyboard;
    kb.on("keydown-UP", () => this.moverMenu(-1));
    kb.on("keydown-W", () => this.moverMenu(-1));
    kb.on("keydown-DOWN", () => this.moverMenu(1));
    kb.on("keydown-S", () => this.moverMenu(1));
    kb.on("keydown-Z", () => this.confirmar());
    kb.on("keydown-ENTER", () => this.confirmar());
    kb.on("keydown-SPACE", () => this.confirmar());
  }

  moverMenu(dir) {
    this.selecionado = (this.selecionado + dir + this.opcoes.length) % this.opcoes.length;
    AUR.Audio.sfx("blip");
    this.atualizarDestaque();
  }

  atualizarDestaque() {
    for (let i = 0; i < this.itensMenu.length; i++) {
      const ativo = (i === this.selecionado);
      this.itensMenu[i].setColor(ativo ? "#ffd75e" : "#ffffff");
      this.itensMenu[i].setText((ativo ? "> " : "   ") + this.opcoes[i]);
    }
  }

  confirmar() {
    const escolha = this.opcoes[this.selecionado];
    AUR.Audio.sfx("select");
    let destino = "Mundo";
    if (escolha === "Continuar") {
      AUR.carregar();
      // Sem intro vista (ou sem equipa): passa primeiro pela Intro
      if (!AUR.Estado.flags.introVista || !AUR.Estado.equipa.length) destino = "Intro";
    } else {
      AUR.novoJogo();
      destino = "Intro"; // Nova Jornada: abertura + escolha do inicial
    }
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once("camerafadeoutcomplete", () => {
      this.scene.start(destino);
    });
  }
}