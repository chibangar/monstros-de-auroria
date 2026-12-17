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
    const erva = [];
    this.frutaisSprites = {}; // sprites das arvores de fruta (chave "mapa:x,y")
    for (let y = 0; y < altura; y++) {
      solido[y] = [];
      erva[y] = [];
      for (let x = 0; x < largura; x++) {
        const nome = CAR[linhas[y][x]] || "grass_a";
        solido[y][x] = !!solidosPorNome[nome];
        erva[y][x] = (nome === "tallgrass"); // relva alta: encontros selvagens
        // Arvores de fruta: desenham-se vazias se foram colhidas recentemente
        let nomeDraw = nome;
        if (nome === "frutal" && !this._frutoPronto(x, y)) nomeDraw = "frutal_vazio";
        const idx = (porNome[nomeDraw] !== undefined) ? porNome[nomeDraw] : 0;
        const sp = this.add.sprite(x * 16, y * 16, "tiles", "tile_" + idx);
        sp.setOrigin(0, 0);
        sp.setDepth(0);
        if (nome === "frutal") this.frutaisSprites[this.chaveMapa + ":" + x + "," + y] = sp;
        if (nome === "water_0") aguaSprites.push(sp);
        if (nome === "window") janelas.push({ x: x, y: y });
      }
    }
    this.solido = solido;
    this.erva = erva;

    // NPCs (fase 4): o tile de cada NPC torna-se solido
    this._construirNPCs();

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
    this.bloqueadoUI = false; // durante dialogos/curto apos eles
    this.naLoja = false;      // painel da loja aberto

    // Caixa de dialogo (interacoes, NPCs, placas)
    this.caixa = new AUR.CaixaDialogo(this);

    // Z / Enter / Space: interagir com o tile da frente
    this.input.keyboard.on("keydown-Z", () => this.interagir());
    this.input.keyboard.on("keydown-ENTER", () => this.interagir());
    this.input.keyboard.on("keydown-SPACE", () => this.interagir());

    // Controlos da loja (so ativos com a loja aberta)
    this.input.keyboard.on("keydown-Z", () => { if (this.naLoja) this._comprarLoja(); });
    this.input.keyboard.on("keydown-X", () => { if (this.naLoja) this._fecharLoja(); });
    this.input.keyboard.on("keydown-ESCAPE", () => { if (this.naLoja) this._fecharLoja(); });
    this.input.keyboard.on("keydown-UP", () => { if (this.naLoja) this._moverLoja(-1); });
    this.input.keyboard.on("keydown-DOWN", () => { if (this.naLoja) this._moverLoja(1); });
    this.input.keyboard.on("keydown-W", () => { if (this.naLoja) this._moverLoja(-1); });
    this.input.keyboard.on("keydown-S", () => { if (this.naLoja) this._moverLoja(1); });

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

    // Encontros selvagens na relva alta (~10% por passo, fase 6)
    if (this.erva[this.ty][this.tx]) {
      const zona = AUR.ENCONTROS[this.chaveMapa];
      if (zona && zona.taxa > 0 && Math.random() < zona.taxa) {
        const encontro = AUR.sortearEncontro(this.chaveMapa);
        if (encontro) {
          this._iniciarEncontro(encontro);
          return;
        }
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
  // NPCs (fase 4): sprites proprios de npcs.png (campo "sprite"); sem
  // sprite definido, usa a sheet do heroi com tinta (fallback).
  // O tile de cada NPC torna-se solido; falar = interagir de frente.
  // -------------------------------------------------------------------
  _construirNPCs() {
    const lista = this.mapaDef.npcs || [];
    for (const n of lista) {
      if (!this.dentro(n.x, n.y)) continue;
      this.solido[n.y][n.x] = true; // NPC bloqueia a passagem
      let sp;
      if (n.sprite && AUR.NpcInfo && AUR.NpcInfo.rows[n.dir] !== undefined) {
        // sprite proprio: folha do personagem na sheet npcs.png
        const linhaNpc = AUR.NpcInfo.rows[n.dir];
        sp = this.add.sprite(n.x * 16, n.y * 16, "npcs", "npc_" + n.sprite + "_" + linhaNpc + "_0");
      } else {
        // fallback: sheet do heroi com tinta
        const linha = (AUR.HeroInfo && AUR.HeroInfo.linhasDir[n.dir]) || 0;
        sp = this.add.sprite(n.x * 16, n.y * 16, "hero", "hero_" + linha + "_0");
        if (n.cor !== undefined) sp.setTint(n.cor);
      }
      sp.setOrigin(0, 0);
      sp.setDepth(9);
      // Nome por cima da cabeca (camada do mundo, por baixo da UI)
      this.add.text(n.x * 16 + 8, n.y * 16 - 3, n.nome, {
        fontFamily: '"PressStart2P", monospace',
        fontSize: "6px",
        color: "#ffffff",
        stroke: "#000000",
        strokeThickness: 2
      }).setOrigin(0.5, 1).setDepth(100);
    }
  }

  // -------------------------------------------------------------------
  // Interacao (Z/Enter/Space): verifica o tile da frente
  // -------------------------------------------------------------------
  interagir() {
    if (this.bloqueado || this.bloqueadoUI || this.aMover || this.naLoja) return;
    if (this.caixa.ativo) return;
    const d = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[this.dir] || [0, -1];
    const fx = this.tx + d[0];
    const fy = this.ty + d[1];

    // 1) Ha um NPC da frente?
    const npcs = this.mapaDef.npcs || [];
    for (const n of npcs) {
      if (n.x === fx && n.y === fy) {
        const falas = n.falas.map((t, i) => ({ nome: i === 0 ? n.nome : "", texto: t }));
        this._falar(falas, null);
        return;
      }
    }

    // 2) Ha um ponto de interacao da frente? (porta, placa)
    const intcs = this.mapaDef.interacoes || [];
    for (const it of intcs) {
      if (it.x !== fx || it.y !== fy) continue;
      switch (it.tipo) {
        case "cura":
          this._falar([
            { nome: "Enfermeira Amélia", texto: "Bem-vindo ao Centro de Cura de Corala!" },
            { nome: "Enfermeira Amélia", texto: "Vou tratar dos teus monstros... Pronto!" },
            { texto: "A tua equipa está com plena energia!" }
          ], () => {
            AUR.curarEquipa();
            AUR.guardar();
            AUR.Audio.sfx("heal");
            this._toast("Equipa curada!");
          });
          break;
        case "casa":
          this._falar([
            { texto: "Bem-vindo a casa! Cheira a café fresquinho..." },
            { texto: "Descansa um pouco... (equipa curada e progresso guardado)" }
          ], () => {
            AUR.curarEquipa();
            AUR.guardar();
            AUR.Audio.sfx("heal");
            this._toast("Progresso guardado!");
          });
          break;
        case "loja":
          this._abrirLoja();
          break;
        case "casa2":
          this._falar([{ texto: "Está fechada. Ouvem-se tarareos abafados lá dentro." }], null);
          break;
        case "placa":
          this._falar([{ texto: it.texto || "..." }], null);
          break;
        case "frutal":
          this._colherFruta(it.x, it.y);
          break;
      }
      return;
    }
  }

  // Envelope de dialogo: bloqueia o input durante a conversa e um curto
  // periodo apos ela (evita que o mesmo Z dispare duas acoes).
  _falar(falas, depois) {
    this.bloqueadoUI = true;
    this.caixa.mostrar(falas, () => {
      this.time.delayedCall(160, () => {
        this.bloqueadoUI = false;
        if (depois) depois();
      });
    });
  }

  // Mensagem curta flutuante ao centro do ecran
  _toast(msg) {
    const t = this.add.text(240, 120, msg, {
      fontFamily: '"PressStart2P", monospace',
      fontSize: "8px",
      color: "#ffffff",
      backgroundColor: "#101830",
      padding: { x: 6, y: 4 }
    }).setOrigin(0.5).setScrollFactor(0).setDepth(9700);
    this.tweens.add({
      targets: t, alpha: 0, y: 108, duration: 1200, delay: 600,
      onComplete: () => t.destroy()
    });
  }

  // -------------------------------------------------------------------
  // Loja simples (pocoes e esferas) — fase 4
  // -------------------------------------------------------------------
  _abrirLoja() {
    this.naLoja = true;
    this.selLoja = 0;
    const estilo = { fontFamily: '"PressStart2P", monospace' };
    this.lojaGrupo = [];
    const add = (x, y, txt, tam, cor) => {
      const t = this.add.text(x, y, txt, Object.assign({ fontSize: tam + "px", color: cor }, estilo))
        .setScrollFactor(0).setDepth(9601);
      this.lojaGrupo.push(t);
      return t;
    };
    // Painel de fundo
    const fundo = this.add.rectangle(240, 130, 336, 176, 0x101830, 0.96)
      .setStrokeStyle(2, 0xf8f8f8).setScrollFactor(0).setDepth(9600);
    this.lojaGrupo.push(fundo);
    add(240, 54, "LOJA DE CORALA", 10, "#ffd75e").setOrigin(0.5);
    this.lojaMoedas = add(240, 74, "", 8, "#ffffff").setOrigin(0.5);
    this.lojaItens = [];
    for (let i = 0; i < AUR.LOJA.length; i++) {
      this.lojaItens.push(add(96, 100 + i * 24, "", 8, "#ffffff"));
    }
    this.lojaDesc = add(240, 152, "", 7, "#aaaaaa").setOrigin(0.5);
    add(240, 180, "Z compra  ·  X fecha", 7, "#dddddd").setOrigin(0.5);
    this._atualizarLoja();
  }

  _atualizarLoja() {
    this.lojaMoedas.setText("Moedas: " + AUR.Estado.moedas);
    for (let i = 0; i < AUR.LOJA.length; i++) {
      const item = AUR.LOJA[i];
      const qtd = AUR.Estado.mochila[item.id] || 0;
      const sel = i === this.selLoja;
      this.lojaItens[i].setColor(sel ? "#ffd75e" : "#ffffff");
      this.lojaItens[i].setText((sel ? "> " : "  ") + item.nome + " - " + item.preco + " moedas (" + qtd + ")");
    }
    const item = AUR.LOJA[this.selLoja];
    this.lojaDesc.setText(item.desc || "");
  }

  _moverLoja(dir) {
    if (!this.naLoja) return;
    this.selLoja = (this.selLoja + dir + AUR.LOJA.length) % AUR.LOJA.length;
    AUR.Audio.sfx("blip");
    this._atualizarLoja();
  }

  _comprarLoja() {
    if (!this.naLoja) return;
    const item = AUR.LOJA[this.selLoja];
    if (AUR.Estado.moedas < item.preco) {
      AUR.Audio.sfx("cancel");
      this._toast("Moedas insuficientes!");
      return;
    }
    AUR.Estado.moedas -= item.preco;
    AUR.Estado.mochila[item.id] = (AUR.Estado.mochila[item.id] || 0) + 1;
    AUR.guardar();
    AUR.Audio.sfx("select");
    this.atualizarHUD();
    this._atualizarLoja();
  }

  _fecharLoja() {
    if (!this.naLoja) return;
    this.naLoja = false;
    AUR.Audio.sfx("cancel");
    for (const o of this.lojaGrupo) o.destroy();
    this.lojaGrupo = null;
  }

  // -------------------------------------------------------------------
  // Encontro selvagem: flash branco + SFX + fade para a cena Batalha
  // -------------------------------------------------------------------
  _iniciarEncontro(encontro) {
    this.bloqueado = true;
    AUR.Audio.sfx("encounter");
    this.cameras.main.flash(220, 255, 255, 255);
    this.time.delayedCall(240, () => {
      this.cameras.main.fadeOut(350, 0, 0, 0);
      this.cameras.main.once("camerafadeoutcomplete", () => {
        this.scene.start("Batalha", { tipo: "selvagem", selvagem: encontro, zona: this.chaveMapa });
      });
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
    const frutas = (AUR.Estado.mochila && AUR.Estado.mochila.frutas) || 0;
    this.hud.setText(this.mapaDef.nome + "   " + AUR.Estado.moedas + " moedas   Frutas: " + frutas);
  }

  // -------------------------------------------------------------------
  // Frutas (colheita): interacao "frutal" — Z colhe a fruta doce da
  // arvore; ela fica vazia e rebenta de novo ao fim de FRUTA_REGEN_MS
  // (horario de cada colheita guardado em Estado.flags.frutais).
  // -------------------------------------------------------------------
  chaveFrutal(x, y) {
    return this.chaveMapa + ":" + x + "," + y;
  }

  _frutoPronto(x, y) {
    const ts = (AUR.Estado.flags.frutais || {})[this.chaveFrutal(x, y)];
    return !ts || (Date.now() - ts) >= AUR.FRUTA_REGEN_MS;
  }

  _colherFruta(x, y) {
    const chave = this.chaveFrutal(x, y);
    const agora = Date.now();
    const ts = (AUR.Estado.flags.frutais || {})[chave];
    if (ts && (agora - ts) < AUR.FRUTA_REGEN_MS) {
      const faltam = Math.ceil((AUR.FRUTA_REGEN_MS - (agora - ts)) / 1000);
      AUR.Audio.sfx("cancel");
      this._toast("A arvore ainda nao esta madura... volta em " + faltam + "s");
      return;
    }
    AUR.Estado.flags.frutais = AUR.Estado.flags.frutais || {};
    AUR.Estado.flags.frutais[chave] = agora;
    AUR.Estado.mochila.frutas = (AUR.Estado.mochila.frutas || 0) + 1;
    AUR.guardar();
    AUR.Audio.sfx("select");
    // A arvore fica visualmente vazia, com um "pop" ao colher
    const sp = this.frutaisSprites[chave];
    if (sp) {
      const porNome = AUR.indicesPorNome(this.cache.json.get("tilesjson"));
      const iv = porNome["frutal_vazio"];
      if (iv !== undefined) sp.setFrame("tile_" + iv);
      this.tweens.add({ targets: sp, scale: { from: 1.25, to: 1 }, duration: 220, ease: "Back.out" });
    }
    this._toast("Apanhaste 1 " + AUR.FRUTA_NOME + "! (" + AUR.Estado.mochila.frutas + " na mochila)");
    this.atualizarHUD();
  }

  // -------------------------------------------------------------------
  // Loop principal
  // -------------------------------------------------------------------
  update(time, delta) {
    if (this.bloqueado || this.bloqueadoUI || this.naLoja) return;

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