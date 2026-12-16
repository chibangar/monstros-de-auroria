// =====================================================================
//  Cena Batalha — combate por turnos completo
//  Suporta:
//    - batalha selvagem:  { tipo: "selvagem",  selvagem: {id, nivel} }
//    - batalha de treinador (ex.: Rita, fase 10):
//      { tipo: "treinador", treinador: { nome, equipa:[{id,nivel}], recompensa } }
//  Menus: Luta / Mochila / Monstros / Fugir. Golpes com tipo, PP e
//  eficacia; criticos com shake de ecra; XP e subida de nivel; fuga;
//  derrota -> acorda em casa curado.
// =====================================================================
"use strict";

class BatalhaScene extends Phaser.Scene {
  constructor() {
    super("Batalha");
  }

  init(dados) {
    this.dadosBatalha = dados || {};
  }

  create() {
    AUR.Audio.tocarMusica("batalha");
    this.cameras.main.fadeIn(300, 0, 0, 0);

    // --- Estado da equipa do jogador (referencias vivas no AUR.Estado) ---
    this.equipa = AUR.Estado.equipa;
    if (!this.equipa || !this.equipa.length) {
      this.scene.start("Mundo"); // nada para batalhar: volta ao mundo
      return;
    }
    this.ativoIdx = AUR.primeiroVivo(this.equipa);
    this.estado = "abertura";      // abertura | menu | resolucao | fim
    this.trocaObrigatoria = false; // troca forçada apos desmaio

    // --- Lado inimigo ---
    this.treinador = null;
    this.inimigoIdx = 0;
    if (this.dadosBatalha.tipo === "treinador" && this.dadosBatalha.treinador) {
      this.treinador = this.dadosBatalha.treinador;
      const primeiro = this.treinador.equipa[0];
      this.inimigoAtual = AUR.criarMonstro(primeiro.id, primeiro.nivel);
    } else if (this.dadosBatalha.selvagem) {
      this.inimigoAtual = AUR.criarMonstro(this.dadosBatalha.selvagem.id, this.dadosBatalha.selvagem.nivel);
    } else {
      this.scene.start("Mundo"); // dados invalidos: volta ao mundo
      return;
    }

    this.construirCenario();
    this._montarSprite("inimigo", this.inimigoAtual);
    this._montarSprite("jogador", this.equipa[this.ativoIdx]);
    this.painelInimigo = this._criarPainel(8, 8, false);
    this.painelJogador = this._criarPainel(296, 148, true);
    this._pintarPainel(this.painelInimigo, this.inimigoAtual);
    this._pintarPainel(this.painelJogador, this.equipa[this.ativoIdx]);

    // Caixa de mensagens (input gerido centralmente abaixo)
    this.caixa = new AUR.CaixaDialogo(this, { captura: false, batalha: true });
    this.menuAtual = null;
    this.menuTextos = [];

    this._ligarInput();
    this._abertura();
  }

  // -------------------------------------------------------------------
  // Cenario e combatentes
  // -------------------------------------------------------------------
  construirCenario() {
    // Fundo de batalha pixel-art conforme a zona (estrada => caminho)
    const bg = this.dadosBatalha.zona === "estrada" ? "battle_caminho" : "battle_campo";
    this.add.image(240, 135, bg);
    // Sombras elípticas sob os monstros (estilo Gen 4)
    this.add.image(330, 148, "plataforma").setScale(1.1).setDepth(2);
    this.add.image(105, 206, "plataforma").setScale(1.4).setDepth(2);
    // Cabecalho de treinador (canto superior direito, barra vermelha)
    if (this.treinador) {
      this.add.rectangle(386, 22, 172, 28, 0x101018, 0.92).setDepth(30);
      this.add.rectangle(307, 22, 5, 20, 0xc83028).setDepth(31);
      this.add.text(318, 18, this.treinador.nome.toUpperCase(),
        { fontFamily: '"PressStart2P", monospace', fontSize: "8px", color: "#f8f8f8" }).setDepth(31);
    }
  }

  // (Re)cria o sprite de um combatente com animacao de flutuacao suave.
  // O sprite anterior e destruido (evita tweens obsoletos apos trocas).
  _montarSprite(lado, monstro) {
    const anterior = lado === "jogador" ? this.spriteJogador : this.spriteInimigo;
    if (anterior) {
      this.tweens.killTweensOf(anterior);
      anterior.destroy();
    }
    const sufixo = lado === "jogador" ? "_back" : "_front";
    // Estilo Gen 4: inimigo menor em cima à direita; o nosso maior em baixo à esquerda
    const y = lado === "jogador" ? 166 : 110;
    const sp = this.add.sprite(lado === "jogador" ? 105 : 330, y, monstro.id + sufixo);
    sp.setScale(lado === "jogador" ? 2.5 : 2.25).setDepth(5);
    this.tweens.add({
      targets: sp, y: y - 4, duration: lado === "jogador" ? 1400 : 1200,
      yoyo: true, repeat: -1, ease: "Sine.inOut"
    });
    if (lado === "jogador") this.spriteJogador = sp; else this.spriteInimigo = sp;
  }

  // Painel de estado estilo Gen 4: caixa creme com rebordo escuro, etiqueta
  // "HP" vermelha, barra verde/amarela/vermelha e cauda triangular.
  // Painel do jogador (comNumeros): números ao lado da barra + barra de EXP azul.
  _criarPainel(x, y, comNumeros) {
    const estilo = { fontFamily: '"PressStart2P", monospace', fontSize: "8px" };
    const L = 176, A = comNumeros ? 58 : 44;
    const g = this.add.rectangle(x + L / 2, y + A / 2, L, A, 0xf8f0d8, 1)
      .setStrokeStyle(2, 0x383830).setScrollFactor(0).setDepth(20);
    // Cauda triangular no canto inferior (direita no inimigo, esquerda no jogador)
    const tx = comNumeros ? x + 12 : x + L - 26;
    this.add.triangle(tx - 1, y + A - 1, 0, 0, 16, 0, 8, 9, 0x383830)
      .setScrollFactor(0).setDepth(20);
    this.add.triangle(tx, y + A - 1, 0, 0, 14, 0, 7, 8, 0xf8f0d8)
      .setScrollFactor(0).setDepth(20);
    const nome = this.add.text(x + 8, y + 6, "", Object.assign({ color: "#303028" }, estilo))
      .setScrollFactor(0).setDepth(21);
    const nivel = this.add.text(x + L - 8, y + 6, "", Object.assign({ color: "#a03830" }, estilo))
      .setOrigin(1, 0).setScrollFactor(0).setDepth(21);
    const linhaY = y + (comNumeros ? 22 : 20);
    this.add.text(x + 8, linhaY, "HP", Object.assign({ color: "#b83830" }, estilo))
      .setScrollFactor(0).setDepth(21);
    const bx = x + 36, bw = comNumeros ? 88 : 118;
    const barraFundo = this.add.rectangle(bx, linhaY, bw, 8, 0x404038)
      .setOrigin(0, 0).setScrollFactor(0).setDepth(21);
    const barra = this.add.rectangle(bx, linhaY, bw, 8, 0x58c058)
      .setOrigin(0, 0).setScrollFactor(0).setDepth(22);
    const numeros = this.add.text(bx + bw + 8, linhaY, "", Object.assign({ color: "#303028" }, estilo))
      .setScrollFactor(0).setDepth(21).setVisible(comNumeros);
    let expFundo = null, expBarra = null;
    if (comNumeros) {
      expFundo = this.add.rectangle(x + 8, y + 40, L - 16, 5, 0x404038)
        .setOrigin(0, 0).setScrollFactor(0).setDepth(21);
      expBarra = this.add.rectangle(x + 8, y + 40, L - 16, 5, 0x4898e8)
        .setOrigin(0, 0).setScrollFactor(0).setDepth(22);
    }
    return { g, nome, nivel, barraFundo, barra, numeros, expFundo, expBarra, comNumeros };
  }

  _corBarra(r) {
    return r > 0.5 ? 0x58c058 : (r > 0.25 ? 0xf8d030 : 0xf85838);
  }

  _pintarPainel(p, m) {
    p.nome.setText(AUR.ESPECIES[m.id].nome);
    p.nivel.setText("N" + m.nivel);
    if (p.comNumeros) p.numeros.setText(m.hp + "/" + m.psMax);
    const r = Math.max(0, m.hp / m.psMax);
    p.barra.setScale(r, 1);
    p.barra.setFillStyle(this._corBarra(r), 1);
    if (p.expBarra) {
      const necessario = Math.max(1, AUR.xpParaProxNivel(m.nivel));
      p.expBarra.setScale(Math.min(1, m.xp / necessario), 1);
    }
  }

  _pintarNumeros(p, m) {
    if (p.comNumeros) p.numeros.setText(m.hp + "/" + m.psMax);
  }

  // Anima a barra de PS de um painel ate novoRatio (0..1)
  _animarBarra(p, novoRatio, aoTerminar) {
    const barra = p.barra;
    this.tweens.add({
      targets: barra, scaleX: Math.max(0, novoRatio), duration: 450, ease: "Quad.out",
      onUpdate: () => { barra.setFillStyle(this._corBarra(barra.scaleX), 1); },
      onComplete: () => { if (aoTerminar) aoTerminar(); }
    });
  }

  // -------------------------------------------------------------------
  // Abertura e fluxo de rondas
  // -------------------------------------------------------------------
  _abertura() {
    if (this.ativoIdx === -1) { this._derrota(); return; }
    if (this.treinador) {
      this._mostrar([
        { nome: this.treinador.nome, texto: "Ei! Estava à tua espera. Vamos batalhar!" },
        { texto: "Inicia-se uma batalha contra " + this.treinador.nome + "!" }
      ], () => {
        this._mostrar([
          { nome: this.treinador.nome, texto: "Vamos lá, " + AUR.ESPECIES[this.inimigoAtual.id].nome + "!" }
        ], () => this._comecarRonda());
      });
    } else {
      this._mostrar([
        { texto: "Um " + AUR.ESPECIES[this.inimigoAtual.id].nome + " selvagem apareceu!" }
      ], () => this._comecarRonda());
    }
  }

  _comecarRonda() {
    this.estado = "menu";
    this._pintarPainel(this.painelJogador, this.equipa[this.ativoIdx]);
    this._abrirMenu("principal");
  }

  // Mensagem via caixa de diálogo (esconde menus enquanto fala)
  _mostrar(falas, aoTerminar) {
    this._fecharMenu();
    this.caixa.mostrar(falas, aoTerminar);
  }

  // -------------------------------------------------------------------
  // Menus
  // -------------------------------------------------------------------
  _abrirMenu(tipo) {
    this._fecharMenu();
    if (this.estado === "fim") return;
    const estilo = { fontFamily: '"PressStart2P", monospace', fontSize: "8px" };
    let def = null;

    if (tipo === "principal") {
      def = {
        cols: 2,
        fundo: { x: 296, y: 208, w: 176, h: 60 },
        pos: [[306, 214], [390, 214], [306, 238], [390, 238]],
        itens: [
          { texto: "Luta", cor: "#f8f8f8", acao: () => this._escolherLuta() },
          { texto: "Mochila", cor: "#f8f8f8", acao: () => this._abrirMenu("mochila") },
          { texto: "Monstros", cor: "#f8f8f8", acao: () => this._abrirMenu("monstros", false) },
          { texto: "Fugir", cor: "#f8f8f8", acao: () => this._tentarFugir() }
        ]
      };
    } else if (tipo === "golpes") {
      const m = this.equipa[this.ativoIdx];
      def = {
        cols: 2,
        fundo: { x: 8, y: 208, w: 464, h: 60 },
        pos: [[18, 214], [252, 214], [18, 238], [252, 238]],
        itens: m.golpes.map((g, i) => {
          const golpe = AUR.GOLPES[g.chave];
          const corTipo = "#" + AUR.TIPOS[golpe.tipo].cor.toString(16).padStart(6, "0");
          const semPP = g.pp <= 0;
          return {
            texto: golpe.nome + " " + g.pp + "/" + g.ppMax,
            cor: semPP ? "#808080" : corTipo,
            desativado: semPP,
            acao: () => this._escolherGolpe(i)
          };
        })
      };
    } else if (tipo === "mochila") {
      const pocoes = AUR.Estado.mochila.pocoes || 0;
      const esferas = AUR.Estado.mochila.esferas || 0;
      def = {
        cols: 1,
        fundo: { x: 8, y: 208, w: 464, h: 60 },
        pos: [[18, 214], [18, 238]],
        itens: [
          {
            texto: "Poção x" + pocoes + " (cura 20 PS)",
            cor: pocoes > 0 ? "#f8f8f8" : "#808080",
            desativado: pocoes <= 0,
            acao: () => this._usarPocao()
          },
          { texto: "Esfera x" + esferas + " (captura: em breve)", cor: "#808080", desativado: true, acao: () => {} }
        ]
      };
    } else if (tipo === "monstros") {
      const forcado = !!this.trocaObrigatoria;
      const visiveis = this.equipa.slice(0, 4); // ate 4 linhas visiveis
      const n = visiveis.length;
      def = {
        cols: 1,
        fundo: { x: 8, y: 186, w: 288, h: Math.min(82, 16 + n * 20) },
        pos: visiveis.map((_, i) => [14, 192 + i * 20]),
        itens: visiveis.map((m, i) => ({
          texto: AUR.ESPECIES[m.id].nome + " N" + m.nivel + "  " + m.hp + "/" + m.psMax + (m.hp <= 0 ? " (desmaiado)" : ""),
          cor: m.hp <= 0 ? "#f85838" : (i === this.ativoIdx ? "#ffd75e" : "#f8f8f8"),
          desativado: m.hp <= 0 || i === this.ativoIdx,
          acao: () => this._trocarAtivo(i, forcado)
        }))
      };
    }

    if (!def) return;
    def.tipo = tipo;
    this.menuAtual = def;
    this.menuSel = 0;

    // Fundo do menu
    const f = def.fundo;
    const bg = this.add.rectangle(f.x + f.w / 2, f.y + f.h / 2, f.w, f.h, 0x202848, 0.97)
      .setStrokeStyle(2, 0xf8c830).setScrollFactor(0).setDepth(9400);
    this.menuTextos.push(bg);

    // Textos dos itens
    for (let i = 0; i < def.itens.length; i++) {
      const it = def.itens[i];
      const p = def.pos[i];
      const t = this.add.text(p[0], p[1], "", Object.assign({ color: it.cor || "#f8f8f8" }, estilo))
        .setScrollFactor(0).setDepth(9401);
      this.menuTextos.push(t);
      it.textObj = t;
    }
    this._pintarMenu();
  }

  _pintarMenu() {
    if (!this.menuAtual) return;
    for (let i = 0; i < this.menuAtual.itens.length; i++) {
      const it = this.menuAtual.itens[i];
      it.textObj.setText((i === this.menuSel ? "> " : "  ") + it.texto);
    }
  }

  _fecharMenu() {
    for (const o of this.menuTextos) o.destroy();
    this.menuTextos = [];
    this.menuAtual = null;
  }

  // Navegacao generica: eixo "v" (up/down, com wrap) ou "h" (esq/dir, na linha)
  _navegar(delta, eixo) {
    const menu = this.menuAtual;
    if (!menu || this.estado !== "menu") return;
    const n = menu.itens.length;
    const cols = menu.cols;
    let i = this.menuSel;
    if (eixo === "h") {
      i += delta;
      if (Math.floor(i / cols) !== Math.floor(this.menuSel / cols)) i = this.menuSel; // nao muda de linha
      if (i < 0 || i >= n) i = this.menuSel;
    } else {
      i += delta;
      if (i < 0) i += n;
      if (i >= n) i -= n;
    }
    if (i !== this.menuSel) {
      this.menuSel = i;
      AUR.Audio.sfx("blip");
      this._pintarMenu();
    }
  }

  // -------------------------------------------------------------------
  // Input central (Z/Enter/Space confirmam; X/Escape cancela)
  // -------------------------------------------------------------------
  _ligarInput() {
    const kb = this.input.keyboard;
    kb.on("keydown-Z", () => this._teclaConfirmar());
    kb.on("keydown-ENTER", () => this._teclaConfirmar());
    kb.on("keydown-SPACE", () => this._teclaConfirmar());
    kb.on("keydown-X", () => this._teclaCancelar());
    kb.on("keydown-ESCAPE", () => this._teclaCancelar());
    kb.on("keydown-UP", () => this._navegar(-1, "v"));
    kb.on("keydown-DOWN", () => this._navegar(1, "v"));
    kb.on("keydown-W", () => this._navegar(-1, "v"));
    kb.on("keydown-S", () => this._navegar(1, "v"));
    kb.on("keydown-LEFT", () => this._navegar(-1, "h"));
    kb.on("keydown-RIGHT", () => this._navegar(1, "h"));
    kb.on("keydown-A", () => this._navegar(-1, "h"));
    kb.on("keydown-D", () => this._navegar(1, "h"));
  }

  _teclaConfirmar() {
    if (this.caixa.ativo) { this.caixa.avancar(); return; }
    if (this.estado !== "menu" || !this.menuAtual) return;
    const it = this.menuAtual.itens[this.menuSel];
    if (it && !it.desativado) {
      AUR.Audio.sfx("select");
      it.acao();
    } else {
      AUR.Audio.sfx("cancel");
    }
  }

  _teclaCancelar() {
    if (this.caixa.ativo || this.estado !== "menu" || !this.menuAtual) return;
    if (this.trocaObrigatoria) return; // troca forçada nao se cancela
    if (this.menuAtual.tipo !== "principal") {
      AUR.Audio.sfx("cancel");
      this._abrirMenu("principal");
    }
  }

  // -------------------------------------------------------------------
  // Acoes do jogador
  // -------------------------------------------------------------------
  _escolherLuta() {
    const m = this.equipa[this.ativoIdx];
    let totalPP = 0;
    for (const g of m.golpes) totalPP += g.pp;
    if (totalPP <= 0) {
      this._mostrar([{ texto: "Sem PP! Usa objetos ou tenta fugir." }], () => this._abrirMenu("principal"));
      return;
    }
    this._abrirMenu("golpes");
  }

  _escolherGolpe(i) {
    const m = this.equipa[this.ativoIdx];
    const g = m.golpes[i];
    if (!g || g.pp <= 0) return;
    this._resolverRonda({ tipo: "golpe", indice: i });
  }

  _usarPocao() {
    if ((AUR.Estado.mochila.pocoes || 0) <= 0) return;
    this.estado = "resolucao";
    this._fecharMenu();
    AUR.Estado.mochila.pocoes--;
    AUR.guardar();
    const m = this.equipa[this.ativoIdx];
    const antes = m.hp;
    m.hp = Math.min(m.psMax, m.hp + 20);
    AUR.Audio.sfx("heal");
    this._mostrar([
      { texto: "Usaste uma Poção em " + AUR.ESPECIES[m.id].nome + "!" },
      { texto: "Recuperou " + (m.hp - antes) + " PS." }
    ], () => {
      this._animarBarra(this.painelJogador, m.hp / m.psMax, () => {
        this._pintarNumeros(this.painelJogador, m);
        // Usar objeto consome o turno: o inimigo ataca de graça
        this._executarAcao("inimigo", this._acaoInimigo(), () => {
          if (this.estado === "resolucao") this._comecarRonda();
        });
      });
    });
  }

  _trocarAtivo(i, forcado) {
    const m = this.equipa[i];
    if (!m || m.hp <= 0 || i === this.ativoIdx) return;
    this.trocaObrigatoria = false;
    this.ativoIdx = i;
    AUR.Audio.sfx("select");
    this._montarSprite("jogador", m);
    this._mostrar([{ texto: "Vamos lá, " + AUR.ESPECIES[m.id].nome + "!" }], () => {
      this._pintarPainel(this.painelJogador, m);
      if (forcado) {
        // Troca forçada apos desmaio: a ronda termina aqui
        this._comecarRonda();
      } else {
        // Troca voluntaria consome o turno: o inimigo ataca de graça
        this.estado = "resolucao";
        this._executarAcao("inimigo", this._acaoInimigo(), () => {
          if (this.estado === "resolucao") this._comecarRonda();
        });
      }
    });
  }

  _tentarFugir() {
    if (this.treinador) {
      this._mostrar([{ texto: "Não podes fugir de uma batalha de treinador!" }], () => this._abrirMenu("principal"));
      return;
    }
    this.estado = "resolucao";
    this._fecharMenu();
    const pm = this.equipa[this.ativoIdx];
    const chance = pm.vel >= this.inimigoAtual.vel ? 0.9 : 0.55;
    if (Math.random() < chance) {
      this._mostrar([{ texto: "Escapaste em segurança!" }], () => {
        this.estado = "fim";
        AUR.guardar();
        this.cameras.main.fadeOut(400, 0, 0, 0);
        this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start("Mundo"));
      });
    } else {
      this._mostrar([{ texto: "Não conseguiste fugir!" }], () => {
        this._executarAcao("inimigo", this._acaoInimigo(), () => {
          if (this.estado === "resolucao") this._comecarRonda();
        });
      });
    }
  }

  // -------------------------------------------------------------------
  // Resolucao da ronda (ordem pela velocidade; empates vao ao jogador)
  // -------------------------------------------------------------------
  _resolverRonda(acao) {
    this.estado = "resolucao";
    this._fecharMenu();
    const pm = this.equipa[this.ativoIdx];
    const im = this.inimigoAtual;
    const acaoInimigo = this._acaoInimigo();
    const jogadorPrimeiro = pm.vel >= im.vel;

    const depoisDoInimigo = () => {
      if (this.estado === "resolucao") this._comecarRonda();
    };
    const depoisDoJogador = () => {
      if (this.estado !== "resolucao") return; // desmaio/vitoria ja assumiram
      this._executarAcao("inimigo", acaoInimigo, depoisDoInimigo);
    };

    if (jogadorPrimeiro) {
      this._executarAcao("jogador", acao, depoisDoJogador);
    } else {
      this._executarAcao("inimigo", acaoInimigo, () => {
        if (this.estado !== "resolucao") return;
        this._executarAcao("jogador", acao, () => {
          if (this.estado === "resolucao") this._comecarRonda();
        });
      });
    }
  }

  // IA simples do inimigo: golpe aleatorio com PP disponivel
  _acaoInimigo() {
    const m = this.inimigoAtual;
    const disponiveis = [];
    for (let i = 0; i < m.golpes.length; i++) if (m.golpes[i].pp > 0) disponiveis.push(i);
    if (!disponiveis.length) return { tipo: "passar" };
    return { tipo: "golpe", indice: disponiveis[Math.floor(Math.random() * disponiveis.length)] };
  }

  // Executa uma acao de um dos lados ("jogador"|"inimigo") e chama
  // aoTerminar quando ela se resolve sem alterar o fluxo da batalha.
  _executarAcao(lado, acao, aoTerminar) {
    if (this.estado !== "resolucao") return;
    if (acao.tipo === "passar") {
      const m = lado === "jogador" ? this.equipa[this.ativoIdx] : this.inimigoAtual;
      this._mostrar([{ texto: AUR.ESPECIES[m.id].nome + " está exausto e não consegue mover-se!" }], aoTerminar);
      return;
    }
    const monAtq = lado === "jogador" ? this.equipa[this.ativoIdx] : this.inimigoAtual;
    const monDef = lado === "jogador" ? this.inimigoAtual : this.equipa[this.ativoIdx];
    const g = monAtq.golpes[acao.indice];
    if (!g || g.pp <= 0) {
      this._mostrar([{ texto: AUR.ESPECIES[monAtq.id].nome + " está exausto!" }], aoTerminar);
      return;
    }
    this._executarGolpe(monAtq, monDef, g, lado, aoTerminar);
  }

  // -------------------------------------------------------------------
  // Execução de um golpe (animacao, dano, mensagens, desmaio)
  // -------------------------------------------------------------------
  _executarGolpe(atqMon, defMon, gInst, ladoAtq, aoTerminar) {
    const golpe = AUR.GOLPES[gInst.chave];
    gInst.pp--; // consome PP (de ambos os lados)

    const spriteAtq = ladoAtq === "jogador" ? this.spriteJogador : this.spriteInimigo;
    const spriteDef = ladoAtq === "jogador" ? this.spriteInimigo : this.spriteJogador;
    const painelDef = ladoAtq === "jogador" ? this.painelInimigo : this.painelJogador;
    const nomeAtq = AUR.ESPECIES[atqMon.id].nome;

    // Avancada do atacante (tween vai-e-volta)
    const x0 = spriteAtq.x;
    const dirX = ladoAtq === "jogador" ? 16 : -16;
    this.tweens.add({
      targets: spriteAtq, x: x0 + dirX, duration: 110, yoyo: true,
      onComplete: () => {
        // Calculo do dano: base classica + aleatoriedade + critico + eficacia
        const espDef = AUR.ESPECIES[defMon.id];
        const eff = AUR.eficacia(golpe.tipo, espDef.tipo);
        const critico = Math.random() < 0.0625; // ~1/16
        const base = Math.floor(((2 * atqMon.nivel / 5 + 2) * golpe.potencia * atqMon.atq / Math.max(1, defMon.def)) / 50);
        let dano = Math.floor(base * (0.85 + Math.random() * 0.15));
        if (critico) dano *= 2;
        dano = Math.floor(dano * eff);
        dano = Math.max(1, Math.min(dano, defMon.hp)); // nao excede o PS restantes
        defMon.hp = Math.max(0, defMon.hp - dano);

        // SFX de impacto (+ shake de ecra nos criticos)
        AUR.Audio.sfx(critico ? "hit_crit" : "hit");
        if (critico) this.cameras.main.shake(220, 0.018);

        this._mostrar([{ texto: nomeAtq + " usou " + golpe.nome + "!" }], () => {
          this._animarBarra(painelDef, defMon.hp / defMon.psMax, () => {
            this._pintarNumeros(painelDef, defMon);
            const extras = [];
            if (critico) extras.push({ texto: "Golpe crítico!" });
            if (eff > 1) extras.push({ texto: "É supereficaz!" });
            else if (eff < 1) extras.push({ texto: "Não é muito eficaz..." });
            if (extras.length) {
              this._mostrar(extras, depoisDoGolpe);
            } else {
              depoisDoGolpe();
            }
          });
        });

        const depoisDoGolpe = () => {
          if (defMon.hp <= 0) {
            // Desmaio: animacao de queda e tratamento consoante o lado
            this._desmaio(spriteDef, () => {
              if (ladoAtq === "jogador") {
                this._inimigoDesmaiou(aoTerminar);
              } else {
                this._jogadorDesmaiou(aoTerminar);
              }
            });
          } else {
            aoTerminar();
          }
        };
      }
    });
  }

  _desmaio(sprite, aoTerminar) {
    AUR.Audio.sfx("faint");
    this.tweens.add({
      targets: sprite, alpha: 0, y: sprite.y + 16, duration: 500, ease: "Quad.in",
      onComplete: aoTerminar
    });
  }

  // -------------------------------------------------------------------
  // Fim de combate: vitoria / desmaio do jogador / derrota
  // -------------------------------------------------------------------
  _inimigoDesmaiou(aoTerminar) {
    const m = this.inimigoAtual;
    const temMais = this.treinador && this.inimigoIdx + 1 < this.treinador.equipa.length;

    if (temMais) {
      // Treinador envia o seguinte monstro; a ronda continua
      this._mostrar([{ texto: AUR.ESPECIES[m.id].nome + " desmaiou!" }], () => {
        this.inimigoIdx++;
        const seg = this.treinador.equipa[this.inimigoIdx];
        this.inimigoAtual = AUR.criarMonstro(seg.id, seg.nivel);
        this._montarSprite("inimigo", this.inimigoAtual);
        this._pintarPainel(this.painelInimigo, this.inimigoAtual);
        this._mostrar([
          { nome: this.treinador.nome, texto: "Vamos lá, " + AUR.ESPECIES[this.inimigoAtual.id].nome + "!" }
        ], aoTerminar);
      });
      return;
    }

    // Vitoria (selvagem ou ultimo monstro do treinador)
    const ativo = this.equipa[this.ativoIdx];
    const xp = AUR.xpGanho(m.id, m.nivel);
    AUR.Audio.sfx("victory");

    if (this.treinador) {
      AUR.Estado.moedas += this.treinador.recompensa || 0;
      this._mostrar([
        { texto: AUR.ESPECIES[m.id].nome + " desmaiou!" },
        { texto: "Derrotaste " + this.treinador.nome + "!" },
        { texto: "Recebeste " + (this.treinador.recompensa || 0) + " moedas!" }
      ], () => this._aplicarXP(ativo, xp, () => this._voltarMundo()));
    } else {
      this._mostrar([
        { texto: AUR.ESPECIES[m.id].nome + " desmaiou!" },
        { texto: "Vitória!" }
      ], () => this._aplicarXP(ativo, xp, () => this._voltarMundo()));
    }
  }

  _jogadorDesmaiou(aoTerminar) {
    if (AUR.primeiroVivo(this.equipa) === -1) {
      this._derrota(); // sem equipa: fim
      return;
    }
    // Troca obrigatoria: so o menu de Monstros e permitido
    this.trocaObrigatoria = true;
    this.estado = "menu";
    this._abrirMenu("monstros");
  }

  // Aplica XP ao monstro ativo; mostra ganho e eventuais subidas de nivel
  _aplicarXP(m, xp, aoTerminar) {
    m.xp += xp;
    const falas = [{ texto: AUR.ESPECIES[m.id].nome + " ganhou " + xp + " XP!" }];
    while (m.xp >= AUR.xpParaProxNivel(m.nivel)) {
      m.xp -= AUR.xpParaProxNivel(m.nivel);
      m.nivel++;
      const novo = AUR.statsPara(m.id, m.nivel);
      m.hp += novo.ps - m.psMax;           // os PS crescem com o stat
      m.hp = Math.min(m.hp, novo.ps);
      m.psMax = novo.ps;
      m.atq = novo.atq; m.def = novo.def; m.vel = novo.vel;
      falas.push({ texto: AUR.ESPECIES[m.id].nome + " subiu para o nível " + m.nivel + "!" });
    }
    if (falas.length > 1) AUR.Audio.sfx("levelup");
    this._pintarPainel(this.painelJogador, m);
    this._mostrar(falas, aoTerminar);
  }

  _voltarMundo() {
    this.estado = "fim";
    AUR.guardar();
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start("Mundo"));
  }

  // Derrota: acorda em casa (Vila Corala), equipa curada e progresso guardado
  _derrota() {
    this.estado = "fim";
    this._fecharMenu();
    this._mostrar([
      { texto: "Todos os teus monstros desmaiaram..." },
      { texto: "Acordas em casa, em Vila Corala, totalmente recuperado." }
    ], () => {
      AUR.curarEquipa();
      AUR.Estado.jogador.mapa = "vila";
      AUR.Estado.jogador.x = 8;   // em frente à porta de casa
      AUR.Estado.jogador.y = 15;
      AUR.Estado.jogador.dir = "down";
      AUR.guardar();
      this.cameras.main.fadeOut(500, 0, 0, 0);
      this.cameras.main.once("camerafadeoutcomplete", () => this.scene.start("Mundo"));
    });
  }
}
