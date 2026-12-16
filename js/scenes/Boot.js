// =====================================================================
//  Cena Boot — carrega TODOS os assets e gera as texturas proceduralmente
//  (brilho/glow e particula). Depois cria as animacoes do heroi e arranca
//  o ecrã de titulo. Nada e regenerado por frame: as texturas geradas sao
//  criadas uma unica vez aqui.
// =====================================================================
"use strict";

class BootScene extends Phaser.Scene {
  constructor() {
    super("Boot");
  }

  preload() {
    // ---- Tileset e metadados (indices e flags "solid") ----
    this.load.image("tiles", "assets/tiles.png");
    this.load.json("tilesjson", "assets/tiles.json");

    // ---- Heroi (sheet 3 colunas x 4 linhas, frames 16x16) ----
    this.load.image("hero", "assets/hero.png");
    this.load.json("herojson", "assets/hero.json");

    // ---- NPCs (1 folha 48x64 por personagem, empilhadas em npcs.png) ----
    this.load.image("npcs", "assets/npcs.png");
    this.load.json("npcsjson", "assets/npcs.json");

    // ---- Monstros: manifest + sprites frente/verso das 12 especies ----
    this.load.json("manifesto", "assets/monsters/manifest.json");
    for (const id of AUR.IDS_Especies) {
      this.load.image(id + "_front", "assets/monsters/" + id + "_front.png");
      this.load.image(id + "_back", "assets/monsters/" + id + "_back.png");
    }

    // ---- Fundos de batalha (pixel-art, uma cena por ambiente) ----
    this.load.image("battle_campo", "assets/battle/campo.png");
    this.load.image("battle_caminho", "assets/battle/caminho.png");

    // ---- Objetos ----
    this.load.image("orb", "assets/orb.png");
    this.load.image("potion", "assets/potion.png");

    // ---- Efeitos sonoros e musicas ----
    for (const k of AUR.SFX) {
      this.load.audio(k, "assets/sfx/" + k + ".wav");
    }
    for (const k of AUR.MUSICAS) {
      this.load.audio(k, "assets/music/" + k + ".wav");
    }
  }

  create() {
    // Texturas proceduralmente geradas (uma unica vez)
    AUR.FX.gerarTexturas(this);

    // Frames do heroi: a sheet tem 3 colunas x 4 linhas de 16x16. Como e'
    // carregada como imagem simples (1 frame), criamos frames explicitos
    // nomeados "hero_<linha>_<col>" para as animacoes e o idle.
    const texHero = this.textures.get("hero");
    if (texHero && texHero.frameTotal === 1) {
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < 3; c++) {
          texHero.add("hero_" + r + "_" + c, 0, c * 16, r * 16, 16, 16);
        }
      }
    }

    // Animacoes de caminhada do heroi (walk1 -> walk2 em ciclo).
    // Linhas = direcao (down=0, up=1, left=2, right=3); colunas = frame
    // (idle=0, walk1=1, walk2=2).
    const cols = { idle: 0, walk1: 1, walk2: 2 };
    const linhasDir = { down: 0, up: 1, left: 2, right: 3 };
    for (const dir in linhasDir) {
      const linha = linhasDir[dir];
      this.anims.create({
        key: "andar_" + dir,
        frames: [
          { key: "hero", frame: "hero_" + linha + "_" + cols.walk1 },
          { key: "hero", frame: "hero_" + linha + "_" + cols.walk2 }
        ],
        frameRate: 6,
        repeat: -1
      });
    }
    // Guardo metadados globais para as cenas usarem (evita reparse)
    AUR.HeroInfo = { linhasDir: linhasDir, cols: cols };

    // Frames dos NPCs: npcs.png empilha uma folha 48x64 por personagem
    // (mesma grelha 4 linhas x 3 colunas do heroi). Frames "npc_<id>_<r>_<c>".
    const npcMeta = this.cache.json.get("npcsjson");
    const texNpcs = this.textures.get("npcs");
    if (npcMeta && texNpcs && texNpcs.frameTotal === 1) {
      const npcRows = npcMeta.rows || { down: 0, up: 1, left: 2, right: 3 };
      const npcCols = npcMeta.cols || { idle: 0, walk1: 1, walk2: 2 };
      npcMeta.ids.forEach((id, i) => {
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 3; c++) {
            texNpcs.add("npc_" + id + "_" + r + "_" + c, 0, c * 16, i * 64 + r * 16, 16, 16);
          }
        }
      });
      AUR.NpcInfo = { ids: npcMeta.ids, rows: npcRows, cols: npcCols };
    }

    // Frames do tileset (8 colunas por linha). Usados como sprites
    // individuais: agua animada do Titulo e dos mapas (cena Mundo).
    const texTiles = this.textures.get("tiles");
    if (texTiles && texTiles.frameTotal === 1) {
      for (let i = 0; i < 24; i++) {
        const col = i % 8, row = Math.floor(i / 8);
        texTiles.add("tile_" + i, 0, col * 16, row * 16, 16, 16);
      }
    }

    // Liga o gestor de audio ao manager desta cena (audio.js usa depois)
    AUR.Audio.registrar(this.sound);

    this.scene.start("Titulo");
  }
}