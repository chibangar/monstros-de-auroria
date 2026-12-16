// =====================================================================
//  Cena Intro — dialogos de abertura + escolha do monstro inicial
//  Corre no "Nova Jornada" (Titulo). No fim, o monstro escolhido entra
//  na equipa (nivel 5) e o jogo segue para o Mundo. Se a gravacao ja
//  tiver a intro vista, o Titulo salta esta cena directamente.
// =====================================================================
"use strict";

class IntroScene extends Phaser.Scene {
  constructor() {
    super("Intro");
  }

  create() {
    this.cameras.main.fadeIn(400, 0, 0, 0);
    AUR.Audio.tocarMusica("vila");

    this.fase = "dialogo";      // dialogo | escolha | confirmar
    this.bloqueadoUI = false;   // evita que o mesmo Z dispare duas acoes
    this.iniciais = ["fagulha", "aquari", "folhito"];
    this.sel = 0;

    // Cenario simples: parede + chao escuros (ar de laboratorio)
    this.add.rectangle(240, 85, 480, 170, 0x2a3a5e);
    this.add.rectangle(240, 225, 480, 90, 0x1a2438);
    // Glow atras da Professora
    this.add.image(240, 116, "brilho").setBlendMode(Phaser.BlendModes.ADD).setScale(3).setAlpha(0.22);
    // Professora Avena (sprite do heroi com tinta, escala 2)
    const prof = this.add.sprite(240, 118, "hero", "hero_0_0");
    prof.setScale(2);
    prof.setTint(0xe8e8f0);
    this.professora = prof;

    // Caixa de dialogo (input gerido centralmente abaixo)
    this.caixa = new AUR.CaixaDialogo(this, { captura: false });

    this._ligarInput();
    this._falarAbertura();
  }

  _falarAbertura() {
    this._falar([
      { texto: "Região de Auroria — onde humanos e monstros vivem lado a lado." },
      { texto: "Toda a jornada começa com um primeiro passo... e um primeiro parceiro." },
      { nome: "Professora Avena", texto: "Ah, acordaste! Sou a Professora Avena, investigadora da região." },
      { nome: "Professora Avena", texto: "Três monstros jovens esperam por ti. Escolhe com o coração!" },
      { nome: "Professora Avena", texto: "Fagulha, do tipo Fogo; Aquari, do tipo Água; ou Folhito, do tipo Planta." }
    ], () => this._mostrarEscolha());
  }

  // Envelope de dialogo: bloqueia input curto apos terminar (evita que o
  // mesmo Z que fecha o dialogo dispare imediatamente a escolha).
  _falar(falas, depois) {
    this.bloqueadoUI = true;
    this.caixa.mostrar(falas, () => {
      this.time.delayedCall(160, () => {
        this.bloqueadoUI = false;
        if (depois) depois();
      });
    });
  }

  // -------------------------------------------------------------------
  // Escolha do inicial
  // -------------------------------------------------------------------
  _mostrarEscolha() {
    this.fase = "escolha";
    const estilo = { fontFamily: '"PressStart2P", monospace' };
    this.grupoEscolha = [];
    this.spritesEscolha = [];
    this.nomesEscolha = [];

    const titulo = this.add.text(240, 58, "Escolhe o teu primeiro monstro!", Object.assign({ fontSize: "8px", color: "#ffd75e" }, estilo)).setOrigin(0.5);
    this.grupoEscolha.push(titulo);

    for (let i = 0; i < 3; i++) {
      const x = 120 + i * 120;
      const id = this.iniciais[i];
      const esp = AUR.ESPECIES[id];
      const tipo = AUR.TIPOS[esp.tipo];
      const corTipo = "#" + tipo.cor.toString(16).padStart(6, "0");
      // Plataforma + sprite (frente, 32x32 -> escala 2) + nome + tipo
      const pf = this.add.image(x, 168, "plataforma").setScale(1.1);
      const sp = this.add.sprite(x, 140, id + "_front").setScale(2);
      const nome = this.add.text(x, 186, esp.nome, Object.assign({ fontSize: "7px", color: "#ffffff" }, estilo)).setOrigin(0.5);
      const tt = this.add.text(x, 200, tipo.nome, Object.assign({ fontSize: "7px", color: corTipo }, estilo)).setOrigin(0.5);
      this.grupoEscolha.push(pf, sp, nome, tt);
      this.spritesEscolha.push(sp);
      this.nomesEscolha.push(nome);
    }

    const dica = this.add.text(240, 240, "Setas escolhem  ·  Z confirma", Object.assign({ fontSize: "7px", color: "#dddddd" }, estilo)).setOrigin(0.5);
    this.grupoEscolha.push(dica);
    this._destacarEscolha();
  }

  _destacarEscolha() {
    for (let i = 0; i < 3; i++) {
      const sel = i === this.sel;
      this.spritesEscolha[i].setScale(sel ? 2.3 : 2);
      this.spritesEscolha[i].setAlpha(sel ? 1 : 0.6);
      this.nomesEscolha[i].setColor(sel ? "#ffd75e" : "#ffffff");
    }
  }

  _ligarInput() {
    const kb = this.input.keyboard;
    kb.on("keydown-LEFT", () => this._moverEscolha(-1));
    kb.on("keydown-RIGHT", () => this._moverEscolha(1));
    kb.on("keydown-A", () => this._moverEscolha(-1));
    kb.on("keydown-D", () => this._moverEscolha(1));
    kb.on("keydown-Z", () => this._confirmar());
    kb.on("keydown-ENTER", () => this._confirmar());
    kb.on("keydown-SPACE", () => this._confirmar());
  }

  _moverEscolha(dir) {
    if (this.fase !== "escolha" || this.bloqueadoUI) return;
    this.sel = (this.sel + dir + 3) % 3;
    AUR.Audio.sfx("blip");
    this._destacarEscolha();
  }

  _confirmar() {
    if (this.caixa.ativo) { this.caixa.avancar(); return; }
    if (this.bloqueadoUI) return;
    if (this.fase !== "escolha") return;
    this.fase = "confirmar";
    const id = this.iniciais[this.sel];
    const esp = AUR.ESPECIES[id];
    AUR.Audio.sfx("select");
    this._falar([
      { nome: "Professora Avena", texto: esp.nome + "! Uma escolha excelente." },
      { nome: "Professora Avena", texto: "Cuidem bem um do outro. A jornada começa agora!" }
    ], () => this._terminar(id));
  }

  _terminar(id) {
    // O monstro escolhido entra na equipa (nivel 5) e guarda-se o progresso
    AUR.Estado.equipa.push(AUR.criarMonstro(id, 5));
    AUR.Estado.flags.inicial = id;
    AUR.Estado.flags.introVista = true;
    AUR.guardar();
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once("camerafadeoutcomplete", () => {
      this.scene.start("Mundo");
    });
  }
}
