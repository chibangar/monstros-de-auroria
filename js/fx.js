// =====================================================================
//  Monstros de Auroria — efeitos HD-2D (base)
//  Texturas geradas uma unica vez (brilho/glow + particulas), agua
//  animada, luzes de janelas à noite, ciclo dia/noite e particulas
//  de ambiente. Nada e recriado por frame.
// =====================================================================
"use strict";

(function () {
  AUR.FX = {

    // -----------------------------------------------------------------
    // Texturas proceduralmente geradas (chamado no Boot.create)
    // -----------------------------------------------------------------
    gerarTexturas: function (scene) {
      // Glow radial (janelas/luzes à noite, sol do titulo)
      if (!scene.textures.exists("brilho")) {
        const tex = scene.textures.createCanvas("brilho", 32, 32);
        const ctx = tex.getContext();
        const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        g.addColorStop(0.0, "rgba(255,240,180,0.95)");
        g.addColorStop(0.5, "rgba(255,215,120,0.35)");
        g.addColorStop(1.0, "rgba(255,200,80,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 32, 32);
        tex.refresh();
      }
      // Particula generica (quadradinho branco 2x2)
      if (!scene.textures.exists("particula")) {
        const tex = scene.textures.createCanvas("particula", 2, 2);
        const ctx = tex.getContext();
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, 2, 2);
        tex.refresh();
      }
      // Particula de folha (verde 2x2)
      if (!scene.textures.exists("particula_folha")) {
        const tex = scene.textures.createCanvas("particula_folha", 2, 2);
        const ctx = tex.getContext();
        ctx.fillStyle = "#8fce6a";
        ctx.fillRect(0, 0, 2, 2);
        tex.refresh();
      }
      // Plataforma elíptica suave (chão dos monstros na cena de Batalha)
      if (!scene.textures.exists("plataforma")) {
        const tex = scene.textures.createCanvas("plataforma", 96, 24);
        const ctx = tex.getContext();
        ctx.fillStyle = "rgba(0,0,0,0.20)";
        ctx.beginPath();
        ctx.ellipse(48, 12, 46, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        tex.refresh();
      }
    },

    // -----------------------------------------------------------------
    // Agua animada: troca o frame dos sprites de agua (water_0 <-> water_1)
    // a cada ~400 ms. Recebe a lista de sprites recolhida na construcao
    // do mapa. Frames nomeados: tile_4 = water_0, tile_5 = water_1.
    // -----------------------------------------------------------------
    animarAgua: function (scene, aguaSprites) {
      if (!aguaSprites || !aguaSprites.length) return;
      let frame = 0;
      scene.time.addEvent({
        delay: 400,
        loop: true,
        callback: function () {
          frame = 1 - frame;
          const f = frame ? "tile_5" : "tile_4"; // water_1 : water_0
          for (const sp of aguaSprites) sp.setFrame(f);
        }
      });
    },

    // -----------------------------------------------------------------
    // Luzes das janelas (sprites aditivos) — visiveis apenas à noite
    // -----------------------------------------------------------------
    criarLuzes: function (scene, janelas) {
      const luzes = [];
      if (!janelas) return luzes;
      for (const j of janelas) {
        const l = scene.add.image(j.x * 16 + 8, j.y * 16 + 8, "brilho");
        l.setBlendMode(Phaser.BlendModes.ADD);
        l.setScale(1.6);
        l.setAlpha(0.85);
        l.setDepth(5);
        l.setVisible(false); // acende so à noite
        luzes.push(l);
      }
      return luzes;
    },

    // -----------------------------------------------------------------
    // Ciclo dia/noite (~4 minutos). Devolve { atualizar(hora), eNoite(hora) }
    // com um overlay de tinta a cobrir o ecrã (depth alto, scrollFactor 0).
    // -----------------------------------------------------------------
    criarCiclo: function (scene) {
      const overlay = scene.add.rectangle(240, 135, 480, 270, 0xffffff, 0);
      overlay.setScrollFactor(0);
      overlay.setDepth(9000);

      // Keyframes do ciclo (hora 0..1): [hora, cor, alpha]
      const KF = [
        { h: 0.00, cor: 0x16224e, alpha: 0.55 }, // madrugada (noite)
        { h: 0.42, cor: 0x16224e, alpha: 0.50 }, // fim da noite
        { h: 0.50, cor: 0xff9a4a, alpha: 0.18 }, // amanhecer (laranja)
        { h: 0.58, cor: 0xffffff, alpha: 0.00 }, // dia
        { h: 0.80, cor: 0xffffff, alpha: 0.00 }, // dia
        { h: 0.88, cor: 0xff8a5a, alpha: 0.20 }, // entardecer
        { h: 0.95, cor: 0x2a3a7e, alpha: 0.50 }, // cair da noite
        { h: 1.00, cor: 0x16224e, alpha: 0.55 }  // volta à noite
      ];

      function mixCor(c1, c2, t) {
        const r = Math.round(c1.red + (c2.red - c1.red) * t);
        const g = Math.round(c1.green + (c2.green - c1.green) * t);
        const b = Math.round(c1.blue + (c2.blue - c1.blue) * t);
        return Phaser.Display.Color.GetColor(r, g, b);
      }

      function interpolar(hora) {
        let a = KF[0], b = KF[KF.length - 1];
        for (let i = 0; i < KF.length - 1; i++) {
          if (hora >= KF[i].h && hora <= KF[i + 1].h) { a = KF[i]; b = KF[i + 1]; break; }
        }
        const t = (b.h === a.h) ? 0 : (hora - a.h) / (b.h - a.h);
        const c1 = Phaser.Display.Color.ValueToColor(a.cor);
        const c2 = Phaser.Display.Color.ValueToColor(b.cor);
        return {
          cor: mixCor(c1, c2, t),
          alpha: a.alpha + (b.alpha - a.alpha) * t
        };
      }

      return {
        overlay: overlay,
        atualizar: function (hora) {
          const r = interpolar(hora);
          // setFillStyle(cor, alpha) e o metodo documentado para retangulos
          overlay.setFillStyle(r.cor, r.alpha);
        },
        eNoite: function (hora) {
          return interpolar(hora).alpha > 0.35;
        }
      };
    },

    // -----------------------------------------------------------------
    // Partículas de ambiente (poeira/folhas a cair em espaço de ecrã).
    // Emite ao longo de todo o topo do ecrã e deixa cair devagarmente.
    // -----------------------------------------------------------------
    particulasAmbiente: function (scene) {
      const e = scene.add.particles(0, 0, "particula", {
        x: { min: 0, max: 480 },        // posicao de emissao aleatoria no ecrã
        y: -6,                          // começa acima do ecrã
        speedY: { min: 14, max: 34 },   // deriva para baixo
        speedX: { min: -6, max: 6 },    // deriva lateral suave
        scale: { start: 0.7, end: 0 },
        alpha: { start: 0.35, end: 0 },
        lifespan: 9000,
        frequency: 320,
        quantity: 1,
        blendMode: "ADD"
      });
      e.setScrollFactor(0);
      e.setDepth(8000);
      return e;
    }
  };
})();