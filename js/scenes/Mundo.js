// =====================================================================
//  Cena Mundo — overworld partilhado por todos os mapas (vila, estrada,
//  futuros interiores). Movimento em grelha (tile-based) sem motor de
//  fisica: o jogador ocupa um tile e move-se 1 tile de cada vez, com a
//  colisao a consultar a flag "solid" do tile de destino.
//  Inclui: camara com lerp, agua animada, ciclo dia/noite, luzes de
//  janelas, particulas de ambiente e transições de mapa (saidas).
// =====================================================================
"use strict";

class MundoScene extends Phaser.Scene {
  constructor() {
    super("Mundo");
  }

  init(dados) {
    // Mapa a carregar: dado explicito, senao o guardado no estado
    this.chaveMapa = (dados && dados.mapa) || AUR.Estado.jogador.mapa || "vila";
  }

  create() {
    const mapaDef = AUR.MAPAS[this.chaveMapa];
    if (!mapaDef) {
      console.error("[AUR] Mapa desconhecido:", this.chaveMapa);
      return;
    }
    this.mapaDef = mapaDef;

    // Metadados do tileset (indices e solidez) lidos do tiles.json em cache
    const tilesjson = this.cache.json.get("tilesjson");
    const porNome = AUR.indicesPorNome(tilesjson);
    const solidosPorNome = AUR.solidosPorNome(tilesjson);
    const CAR = AUR.CARACTERES;

    // Normaliza as linhas (preenche eventuais curtas com relva)
    const linhas = AUR.normalizarLinhas(mapaDef.linhas);
    const altura = linhas.length;
    const largura = linhas[0].length;
    this.larguraTiles = largura;
    this.alturaTiles = altura;

    // Constroi a grelha de colisao e renderiza o chao como sprites de tile.
    // Usamos sprites (frames nomeados "tile_<idx>" criados no Boot) em vez de
    // tilemap: abordagem robusta e suficiente para mapas pequenos; o Phaser
    // descarta o que fica fora da camara. Os sprites de agua ficam guardados
    // para a animacao.
    const aguaSprites = [];
    const janelas = [];
    const solido = [];
    for (let y = 0; y < altura; y++) {
      solido[y] = [];
      for (let x = 0; x < largura; x++) {
        const nome = CAR[linhas[y][x]] || "grass_a";
        solido[y][x] = !!solidosPorNome[nome];
        const idx = (porNome[nome] !== undefined) ? porNome[nome] : 0;
        const sp = this.add.sprite(x * 16, y * 16, "tiles", "tile_" + idx);
        sp.setOrigin(0, 0);
        sp.setDepth(0);
        if (nome === "water_0") aguaSprites.push(sp);
        if (nome === "window") janelas.push({ x: x, y: y });
      }
    }
    this.solido = solido;

    // Limites da camara ao tamanho do mapa
    this.cameras.main.setBounds(0, 0, largura * 16, altura * 16);

    // Jogador + camara com lerp suave
    this.criarJogador();
    this.cameras.main.startFollow(this.jogador, true, 0.12, 0.12);
    this.cameras.main.fadeIn(300, 0, 0, 0);

    // Efeitos HD-2D basicos
    AUR.FX.animarAgua(this, aguaSprites);
    this.ciclo = AUR.FX.criarCiclo(this);
    this.luzes = AUR.FX.criarLuzes(this, janelas);
    this.particulas = AUR.FX.particulasAmbiente(this);

    // HUD simples (nome do mapa + moedas)
    this.criarHUD();

    // Input: setas + WASD para mover, Shift para correr
    this.teclas = this.input.keyboard.addKeys("UP,DOWN,LEFT,RIGHT,W,A,S,D,SHIFT");
    this.aMover = false;
    this.bloqueado = false;

    // Musica do mapa
    if (mapaDef.musica) AUR.Audio.tocarMusica(mapaDef.musica);
  }

  // -------------------------------------------------------------------
  // Jogador
  // -------------------------------------------------------------------
  criarJogador() {
    const j = AUR.Estado.jogador;
    let x = j.x, y = j.y;
    // Validacao: se a posicao guardada e' invalida (fora do mapa / solida /
    // de outro mapa), procura o tile livre mais proximo do spawn do mapa.
    if (!this.dentro(x, y) || this.solido[y][x] || j.mapa !== this.chaveMapa) {
      const sp = this.procurarLivres(this.mapaDef.spawn.x, this.mapaDef.spawn.y);
      x = sp.x; y = sp.y;
      AUR.Estado.jogador.x = x;
      AUR.Estado.jogador.y = y;
      AUR.Estado.jogador.mapa = this.chaveMapa;
    }
    this.tx = x;
    this.ty = y;
    this.jogador = this.add.sprite(x * 16, y * 16, "hero");
    this.jogador.setOrigin(0, 0);
    this.jogador.setDepth(10);
    this.dir = j.dir || "down";
    this.aplicarDir();
  }

  // Procura o tile nao solido mais proximo de (cx,cy) (largura primeiro).
  // Rede de seguranca: garante um spawn jogavel mesmo se a posicao guardada
  // ou o spawn do mapa cair por cima de um obstaculo.
  procurarLivres(cx, cy) {
    if (this.dentro(cx, cy) && !this.solido[cy][cx]) return { x: cx, y: cy };
    const vistos = {};
    const chave = (x, y) => x + "," + y;
    vistos[chave(cx, cy)] = true;
    const fila = [[cx, cy]];
    while (fila.length) {
      const atual = fila.shift();
      const x = atual[0], y = atual[1];
      const vizinhos = [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]];
      for (const v of vizinhos) {
        const nx = v[0], ny = v[1];
        if (!this.dentro(nx, ny) || vistos[chave(nx, ny)]) continue;
        vistos[chave(nx, ny)] = true;
        if (!this.solido[ny][nx]) return { x: nx, y: ny };
        fila.push([nx, ny]);
      }
    }
    return { x: cx, y: cy }; // caso extremo: devolve a posicao original
  }

  aplicarDir() {
    const linha = AUR.HeroInfo.linhasDir[this.dir];
    // Frame idle = "hero_<linha>_<col idle>"
    this.jogador.setFrame("hero_" + linha + "_" + AUR.HeroInfo.cols.idle);
  }

  dentro(x, y) {
    return x >= 0 && y >= 0 && x < this.larguraTiles && y < this.alturaTiles;
  }

  // -------------------------------------------------------------------
  // Movimento em grelha
  // -------------------------------------------------------------------
  tentarMover(dx, dy) {
    const nx = this.tx + dx;
    const ny = this.ty + dy;
    if (!this.dentro(nx, ny) || this.solido[ny][nx]) {
      // Empurra contra obstaculo: mantem a direcao em idle
      this.jogador.anims.stop();
      this.aplicarDir();
      return;
    }
    this.aMover = true;
    this.jogador.anims.stop();
    this.jogador.play("andar_" + this.dir);
    const correr = this.teclas.SHIFT.isDown;
    const dur = correr ? 120 : 190;
    this.tweens.add({
      targets: this.jogador,
      x: nx * 16,
      y: ny * 16,
      duration: dur,
      onComplete: () => {
        this.tx = nx;
        this.ty = ny;
        this.jogador.anims.stop();
        this.aplicarDir();
        this.aMover = false;
        this.aoPasso();
      }
    });
  }

  // Chamado apos cada passo concluido (posicao guardada + saidas de mapa)
  aoPasso() {
    AUR.Estado.jogador.x = this.tx;
    AUR.Estado.jogador.y = this.ty;
    AUR.Estado.jogador.dir = this.dir;

    const saidas = this.mapaDef.saidas || [];
    for (const s of saidas) {
      if (s.x === this.tx && s.y === this.ty) {
        this.transitar(s);
        return;
      }
    }
  }

  transitar(s) {
    this.bloqueado = true;
    AUR.Estado.jogador.mapa = s.destino;
    AUR.Estado.jogador.x = s.spawnX;
    AUR.Estado.jogador.y = s.spawnY;
    AUR.Estado.jogador.dir = s.dir || "up";
    AUR.guardar(); // autosave na transição de mapa
    this.cameras.main.fadeOut(250, 0, 0, 0);
    this.cameras.main.once("camerafadeoutcomplete", () => {
      this.scene.restart({ mapa: s.destino });
    });
  }

  // -------------------------------------------------------------------
  // HUD
  // -------------------------------------------------------------------
  criarHUD() {
    this.hud = this.add.text(4, 4, "", {
      fontFamily: '"PressStart2P", monospace',
      fontSize: "8px",
      color: "#ffffff"
    }).setScrollFactor(0).setDepth(10000);
    this.atualizarHUD();
  }

  atualizarHUD() {
    this.hud.setText(this.mapaDef.nome + "   " + AUR.Estado.moedas + " moedas");
  }

  // -------------------------------------------------------------------
  // Loop principal
  // -------------------------------------------------------------------
  update(time, delta) {
    if (this.bloqueado) return;

    // Movimento (só quando não está em animação de passo)
    if (!this.aMover) {
      let dx = 0, dy = 0, dir = null;
      if (this.teclas.LEFT.isDown || this.teclas.A.isDown) { dx = -1; dy = 0; dir = "left"; }
      else if (this.teclas.RIGHT.isDown || this.teclas.D.isDown) { dx = 1; dy = 0; dir = "right"; }
      else if (this.teclas.UP.isDown || this.teclas.W.isDown) { dx = 0; dy = -1; dir = "up"; }
      else if (this.teclas.DOWN.isDown || this.teclas.S.isDown) { dx = 0; dy = 1; dir = "down"; }
      if (dir) {
        this.dir = dir;
        this.aplicarDir();
        this.tentarMover(dx, dy);
      }
    }

    // Relógio dia/noite (~4 minutos por ciclo = 240000 ms)
    AUR.Estado.hora = (AUR.Estado.hora + delta / 240000) % 1;
    this.ciclo.atualizar(AUR.Estado.hora);

    // Luzes das janelas acendem só à noite
    const noite = this.ciclo.eNoite(AUR.Estado.hora);
    for (const l of this.luzes) l.setVisible(noite);
  }
}