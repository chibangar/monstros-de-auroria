// =====================================================================
//  Monstros de Auroria — arranque do jogo
//  Cria o Phaser.Game com resolucao interna fixa 480x270, Scale.FIT e
//  pixelArt/roundPixels para pixeis nítidos em qualquer tamanho de ecrã.
//  So arranca depois de a fonte pixel estar disponivel (evita texto com
//  a fonte errada renderizado em texturas cacheadas).
// =====================================================================
"use strict";

(function () {
  // Resolucao interna fixa (constante unica; mudar para 640x360 e trivial)
  const LARGURA = 480;
  const ALTURA = 270;

  function arrancar() {
    if (window.__auroriaArrancou) return; // protecao contra arranque duplo
    window.__auroriaArrancou = true;

    const config = {
      type: Phaser.AUTO,          // WebGL quando disponivel, senao Canvas
      parent: document.body,
      width: LARGURA,
      height: ALTURA,
      pixelArt: true,             // texturas com filtro nearest (sem smoothing)
      roundPixels: true,          // evita pixeis tremidos na camara
      backgroundColor: "#000000",
      scale: {
        mode: Phaser.Scale.FIT,   // escala mantendo a proporcao 16:9
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: LARGURA,
        height: ALTURA
      },
      audio: {
        // Sem som ate o utilizador interagir e o browser o desbloquear
        noAudio: false
      },
      scene: [BootScene, TituloScene, IntroScene, MundoScene, BatalhaScene]
    };

    window.game = new Phaser.Game(config); // exposto para testes CDP/debug
  }

  // Espera pela fonte pixel antes de arrancar (com timeout de seguranca).
  function esperarFonte() {
    if (!document.fonts || !document.fonts.load) { arrancar(); return; }
    let feito = false;
    const arrancarUmaVez = () => { if (!feito) { feito = true; arrancar(); } };
    // Timeout de seguranca: arranca na mesma passados 3s custe o que custar.
    const t = setTimeout(arrancarUmaVez, 3000);
    document.fonts.load('8px "PressStart2P"')
      .then(() => { clearTimeout(t); arrancarUmaVez(); })
      .catch(() => { clearTimeout(t); arrancarUmaVez(); });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", esperarFonte);
  } else {
    esperarFonte();
  }
})();